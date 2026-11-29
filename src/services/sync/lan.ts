import { create } from 'zustand'
import type { Session } from '../chat/types.js'
import { applySyncedDeletions, applySyncedSessions, useChatStore } from '../chat/store.js'
import { loadTombstones, saveTombstones, shouldDelete, type SyncChange } from './merge.js'

/**
 * 同一网络内的对话同步。
 *
 * 拓扑是「桌面端中转 + 多台网页端」：桌面端跑 `agentdesk --lan`，监听 0.0.0.0，
 * 网页端用同一个访问令牌连上去。没有中心数据库，中转只保存每个会话最后一份快照，
 * 合并规则全在 merge.ts 里——两台设备都只信任自己的 IndexedDB。
 *
 * 连接信息存在 localStorage：地址、令牌、设备名、是否自动连接。
 */

const KEYS = {
  url: 'chat-agent:sync-url',
  token: 'chat-agent:sync-token',
  name: 'chat-agent:sync-name',
  auto: 'chat-agent:sync-auto',
} as const

export type LanStatus = 'off' | 'connecting' | 'connected' | 'error'

export type Peer = { id: number; name: string; since: string }

type LanState = {
  status: LanStatus
  url: string
  token: string
  name: string
  auto: boolean
  peers: Peer[]
  error: string | null
  /** 中转端当前的版本号，用来判断有没有新内容 */
  version: number
  lastSync: number | null
  pulled: number
  pushed: number
  /** 上一次同步里被跳过的会话（体积过大或正在生成） */
  skipped: number
}

const read = (key: string) => {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}

const write = (key: string, value: string) => {
  try {
    localStorage.setItem(key, value)
  } catch {
    // 存储不可用时只在内存里生效
  }
}

/** 设备名默认取浏览器/系统给的名字，方便在另一端认出是谁 */
const defaultName = (): string => {
  const platform = navigator.userAgent.includes('Mac')
    ? 'Mac'
    : navigator.userAgent.includes('Win')
      ? 'Windows'
      : 'Device'
  return `${platform} · ${navigator.language || 'zh-CN'}`
}

export const useLan = create<LanState>(() => ({
  status: 'off',
  url: read(KEYS.url) ?? 'ws://127.0.0.1:8765',
  token: read(KEYS.token) ?? '',
  name: read(KEYS.name) ?? defaultName(),
  auto: read(KEYS.auto) === 'true',
  peers: [],
  error: null,
  version: 0,
  lastSync: null,
  pulled: 0,
  pushed: 0,
  skipped: 0,
}))

export const setLanUrl = (url: string) => {
  write(KEYS.url, url)
  useLan.setState({ url })
}

export const setLanToken = (token: string) => {
  write(KEYS.token, token)
  useLan.setState({ token })
}

export const setLanName = (name: string) => {
  write(KEYS.name, name)
  useLan.setState({ name })
}

export const setLanAuto = (auto: boolean) => {
  write(KEYS.auto, String(auto))
  useLan.setState({ auto })
}

/* ---------- WebSocket 传输 ---------- */

type RpcResponse = {
  jsonrpc?: '2.0'
  id?: number
  method?: string
  params?: unknown
  result?: unknown
  error?: { code: number; message: string }
}

class LanClient {
  private socket: WebSocket | null = null
  private nextId = 1
  private pending = new Map<
    number,
    { resolve: (value: unknown) => void; reject: (error: Error) => void }
  >()
  /** 服务端主动推送：有别的设备写入，需要拉一次增量 */
  onUpdate: (() => void) | null = null
  onClose: (() => void) | null = null

  constructor(
    private readonly url: string,
    private readonly token: string
  ) {}

  connect(): Promise<void> {
    return new Promise((resolve, reject) => {
      let target: URL
      try {
        target = new URL(this.url)
      } catch {
        reject(new Error('中转地址不是合法的 WebSocket 地址'))
        return
      }
      if (this.token) {
        target.searchParams.set('token', this.token)
      }
      let socket: WebSocket
      try {
        socket = new WebSocket(target.href)
      } catch (error) {
        reject(new Error(error instanceof Error ? error.message : String(error)))
        return
      }
      this.socket = socket
      const timer = window.setTimeout(() => {
        socket.close()
        reject(new Error('连接超时：确认桌面端已用 --lan 启动，且端口未被防火墙拦截'))
      }, 8000)

      socket.onopen = () => {
        window.clearTimeout(timer)
        resolve()
      }
      socket.onmessage = (event) => {
        let payload: unknown
        try {
          payload = JSON.parse(String(event.data))
        } catch {
          return
        }
        if (!payload || typeof payload !== 'object') {
          return
        }
        const message = payload as RpcResponse
        if (typeof message.method === 'string' && typeof message.id !== 'number') {
          if (message.method === 'sync/update') {
            this.onUpdate?.()
          }
          return
        }
        if (typeof message.id !== 'number') {
          return
        }
        const entry = this.pending.get(message.id)
        if (!entry) {
          return
        }
        this.pending.delete(message.id)
        if (message.error) {
          entry.reject(new Error(message.error.message))
        } else {
          entry.resolve(message.result)
        }
      }
      socket.onerror = () => {
        window.clearTimeout(timer)
        reject(new Error('连接失败：检查地址、令牌与桌面端是否在运行'))
      }
      socket.onclose = () => {
        window.clearTimeout(timer)
        if (this.socket !== socket) {
          return
        }
        this.socket = null
        this.failAll('连接已断开')
        this.onClose?.()
      }
    })
  }

  private failAll(message: string) {
    for (const [, entry] of this.pending) {
      entry.reject(new Error(message))
    }
    this.pending.clear()
  }

  request(method: string, params?: Record<string, unknown>, timeout = 20_000): Promise<unknown> {
    const socket = this.socket
    if (!socket || socket.readyState !== WebSocket.OPEN) {
      return Promise.reject(new Error('未连接'))
    }
    const id = this.nextId++
    return new Promise((resolve, reject) => {
      const timer = window.setTimeout(() => {
        this.pending.delete(id)
        reject(new Error(`中转响应超时（${method}）`))
      }, timeout)
      this.pending.set(id, {
        resolve: (value) => {
          window.clearTimeout(timer)
          resolve(value)
        },
        reject: (error) => {
          window.clearTimeout(timer)
          reject(error)
        },
      })
      socket.send(JSON.stringify({ jsonrpc: '2.0', id, method, ...(params ? { params } : {}) }))
    })
  }

  close() {
    this.failAll('已断开')
    const socket = this.socket
    this.socket = null
    socket?.close()
  }

  get connected() {
    return this.socket?.readyState === WebSocket.OPEN
  }
}

/* ---------- 同步循环 ---------- */

let client: LanClient | null = null
let sinceVersion = 0
let syncTimer: number | null = null
let pushTimer: number | null = null
let unsubscribe: (() => void) | null = null
/** 上次推送时每个会话的 updatedAt，用来判断哪些会话真的变了 */
let pushed: Record<string, number> = {}
/** 上一次看到的本机会话 id，用来发现删除 */
let knownIds = new Set<string>()
/** 单个会话的推送上限：超过基本是工具图片，走中转没有意义 */
const MAX_SESSION_CHARS = 1_500_000

const lan = useLan

const schedule = (delay: number) => {
  if (syncTimer !== null) {
    window.clearTimeout(syncTimer)
  }
  syncTimer = window.setTimeout(() => {
    syncTimer = null
    void syncNow()
  }, delay)
}

/** 收集本机相对上次推送的变化，包含删除墓碑 */
const collectChanges = async (): Promise<{ changes: SyncChange[]; skipped: number }> => {
  const state = useChatStore.getState()
  const tombstones = loadTombstones()
  const changes: SyncChange[] = []
  let skipped = 0

  const currentIds = new Set(state.sessions.map((session) => session.id))
  // 本机删掉的：补一条墓碑，时间取「现在」，比对方最后一次修改新才生效
  for (const id of knownIds) {
    if (!currentIds.has(id) && tombstones[id] === undefined) {
      const at = Date.now()
      tombstones[id] = at
      changes.push({ id, updatedAt: at, deleted: true })
    }
  }
  knownIds = currentIds

  for (const summary of state.sessions) {
    if (pushed[summary.id] === summary.updatedAt) {
      continue
    }
    if (Object.hasOwn(state.streaming, summary.id)) {
      skipped += 1
      continue
    }
    const cached = Object.hasOwn(state.sessionCache, summary.id)
      ? state.sessionCache[summary.id]
      : undefined
    const session: Session | null = cached ?? (await loadSession(summary.id))
    if (!session) {
      skipped += 1
      continue
    }
    const size = JSON.stringify(session).length
    if (size > MAX_SESSION_CHARS) {
      skipped += 1
      pushed[summary.id] = summary.updatedAt
      continue
    }
    changes.push({ id: summary.id, updatedAt: summary.updatedAt, session })
  }

  if (changes.some((change) => change.deleted)) {
    saveTombstones(tombstones)
  }
  return { changes, skipped }
}

/** 延迟加载会话详情：避免 lan 服务直接依赖 db 的具体实现 */
const loadSession = async (id: string): Promise<Session | null> => {
  const { loadSession: read } = await import('../chat/db.js')
  return (await read(id)) ?? null
}

/** 拉取远端增量并合并进本机 */
const pullChanges = async (): Promise<{ applied: number; removed: number }> => {
  if (!client) {
    return { applied: 0, removed: 0 }
  }
  const result = (await client.request('sync/pull', { since: sinceVersion })) as
    | { version?: number; changes?: SyncChange[]; peers?: Peer[] }
    | undefined
  const changes = result?.changes ?? []
  if (typeof result?.version === 'number') {
    sinceVersion = result.version
    lan.setState({ version: result.version })
  }
  if (result?.peers) {
    lan.setState({ peers: result.peers })
  }

  const tombstones = loadTombstones()
  const removals: string[] = []
  const incoming: Session[] = []
  for (const change of changes) {
    if (change.deleted) {
      tombstones[change.id] = change.updatedAt
      // 缓存里没有就回库读一次：没有本机最后修改时间，就没法判断这条墓碑该不该生效
      const cached = useChatStore.getState().sessionCache[change.id]
      const local = cached ?? (await loadSession(change.id)) ?? undefined
      if (!local || shouldDelete(local, change.updatedAt)) {
        removals.push(change.id)
      }
      continue
    }
    if (change.session) {
      // 本机墓碑比远端更新：这条是删除之前的老快照，忽略
      if (tombstones[change.id] !== undefined && tombstones[change.id] >= change.updatedAt) {
        continue
      }
      incoming.push(change.session)
    }
  }
  saveTombstones(tombstones)
  const removed = await applySyncedDeletions(removals)
  const applied = await applySyncedSessions(incoming)
  return { applied, removed }
}

/** 一次完整往返：先拉后推，避免自己刚写的又立刻被拉回来 */
export const syncNow = async (): Promise<void> => {
  if (!client?.connected) {
    return
  }
  try {
    const pulled = await pullChanges()
    const { changes, skipped } = await collectChanges()
    let pushedNow = 0
    if (changes.length > 0) {
      const result = (await client.request('sync/push', { changes })) as
        | { version?: number; accepted?: string[] }
        | undefined
      pushedNow = result?.accepted?.length ?? 0
      if (typeof result?.version === 'number') {
        sinceVersion = result.version
        lan.setState({ version: result.version })
      }
      for (const change of changes) {
        pushed[change.id] = change.updatedAt
      }
    }
    lan.setState((state) => ({
      lastSync: Date.now(),
      pulled: state.pulled + pulled.applied + pulled.removed,
      pushed: state.pushed + pushedNow,
      skipped,
    }))
  } catch (error) {
    lan.setState({ error: error instanceof Error ? error.message : String(error) })
  }
}

/** 本机改动 → 防抖推送；流式中的会话会被跳过，结束后 updatedAt 变了会再推一次 */
const watchLocalChanges = () => {
  unsubscribe?.()
  unsubscribe = useChatStore.subscribe(() => {
    if (!client?.connected) {
      return
    }
    if (pushTimer !== null) {
      window.clearTimeout(pushTimer)
    }
    pushTimer = window.setTimeout(() => {
      pushTimer = null
      void syncNow()
    }, 1200)
  })
}

export const connectLan = async (): Promise<void> => {
  const { url, token, name } = lan.getState()
  if (!token.trim()) {
    lan.setState({ status: 'error', error: '需要令牌：在桌面端启动日志里复制 token 参数' })
    return
  }
  disconnectLan()
  lan.setState({ status: 'connecting', error: null })
  const next = new LanClient(url, token.trim())
  next.onUpdate = () => schedule(400)
  next.onClose = () => {
    if (client !== next) {
      return
    }
    client = null
    lan.setState({ status: 'off', peers: [] })
  }
  try {
    await next.connect()
    client = next
    const joined = (await next.request('sync/join', { name })) as
      | { version?: number; peers?: Peer[]; changes?: SyncChange[] }
      | undefined
    sinceVersion = 0
    lan.setState({
      status: 'connected',
      error: null,
      peers: joined?.peers ?? [],
      version: joined?.version ?? 0,
    })
    watchLocalChanges()
    await syncNow()
  } catch (error) {
    next.close()
    client = null
    lan.setState({
      status: 'error',
      error: error instanceof Error ? error.message : String(error),
    })
  }
}

export const disconnectLan = () => {
  if (syncTimer !== null) {
    window.clearTimeout(syncTimer)
    syncTimer = null
  }
  if (pushTimer !== null) {
    window.clearTimeout(pushTimer)
    pushTimer = null
  }
  unsubscribe?.()
  unsubscribe = null
  client?.close()
  client = null
  sinceVersion = 0
  pushed = {}
  knownIds = new Set()
  lan.setState({ status: 'off', peers: [], error: null })
}

/** 打开页面时如果开了自动连接，就静默连一次 */
export const initLanSync = () => {
  const state = lan.getState()
  if (state.auto && state.token) {
    void connectLan()
  }
}

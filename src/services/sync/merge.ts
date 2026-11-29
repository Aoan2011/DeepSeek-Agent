import type { Message, Session } from '../chat/types.js'

/**
 * 会话合并。
 *
 * 两台设备各自改过同一段对话时，没有一份「全局真相」可以照抄，所以规则必须
 * 简单、可预测、不会来回震荡：
 *
 * 1. 消息按 id 取并集，绝不整段替换——另一台设备新发的提问一定要留下；
 * 2. 同一条消息两边都有时，选「更完整」的那份：已完成的回答优先于还在生成/出错的，
 *    同状态下比有效正文长度（正文 + 思考 + 工具结果），相等时保留本机；
 * 3. 顺序沿用本机数组，远端独有的消息按 createdAt 追加——分支靠 parentId 解析，
 *    重排数组会把用户已经选好的分支打乱；
 * 4. 标题按 updatedAt 后写胜出，但远端的「新对话」占位名不会覆盖本机的真实标题；
 * 5. 删除靠墓碑（tombstone）传播，删除时间晚于对方的最后修改才生效，
 *    避免「A 删了、B 又推回来」的复活循环。
 */

export type SyncChange = {
  id: string
  /** 毫秒时间戳，由写入方给出 */
  updatedAt: number
  deleted?: boolean
  session?: Session
}

const textOf = (message: Message): string => {
  if (message.role === 'user') {
    return message.content
  }
  let text = ''
  for (const block of message.blocks) {
    if (block.type === 'text') {
      text += block.text
    } else if (block.type === 'thinking') {
      text += block.thinking
    } else if (block.type === 'tool_result') {
      text += block.content
    } else if (block.type === 'tool_use') {
      text += block.inputJson
    }
  }
  return text
}

const weight = (message: Message): number => textOf(message).length

/** 越大越该保留。已完成 > 出错/停止 > 生成中；同档再看正文长度 */
const rank = (message: Message): number => {
  if (message.role === 'user') {
    return 1000 + Math.min(999, Math.floor(weight(message) / 200))
  }
  const status =
    message.status === 'done'
      ? 900
      : message.status === 'error'
        ? 500
        : message.status === 'stopped'
          ? 400
          : 100
  return status + Math.min(99, Math.floor(weight(message) / 800))
}

const pickMessage = (local: Message, remote: Message): Message => {
  if (local.role !== remote.role) {
    // 同 id 不同角色说明数据被改坏了：留创建更早的那条，至少分支结构还在
    return local.createdAt <= remote.createdAt ? local : remote
  }
  return rank(remote) > rank(local) ? remote : local
}

const isPlaceholderTitle = (title: string, untitled: string) =>
  title.trim() === '' || title === untitled

/** 远端标题是否该覆盖本机标题 */
const pickTitle = (local: Session, remote: Session, untitled: string): string => {
  if (remote.updatedAt <= local.updatedAt) {
    return local.title
  }
  if (isPlaceholderTitle(remote.title, untitled) && !isPlaceholderTitle(local.title, untitled)) {
    return local.title
  }
  return remote.title
}

/**
 * 合并一份会话。没有任何实质变化时返回本机的原对象（调用方可以用引用判断要不要落盘）。
 */
export const mergeSession = (
  local: Session | undefined,
  remote: Session,
  untitled = ''
): Session => {
  if (!local) {
    return remote
  }
  if (local.id !== remote.id) {
    return local
  }

  const localIds = new Set(local.messages.map((message) => message.id))
  const remoteById = new Map(remote.messages.map((message) => [message.id, message]))
  let changed = false

  const messages = local.messages.map((message) => {
    const other = remoteById.get(message.id)
    if (!other) {
      return message
    }
    const winner = pickMessage(message, other)
    if (winner !== message) {
      changed = true
    }
    return winner
  })

  const extra = remote.messages
    .filter((message) => !localIds.has(message.id))
    .sort((a, b) => a.createdAt - b.createdAt)
  if (extra.length > 0) {
    messages.push(...extra)
    changed = true
  }

  const title = pickTitle(local, remote, untitled)
  if (title !== local.title) {
    changed = true
  }

  if (!changed) {
    return local
  }

  return {
    ...local,
    title,
    // 创建时间取更早的：同一份对话在两台设备上不会是同一毫秒
    createdAt: Math.min(local.createdAt, remote.createdAt),
    updatedAt: Math.max(local.updatedAt, remote.updatedAt),
    messages,
    // 远端有更完整的根节点时跟随远端
    rootMessageId: local.rootMessageId ?? remote.rootMessageId,
  }
}

/* ---------- 墓碑：删除也要同步，否则会被对方推回来 ---------- */

const TOMBSTONE_KEY = 'chat-agent:sync-tombstones'

export type Tombstones = Record<string, number>

export const loadTombstones = (): Tombstones => {
  try {
    const raw = localStorage.getItem(TOMBSTONE_KEY)
    const parsed = raw ? (JSON.parse(raw) as unknown) : null
    if (!parsed || typeof parsed !== 'object') {
      return {}
    }
    const result: Tombstones = {}
    for (const [id, at] of Object.entries(parsed as Record<string, unknown>)) {
      if (typeof at === 'number' && Number.isFinite(at)) {
        result[id] = at
      }
    }
    return result
  } catch {
    return {}
  }
}

export const saveTombstones = (tombstones: Tombstones) => {
  try {
    // 只保留最近 90 天，避免 localStorage 无限增长
    const floor = Date.now() - 90 * 24 * 60 * 60 * 1000
    const trimmed = Object.fromEntries(Object.entries(tombstones).filter(([, at]) => at >= floor))
    localStorage.setItem(TOMBSTONE_KEY, JSON.stringify(trimmed))
  } catch {
    // 存储不可用时只在内存里生效
  }
}

/** 应用一条远端墓碑：只有比本机最后修改更新时才删 */
export const shouldDelete = (local: Session | undefined, at: number): boolean =>
  !!local && at >= local.updatedAt

import { create } from 'zustand'

export type MemoryEntry = {
  id: string
  text: string
  createdAt: number
  updatedAt: number
}

const STORE_KEY = 'chat-agent:memories'
/** 单条与总量都设上限：记忆会进系统提示，太长会把每轮请求撑爆 */
const MAX_ENTRIES = 60
const MAX_TEXT = 500

type MemoryStore = {
  entries: MemoryEntry[]
}

const read = (): MemoryEntry[] => {
  try {
    const raw = localStorage.getItem(STORE_KEY)
    if (!raw) {
      return []
    }
    const parsed = JSON.parse(raw) as unknown
    if (!Array.isArray(parsed)) {
      return []
    }
    return parsed.filter(
      (item): item is MemoryEntry =>
        typeof item === 'object' &&
        item !== null &&
        typeof (item as MemoryEntry).id === 'string' &&
        typeof (item as MemoryEntry).text === 'string'
    )
  } catch {
    return []
  }
}

const persist = (entries: MemoryEntry[]) => {
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify(entries))
  } catch {
    // 存不下时只在内存里生效
  }
}

export const useMemory = create<MemoryStore>(() => ({ entries: read() }))

const commit = (entries: MemoryEntry[]) => {
  useMemory.setState({ entries })
  persist(entries)
}

export const listMemories = (): MemoryEntry[] => useMemory.getState().entries

export const addMemory = (text: string): MemoryEntry | null => {
  const clean = text.replace(/\s+/g, ' ').trim().slice(0, MAX_TEXT)
  if (!clean) {
    return null
  }
  const now = Date.now()
  const entry: MemoryEntry = {
    id: `mem-${now.toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    text: clean,
    createdAt: now,
    updatedAt: now,
  }
  commit([entry, ...listMemories()].slice(0, MAX_ENTRIES))
  return entry
}

export const updateMemory = (id: string, text: string): boolean => {
  const clean = text.replace(/\s+/g, ' ').trim().slice(0, MAX_TEXT)
  if (!clean) {
    return false
  }
  const entries = listMemories()
  if (!entries.some((item) => item.id === id)) {
    return false
  }
  commit(
    entries.map((item) =>
      item.id === id ? { ...item, text: clean, updatedAt: Date.now() } : item
    )
  )
  return true
}

export const removeMemory = (id: string): boolean => {
  const entries = listMemories()
  const next = entries.filter((item) => item.id !== id)
  if (next.length === entries.length) {
    return false
  }
  commit(next)
  return true
}

/** 搜索用包含匹配；空查询返回全部 */
export const searchMemories = (query: string): MemoryEntry[] => {
  const keyword = query.trim().toLowerCase()
  if (!keyword) {
    return listMemories()
  }
  return listMemories().filter((item) => item.text.toLowerCase().includes(keyword))
}

/**
 * 注入系统提示的记忆清单。
 *
 * 只放最近 30 条、总共 3000 字：模型需要知道「有什么」，细节可以通过
 * memory_list / memory_write 现查现改。
 */
export const memoryPrompt = (): string => {
  const entries = listMemories()
  if (entries.length === 0) {
    return ''
  }
  let used = 0
  const lines: string[] = []
  for (const entry of entries.slice(0, 30)) {
    if (used + entry.text.length > 3000) {
      break
    }
    used += entry.text.length
    lines.push(`- [${entry.id}] ${entry.text}`)
  }
  return `\n\n# 长期记忆\n\n下面是你记住的关于用户的事实与偏好。与本次对话相关时直接用；需要新增、修改或删除时调用 memory_write，不要只在回复里说「记住了」。\n\n${lines.join('\n')}\n`
}

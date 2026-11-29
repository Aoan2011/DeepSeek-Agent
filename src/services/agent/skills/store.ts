import { strFromU8, unzipSync } from 'fflate'
import { create } from 'zustand'
import { BUILTIN_SKILLS } from './builtin.js'
import type { AgentSkill } from './types.js'

const STORE_KEY = 'chat-agent:skills'

type Persisted = {
  custom: AgentSkill[]
  /** 停用的 id；内置技能默认全开，所以存黑白名单里的「黑」更省事 */
  disabled: string[]
}

type SkillStore = Persisted & {
  /** 最近一次导入的错误，UI 读一次就清掉 */
  error: string | null
}

const read = (): Persisted => {
  try {
    const raw = localStorage.getItem(STORE_KEY)
    if (!raw) {
      return { custom: [], disabled: [] }
    }
    const parsed = JSON.parse(raw) as Partial<Persisted>
    const custom = Array.isArray(parsed.custom)
      ? parsed.custom.filter(
          (item): item is AgentSkill =>
            typeof item?.id === 'string' &&
            typeof item.name === 'string' &&
            typeof item.instructions === 'string'
        )
      : []
    const disabled = Array.isArray(parsed.disabled)
      ? parsed.disabled.filter((id): id is string => typeof id === 'string')
      : []
    return { custom, disabled }
  } catch {
    return { custom: [], disabled: [] }
  }
}

const persist = (state: Persisted) => {
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify(state))
  } catch {
    // 配额满时不影响当前会话，下次启动会回到上一次保存的状态
  }
}

export const useSkills = create<SkillStore>(() => ({ ...read(), error: null }))

/** 内置在前、导入的在后；同 id 以自定义为准（允许覆盖内置） */
export const listSkills = (): AgentSkill[] => {
  const state = useSkills.getState()
  const seen = new Set(state.custom.map((item) => item.id))
  return [
    ...BUILTIN_SKILLS.filter((item) => !seen.has(item.id)),
    ...[...state.custom].sort((a, b) => (b.importedAt ?? 0) - (a.importedAt ?? 0)),
  ]
}

export const isSkillEnabled = (id: string): boolean => !useSkills.getState().disabled.includes(id)

export const listEnabledSkills = (): AgentSkill[] =>
  listSkills().filter((skill) => isSkillEnabled(skill.id))

export const toggleSkill = (id: string) => {
  const { disabled, custom } = useSkills.getState()
  const next = disabled.includes(id) ? disabled.filter((item) => item !== id) : [...disabled, id]
  useSkills.setState({ disabled: next })
  persist({ custom, disabled: next })
}

export const removeSkill = (id: string) => {
  const { custom, disabled } = useSkills.getState()
  const next = custom.filter((item) => item.id !== id)
  useSkills.setState({
    custom: next,
    disabled: disabled.filter((item) => item !== id),
  })
  persist({ custom: next, disabled: disabled.filter((item) => item !== id) })
}

/** 系统提示里追加的段落；没有启用的技能时返回空串 */
export const skillsPrompt = (): string => {
  const skills = listEnabledSkills()
  if (skills.length === 0) {
    return ''
  }
  const body = skills
    .map((skill) => `## ${skill.name}\n${skill.instructions.trim()}`)
    .join('\n\n')
  return `\n\n# 已启用的技能\n\n下面每一节都是一套已经约定好的做法。遇到对应任务时按它执行；与用户当次的要求冲突时，以用户为准。\n\n${body}\n`
}

const clean = (value: string, limit: number) => value.replace(/\r\n/g, '\n').trim().slice(0, limit)

const parseFrontMatter = (text: string): { name?: string; description?: string; body: string } => {
  const match = /^---\n([\s\S]*?)\n---\n?/.exec(text)
  if (!match) {
    return { body: text }
  }
  const meta: Record<string, string> = {}
  for (const line of match[1].split('\n')) {
    const pair = /^([A-Za-z0-9_-]+)\s*:\s*(.*)$/.exec(line.trim())
    if (pair) {
      meta[pair[1].toLowerCase()] = pair[2].replace(/^['"]|['"]$/g, '').trim()
    }
  }
  return { name: meta.name, description: meta.description, body: text.slice(match[0].length) }
}

const fromMarkdown = (text: string, fallbackName: string): AgentSkill => {
  const { name, description, body } = parseFrontMatter(text.replace(/\r\n/g, '\n'))
  const heading = /^#\s+(.+)$/m.exec(body)
  const resolvedName = clean(name || heading?.[1] || fallbackName, 40) || fallbackName
  const rest = heading ? body.replace(heading[0], '') : body
  const firstParagraph = rest
    .split(/\n{2,}/)
    .map((part) => part.trim())
    .find((part) => part && !part.startsWith('#') && !part.startsWith('```'))
  const instructions = clean(body, 20000)
  if (!instructions) {
    throw new Error('文件里没有正文')
  }
  return {
    id: `custom-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
    name: resolvedName,
    description: clean(description || firstParagraph || '导入的技能', 120),
    instructions,
    importedAt: Date.now(),
  }
}

const fromJson = (text: string, fallbackName: string): AgentSkill[] => {
  let parsed: unknown
  try {
    parsed = JSON.parse(text)
  } catch {
    throw new Error('JSON 解析失败')
  }
  const items = Array.isArray(parsed)
    ? parsed
    : typeof parsed === 'object' && parsed !== null && Array.isArray((parsed as { skills?: unknown }).skills)
      ? (parsed as { skills: unknown[] }).skills
      : [parsed]
  const skills: AgentSkill[] = []
  for (const item of items) {
    if (typeof item !== 'object' || item === null) {
      continue
    }
    const value = item as Record<string, unknown>
    const instructions = typeof value.instructions === 'string' ? clean(value.instructions, 20000) : ''
    const name = typeof value.name === 'string' ? clean(value.name, 40) : ''
    if (!name || !instructions) {
      continue
    }
    skills.push({
      id: `custom-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
      name,
      description:
        typeof value.description === 'string' ? clean(value.description, 120) : '导入的技能',
      instructions,
      tools: Array.isArray(value.tools)
        ? value.tools.filter((tool): tool is string => typeof tool === 'string').slice(0, 8)
        : undefined,
      importedAt: Date.now(),
    })
  }
  if (skills.length === 0) {
    throw new Error(`${fallbackName} 里没有可用的技能（需要 name 与 instructions）`)
  }
  return skills
}

const decodeZip = (buffer: ArrayBuffer): string => {
  const files = unzipSync(new Uint8Array(buffer))
  const names = Object.keys(files).filter((name) => name.toLowerCase().endsWith('.md'))
  if (names.length === 0) {
    throw new Error('压缩包里没有 .md 文件')
  }
  // SKILL.md 是约定名，优先取；其次取层级最浅的那个
  const target =
    names.find((name) => /(^|\/)skill\.md$/i.test(name)) ??
    names.sort((a, b) => a.split('/').length - b.split('/').length)[0]
  return strFromU8(files[target])
}

/** 支持 .md / .json / .zip；返回实际导入的技能（JSON 可以一次导入多个） */
export const importSkillFile = async (file: File): Promise<AgentSkill[]> => {
  const name = file.name.replace(/\.[^.]+$/, '')
  const lower = file.name.toLowerCase()
  let skills: AgentSkill[]
  if (lower.endsWith('.zip')) {
    skills = [fromMarkdown(decodeZip(await file.arrayBuffer()), name)]
  } else {
    const text = await file.text()
    skills = lower.endsWith('.json') ? fromJson(text, file.name) : [fromMarkdown(text, name)]
  }
  const state = useSkills.getState()
  const next = [...skills, ...state.custom].slice(0, 60)
  useSkills.setState({ custom: next, error: null })
  persist({ custom: next, disabled: state.disabled })
  return skills
}

export const setSkillError = (error: string | null) => useSkills.setState({ error })

import type { OrbState } from 'thinking-orbs'
import type { Step } from '../../services/chat/view.js'

/**
 * 把「AI 正在干什么」映射到光球的状态。
 *
 * 光球的价值在于「一眼看出在执行哪一类动作」：搜索是扫描经线，跑代码是分带错位，
 * 写正文是飘带。所以映射按动作类别，而不是按工具有几个。
 */
const TOOL_STATES: Record<string, OrbState> = {
  web_search: 'searching',
  search: 'searching',
  browse: 'searching',
  read_url: 'searching',
  deep_search: 'searching',
  image_search: 'searching',
  fs_list: 'working',
  fs_read: 'working',
  fs_write: 'working',
  fs_move: 'working',
  fs_delete: 'working',
  glob: 'searching',
  grep: 'searching',
  shell_exec: 'solving',
  python_exec: 'solving',
  calculate: 'solving',
  codec: 'solving',
  sqlite: 'solving',
  json_query: 'solving',
  regex: 'solving',
  mcp: 'connecting',
  desk_mcp: 'connecting',
  connect: 'connecting',
  plan: 'weaving',
  todo: 'weaving',
  task: 'weaving',
  image: 'shaping',
  preview_file: 'shaping',
  screenshot: 'shaping',
  screen_capture: 'shaping',
}

/** 工具名可能带 desk_ / mcp_ 前缀，取最后一段做匹配，未知工具按「在忙」处理 */
export const orbStateForTool = (name: string): OrbState => {
  const key = name.replace(/^desk_/, '').replace(/^mcp_/, '')
  if (TOOL_STATES[name]) {
    return TOOL_STATES[name]
  }
  if (TOOL_STATES[key]) {
    return TOOL_STATES[key]
  }
  if (key.includes('search') || key.includes('grep') || key.includes('glob')) {
    return 'searching'
  }
  if (key.includes('exec') || key.includes('code') || key.includes('python')) {
    return 'solving'
  }
  return 'working'
}

/** 单条步骤对应的光球状态 */
export const orbStateForStep = (step: Step): OrbState => {
  switch (step.type) {
    case 'thinking':
      return 'breathing'
    case 'text':
      return 'composing'
    case 'search':
    case 'open':
    case 'find':
    case 'read_link':
      return 'searching'
    case 'tool':
      return orbStateForTool(step.call.name)
    default:
      return 'working'
  }
}

/**
 * 整轮对话当前的状态：取最后一个还没结束的步骤；全都结束了就是「正在写」。
 * 首字之前没有步骤，用呼吸态表示「在想」。
 */
export const orbStateForReply = (
  steps: Step[],
  streaming: boolean,
  hasAnswer: boolean
): OrbState => {
  if (!streaming) {
    return 'breathing'
  }
  const last = steps.at(-1)
  if (!last) {
    return hasAnswer ? 'composing' : 'breathing'
  }
  if (last.type === 'tool' && last.call.status !== 'done' && last.call.status !== 'denied') {
    return orbStateForTool(last.call.name)
  }
  if (last.type === 'search' && last.status === 'wip') {
    return 'searching'
  }
  return hasAnswer ? 'composing' : orbStateForStep(last)
}

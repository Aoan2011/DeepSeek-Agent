/** 一个技能就是一段「怎么把这件事做好」的说明，随对话一起交给模型。 */
export type AgentSkill = {
  id: string
  name: string
  /** 一句话说明，列表里显示 */
  description: string
  /** 注入系统提示的正文：流程、工具、格式约定 */
  instructions: string
  /** 关联的桌面工具，仅用于展示 */
  tools?: string[]
  /** 内置技能不可删除，只能停用 */
  builtin?: boolean
  /** 导入时间，自定义技能按它排序 */
  importedAt?: number
}

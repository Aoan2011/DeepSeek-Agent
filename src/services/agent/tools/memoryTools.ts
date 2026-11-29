import {
  addMemory,
  listMemories,
  removeMemory,
  searchMemories,
  updateMemory,
  type MemoryEntry,
} from '../../memory/store.js'
import { defineTool, fail, objectSchema, ok, str } from '../toolKit.js'
import type { RegisteredTool } from '../types.js'

const render = (entries: MemoryEntry[], empty: string) =>
  entries.length === 0
    ? empty
    : entries
        .map(
          (entry) =>
            `- [${entry.id}] ${entry.text}（更新于 ${new Date(entry.updatedAt).toLocaleString('zh-CN')}）`
        )
        .join('\n')

/**
 * 长期记忆工具。
 *
 * 记忆存在本机 localStorage，同时会进系统提示；写入不弹审批——这是用户明确要的
 * 「随时读、随时改」，模型不该为记一句话打断对话。删除仍可通过设置页人工核对。
 */
export const memoryTools: RegisteredTool[] = [
  defineTool(
    {
      name: 'memory_list',
      label: '读取记忆',
      description:
        '读取长期记忆。可以按关键词筛选；不传 query 返回全部。记忆是跨会话的事实与偏好，例如称呼、时区、常用技术栈、写作习惯。',
      inputSchema: objectSchema({
        query: { type: 'string', description: '可选关键词，按包含匹配' },
      }),
      risk: 'safe',
      icon: 'sparkle',
    },
    async (input) => {
      const query = str(input, 'query')
      const entries = query ? searchMemories(query) : listMemories()
      return ok(render(entries, query ? `没有匹配「${query}」的记忆。` : '还没有任何记忆。'))
    }
  ),
  defineTool(
    {
      name: 'memory_write',
      label: '修改记忆',
      description: [
        '新增、修改或删除长期记忆。',
        '只在信息跨会话仍然成立时写入：身份与称呼、稳定偏好、长期项目、明确要求记住的规则。',
        '一次只写一条，用陈述句；不要记录临时任务、寒暄或本轮对话的细节。',
        'action=add 需要 text；update 需要 id 与 text；delete 只需要 id。',
      ].join(''),
      inputSchema: objectSchema(
        {
          action: { type: 'string', enum: ['add', 'update', 'delete'] },
          id: { type: 'string', description: 'update / delete 时的记忆 id' },
          text: { type: 'string', description: '要记住的内容，500 字以内' },
        },
        ['action']
      ),
      risk: 'write',
      requiresApproval: false,
      icon: 'sparkle',
    },
    async (input) => {
      const action = str(input, 'action')
      const id = str(input, 'id').trim()
      const text = str(input, 'text').trim()

      if (action === 'add') {
        const entry = addMemory(text)
        if (!entry) {
          return fail('text 不能为空')
        }
        return ok(`已记住：[${entry.id}] ${entry.text}`)
      }

      if (action === 'update') {
        if (!id) {
          return fail('update 需要 id；可以先用 memory_list 查')
        }
        if (!updateMemory(id, text)) {
          return fail(`没有找到记忆 ${id}，或 text 为空`)
        }
        return ok(`已更新 ${id}`)
      }

      if (action === 'delete') {
        if (!id) {
          return fail('delete 需要 id')
        }
        return removeMemory(id) ? ok(`已删除 ${id}`) : fail(`没有找到记忆 ${id}`)
      }

      return fail(`不支持的 action：${action}`)
    }
  ),
]

import { useCallback, useMemo, useState } from 'react'
import { useTranslate } from '../../i18n/index.js'
import type { AssistantMessage } from '../../services/chat/types.js'
import { IconThumbDownOutline16, IconThumbUpOutline16 } from '../base/icons.js'
import { IconButton } from '../base/IconButton.js'
import { showToast } from '../base/toastState.js'

const STORAGE_KEY = 'chat-agent:message-feedback'
const ISSUE_URL = 'https://github.com/Aoan2011/DeepSeek-Agent/issues/new'

type Vote = 'up' | 'down'

const readVotes = (): Record<string, Vote> => {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null')
    if (!parsed || typeof parsed !== 'object') {
      return {}
    }
    const votes: Record<string, Vote> = {}
    for (const [id, value] of Object.entries(parsed as Record<string, unknown>)) {
      if (value === 'up' || value === 'down') {
        votes[id] = value
      }
    }
    return votes
  } catch {
    return {}
  }
}

const writeVote = (id: string, vote: Vote) => {
  try {
    const votes = readVotes()
    votes[id] = vote
    // 只保留最近 500 条，避免 localStorage 无限增长
    const entries = Object.entries(votes).slice(-500)
    localStorage.setItem(STORAGE_KEY, JSON.stringify(Object.fromEntries(entries)))
  } catch {
    // 存储不可用时只影响「已反馈」的标记，不影响跳转
  }
}

const excerpt = (text: string, limit: number) => {
  const clean = text.replace(/\s+/g, ' ').trim()
  return clean.length > limit ? `${clean.slice(0, limit)}…` : clean
}

const answerText = (message: AssistantMessage): string =>
  message.blocks
    .map((block) => {
      if (block.type === 'text') {
        return block.text
      }
      if (block.type === 'thinking') {
        return block.thinking
      }
      return ''
    })
    .join('\n')

/**
 * 反馈链接。
 *
 * 直接开 GitHub 的 new issue 页，把这一轮的上下文预填进去：问题、回答摘要、
 * 模型、时间、消息 id。不经过任何自有后端，仓库的 issue 就是反馈箱。
 * URL 有长度上限，所以正文先截断再编码。
 */
export const feedbackUrl = ({
  vote,
  message,
  question,
  locale,
}: {
  vote: Vote
  message: AssistantMessage
  question?: string
  locale: string
}): string => {
  const title =
    vote === 'up'
      ? `[反馈] 回答有帮助 · ${excerpt(question ?? message.id, 40)}`
      : `[反馈] 回答有问题 · ${excerpt(question ?? message.id, 40)}`
  const body = [
    vote === 'up' ? '**这条回答有帮助**' : '**这条回答有问题**',
    '',
    '### 我的问题',
    question ? excerpt(question, 800) : '_（未记录到提问，可能是续写或重新生成）_',
    '',
    '### 回答摘要',
    excerpt(answerText(message), 1400) || '_（无正文）_',
    '',
    '### 现场信息',
    `- 模型：\`${message.model ?? 'unknown'}\``,
    `- 消息 id：\`${message.id}\``,
    `- 时间：${new Date(message.createdAt).toLocaleString('zh-CN')}`,
    `- 界面语言：${locale}`,
    `- 期望：<!-- 请补充你希望得到的结果，或哪里不对 -->`,
    '',
    '<!-- 提交前请确认没有粘贴 API Key、私密文件内容等敏感信息 -->',
  ].join('\n')

  const params = new URLSearchParams({ title, body, labels: 'feedback' })
  return `${ISSUE_URL}?${params.toString()}`
}

/**
 * 点赞 / 点踩。
 *
 * 两个动作都会打开 GitHub issue，区别只在标题与正文的语气；本地记住选择，
 * 再点一次同一侧就是取消（不会重复开页面）。
 */
export const MessageFeedback = ({
  message,
  question,
}: {
  message: AssistantMessage
  question?: string
}) => {
  const t = useTranslate()
  const [votes, setVotes] = useState<Record<string, Vote>>(readVotes)
  const vote = votes[message.id]

  const send = useCallback(
    (next: Vote) => {
      if (vote === next) {
        const cleared = Object.fromEntries(
          Object.entries(readVotes()).filter(([id]) => id !== message.id)
        )
        setVotes(cleared)
        try {
          localStorage.setItem(STORAGE_KEY, JSON.stringify(cleared))
        } catch {
          // 忽略
        }
        showToast(t('messageFeedbackCleared'))
        return
      }
      writeVote(message.id, next)
      setVotes(readVotes())
      const url = feedbackUrl({
        vote: next,
        message,
        question,
        locale: document.documentElement.lang || navigator.language,
      })
      window.open(url, '_blank', 'noopener,noreferrer')
      showToast(t('messageFeedbackThanks'))
    },
    [message, question, t, vote]
  )

  const tone = useMemo(() => (vote === 'up' ? 'primary' : 'tertiary'), [vote])

  return (
    <>
      <IconButton
        icon={<IconThumbUpOutline16 />}
        tooltip={t('messageFeedbackUp')}
        tooltipPlacement="bottom"
        tone={tone}
        className={vote === 'up' ? 'is-voted' : undefined}
        onClick={() => send('up')}
      />
      <IconButton
        icon={<IconThumbDownOutline16 />}
        tooltip={t('messageFeedbackDown')}
        tooltipPlacement="bottom"
        tone={vote === 'down' ? 'primary' : 'tertiary'}
        className={vote === 'down' ? 'is-voted' : undefined}
        onClick={() => send('down')}
      />
    </>
  )
}

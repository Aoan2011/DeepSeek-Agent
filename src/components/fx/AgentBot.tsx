import { lazy, Suspense, type ReactNode } from 'react'
import { useSettings } from '../../services/settings.js'
import { useTheme } from '../../app/theme.js'
import { useFx } from './useFx.js'
import styles from './fx.module.css'

const BotAvatar = lazy(() =>
  import('bot-avatars').then((module) => ({ default: module.BotAvatar }))
)

/**
 * 助手头像：一个会眨眼、会转身的小机器人。
 *
 * 状态跟着真实的生成状态走——生成中 hop，结束后 idle，不靠定时器自己演。
 * 造型、材质、帽子、眼镜都在设置里改：这些是 bot-avatars 的公开 props，
 * 换一套外观不需要改代码。
 */
export const AgentBot = ({
  state,
  size = 32,
  fallback = null,
  decorative = true,
}: {
  state: 'default' | 'working' | 'sleeping'
  size?: 32 | 64 | 96
  fallback?: ReactNode
  /** 旁边已经有「正在思考」之类文字时，头像对屏幕阅读器隐藏 */
  decorative?: boolean
}) => {
  const fx = useFx()
  const theme = useTheme()
  const look = useSettings((settings) => settings.bot)
  if (!fx.bot) {
    return <>{fallback}</>
  }
  return (
    <Suspense fallback={fallback}>
      <BotAvatar
        className={styles.bot}
        type={look.shape}
        state={state}
        size={size}
        shading={look.shading}
        color={look.color ?? undefined}
        hat={look.hat}
        glasses={look.glasses}
        speed={fx.speed}
        paused={fx.paused}
        theme={theme}
        aria-hidden={decorative || undefined}
      />
    </Suspense>
  )
}

/**
 * 设置里的预览：不跟随特效开关。
 *
 * 用户把「助手头像」关掉之后仍然要能挑选造型，否则关掉就再也调不回来了。
 */
export const AgentBotPreview = ({
  state = 'default',
  size = 96,
}: {
  state?: 'default' | 'working' | 'sleeping'
  size?: 32 | 64 | 96
}) => {
  const theme = useTheme()
  const look = useSettings((settings) => settings.bot)
  return (
    <Suspense fallback={null}>
      <BotAvatar
        className={styles.bot}
        type={look.shape}
        state={state}
        size={size}
        shading={look.shading}
        color={look.color ?? undefined}
        hat={look.hat}
        glasses={look.glasses}
        theme={theme}
        aria-hidden
      />
    </Suspense>
  )
}

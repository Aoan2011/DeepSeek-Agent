import { lazy, Suspense, type ReactNode } from 'react'
import type { OrbState } from 'thinking-orbs'
import { useTheme } from '../../app/theme.js'
import { useFx } from './useFx.js'
import styles from './fx.module.css'

const ThinkingOrb = lazy(() =>
  import('thinking-orbs').then((module) => ({ default: module.ThinkingOrb }))
)

/** 深色底用浅靛蓝，浅色底用更深的靛蓝：都落在 v3 的强调色上 */
const INK = { dark: '#9aa7ff', light: '#4655e8' } as const

/**
 * 点阵光球：替掉原来的静态灯泡图标与三点跳动。
 *
 * 尺寸只有两档是调过的（20 行内 / 64 头像位），这里按槽位就近取值，
 * 用 CSS 盒子微调到 16 或 40，不要靠 transform 放大——画布会糊。
 */
export const ThinkingOrbMark = ({
  state,
  size = 20,
  fallback = null,
}: {
  /** 由 orbState.ts 按当前动作决定 */
  state: OrbState
  size?: 20 | 64
  fallback?: ReactNode
}) => {
  const fx = useFx()
  const theme = useTheme()
  if (!fx.orbs) {
    return <>{fallback}</>
  }
  return (
    <Suspense fallback={fallback}>
      <ThinkingOrb
        className={styles.orb}
        size={size}
        state={state}
        theme={theme}
        color={INK[theme]}
        speed={fx.speed}
        paused={fx.paused}
        aria-hidden
      />
    </Suspense>
  )
}

import { lazy, Suspense, type ReactNode } from 'react'
import { useTheme } from '../../app/theme.js'
import { useBeamLook } from './beam.js'
import { useFx } from './useFx.js'
import styles from './fx.module.css'

const BorderBeam = lazy(() =>
  import('border-beam').then((module) => ({ default: module.BorderBeam }))
)

/**
 * 输入框边缘的生成中流光。
 *
 * 只在 v3、且光束开关打开时挂载：v2 没有这个包装，库不会被下载。
 * 默认主题是 pulse + colorful（设置里可换），pulse 系列不裁剪子元素，
 * 输入框原有的投影和内高光都能保留。
 */
export const ComposerBeam = ({
  active,
  radius = 24,
  children,
}: {
  /** 正在生成：光晕张开；空闲：只留很淡的一层，提示「这里能写字」 */
  active: boolean
  radius?: number
  children: ReactNode
}) => {
  const fx = useFx()
  const theme = useTheme()
  const look = useBeamLook()
  if (!fx.beam) {
    return <>{children}</>
  }
  return (
    <Suspense fallback={<div className={styles.beamFallback}>{children}</div>}>
      <BorderBeam
        size={look.size}
        colorVariant={look.colorVariant}
        theme={theme}
        active={active}
        borderRadius={radius}
        strength={active ? 0.9 : 0.32}
        brightness={active ? 1.35 : 1.1}
        glowSize={active ? 1.15 : 0.9}
        className={styles.beamWrap}
      >
        {children}
      </BorderBeam>
    </Suspense>
  )
}

import { lazy, Suspense } from 'react'
import { useTheme } from '../../app/theme.js'
import { useFx } from './useFx.js'
import styles from './fx.module.css'

const MetalText = lazy(() => import('metal-fx').then((module) => ({ default: module.MetalText })))

/**
 * 液态金属字：只给品牌名用。
 *
 * 一页上的金属共用一套材质（WebGL 上下文与预设都是共享的），所以这里固定
 * chromatic，不再暴露配色；字色跟着深浅色走，浅色底用深字，金属才不会浮起来。
 */
export const MetalWord = ({
  children,
  size = 18,
  weight = 600,
}: {
  children: string
  /** 字号，行高按 1.2 走 */
  size?: number
  weight?: number
}) => {
  const fx = useFx()
  const theme = useTheme()
  if (!fx.metal) {
    return <span className={styles.metalFallback}>{children}</span>
  }
  return (
    <Suspense fallback={<span className={styles.metalFallback}>{children}</span>}>
      <MetalText
        className={styles.metal}
        font={`${weight} ${size}px/1.2 var(--dsw-font-family)`}
        color={theme === 'dark' ? '#e7eaf2' : '#1b1f27'}
        theme={theme}
        strength={0.92}
        glowGain={0.55}
        innerShadow={{ offsetY: 1, blur: 0.5, alpha: 0.9 }}
      >
        {children}
      </MetalText>
    </Suspense>
  )
}

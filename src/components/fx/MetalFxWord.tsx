import { lazy, Suspense } from 'react'
import { useTheme } from '../../app/theme.js'
import { useFx } from './useFx.js'
import styles from './fx.module.css'

const MetalText = lazy(() => import('metal-fx').then((module) => ({ default: module.MetalText })))

/**
 * 字体族必须先解析成具体值：CSS 变量在 canvas 的 `ctx.font` 里非法，
 * 会退回默认衬线，和 DOM 字形对不上。
 */
const resolveFamily = (): string => {
  if (typeof document === 'undefined') {
    return 'system-ui, sans-serif'
  }
  const value = getComputedStyle(document.documentElement)
    .getPropertyValue('--dsw-font-family')
    .trim()
  return value || 'system-ui, sans-serif'
}

/**
 * metal-fx 的金属字，只给左上角品牌用。
 *
 * 欢迎页的品牌字仍用 CSS 金属渐变：那边的字号更大，画布遮罩的偏移更明显。
 */
export const MetalFxWord = ({
  children,
  size = 17,
  weight = 600,
}: {
  children: string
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
        className={styles.metalText}
        font={`${weight} ${size}px/1.2 ${resolveFamily()}`}
        color={theme === 'dark' ? '#e7eaf2' : '#1b1f27'}
        theme={theme}
        strength={0.92}
        glowGain={0.45}
        innerShadow={{ offsetY: 1, blur: 0.5, alpha: 0.9 }}
      >
        {children}
      </MetalText>
    </Suspense>
  )
}

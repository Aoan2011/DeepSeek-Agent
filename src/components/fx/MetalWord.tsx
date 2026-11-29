import clsx from 'clsx'
import { useTheme } from '../../app/theme.js'
import { useFx } from './useFx.js'
import styles from './fx.module.css'

/**
 * 品牌字的金属材质。
 *
 * 这里不再用 metal-fx 的 MetalText：它的文字遮罩画布会在字形下面留一份
 * 偏移的副本，浅色字在深底上看起来就是重影（放大到 4x 能清楚看到两份完全
 * 相同的字形，且与字号、字重、是否加载完字体都无关）。金属环（按钮、发送键）
 * 仍由 metal-fx 负责；文字改用 CSS 的金属渐变 + 缓慢扫光——没有画布、
 * 没有第二份字形，也不会随窗口缩放错位。
 */
export const MetalWord = ({
  children,
  size = 18,
  weight = 600,
}: {
  children: string
  /** 字号 */
  size?: number
  weight?: number
}) => {
  const fx = useFx()
  const theme = useTheme()
  if (!fx.metal) {
    return <span className={styles.metalFallback}>{children}</span>
  }
  return (
    <span
      className={clsx(styles.metalCss, theme === 'light' && styles.metalCssLight)}
      style={{ fontSize: size, fontWeight: weight }}
    >
      {children}
    </span>
  )
}

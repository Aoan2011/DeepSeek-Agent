import clsx from 'clsx'
import { useState, type ButtonHTMLAttributes } from 'react'
import { LiquidSurface } from '../fx/LiquidSurface.js'
import { useFx } from '../fx/useFx.js'
import styles from './Button.module.css'

/**
 * v3 下的按钮：主按钮外面裹一层液态表面。
 *
 * 液面只负责「底色 + 微微流动的边」，文字、焦点环、禁用态仍然是原生 button 的，
 * 所以可访问性不需要额外补。其余变体保持 CSS 实底——危险操作要的是清楚，不是好看。
 */
export const Button = ({
  variant = 'primary',
  size = 'l',
  block = false,
  className,
  ...props
}: {
  variant?: 'primary' | 'outlined' | 'danger' | 'dangerOutlined'
  size?: 'l' | 'm' | 's'
  block?: boolean
} & ButtonHTMLAttributes<HTMLButtonElement>) => {
  const fx = useFx()
  // 悬停时把液面收紧一点：像手指按在水面上
  const [hover, setHover] = useState(false)
  const liquid = fx.gooey && variant === 'primary' && !props.disabled
  const radius = size === 's' ? 14 : 999
  const button = (
    <button
      type="button"
      className={clsx(
        styles.button,
        styles[variant],
        styles[size],
        block && styles.block,
        liquid && styles.liquid,
        liquid && block && styles.liquidBlock,
        className
      )}
      {...props}
    />
  )
  if (!liquid) {
    return button
  }
  return (
    <LiquidSurface
      radius={radius}
      className={block ? styles.liquidBlockWrap : undefined}
      fill={
        hover ? 'var(--dsw-alias-button-primary-hover)' : 'var(--dsw-alias-button-primary-fill)'
      }
      shadow="0 10px 24px -12px var(--dsw-alias-button-primary-fill)"
    >
      <span
        className={clsx(styles.liquidHost, block && styles.liquidHostBlock)}
        onPointerEnter={() => setHover(true)}
        onPointerLeave={() => setHover(false)}
      >
        {button}
      </span>
    </LiquidSurface>
  )
}

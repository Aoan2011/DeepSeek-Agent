import clsx from 'clsx'
import { useState, type ButtonHTMLAttributes } from 'react'
import { LiquidSurface } from '../fx/LiquidSurface.js'
import { useFx } from '../fx/useFx.js'
import styles from './Button.module.css'

/** 四种变体在液面里的「底色 + 边缘」：液面负责外观，按钮只负责文字与焦点 */
const SKIN = {
  primary: {
    fill: 'var(--dsw-alias-button-primary-fill)',
    hover: 'var(--dsw-alias-button-primary-hover)',
    shadow:
      'inset 0 1px 0 rgba(255, 255, 255, 0.28), 0 10px 24px -12px var(--dsw-alias-button-primary-fill)',
  },
  outlined: {
    fill: 'var(--dsw-alias-bg-layer-2)',
    hover: 'var(--dsw-alias-interactive-bg-hover)',
    shadow:
      'inset 0 0 0 1px var(--dsw-alias-border-l3), inset 0 1px 0 rgba(255, 255, 255, 0.06)',
  },
  danger: {
    fill: 'var(--dsw-alias-state-error-primary)',
    hover: 'var(--dsw-alias-state-error-secondary)',
    shadow:
      'inset 0 1px 0 rgba(255, 255, 255, 0.24), 0 10px 24px -12px var(--dsw-alias-state-error-primary)',
  },
  dangerOutlined: {
    fill: 'var(--dsw-alias-bg-layer-2)',
    hover: 'var(--dsw-alias-interactive-bg-hover-danger)',
    shadow: 'inset 0 0 0 1px var(--dsw-alias-state-error-primary)',
  },
} as const

/**
 * 按钮：v3 下所有变体都裹一层液面。
 *
 * 液面只负责「底色 + 微微流动的边」，文字、焦点环、禁用态仍是原生 button 的，
 * 可访问性不用额外补。禁用时退回实底——液面是不透明的一层，
 * 会让禁用态看不出区别。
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
  // 悬停时换一层更亮的液面：像手指按在水面上
  const [hover, setHover] = useState(false)
  const liquid = fx.gooey && !props.disabled
  const radius = size === 's' ? 14 : 999
  const skin = SKIN[variant]
  const button = (
    <button
      type="button"
      className={clsx(
        styles.button,
        styles[variant],
        styles[size],
        block && styles.block,
        liquid && styles.liquid,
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
      active
      className={block ? styles.liquidBlockWrap : undefined}
      fill={hover ? skin.hover : skin.fill}
      shadow={skin.shadow}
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

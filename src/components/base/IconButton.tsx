import clsx from 'clsx'
import { useState, type ButtonHTMLAttributes, type ReactNode } from 'react'
import { LiquidSurface } from '../fx/LiquidSurface.js'
import { useFx } from '../fx/useFx.js'
import { Tooltip, type TooltipPlacement } from './Tooltip.js'
import styles from './IconButton.module.css'

/**
 * xs 为 28px（图标 16px）、m 为 34px、xl 为 44px（图标 20px）。
 * tooltip 同时作为无障碍名称；没有 tooltip 的按钮通过 aria-label 提供名称。
 *
 * v3 下图标按钮也走液面，但只在指针进入时才挂载：一屏几十个按钮同时跑
 * SVG 滤镜，WebKit 会明显掉帧，而图标按钮的液面本来就是交互反馈。
 */
export const IconButton = ({
  icon,
  size = 'xs',
  tone = 'tertiary',
  tooltip,
  tooltipPlacement,
  className,
  onPointerEnter,
  onPointerLeave,
  ...props
}: {
  icon: ReactNode
  size?: 'xs' | 'm' | 'xl'
  tone?: 'tertiary' | 'primary'
  tooltip?: string
  tooltipPlacement?: TooltipPlacement
} & Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'title'>) => {
  const fx = useFx()
  const [hover, setHover] = useState(false)
  const liquid = fx.gooey && hover && !props.disabled
  const button = (
    <button
      type="button"
      className={clsx(styles.button, styles[size], styles[tone], className)}
      aria-label={tooltip}
      {...props}
      onPointerEnter={(event) => {
        setHover(true)
        onPointerEnter?.(event)
      }}
      onPointerLeave={(event) => {
        setHover(false)
        onPointerLeave?.(event)
      }}
    >
      {icon}
    </button>
  )
  const content = liquid ? (
    <LiquidSurface
      radius={size === 'xs' ? 9 : 12}
      active
      fill={tone === 'primary' ? 'var(--dsw-alias-interactive-bg-active)' : 'var(--dsw-alias-interactive-bg-hover)'}
      shadow="inset 0 1px 0 rgba(255, 255, 255, 0.06)"
      waviness={0.8}
    >
      {button}
    </LiquidSurface>
  ) : (
    button
  )
  return tooltip ? (
    <Tooltip content={tooltip} placement={tooltipPlacement}>
      {content}
    </Tooltip>
  ) : (
    content
  )
}

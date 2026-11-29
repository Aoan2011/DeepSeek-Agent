import { useState, type ReactNode } from 'react'
import { LiquidSurface } from './LiquidSurface.js'
import { useFx } from './useFx.js'

/**
 * 给「不是用 Button 组件写的」按钮加一层液面。
 *
 * 只在外层加一个 inline/block 容器与悬停状态，按钮本身的类名、语义、快捷键都不变；
 * 液面只在指针进入时挂载——侧栏和设置里几十个导航按钮同时跑 SVG 滤镜会明显掉帧。
 */
export const LiquidButtonShell = ({
  children,
  radius = 10,
  fill = 'var(--dsw-alias-interactive-bg-hover)',
  className,
  fillWidth = true,
}: {
  children: ReactNode
  radius?: number
  fill?: string
  className?: string
  /** 行式按钮（侧栏、设置导航）占满整行；胶囊、开关这类按内容宽度 */
  fillWidth?: boolean
}) => {
  const fx = useFx()
  const [hover, setHover] = useState(false)
  if (!fx.gooey) {
    return <>{children}</>
  }
  return (
    <div
      className={className}
      onPointerEnter={() => setHover(true)}
      onPointerLeave={() => setHover(false)}
    >
      <LiquidSurface
        radius={radius}
        active={hover}
        fill={fill}
        shadow="inset 0 0 0 1px var(--dsw-alias-border-l1)"
        waviness={0.7}
        block={fillWidth}
      >
        {children}
      </LiquidSurface>
    </div>
  )
}

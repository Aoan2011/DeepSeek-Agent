import { Children, useEffect, useState, type CSSProperties, type ReactNode } from 'react'
import { useFx } from './useFx.js'

type LiquidModule = typeof import('liquid-gooey')

let cached: LiquidModule | null = null
let loading: Promise<LiquidModule> | null = null

/** 只加载一次：两个组件共用同一个模块实例，Liquid.Item 才能认得出自己的 Liquid */
const load = (): Promise<LiquidModule> => {
  if (cached) {
    return Promise.resolve(cached)
  }
  loading ??= import('liquid-gooey').then((module) => {
    cached = module
    return module
  })
  return loading
}

const useLiquidModule = (): LiquidModule | null => {
  const [module, setModule] = useState<LiquidModule | null>(cached)
  useEffect(() => {
    if (module) {
      return
    }
    let alive = true
    void load().then((loaded) => {
      if (alive) {
        setModule(loaded)
      }
    })
    return () => {
      alive = false
    }
  }, [module])
  return module
}

/**
 * 液态表面：把一颗按钮包进一层会缓慢起伏的液面里。
 *
 * 按钮自身必须是透明的（只留文字和图标），液面才是它的底色——这是
 * liquid-gooey 的硬约束：不透明子元素会把液面整个盖住。
 *
 * 静止时也保留一点 waviness：不悬停时边缘也不是几何圆角，而是微微流动的液体边。
 */
export const LiquidSurface = ({
  children,
  radius = 999,
  fill,
  shadow,
  className,
  active = true,
  waviness = 1.4,
  block = false,
}: {
  children: ReactNode
  /** 与按钮的圆角一致；液面跟着它走 */
  radius?: number
  /** 液面颜色，通常传当前主题的强调色或面板底色 */
  fill?: string
  shadow?: string
  className?: string
  /**
   * 是否显示液面。图标按钮这类密度高的控件只在悬停/聚焦时挂载：
   * 一屏几十个按钮同时跑 SVG 滤镜，WebKit 会明显掉帧。
   */
  active?: boolean
  /** 边缘的起伏幅度；0 是完全规整的圆角 */
  waviness?: number
  /** 占满整行。Liquid.Item 默认是 inline-block，直接包整行按钮会缩成内容宽度 */
  block?: boolean
}) => {
  const fx = useFx()
  const module = useLiquidModule()
  if (!fx.gooey || !module || !active) {
    return <>{children}</>
  }
  const { Liquid } = module
  return (
    <Liquid
      className={className}
      fill={fill ?? 'var(--v3-accent)'}
      shadow={shadow ?? '0 8px 20px -10px rgba(0, 0, 0, 0.5)'}
      blur={6}
      contrast={20}
      waviness={waviness}
      wavinessFreq={0.045}
      style={block ? { display: 'flex', width: '100%' } : { display: 'inline-flex' }}
    >
      <Liquid.Item
        radius={radius}
        style={block ? { display: 'block', width: '100%' } : undefined}
      >
        {children}
      </Liquid.Item>
    </Liquid>
  )
}

/**
 * 一排彼此贴近的按钮：液面在缝隙间连成一片，像同一摊水被挤开。
 *
 * 布局由 `style` 决定（flex / grid 都行）：液面量的是每个 Item 渲染后的矩形，
 * 所以只要它们在视觉上相邻，缝隙就会被液体桥接起来。
 */
export const LiquidRow = ({
  children,
  fill,
  className,
  radius = 14,
  style,
  blur = 6.5,
  shadow,
}: {
  children: ReactNode
  fill?: string
  className?: string
  radius?: number
  style?: CSSProperties
  /** 间隙越大、模糊越小，卡片越独立；模糊接近间隙时才会连成一片 */
  blur?: number
  /** 画在液面轮廓上的阴影/描边；同色背景下没有它，卡片会糊成一片 */
  shadow?: string
}) => {
  const fx = useFx()
  const module = useLiquidModule()
  const items = Children.toArray(children)
  if (!fx.gooey || !module) {
    return (
      <div className={className} style={style}>
        {items}
      </div>
    )
  }
  const { Liquid } = module
  return (
    <Liquid
      className={className}
      fill={fill ?? 'var(--v3-inset)'}
      shadow={shadow}
      blur={blur}
      contrast={24}
      waviness={1.1}
      wavinessFreq={0.04}
      style={{ display: 'flex', gap: 6, ...style }}
    >
      {items.map((child, index) => (
        <Liquid.Item key={index} radius={radius}>
          {child}
        </Liquid.Item>
      ))}
    </Liquid>
  )
}

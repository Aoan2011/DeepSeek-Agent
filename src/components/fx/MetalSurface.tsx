import { lazy, Suspense, useEffect, useRef, type ReactNode } from 'react'
import { useTheme } from '../../app/theme.js'
import { useFx } from './useFx.js'

const MetalFx = lazy(() => import('metal-fx').then((module) => ({ default: module.MetalFx })))

/**
 * 指针靠近时把金属环「吸」过去。
 *
 * metal-fx 的 bend 是一份页面级单例：指针进入元素边缘时产生凹陷，离开时回弹。
 * 默认值很克制（strength 0.74 / pullGain 0.49），这里给可点击的金属件加强一档，
 * 同时把 reach 放宽，鼠标还没碰到就能看到环被拉过去。
 */
const GRAVITY = {
  strength: 1.08,
  reach: 54,
  pullGain: 0.86,
  pressGain: 0.74,
  maxDisp: 13,
  blob: 16,
} as const

/** 只在指针停留期间生效，离开就恢复默认，避免影响页面上其它金属件 */
const useGravity = (enabled: boolean) => {
  const saved = useRef(false)
  useEffect(() => {
    if (!enabled) {
      return
    }
    let alive = true
    let api: typeof import('metal-fx') | null = null
    void import('metal-fx').then((module) => {
      if (!alive) {
        return
      }
      api = module
      saved.current = false
    })
    return () => {
      alive = false
      if (api && saved.current) {
        api.resetBendConfig()
      }
    }
  }, [enabled])

  return {
    enter: () => {
      void import('metal-fx').then((module) => {
        saved.current = true
        module.setBendConfig(GRAVITY)
      })
    },
    leave: () => {
      void import('metal-fx').then((module) => {
        if (saved.current) {
          module.resetBendConfig()
          saved.current = false
        }
      })
    },
  }
}

/**
 * 给任意一个元素套一层液态金属。
 *
 * metal-fx 只接受单个宿主元素，并按它的矩形实时绘制环与外晕；没有 WebGL2 时
 * 库会原样渲染子元素。`flat` 用于保留宿主自己的底色（比如玻璃按钮），
 * 否则库会把 background / border / shadow 全部剥掉。
 */
export const MetalSurface = ({
  children,
  variant = 'button',
  strength = 0.9,
  paused = false,
  radius,
  gravity = false,
  flat = false,
  className,
}: {
  children: ReactNode
  variant?: 'button' | 'circle'
  strength?: number
  paused?: boolean
  radius?: number
  /** 鼠标引力：靠近时环被拉向指针 */
  gravity?: boolean
  /** 保留宿主自己的填充与描边 */
  flat?: boolean
  className?: string
}) => {
  const fx = useFx()
  const theme = useTheme()
  const pull = useGravity(gravity && fx.metal)

  if (!fx.metal) {
    return <>{children}</>
  }
  return (
    <Suspense fallback={<>{children}</>}>
      <MetalFx
        className={className}
        variant={variant}
        preset="chromatic"
        theme={theme}
        strength={strength}
        innerShadow
        paused={paused}
        normalizeHostStyles={!flat}
        borderRadius={radius}
        onPointerEnter={gravity ? pull.enter : undefined}
        onPointerLeave={gravity ? pull.leave : undefined}
      >
        {children}
      </MetalFx>
    </Suspense>
  )
}

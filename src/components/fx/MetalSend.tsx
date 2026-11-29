import { lazy, Suspense, type ReactNode } from 'react'
import { useTheme } from '../../app/theme.js'
import { useFx } from './useFx.js'

const MetalFx = lazy(() => import('metal-fx').then((module) => ({ default: module.MetalFx })))

/**
 * 发送键外面的一层液态金属圆环。
 *
 * metal-fx 会接管子元素的底色（剥掉 background / border / shadow，自己画一层），
 * 所以按钮本身要保持透明，只留图标。没有 WebGL2 时库里会原样渲染子元素，
 * 不会白屏；关掉特效开关时则完全不挂载。
 */
export const MetalSend = ({
  children,
  paused,
  radius = 999,
}: {
  children: ReactNode
  paused: boolean
  radius?: number
}) => {
  const fx = useFx()
  const theme = useTheme()
  if (!fx.metal) {
    return <>{children}</>
  }
  return (
    <Suspense fallback={<>{children}</>}>
      <MetalFx
        variant="circle"
        preset="chromatic"
        theme={theme}
        strength={0.92}
        innerShadow
        paused={paused}
        borderRadius={radius}
      >
        {children}
      </MetalFx>
    </Suspense>
  )
}

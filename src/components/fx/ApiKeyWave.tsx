import { lazy, Suspense, type ReactNode } from 'react'
import { useFx } from './useFx.js'

const DistortionWave = lazy(() =>
  import('distortion-waves').then((module) => ({ default: module.DistortionWave }))
)

/**
 * 绑定 API Key 的波纹。
 *
 * `type="center"`：从按下的「确定」向外扩一圈，把输入框换成「已绑定」。
 * 两个视图都是不透明底，否则波纹会把背后的设置页一起卷进去；
 * 确定按钮放在 overlay 里，波纹经过时仍然可点。
 */
export const ApiKeyWave = ({
  revealed,
  children,
  revealedContent,
  overlay,
  radius = 14,
}: {
  revealed: boolean
  children: ReactNode
  revealedContent: ReactNode
  overlay?: ReactNode
  radius?: number
}) => {
  const fx = useFx()
  if (!fx.on) {
    return <>{revealed ? revealedContent : children}</>
  }
  return (
    <Suspense fallback={<>{revealed ? revealedContent : children}</>}>
      <DistortionWave
        type="center"
        revealed={revealed}
        palette="ocean"
        cornerRadius={radius}
        revealedContent={revealedContent}
        overlay={overlay}
        style={{ borderRadius: radius, overflow: 'hidden' }}
      >
        {children}
      </DistortionWave>
    </Suspense>
  )
}

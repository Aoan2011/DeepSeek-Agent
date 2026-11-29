import type { ReactNode } from 'react'
import { useFx } from './useFx.js'
import { MetalSurface } from './MetalSurface.js'
import styles from './fx.module.css'

/**
 * 发送键外面的一层液态金属圆环。
 *
 * 不在按钮本身上挂 metal-fx：那会把按钮的实底剥掉，只剩一圈环浮在输入框上。
 * 这里用一个比按钮大 6px 的透明圆做宿主，金属只画在它的边上；按钮居中压在上面，
 * 于是得到「蓝色圆钮 + 一圈金属」的层次。指针靠近时环会被吸过去（mouse gravity）。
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
  if (!fx.metal) {
    return <>{children}</>
  }
  return (
    <span className={styles.sendWrap}>
      <span className={styles.sendRingBox} aria-hidden>
        <MetalSurface
          className={styles.sendRing}
          variant="circle"
          strength={0.95}
          paused={paused}
          radius={radius}
          gravity
        >
          <span className={styles.sendRingHost} />
        </MetalSurface>
      </span>
      {children}
    </span>
  )
}

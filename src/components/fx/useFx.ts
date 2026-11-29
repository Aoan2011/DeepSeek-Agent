import { useMemo } from 'react'
import { useSettings } from '../../services/settings.js'

export type FxState = {
  /** 当前界面版本 */
  ui: 'v2' | 'v3'
  /** v3 且特效总开关打开、且没有开启「精简动效」 */
  on: boolean
  /** 生成中沿输入框边缘的流光 */
  beam: boolean
  /** 思考 / 搜索 / 执行时的点阵光球 */
  orbs: boolean
  /** 助手消息前的动画头像 */
  bot: boolean
  /** 按钮与分段控件的液态表面 */
  gooey: boolean
  /** 录音光晕与移动端声纹环 */
  voice: boolean
  /** 品牌字与标题的液态金属 */
  metal: boolean
  /** 精简动效：canvas / WebGL 一律停在静止帧（CSS 的 animation-duration 管不到它们） */
  paused: boolean
  /** 交给库的倍率：设置里的 2× 表示更慢，库的 speed 2 表示更快 */
  speed: number
}

/**
 * 读取 libraries.dev 组件的开关。
 *
 * 三层叠加：界面版本 → 特效总开关 → 逐项开关。精简动效不卸载组件，
 * 只把它们 pause 在静止帧上：层次还在，但不消耗每帧合成。
 */
export const useFx = (): FxState => {
  const uiVersion = useSettings((state) => state.uiVersion)
  const fx = useSettings((state) => state.fx)
  const reduced = useSettings((state) => state.motion === 'reduced')
  const animSpeed = useSettings((state) => state.animSpeed)
  return useMemo(() => {
    const on = uiVersion === 'v3' && fx.enabled && !reduced
    return {
      ui: uiVersion,
      on,
      beam: on && fx.beam,
      orbs: on && fx.orbs,
      bot: on && fx.bot,
      gooey: on && fx.gooey,
      voice: on && fx.voice,
      metal: on && fx.metal,
      paused: reduced,
      speed: 1 / animSpeed,
    }
  }, [uiVersion, fx, reduced, animSpeed])
}

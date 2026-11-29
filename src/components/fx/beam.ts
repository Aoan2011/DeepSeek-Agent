import { useMemo } from 'react'
import type { BorderBeamColorVariant, BorderBeamSize } from 'border-beam'
import { useSettings, type BeamPreset } from '../../services/settings.js'

export type BeamLook = {
  size: BorderBeamSize
  colorVariant: BorderBeamColorVariant
}

/** 预设名拆成 Family + 配色：前半段决定动不动，后半段决定颜色 */
const PRESETS: Record<BeamPreset, BeamLook> = {
  'pulse-colorful': { size: 'pulse-outside', colorVariant: 'colorful' },
  'pulse-mono': { size: 'pulse-outside', colorVariant: 'mono' },
  'pulse-ocean': { size: 'pulse-outside', colorVariant: 'ocean' },
  'orbit-colorful': { size: 'md', colorVariant: 'colorful' },
  'orbit-ocean': { size: 'md', colorVariant: 'ocean' },
  'orbit-forest': { size: 'md', colorVariant: 'forest' },
  'line-colorful': { size: 'line', colorVariant: 'colorful' },
  'line-ice': { size: 'line', colorVariant: 'ice' },
  'line-gold': { size: 'line', colorVariant: 'gold' },
}

export const beamLook = (preset: BeamPreset): BeamLook => PRESETS[preset]

/** 设置里选的光束主题，默认 pulse + colorful */
export const useBeamLook = (): BeamLook => {
  const preset = useSettings((state) => state.beamTheme)
  return useMemo(() => beamLook(preset), [preset])
}

/** 设置面板的选项：名称与一句话说明由调用方翻译 */
export const BEAM_PRESET_ORDER: BeamPreset[] = [
  'pulse-colorful',
  'pulse-mono',
  'pulse-ocean',
  'orbit-colorful',
  'orbit-ocean',
  'orbit-forest',
  'line-colorful',
  'line-ice',
  'line-gold',
]

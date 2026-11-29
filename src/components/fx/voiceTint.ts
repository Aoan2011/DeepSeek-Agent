import type { VoiceBeamColorVariant } from 'voice-glow'
import type { BeamPreset } from '../../services/settings.js'

/**
 * 语音光晕跟着输入框光束的配色走：同一屏上两处光不该是两套颜色。
 * pulse / orbit / line 只是运动方式不同，配色名是共享的一套。
 */
const COLORS: Record<BeamPreset, VoiceBeamColorVariant> = {
  'pulse-colorful': 'colorful',
  'pulse-mono': 'mono',
  'pulse-ocean': 'ocean',
  'orbit-colorful': 'colorful',
  'orbit-ocean': 'ocean',
  'orbit-forest': 'forest',
  'line-colorful': 'colorful',
  'line-ice': 'ice',
  'line-gold': 'gold',
}

export const beamVariant = (preset: BeamPreset): VoiceBeamColorVariant => COLORS[preset]

import { lazy, Suspense, useCallback, useRef, type ReactNode } from 'react'
import { useTheme } from '../../app/theme.js'
import { useSettings } from '../../services/settings.js'
import { beamVariant } from './voiceTint.js'
import { useFx } from './useFx.js'

const VoiceBeam = lazy(() => import('voice-glow').then((module) => ({ default: module.VoiceBeam })))

/** 低于这个 RMS 当作底噪，避免房间噪声让光晕一直抖 */
const NOISE_FLOOR = 0.006
/** 正常说话在 16kHz 单声道上的 RMS 大约 0.02-0.15，放大到 0-1 */
const GAIN = 7

/**
 * 把已有的 AnalyserNode 变成库要的 0-1 取值函数。
 *
 * 不重新申请麦克风、也不新增音频链路：语音输入已经在跑一条 analyser，
 * 这里只是每帧读一次时域数据算 RMS。用 getter 而不是 state，
 * 避免每秒 60 次 React 渲染。
 */
export const useVoiceLevel = (getAnalyser: () => AnalyserNode | null) => {
  const buffer = useRef<Float32Array<ArrayBuffer> | null>(null)
  return useCallback(() => {
    const analyser = getAnalyser()
    if (!analyser) {
      return 0
    }
    if (!buffer.current || buffer.current.length !== analyser.fftSize) {
      buffer.current = new Float32Array(analyser.fftSize)
    }
    const samples = buffer.current
    analyser.getFloatTimeDomainData(samples)
    let sum = 0
    for (let index = 0; index < samples.length; index += 1) {
      sum += samples[index] * samples[index]
    }
    const rms = Math.sqrt(sum / samples.length)
    return rms < NOISE_FLOOR ? 0 : Math.min(1, rms * GAIN)
  }, [getAnalyser])
}

/**
 * 桌面端录音：从输入框底部随声音升起的光晕。
 *
 * 转写阶段仍然保持 active：此时 analyser 已经停了，光回到待机呼吸，
 * 比「一下子全黑」更能说明还在处理。移动端不用这个——那边交给 VoiceRing。
 */
export const VoiceGlow = ({
  level,
  recording,
  transcribing,
  children,
}: {
  level: () => number
  recording: boolean
  transcribing: boolean
  children: ReactNode
}) => {
  const fx = useFx()
  const theme = useTheme()
  const preset = useSettings((state) => state.beamTheme)
  if (!fx.voice || (!recording && !transcribing)) {
    return <>{children}</>
  }
  return (
    <Suspense fallback={<>{children}</>}>
      <VoiceBeam
        type="default"
        theme={theme}
        colorVariant={beamVariant(preset)}
        level={level}
        active={recording || transcribing}
        paused={fx.paused}
        borderRadius={24}
        strength={0.85}
      >
        {children}
      </VoiceBeam>
    </Suspense>
  )
}

import { lazy, Suspense } from 'react'
import { useTheme } from '../../app/theme.js'
import { useTranslate } from '../../i18n/index.js'
import { useFx } from './useFx.js'
import styles from './fx.module.css'

const VoiceRing = lazy(() => import('voice-ring').then((module) => ({ default: module.VoiceRing })))

/**
 * 移动端录音面板：屏幕中央的一圈声纹，随音量张开。
 *
 * 替掉原来的柱状频谱——手机上没有宽度画 60 根柱子，一圈会呼吸的环更能说明
 * 「它在听」。转写阶段切到 processing，环收成一道转动的束。
 */
export const VoiceRingStage = ({
  level,
  transcribing,
}: {
  level: () => number
  transcribing: boolean
}) => {
  const t = useTranslate()
  const theme = useTheme()
  const fx = useFx()
  if (!fx.voice) {
    return null
  }
  return (
    <div className={styles.ringStage}>
      <Suspense fallback={null}>
        <VoiceRing
          type="ring"
          size={132}
          state={transcribing ? 'processing' : 'listening'}
          level={level}
          theme={theme}
          sensitivity={0.95}
          paused={fx.paused}
          aria-label={t('voiceInputTimer', { seconds: 0 })}
        />
      </Suspense>
      <span className={styles.ringHint} role="status">
        {transcribing ? t('voiceInputTranscribing') : t('voiceInputListening')}
      </span>
    </div>
  )
}

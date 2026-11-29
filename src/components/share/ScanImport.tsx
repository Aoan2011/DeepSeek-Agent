import { useCallback, useEffect, useRef, useState } from 'react'
import { useTranslate } from '../../i18n/index.js'
import { decodeShare, toSession } from '../../services/chat/share.js'
import { importSharedSession } from '../../services/chat/store.js'
import { Modal } from '../base/Modal.js'
import { Button } from '../base/Button.js'
import { showToast } from '../base/toastState.js'
import { useScanImport } from './scanImportState.js'
import styles from './ScanImport.module.css'

/** BarcodeDetector 还没进 TS 的标准库，这里只声明用到的部分 */
type DetectedBarcode = { rawValue: string }
type BarcodeDetectorLike = { detect: (source: CanvasImageSource) => Promise<DetectedBarcode[]> }
type BarcodeDetectorCtor = new (options?: { formats?: string[] }) => BarcodeDetectorLike

const detectorCtor = (): BarcodeDetectorCtor | null => {
  const ctor = (globalThis as unknown as { BarcodeDetector?: BarcodeDetectorCtor }).BarcodeDetector
  return typeof ctor === 'function' ? ctor : null
}

/** 从扫码结果里取出分享负载：可能是完整链接，也可能只有负载本身 */
const extractPayload = (raw: string): string | null => {
  const text = raw.trim()
  if (!text) {
    return null
  }
  const marker = '#/share/'
  const at = text.indexOf(marker)
  const body = at >= 0 ? text.slice(at + marker.length) : text
  try {
    return decodeURIComponent(body.replace(/[?#].*$/, ''))
  } catch {
    return body
  }
}

/**
 * 扫码导入。
 *
 * 分享二维码里放的是压缩后的对话负载，扫到之后走和分享链接完全相同的
 * `decodeShare → toSession → importSharedSession`，不新增一条数据通路。
 * 优先用浏览器自带的 BarcodeDetector（Chrome/Edge）；不支持的浏览器
 * 保留一个「粘贴链接」的入口，不至于完全不能用。
 *
 * 挂在应用层，开关在 scanImportState：侧栏（尤其手机版抽屉）卸载不会带走它。
 */
export const ScanImport = () => {
  const t = useTranslate()
  const open = useScanImport((state) => state.open)
  const onClose = useScanImport((state) => state.close)
  const videoRef = useRef<HTMLVideoElement>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const timerRef = useRef<number | null>(null)
  const [status, setStatus] = useState<'idle' | 'starting' | 'scanning' | 'imported'>('idle')
  const [error, setError] = useState<string | null>(null)
  const [manual, setManual] = useState('')

  const stop = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current)
      timerRef.current = null
    }
    streamRef.current?.getTracks().forEach((track) => track.stop())
    streamRef.current = null
    if (videoRef.current) {
      videoRef.current.srcObject = null
    }
  }, [])

  const finish = useCallback(
    async (raw: string) => {
      const payload = extractPayload(raw)
      const preview = payload ? decodeShare(payload) : null
      if (!preview) {
        setError(t('scanImportInvalid'))
        setStatus('scanning')
        return
      }
      setStatus('imported')
      stop()
      try {
        await importSharedSession(toSession(preview))
        showToast(t('scanImportDone'))
        onClose()
      } catch {
        setError(t('scanImportFailed'))
      }
    },
    [onClose, stop, t]
  )

  // 打开时申请摄像头并开始轮询识别；关闭时释放设备
  useEffect(() => {
    if (!open) {
      stop()
      setStatus('idle')
      setError(null)
      setManual('')
      return
    }
    let cancelled = false
    const start = async () => {
      const Ctor = detectorCtor()
      if (!Ctor) {
        setError(t('scanImportUnsupported'))
        return
      }
      // 手机上多半是通过 http://192.168.x.x 打开的：非安全上下文里根本没有 mediaDevices，
      // 这时提示去授权摄像头只会让人白找一圈
      if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
        setError(t('scanImportInsecure'))
        return
      }
      setStatus('starting')
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'environment', width: { ideal: 1280 } },
          audio: false,
        })
        if (cancelled) {
          stream.getTracks().forEach((track) => track.stop())
          return
        }
        streamRef.current = stream
        if (videoRef.current) {
          videoRef.current.srcObject = stream
          await videoRef.current.play().catch(() => undefined)
        }
        const detector = new Ctor({ formats: ['qr_code'] })
        setStatus('scanning')
        const tick = async () => {
          if (cancelled || !videoRef.current) {
            return
          }
          try {
            const found = await detector.detect(videoRef.current)
            const raw = found[0]?.rawValue
            if (raw) {
              await finish(raw)
              return
            }
          } catch {
            // 某一帧解码失败很常见，下一帧继续
          }
          if (!cancelled) {
            timerRef.current = window.setTimeout(tick, 320)
          }
        }
        void tick()
      } catch {
        if (!cancelled) {
          setStatus('idle')
          setError(t('scanImportDenied'))
        }
      }
    }
    void start()
    return () => {
      cancelled = true
      stop()
    }
  }, [open, finish, stop, t])

  if (!open) {
    return null
  }

  // 摄像头不可用（不支持识别 / 拒绝授权）时不要再摆一个黑框，直接给可用的入口
  const showStage = status === 'starting' || status === 'scanning'

  return (
    <Modal title={t('scanImportTitle')} closable onClose={onClose}>
      <div className={styles.body}>
        {showStage ? (
        <div className={styles.stage}>
          <video ref={videoRef} className={styles.video} muted playsInline aria-label={t('scanImportTitle')} />
          <div className={styles.frame} aria-hidden>
            <span className={styles.corner} />
            <span className={styles.corner} />
            <span className={styles.corner} />
            <span className={styles.corner} />
          </div>
          {status === 'starting' ? <div className={styles.overlay}>{t('scanImportStarting')}</div> : null}
          {status === 'scanning' ? <div className={styles.scanLine} aria-hidden /> : null}
        </div>
        ) : null}
        <p className={styles.hint}>{error ?? t('scanImportHint')}</p>
        <div className={styles.manual}>
          <input
            value={manual}
            placeholder={t('scanImportPaste')}
            spellCheck={false}
            onChange={(event) => setManual(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter' && manual.trim()) {
                void finish(manual)
              }
            }}
          />
          <Button
            variant="outlined"
            size="s"
            disabled={!manual.trim()}
            onClick={() => void finish(manual)}
          >
            {t('scanImportOpen')}
          </Button>
        </div>
        <p className={styles.privacy}>{t('scanImportPrivacy')}</p>
      </div>
    </Modal>
  )
}

import { useRef, useState } from 'react'
import { useTranslate } from '../../i18n/index.js'
import { setAvatar, useSettings } from '../../services/settings.js'
import { Button } from '../base/Button.js'
import { IconCameraOutline16 } from '../base/icons.js'
import styles from './Settings.module.css'

/** 头像统一裁成 256×256 的 JPEG：再大对聊天界面没有意义，还会顶爆 localStorage */
const AVATAR_SIZE = 256
const MAX_SOURCE = 8 * 1024 * 1024

const compress = (file: File): Promise<string> =>
  new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file)
    const image = new Image()
    image.onload = () => {
      try {
        const scale = Math.max(AVATAR_SIZE / image.width, AVATAR_SIZE / image.height)
        const width = Math.round(image.width * scale)
        const height = Math.round(image.height * scale)
        const canvas = document.createElement('canvas')
        canvas.width = AVATAR_SIZE
        canvas.height = AVATAR_SIZE
        const context = canvas.getContext('2d')
        if (!context) {
          reject(new Error('canvas unavailable'))
          return
        }
        // 短边裁切：保证脸在中间，而不是被拉伸
        context.drawImage(
          image,
          (AVATAR_SIZE - width) / 2,
          (AVATAR_SIZE - height) / 2,
          width,
          height
        )
        resolve(canvas.toDataURL('image/jpeg', 0.9))
      } catch (error) {
        reject(error instanceof Error ? error : new Error(String(error)))
      } finally {
        URL.revokeObjectURL(url)
      }
    }
    image.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new Error('decode failed'))
    }
    image.src = url
  })

/** 个人头像：上传后压缩成 256px 的 data URL，聊天里的用户消息会带上它 */
export const ProfileSetting = () => {
  const t = useTranslate()
  const avatar = useSettings((state) => state.avatar)
  const inputRef = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const onFile = async (file: File) => {
    if (file.size > MAX_SOURCE) {
      setError(t('profileAvatarTooLarge'))
      return
    }
    setBusy(true)
    setError('')
    try {
      setAvatar(await compress(file))
    } catch {
      setError(t('profileAvatarFailed'))
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className={styles.cell}>
      <div className={styles.profile}>
        <div className={styles.avatarPreview} data-empty={!avatar}>
          {avatar ? (
            <img src={avatar} alt="" width={56} height={56} />
          ) : (
            <IconCameraOutline16 />
          )}
        </div>
        <div className={styles.profileText}>
          <div className={styles.profileTitle}>{t('profileAvatar')}</div>
          <div className={styles.profileHint}>
            {error || t('profileAvatarHint')}
          </div>
        </div>
        <div className={styles.profileActions}>
          <Button
            variant="outlined"
            size="s"
            disabled={busy}
            onClick={() => inputRef.current?.click()}
          >
            {busy ? t('profileAvatarUploading') : avatar ? t('profileAvatarReplace') : t('profileAvatarUpload')}
          </Button>
          {avatar ? (
            <Button variant="outlined" size="s" onClick={() => setAvatar(null)}>
              {t('profileAvatarRemove')}
            </Button>
          ) : null}
        </div>
        <input
          ref={inputRef}
          type="file"
          accept="image/png,image/jpeg,image/webp,image/gif"
          hidden
          onChange={(event) => {
            const file = event.target.files?.[0]
            if (file) {
              void onFile(file)
            }
            event.target.value = ''
          }}
        />
      </div>
    </div>
  )
}

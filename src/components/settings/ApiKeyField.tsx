import { useEffect, useRef, useState } from 'react'
import { IconEditOutline16 } from '../base/icons.js'
import { useSettings } from '../../services/settings.js'
import { useIsMobile } from '../../app/viewport.js'
import { IconButton } from '../base/IconButton.js'
import { ApiKeyWave } from '../fx/ApiKeyWave.js'
import { useApiKeyForm } from './useApiKeyForm.js'
import { useTranslate } from '../../i18n/index.js'
import styles from './Settings.module.css'

/** API Key 的编辑状态：输入框与移动端底部的「确定」按钮共用 */
export const useApiKeyEditor = () => {
  const apiKey = useSettings((state) => state.apiKey)
  const [editing, setEditing] = useState(false)
  const form = useApiKeyForm(() => setEditing(false))
  return { apiKey, editing, setEditing, form, showInput: !apiKey || editing }
}

type ApiKeyEditor = ReturnType<typeof useApiKeyEditor>

/** API Key：保存后只显示掩码，点编辑按钮才能重新输入 */
export const ApiKeyField = ({ editor }: { editor: ApiKeyEditor }) => {
  const t = useTranslate()
  const isMobile = useIsMobile()
  const { apiKey, editing, setEditing, form, showInput } = editor

  const bound = Boolean(apiKey) && !editing

  /*
   * 波纹只在「刚刚绑定成功」的那一下出现：
   * 常驻会把输入框/编辑按钮压在画布下面，交互变得不可靠；作为一次成功动画则刚刚好。
   */
  const [celebrate, setCelebrate] = useState(false)
  const [reveal, setReveal] = useState(false)
  const wasBound = useRef(bound)
  useEffect(() => {
    if (bound && !wasBound.current) {
      setCelebrate(true)
      setReveal(false)
      const frame = requestAnimationFrame(() => setReveal(true))
      const timer = window.setTimeout(() => setCelebrate(false), 1200)
      wasBound.current = bound
      return () => {
        cancelAnimationFrame(frame)
        window.clearTimeout(timer)
      }
    }
    wasBound.current = bound
    return undefined
  }, [bound])

  const savedRow = (
    <div className={styles.apiKeySaved}>
      <span className={styles.apiKeyMask}>{'*'.repeat(apiKey?.length ?? 0)}</span>
      <span className={styles.keyBoundHint}>{t('apiKeyBoundHint')}</span>
      <IconButton
        tone="primary"
        icon={<IconEditOutline16 />}
        tooltip={t('apiKeyEdit')}
        onClick={() => setEditing(true)}
      />
    </div>
  )

  const formRow = (
    <div className={styles.apiKeyInput}>
      <input
        type="password"
        placeholder={t('apiKeyPlaceholder')}
        autoComplete="off"
        spellCheck={false}
        // 移动端打开设置时不弹键盘，点编辑后才聚焦
        autoFocus={!isMobile || editing}
        value={form.value}
        onChange={(event) => form.setValue(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === 'Enter' && !event.nativeEvent.isComposing) {
            void form.submit()
          }
        }}
        onBlur={() => {
          // 修改时没输入就离开，回到已保存的状态
          if (apiKey && !form.value.trim()) {
            setEditing(false)
          }
        }}
      />
      {!isMobile && form.value.trim() ? (
        <>
          <span className={styles.divider} />
          <button
            type="button"
            className={styles.confirm}
            disabled={form.verifying}
            // 保持输入框焦点
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => void form.submit()}
          >
            {form.verifying ? t('apiKeyVerifying') : t('confirm')}
          </button>
        </>
      ) : null}
    </div>
  )

  return (
    <div className={styles.cell}>
      <div className={styles.apiKey}>
        <div className={styles.label}>{t('apiKeyStart')}</div>
        <div className={styles.keyStage}>
          {celebrate ? (
            <ApiKeyWave revealed={reveal} revealedContent={savedRow}>
              {formRow}
            </ApiKeyWave>
          ) : bound ? (
            savedRow
          ) : (
            formRow
          )}
        </div>
        {showInput && form.error ? <div className={styles.error}>{form.error}</div> : null}
      </div>
    </div>
  )
}

/** 移动端：输入 API Key 时在选项下方显示整行「确定」 */
export const ApiKeyConfirm = ({ editor: { showInput, form } }: { editor: ApiKeyEditor }) => {
  const t = useTranslate()
  return showInput && form.value.trim() ? (
    <button
      type="button"
      className={styles.mobileConfirm}
      disabled={form.verifying}
      onMouseDown={(event) => event.preventDefault()}
      onClick={() => void form.submit()}
    >
      {form.verifying ? t('apiKeyVerifying') : t('confirm')}
    </button>
  ) : null
}

import { useState } from 'react'
import { useTranslate } from '../../i18n/index.js'
import {
  addMemory,
  removeMemory,
  updateMemory,
  useMemory,
} from '../../services/memory/store.js'
import { Button } from '../base/Button.js'
import { IconButton } from '../base/IconButton.js'
import { IconEditOutline16, IconTrashOutline16 } from '../base/icons.js'
import styles from './Settings.module.css'

/**
 * 记忆：模型可以随时读写，用户也能在这里核对与纠正。
 *
 * 没有「启用」开关——记忆本身是数据，不是特效；不想要哪条就删掉。
 */
export const MemorySetting = () => {
  const t = useTranslate()
  const entries = useMemory((state) => state.entries)
  const [draft, setDraft] = useState('')
  const [editing, setEditing] = useState<string | null>(null)
  const [editText, setEditText] = useState('')

  const submit = () => {
    if (addMemory(draft)) {
      setDraft('')
    }
  }

  return (
    <div className={styles.memory}>
      <div className={styles.memoryHint}>{t('memoryHint')}</div>

      <div className={styles.memoryForm}>
        <textarea
          value={draft}
          rows={2}
          maxLength={500}
          placeholder={t('memoryPlaceholder')}
          onChange={(event) => setDraft(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) {
              event.preventDefault()
              submit()
            }
          }}
        />
        <Button size="s" disabled={!draft.trim()} onClick={submit}>
          {t('memoryAdd')}
        </Button>
      </div>

      {entries.length === 0 ? (
        <div className={styles.memoryEmpty}>{t('memoryEmpty')}</div>
      ) : (
        <div className={styles.memoryList}>
          {entries.map((entry) => (
            <div key={entry.id} className={styles.memoryItem}>
              {editing === entry.id ? (
                <div className={styles.memoryEdit}>
                  <textarea
                    value={editText}
                    rows={2}
                    maxLength={500}
                    autoFocus
                    onChange={(event) => setEditText(event.target.value)}
                  />
                  <div className={styles.memoryEditActions}>
                    <Button size="s" variant="outlined" onClick={() => setEditing(null)}>
                      {t('cancel')}
                    </Button>
                    <Button
                      size="s"
                      onClick={() => {
                        if (updateMemory(entry.id, editText)) {
                          setEditing(null)
                        }
                      }}
                    >
                      {t('save')}
                    </Button>
                  </div>
                </div>
              ) : (
                <>
                  <div className={styles.memoryBody}>
                    <div className={styles.memoryText}>{entry.text}</div>
                    <div className={styles.memoryMeta}>
                      {new Date(entry.updatedAt).toLocaleString()}
                    </div>
                  </div>
                  <div className={styles.memoryActions}>
                    <IconButton
                      icon={<IconEditOutline16 />}
                      tooltip={t('edit')}
                      onClick={() => {
                        setEditing(entry.id)
                        setEditText(entry.text)
                      }}
                    />
                    <IconButton
                      icon={<IconTrashOutline16 />}
                      tooltip={t('delete')}
                      onClick={() => removeMemory(entry.id)}
                    />
                  </div>
                </>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

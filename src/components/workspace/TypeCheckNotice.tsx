import { useTranslate } from '../../i18n/index.js'
import { useTypeCheck } from '../../services/workspace/typecheckState.js'
import { useWorkspace } from '../../services/workspace/store.js'
import styles from './WorkspacePanel.module.css'

/**
 * 文件夹上传后的类型检查结果。
 *
 * 检查在后台跑，面板先出来；结果只保留前 200 条，列表里展示前 20 条，
 * 避免一个类型错误很多的仓库把侧栏撑爆。
 */
export const TypeCheckNotice = () => {
  const t = useTranslate()
  const activeId = useWorkspace((state) => state.activeId)
  const workspaceId = useTypeCheck((state) => state.workspaceId)
  const status = useTypeCheck((state) => state.status)
  const result = useTypeCheck((state) => state.result)
  const error = useTypeCheck((state) => state.error)

  if (!activeId || workspaceId !== activeId || status === 'idle') {
    return null
  }

  if (status === 'running') {
    return (
      <div className={styles.typecheck} data-state="running">
        <span className={styles.typecheckDot} />
        <span>{t('workspaceTypeChecking')}</span>
      </div>
    )
  }

  if (error) {
    return (
      <div className={styles.typecheck} data-state="failed">
        {t('workspaceTypeCheckFailed', { message: error })}
      </div>
    )
  }

  if (!result || result.total === 0) {
    return null
  }

  if (result.errors.length === 0) {
    return (
      <div className={styles.typecheck} data-state="passed">
        <span className={styles.typecheckDot} />
        <span>{t('workspaceTypeCheckPassed', { count: result.checked })}</span>
        {result.skipped > 0 ? (
          <span className={styles.typecheckMeta}>
            {t('workspaceTypeCheckSkipped', { count: result.skipped })}
          </span>
        ) : null}
      </div>
    )
  }

  const visible = result.errors.slice(0, 20)
  return (
    <details className={styles.typecheck} data-state="failed">
      <summary className={styles.typecheckHead}>
        <span className={styles.typecheckDot} />
        {t('workspaceTypeCheckErrors', { count: result.errors.length })}
      </summary>
      <ul className={styles.typecheckList}>
        {visible.map((item) => (
          <li key={`${item.path}:${item.line}:${item.column}:${item.code}`}>
            <span className={styles.typecheckPath}>
              {item.path}:{item.line}:{item.column}
            </span>
            <span className={styles.typecheckMessage}>{item.message}</span>
          </li>
        ))}
      </ul>
      {result.errors.length > visible.length ? (
        <div className={styles.typecheckMeta}>
          {t('workspaceTypeCheckMore', { count: result.errors.length - visible.length })}
        </div>
      ) : null}
      {result.skipped > 0 ? (
        <div className={styles.typecheckMeta}>
          {t('workspaceTypeCheckSkipped', { count: result.skipped })}
        </div>
      ) : null}
    </details>
  )
}

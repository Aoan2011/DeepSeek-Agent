import clsx from 'clsx'
import { useTranslate } from '../../i18n/index.js'
import {
  connectLan,
  disconnectLan,
  setLanAuto,
  setLanName,
  setLanToken,
  setLanUrl,
  useLan,
} from '../../services/sync/lan.js'
import { Button } from '../base/Button.js'
import { SettingCell, ToggleCell } from './SettingCell.js'
import styles from './Settings.module.css'

const STATUS_KEY = {
  off: 'settingsSyncOff',
  connecting: 'settingsSyncConnecting',
  connected: 'settingsSyncConnected',
  error: 'settingsSyncFailed',
} as const

/**
 * 同一网络内的对话同步。
 *
 * 这里只做连接与状态；合并规则写在下方的说明里——两台设备各自保留完整历史，
 * 冲突时按「已完成的回答优先、正文更长优先」取一份，删除用墓碑传播。
 */
export const SyncSetting = () => {
  const t = useTranslate()
  const status = useLan((state) => state.status)
  const url = useLan((state) => state.url)
  const token = useLan((state) => state.token)
  const name = useLan((state) => state.name)
  const auto = useLan((state) => state.auto)
  const peers = useLan((state) => state.peers)
  const error = useLan((state) => state.error)
  const version = useLan((state) => state.version)
  const lastSync = useLan((state) => state.lastSync)
  const pulled = useLan((state) => state.pulled)
  const pushed = useLan((state) => state.pushed)
  const skipped = useLan((state) => state.skipped)
  const connected = status === 'connected'

  return (
    <>
      <div className={styles.cell}>
        <div className={styles.label}>
          {t('settingsSyncTitle')}
          <span
            className={clsx(styles.syncDot, connected && styles.syncDotLive)}
            data-status={status}
          />
        </div>
        <div className={styles.description}>
          {status === 'error' && error ? error : t(STATUS_KEY[status])}
        </div>
        <div className={styles.syncGrid}>
          <label className={styles.syncField}>
            <span>{t('settingsSyncUrl')}</span>
            <input
              className={styles.syncInput}
              value={url}
              spellCheck={false}
              placeholder="ws://192.168.1.10:8765"
              onChange={(event) => setLanUrl(event.target.value)}
              disabled={connected}
            />
          </label>
          <label className={styles.syncField}>
            <span>{t('settingsSyncToken')}</span>
            <input
              className={styles.syncInput}
              value={token}
              spellCheck={false}
              type="password"
              autoComplete="off"
              placeholder={t('settingsSyncTokenPlaceholder')}
              onChange={(event) => setLanToken(event.target.value)}
              disabled={connected}
            />
          </label>
          <label className={styles.syncField}>
            <span>{t('settingsSyncName')}</span>
            <input
              className={styles.syncInput}
              value={name}
              onChange={(event) => setLanName(event.target.value)}
              disabled={connected}
            />
          </label>
        </div>
        <div className={styles.syncActions}>
          {connected ? (
            <Button variant="outlined" size="m" onClick={disconnectLan}>
              {t('settingsSyncDisconnect')}
            </Button>
          ) : (
            <Button
              variant="primary"
              size="m"
              disabled={status === 'connecting'}
              onClick={() => void connectLan()}
            >
              {status === 'connecting' ? t('settingsSyncConnecting') : t('settingsSyncConnect')}
            </Button>
          )}
          <span className={styles.syncMeta}>
            {connected
              ? t('settingsSyncStats', { pulled, pushed, version })
              : t('settingsSyncLastSync', {
                  time: lastSync ? new Date(lastSync).toLocaleTimeString() : '—',
                })}
          </span>
        </div>
        {skipped > 0 ? (
          <div className={styles.description}>{t('settingsSyncSkipped', { count: skipped })}</div>
        ) : null}
        {connected && peers.length > 0 ? (
          <div className={styles.syncPeers}>
            {peers.map((peer) => (
              <span key={peer.id} className={styles.syncPeer}>
                {peer.name}
              </span>
            ))}
          </div>
        ) : null}
        <div className={styles.syncHint}>{t('settingsSyncMergeHint')}</div>
      </div>
      <ToggleCell
        label={t('settingsSyncAuto')}
        description={t('settingsSyncAutoHint')}
        checked={auto}
        onChange={setLanAuto}
      />
      <SettingCell
        label={t('settingsSyncDesktopTitle')}
        description={t('settingsSyncDesktopHint')}
        status={null}
        action={<code className={styles.syncCommand}>agentdesk --lan --serve-web dist</code>}
      />
    </>
  )
}

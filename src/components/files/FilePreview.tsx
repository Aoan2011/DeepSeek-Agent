import { useEffect, useMemo, useRef, useState } from 'react'
import { useTheme } from '../../app/theme.js'
import { useTranslate } from '../../i18n/index.js'
import { formatSize } from '../../services/attachments.js'
import { loadFile } from '../../services/chat/db.js'
import { Modal } from '../base/Modal.js'
import { Button } from '../base/Button.js'
import { closeFilePreview, useFilePreview } from './filePreviewState.js'
import styles from './FilePreview.module.css'

/** 超过这个大小就不在页面里渲染了：Monaco 处理几 MB 纯文本会明显卡顿 */
const MAX_PREVIEW_BYTES = 2 * 1024 * 1024

/** 可以进 Monaco 的扩展名；其余按二进制处理，只给下载 */
const CODE_LANGUAGES: Record<string, string> = {
  js: 'javascript',
  jsx: 'javascript',
  mjs: 'javascript',
  cjs: 'javascript',
  ts: 'typescript',
  tsx: 'typescript',
  json: 'json',
  jsonc: 'json',
  css: 'css',
  scss: 'scss',
  less: 'less',
  html: 'html',
  htm: 'html',
  vue: 'html',
  svelte: 'html',
  md: 'markdown',
  markdown: 'markdown',
  mdx: 'markdown',
  py: 'python',
  rb: 'ruby',
  go: 'go',
  rs: 'rust',
  java: 'java',
  kt: 'kotlin',
  swift: 'swift',
  c: 'c',
  h: 'c',
  cpp: 'cpp',
  cc: 'cpp',
  cxx: 'cpp',
  hpp: 'cpp',
  cs: 'csharp',
  php: 'php',
  sh: 'shell',
  bash: 'shell',
  zsh: 'shell',
  ps1: 'powershell',
  bat: 'bat',
  yml: 'yaml',
  yaml: 'yaml',
  toml: 'ini',
  ini: 'ini',
  conf: 'ini',
  env: 'ini',
  sql: 'sql',
  xml: 'xml',
  svg: 'xml',
  txt: 'plaintext',
  log: 'plaintext',
  csv: 'plaintext',
  tsv: 'plaintext',
  gitignore: 'plaintext',
  dockerfile: 'dockerfile',
  tex: 'latex',
  lua: 'lua',
  r: 'r',
  dart: 'dart',
  scala: 'scala',
  graphql: 'graphql',
  prisma: 'prisma',
}

const extensionOf = (name: string) => {
  const dot = name.lastIndexOf('.')
  return dot > 0 ? name.slice(dot + 1).toLowerCase() : name.toLowerCase()
}

/** 纯文本判定：扩展名白名单 + 少数没有扩展名的常见文件 */
const languageOf = (name: string): string | null => {
  const ext = extensionOf(name)
  if (Object.hasOwn(CODE_LANGUAGES, ext)) {
    return CODE_LANGUAGES[ext]
  }
  const lower = name.toLowerCase()
  if (lower === 'dockerfile' || lower.startsWith('dockerfile.')) {
    return 'dockerfile'
  }
  if (lower === 'makefile') {
    return 'makefile'
  }
  if (lower === '.gitignore' || lower === '.npmrc' || lower === '.env') {
    return 'plaintext'
  }
  return null
}

/**
 * 文件预览。
 *
 * 代码与纯文本用 Monaco 只读打开——和右下角工作区是同一个编辑器实例配置，
 * 主题、字体、行高完全一致，不额外背一套高亮库。图片继续走原来的缩略图，
 * 二进制文件只给下载。Monaco 是动态引入的：不打开预览就不会下载。
 */
export const FilePreview = () => {
  const t = useTranslate()
  const theme = useTheme()
  const target = useFilePreview((state) => state.target)
  const [text, setText] = useState<string | null>(null)
  const [blob, setBlob] = useState<Blob | null>(null)
  const [error, setError] = useState<string | null>(null)
  const holderRef = useRef<HTMLDivElement>(null)

  const language = useMemo(() => (target ? languageOf(target.name) : null), [target])

  // 读原件：只读一次，关闭时释放
  useEffect(() => {
    if (!target) {
      setText(null)
      setBlob(null)
      setError(null)
      return
    }
    let active = true
    setText(null)
    setError(null)
    const load = async () => {
      if (target.size > MAX_PREVIEW_BYTES) {
        setError(t('previewTooLarge', { size: formatSize(target.size) }))
        return
      }
      if (!language) {
        setError(t('previewUnsupported'))
        return
      }
      const source = target.file ?? (target.id ? await loadFile(target.id) : undefined)
      if (!source) {
        setError(t('previewMissing'))
        return
      }
      if (!active) {
        return
      }
      setBlob(source)
      try {
        const value = await source.text()
        if (active) {
          setText(value)
        }
      } catch {
        if (active) {
          setError(t('previewUnsupported'))
        }
      }
    }
    void load()
    return () => {
      active = false
    }
  }, [target, language, t])

  // Monaco 挂载：动态加载，避免把编辑器打进首屏
  useEffect(() => {
    if (text === null || !language || !holderRef.current) {
      return
    }
    let disposed = false
    let editor: { dispose: () => void } | null = null
    void import('../../services/workspace/monaco.js').then(({ monaco, ensureThemes }) => {
      if (disposed || !holderRef.current) {
        return
      }
      ensureThemes()
      editor = monaco.editor.create(holderRef.current, {
        value: text,
        language,
        readOnly: true,
        domReadOnly: true,
        theme: theme === 'dark' ? 'ds-dark' : 'ds-light',
        automaticLayout: true,
        minimap: { enabled: false },
        scrollBeyondLastLine: false,
        fontSize: 13,
        lineHeight: 21,
        renderLineHighlight: 'none',
        padding: { top: 12, bottom: 12 },
        wordWrap: 'off',
        contextmenu: false,
      })
    })
    return () => {
      disposed = true
      editor?.dispose()
    }
  }, [text, language, theme])

  if (!target) {
    return null
  }

  const download = () => {
    if (!blob) {
      return
    }
    const url = URL.createObjectURL(blob)
    const anchor = document.createElement('a')
    anchor.href = url
    anchor.download = target.name
    anchor.click()
    window.setTimeout(() => URL.revokeObjectURL(url), 4000)
  }

  return (
    <Modal
      title={target.name}
      closable
      className={styles.dialog}
      mainClassName={styles.main}
      onClose={closeFilePreview}
      footer={
        <>
          <span className={styles.meta}>
            {formatSize(target.size)}
            {language ? ` · ${language}` : ''}
          </span>
          <Button variant="outlined" size="s" disabled={!blob} onClick={download}>
            {t('previewDownload')}
          </Button>
        </>
      }
    >
      {error ? (
        <div className={styles.message} role="status">
          {error}
        </div>
      ) : text === null ? (
        <div className={styles.message} role="status">
          {t('previewLoading')}
        </div>
      ) : (
        <div ref={holderRef} className={styles.editor} />
      )}
    </Modal>
  )
}

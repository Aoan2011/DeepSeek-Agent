export type TypeCheckDiagnostic = {
  path: string
  line: number
  column: number
  message: string
  code: number
}

export type TypeCheckResult = {
  /** 实际参与检查的文件数 */
  checked: number
  /** 项目里的 TS/TSX 文件总数 */
  total: number
  errors: TypeCheckDiagnostic[]
  /** 命中上限后没有继续检查的文件数 */
  skipped: number
  /** 检查本身失败时的说明 */
  failure?: string
}

const MAX_FILES = 160
const MAX_BYTES = 2 * 1024 * 1024
const MAX_ERRORS = 200

/** 没有 node_modules，这些错误全是「缺包」而不是代码问题，直接忽略 */
const IGNORED_CODES = new Set([
  2307, // Cannot find module
  2792, // Cannot find module (moduleResolution)
  7016, // Could not find a declaration file
  2688, // Cannot find type definition file
  2503, // Cannot find namespace
  2875, // JSX element type has no construct signatures (no React types)
  7026, // JSX element implicitly has type any
  7031, // Binding element implicitly has type any
])

const stripJson = (text: string) =>
  text
    // 去掉 // 与 /* */ 注释（够用即可，不处理字符串里的斜杠）
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/(^|[^:])\/\/.*$/gm, '$1')
    // 去掉尾逗号
    .replace(/,\s*([}\]])/g, '$1')

type Monaco = typeof import('./monaco.js')['monaco']

const scriptTarget = (ts: Monaco['languages']['typescript'], value: unknown) => {
  if (typeof value !== 'string') {
    return ts.ScriptTarget.ES2020
  }
  const key = value.toLowerCase() as keyof typeof ts.ScriptTarget
  return ts.ScriptTarget[key] ?? ts.ScriptTarget.ES2020
}

const moduleKind = (ts: Monaco['languages']['typescript'], value: unknown) => {
  if (typeof value !== 'string') {
    return ts.ModuleKind.ESNext
  }
  const normalized = value.toLowerCase()
  if (normalized === 'commonjs') {
    return ts.ModuleKind.CommonJS
  }
  if (normalized === 'amd') {
    return ts.ModuleKind.AMD
  }
  if (normalized === 'umd') {
    return ts.ModuleKind.UMD
  }
  return ts.ModuleKind.ESNext
}

const jsxEmit = (ts: Monaco['languages']['typescript'], value: unknown) => {
  if (value === 'react') {
    return ts.JsxEmit.React
  }
  if (value === 'react-jsxdev') {
    return ts.JsxEmit.ReactJSXDev
  }
  if (value === 'preserve') {
    return ts.JsxEmit.Preserve
  }
  return ts.JsxEmit.ReactJSX
}

const readTsConfig = (files: Record<string, string>): Record<string, unknown> => {
  const raw = files['tsconfig.json'] ?? files['jsconfig.json']
  if (!raw) {
    return {}
  }
  try {
    const parsed = JSON.parse(stripJson(raw)) as { compilerOptions?: Record<string, unknown> }
    return parsed.compilerOptions ?? {}
  } catch {
    return {}
  }
}

const isTypeScript = (path: string) => /\.(ts|tsx|mts|cts)$/i.test(path)

/**
 * 用 Monaco 自带的 TypeScript worker 做一次类型检查。
 *
 * 工作区只是内存里的文本快照，没有 node_modules：这里关掉严格模式、忽略
 * 「找不到模块 / 找不到 React 类型」这类缺包错误，只保留真正的语法与类型问题。
 */
export const typeCheckFiles = async (
  files: Record<string, string>
): Promise<TypeCheckResult> => {
  const paths = Object.keys(files).filter(isTypeScript)
  if (paths.length === 0) {
    return { checked: 0, total: 0, errors: [], skipped: 0 }
  }
  const selected: string[] = []
  let bytes = 0
  for (const path of paths) {
    const size = files[path]?.length ?? 0
    if (selected.length >= MAX_FILES || bytes + size > MAX_BYTES) {
      continue
    }
    selected.push(path)
    bytes += size
  }

  const { monaco, ensureTypeScriptDefaults } = await import('./monaco.js')
  ensureTypeScriptDefaults()
  const ts = monaco.languages.typescript
  const config = readTsConfig(files)
  ts.typescriptDefaults.setCompilerOptions({
    allowNonTsExtensions: true,
    target: scriptTarget(ts, config.target),
    module: moduleKind(ts, config.module),
    moduleResolution: ts.ModuleResolutionKind.NodeJs,
    jsx: jsxEmit(ts, config.jsx),
    strict: false,
    skipLibCheck: true,
    noEmit: true,
    esModuleInterop: true,
    allowSyntheticDefaultImports: true,
    isolatedModules: true,
    experimentalDecorators: config.experimentalDecorators === true,
    lib: ['dom', 'dom.iterable', 'es2020'],
    ...(typeof config.baseUrl === 'string' ? { baseUrl: config.baseUrl } : {}),
    ...(config.paths && typeof config.paths === 'object'
      ? { paths: config.paths as Record<string, string[]> }
      : {}),
  })

  const models = selected.map((path) => {
    const uri = monaco.Uri.parse(`file:///workspace/${path}`)
    monaco.editor.getModel(uri)?.dispose()
    return monaco.editor.createModel(
      files[path] ?? '',
      /\.tsx$/i.test(path) ? 'typescriptreact' : 'typescript',
      uri
    )
  })

  const errors: TypeCheckDiagnostic[] = []
  try {
    const getWorker = await ts.getTypeScriptWorker()
    for (const model of models) {
      if (errors.length >= MAX_ERRORS) {
        break
      }
      const client = await getWorker(model.uri)
      const [syntactic, semantic] = await Promise.all([
        client.getSyntacticDiagnostics(model.uri.toString()),
        client.getSemanticDiagnostics(model.uri.toString()),
      ])
      for (const diagnostic of [...syntactic, ...semantic]) {
        if (diagnostic.category !== 1 || IGNORED_CODES.has(Number(diagnostic.code))) {
          continue
        }
        const position = model.getPositionAt(diagnostic.start ?? 0)
        const message = (
          typeof diagnostic.messageText === 'string'
            ? diagnostic.messageText
            : diagnostic.messageText.messageText
        ).slice(0, 400)
        errors.push({
          path: model.uri.path.replace(/^\/workspace\//, ''),
          line: position.lineNumber,
          column: position.column,
          message,
          code: Number(diagnostic.code),
        })
        if (errors.length >= MAX_ERRORS) {
          break
        }
      }
    }
  } catch (error) {
    return {
      checked: models.length,
      total: paths.length,
      errors,
      skipped: paths.length - models.length,
      failure: error instanceof Error ? error.message : String(error),
    }
  } finally {
    for (const model of models) {
      model.dispose()
    }
  }

  errors.sort((left, right) =>
    left.path === right.path ? left.line - right.line : left.path.localeCompare(right.path)
  )
  return {
    checked: models.length,
    total: paths.length,
    errors,
    skipped: paths.length - models.length,
  }
}

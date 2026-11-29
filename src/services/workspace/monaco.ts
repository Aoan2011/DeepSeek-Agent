import * as monaco from 'monaco-editor/esm/vs/editor/editor.api.js'
import 'monaco-editor/esm/vs/editor/editor.all.js'
import 'monaco-editor/esm/vs/basic-languages/monaco.contribution.js'
import 'monaco-editor/esm/vs/language/typescript/monaco.contribution.js'

/** 让 Monaco 在打包产物里找到自己的 worker；TS 用独立 worker */
window.MonacoEnvironment = {
  getWorker: (_moduleId, label) =>
    label === 'typescript' || label === 'javascript'
      ? new Worker(new URL('./tsWorker.ts', import.meta.url), { type: 'module' })
      : new Worker(new URL('./editorWorker.ts', import.meta.url), { type: 'module' }),
}

let tsConfigured = false

/** 工作区快照没有 node_modules：关掉严格模式、跳过库检查，只找真正的类型错误 */
export const ensureTypeScriptDefaults = () => {
  if (tsConfigured) {
    return
  }
  tsConfigured = true
  const ts = monaco.languages.typescript
  ts.typescriptDefaults.setCompilerOptions({
    allowNonTsExtensions: true,
    target: ts.ScriptTarget.ES2020,
    module: ts.ModuleKind.ESNext,
    moduleResolution: ts.ModuleResolutionKind.NodeJs,
    jsx: ts.JsxEmit.ReactJSX,
    strict: false,
    skipLibCheck: true,
    noEmit: true,
    esModuleInterop: true,
    allowSyntheticDefaultImports: true,
    isolatedModules: true,
    lib: ['dom', 'dom.iterable', 'es2020'],
  })
  ts.typescriptDefaults.setDiagnosticsOptions({
    noSemanticValidation: false,
    noSyntaxValidation: false,
    noSuggestionDiagnostics: true,
  })
  // 模型一创建就同步给 worker，避免类型检查时还看不到依赖文件
  ts.typescriptDefaults.setEagerModelSync(true)
}

let defined = false

/** 两套主题：删行红底、加行绿底，其余沿用编辑器默认色 */
export const ensureThemes = () => {
  if (defined) {
    return
  }
  defined = true
  monaco.editor.defineTheme('ds-light', {
    base: 'vs',
    inherit: true,
    rules: [],
    colors: {
      'diffEditor.insertedLineBackground': '#2ea04322',
      'diffEditor.insertedTextBackground': '#2ea0433d',
      'diffEditor.removedLineBackground': '#f8514922',
      'diffEditor.removedTextBackground': '#f851493d',
      'diffEditor.diagonalFill': '#0000000a',
      'editorGutter.background': '#00000000',
    },
  })
  monaco.editor.defineTheme('ds-dark', {
    base: 'vs-dark',
    inherit: true,
    rules: [],
    colors: {
      'diffEditor.insertedLineBackground': '#3fb95024',
      'diffEditor.insertedTextBackground': '#3fb95040',
      'diffEditor.removedLineBackground': '#f8514929',
      'diffEditor.removedTextBackground': '#f8514945',
      'diffEditor.diagonalFill': '#ffffff0a',
      'editorGutter.background': '#00000000',
    },
  })
}

export { monaco }

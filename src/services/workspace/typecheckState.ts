import { create } from 'zustand'
import type { TypeCheckResult } from './typecheck.js'

type TypeCheckState = {
  workspaceId: string | null
  status: 'idle' | 'running' | 'done'
  result: TypeCheckResult | null
  error: string | null
}

export const useTypeCheck = create<TypeCheckState>(() => ({
  workspaceId: null,
  status: 'idle',
  result: null,
  error: null,
}))

let token = 0

/** 打开 / 刷新本地目录后跑一次；用 token 丢弃过期的结果 */
export const runTypeCheck = (workspaceId: string, files: Record<string, string>) => {
  const current = ++token
  useTypeCheck.setState({ workspaceId, status: 'running', result: null, error: null })
  void import('./typecheck.js')
    .then((module) => module.typeCheckFiles(files))
    .then((result) => {
      if (current !== token) {
        return
      }
      useTypeCheck.setState({ status: 'done', result, error: null })
    })
    .catch((error: unknown) => {
      if (current !== token) {
        return
      }
      useTypeCheck.setState({
        status: 'done',
        result: null,
        error: error instanceof Error ? error.message : String(error),
      })
    })
}

export const clearTypeCheck = () => {
  token += 1
  useTypeCheck.setState({ workspaceId: null, status: 'idle', result: null, error: null })
}

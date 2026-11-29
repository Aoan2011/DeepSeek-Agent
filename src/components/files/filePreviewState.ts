import { create } from 'zustand'

/** 预览目标：草稿里是 File，历史消息里是 IndexedDB 的文件 id */
export type PreviewTarget = {
  name: string
  size: number
  /** 二选一：本地 File，或已存进 IndexedDB 的原件 id */
  file?: File
  id?: string
}

type PreviewState = {
  target: PreviewTarget | null
  open: (target: PreviewTarget) => void
  close: () => void
}

/** 全局只有一个预览窗：从消息、草稿、工作区都能打开，后开的替换先开的 */
export const useFilePreview = create<PreviewState>((set) => ({
  target: null,
  open: (target) => set({ target }),
  close: () => set({ target: null }),
}))

export const openFilePreview = (target: PreviewTarget) => useFilePreview.getState().open(target)
export const closeFilePreview = () => useFilePreview.getState().close()

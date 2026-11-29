import { create } from 'zustand'

type ScanImportState = {
  open: boolean
  openDialog: () => void
  close: () => void
}

/**
 * 扫码弹窗的开关。
 *
 * 不放在侧栏组件的 state 里：手机版侧栏是抽屉，关闭时整个组件被卸载，
 * 「打开弹窗 → 收起侧栏」会让弹窗跟着一起消失。弹窗挂在应用层，这里只管开关。
 */
export const useScanImport = create<ScanImportState>((set) => ({
  open: false,
  openDialog: () => set({ open: true }),
  close: () => set({ open: false }),
}))

export const openScanImport = () => useScanImport.getState().openDialog()

import { create } from 'zustand'

const THEME_CACHE_KEY = 'mm-theme'

/** 应用主题到 DOM，并写入 localStorage 缓存（用于首屏无闪烁） */
function applyTheme(theme: 'light' | 'dark') {
  document.documentElement.setAttribute('data-theme', theme)
  document.body.setAttribute('arco-theme', theme)
  try {
    localStorage.setItem(THEME_CACHE_KEY, theme)
  } catch {
    /* ignore */
  }
}

interface UIStore {
  theme: 'light' | 'dark'
  sidebarCollapsed: boolean
  sidebarWidth: number
  outputPanelHeight: number
  activeConnectionId: string | null
  activeDatabase: string | null

  toggleTheme: () => void
  setTheme: (theme: 'light' | 'dark') => void
  toggleSidebar: () => void
  setSidebarWidth: (width: number) => void
  setOutputPanelHeight: (height: number) => void
  setActiveConnectionId: (id: string | null) => void
  setActiveDatabase: (db: string | null) => void
}

export const useUIStore = create<UIStore>((set) => ({
  theme: 'dark',
  sidebarCollapsed: false,
  sidebarWidth: 260,
  outputPanelHeight: 200,
  activeConnectionId: null,
  activeDatabase: null,

  toggleTheme: () =>
    set((state) => {
      const newTheme = state.theme === 'dark' ? 'light' : 'dark'
      applyTheme(newTheme)
      window.api?.settings.set('theme', newTheme)
      return { theme: newTheme }
    }),

  setTheme: (theme) => {
    applyTheme(theme)
    set({ theme })
  },

  toggleSidebar: () => set((state) => ({ sidebarCollapsed: !state.sidebarCollapsed })),
  setSidebarWidth: (width) => set({ sidebarWidth: width }),
  setOutputPanelHeight: (height) => set({ outputPanelHeight: height }),
  setActiveConnectionId: (id) => set({ activeConnectionId: id }),
  setActiveDatabase: (db) => set({ activeDatabase: db })
}))

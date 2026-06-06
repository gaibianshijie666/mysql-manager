import { create } from 'zustand'

interface UIStore {
  theme: 'light' | 'dark'
  sidebarCollapsed: boolean
  sidebarWidth: number
  outputPanelHeight: number
  activeConnectionId: string | null

  toggleTheme: () => void
  setTheme: (theme: 'light' | 'dark') => void
  toggleSidebar: () => void
  setSidebarWidth: (width: number) => void
  setOutputPanelHeight: (height: number) => void
  setActiveConnectionId: (id: string | null) => void
}

export const useUIStore = create<UIStore>((set) => ({
  theme: 'dark',
  sidebarCollapsed: false,
  sidebarWidth: 260,
  outputPanelHeight: 200,
  activeConnectionId: null,

  toggleTheme: () =>
    set((state) => {
      const newTheme = state.theme === 'dark' ? 'light' : 'dark'
      document.documentElement.setAttribute('data-theme', newTheme)
      window.api?.settings.set('theme', newTheme)
      return { theme: newTheme }
    }),

  setTheme: (theme) => {
    document.documentElement.setAttribute('data-theme', theme)
    set({ theme })
  },

  toggleSidebar: () => set((state) => ({ sidebarCollapsed: !state.sidebarCollapsed })),
  setSidebarWidth: (width) => set({ sidebarWidth: width }),
  setOutputPanelHeight: (height) => set({ outputPanelHeight: height }),
  setActiveConnectionId: (id) => set({ activeConnectionId: id })
}))

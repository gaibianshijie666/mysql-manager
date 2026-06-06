import { create } from 'zustand'
import type { Tab, TabType } from '../../shared/types'

// Per-tab state stored separately to keep Tab interface clean
interface TabState {
  sqlContent: string
  cursorPosition: { line: number; column: number } | null
  scrollTop: number
}

interface WorkspaceStore {
  tabs: Tab[]
  activeTabId: string | null
  tabStates: Map<string, TabState>

  openTab: (type: TabType, title: string, icon: string, props?: Record<string, unknown>) => string
  closeTab: (tabId: string) => void
  setActiveTab: (tabId: string) => void
  closeAllTabs: () => void
  getActiveTab: () => Tab | undefined

  // SQL content management
  getSqlContent: (tabId: string) => string
  setSqlContent: (tabId: string, content: string) => void
  getTabState: (tabId: string) => TabState | undefined
  setTabState: (tabId: string, state: Partial<TabState>) => void
}

const DEFAULT_SQL = `-- 输入 SQL 查询语句
-- 按 Ctrl+Enter 执行当前查询
-- 按 Ctrl+Shift+F 格式化 SQL

`

export const useWorkspaceStore = create<WorkspaceStore>((set, get) => ({
  tabs: [],
  activeTabId: null,
  tabStates: new Map(),

  openTab: (type, title, icon, props) => {
    // 查找是否已有相同类型的标签页
    const existing = get().tabs.find(
      (t) =>
        t.type === type &&
        t.connectionId === props?.connectionId &&
        t.schema === props?.schema &&
        t.table === props?.table
    )

    if (existing) {
      set({ activeTabId: existing.id })
      return existing.id
    }

    const id = `${type}-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`
    const tab: Tab = {
      id,
      type,
      title,
      icon,
      connectionId: props?.connectionId as string | undefined,
      schema: props?.schema as string | undefined,
      table: props?.table as string | undefined,
      props
    }

    // Initialize tab state
    const initialContent = type === 'sql-editor' ? DEFAULT_SQL : ''
    const newStates = new Map(get().tabStates)
    newStates.set(id, {
      sqlContent: initialContent,
      cursorPosition: null,
      scrollTop: 0
    })

    set((state) => ({
      tabs: [...state.tabs, tab],
      activeTabId: id,
      tabStates: newStates
    }))

    return id
  },

  closeTab: (tabId) => {
    set((state) => {
      const newTabs = state.tabs.filter((t) => t.id !== tabId)
      let newActiveId = state.activeTabId

      if (newActiveId === tabId) {
        const idx = state.tabs.findIndex((t) => t.id === tabId)
        if (newTabs.length > 0) {
          newActiveId = newTabs[Math.min(idx, newTabs.length - 1)]?.id || null
        } else {
          newActiveId = null
        }
      }

      // Clean up tab state
      const newStates = new Map(state.tabStates)
      newStates.delete(tabId)

      return { tabs: newTabs, activeTabId: newActiveId, tabStates: newStates }
    })
  },

  setActiveTab: (tabId) => set({ activeTabId: tabId }),

  closeAllTabs: () => set({ tabs: [], activeTabId: null, tabStates: new Map() }),

  getActiveTab: () => {
    const state = get()
    return state.tabs.find((t) => t.id === state.activeTabId)
  },

  // SQL content management
  getSqlContent: (tabId) => {
    return get().tabStates.get(tabId)?.sqlContent ?? ''
  },

  setSqlContent: (tabId, content) => {
    set((state) => {
      const newStates = new Map(state.tabStates)
      const existing = newStates.get(tabId) || { sqlContent: '', cursorPosition: null, scrollTop: 0 }
      newStates.set(tabId, { ...existing, sqlContent: content })
      return { tabStates: newStates }
    })
  },

  getTabState: (tabId) => get().tabStates.get(tabId),

  setTabState: (tabId, stateUpdate) => {
    set((state) => {
      const newStates = new Map(state.tabStates)
      const existing = newStates.get(tabId) || { sqlContent: '', cursorPosition: null, scrollTop: 0 }
      newStates.set(tabId, { ...existing, ...stateUpdate })
      return { tabStates: newStates }
    })
  }
}))

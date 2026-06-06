import { create } from 'zustand'
import type { ConnectionConfig, ConnectionTestResult } from '../../shared/types'
import { useMessageStore } from './message-store'

const api = typeof window !== 'undefined' ? (window as any).api : undefined

interface ConnectionStore {
  connections: ConnectionConfig[]
  connectedIds: Set<string>
  connectionResults: Map<string, ConnectionTestResult>
  loading: boolean

  loadConnections: () => Promise<void>
  addConnection: (config: ConnectionConfig) => Promise<ConnectionConfig>
  updateConnection: (config: ConnectionConfig) => Promise<ConnectionConfig>
  removeConnection: (id: string) => Promise<void>
  connect: (id: string) => Promise<ConnectionTestResult>
  disconnect: (id: string) => Promise<void>
  isConnected: (id: string) => boolean
  getConnection: (id: string) => ConnectionConfig | undefined
}

export const useConnectionStore = create<ConnectionStore>((set, get) => ({
  connections: [],
  connectedIds: new Set(),
  connectionResults: new Map(),
  loading: false,

  loadConnections: async () => {
    if (!api) return
    set({ loading: true })
    try {
      const connections = await api.connection.list()
      set({ connections })
    } finally {
      set({ loading: false })
    }
  },

  addConnection: async (config) => {
    if (!api) return config
    const saved = await api.connection.save(config)
    set((state) => ({ connections: [...state.connections, saved] }))
    return saved
  },

  updateConnection: async (config) => {
    if (!api) return config
    const saved = await api.connection.update(config)
    set((state) => ({
      connections: state.connections.map((c) => (c.id === saved.id ? saved : c))
    }))
    return saved
  },

  removeConnection: async (id) => {
    if (!api) return
    await api.connection.delete(id)
    set((state) => {
      const newConnected = new Set(state.connectedIds)
      newConnected.delete(id)
      const newResults = new Map(state.connectionResults)
      newResults.delete(id)
      return {
        connections: state.connections.filter((c) => c.id !== id),
        connectedIds: newConnected,
        connectionResults: newResults
      }
    })
  },

  connect: async (id) => {
    if (!api) return { success: false, message: 'Not in Electron' }
    const conn = get().connections.find(c => c.id === id)
    const connName = conn?.name || id
    useMessageStore.getState().addMessage('info', `正在连接 ${connName}...`)
    const result = await api.connection.connect(id)
    set((state) => {
      const newConnected = new Set(state.connectedIds)
      const newResults = new Map(state.connectionResults)
      if (result.success) {
        newConnected.add(id)
      } else {
        newConnected.delete(id)
      }
      newResults.set(id, result)
      return { connectedIds: newConnected, connectionResults: newResults }
    })
    if (result.success) {
      useMessageStore.getState().addMessage('success', `已连接 ${connName}${result.version ? ` (${result.version})` : ''}`)
    } else {
      useMessageStore.getState().addMessage('error', `连接失败 ${connName}: ${result.message}`)
    }
    return result
  },

  disconnect: async (id) => {
    if (!api) return
    const conn = get().connections.find(c => c.id === id)
    const connName = conn?.name || id
    await api.connection.disconnect(id)
    set((state) => {
      const newConnected = new Set(state.connectedIds)
      newConnected.delete(id)
      return { connectedIds: newConnected }
    })
    useMessageStore.getState().addMessage('info', `已断开 ${connName}`)
  },

  isConnected: (id) => get().connectedIds.has(id),

  getConnection: (id) => get().connections.find((c) => c.id === id)
}))

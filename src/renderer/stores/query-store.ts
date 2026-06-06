import { create } from 'zustand'
import type { QueryResult } from '../../shared/types'
import { useMessageStore } from './message-store'

export interface QueryHistoryEntry {
  id: string
  sql: string
  connectionId: string
  schema?: string
  timestamp: number
  executionTimeMs: number
  rowCount: number
  isError: boolean
  errorMessage?: string
}

interface QueryStore {
  // Per-tab query results
  queryResults: Map<string, QueryResult>
  isExecuting: Map<string, boolean>

  // Query history
  queryHistory: QueryHistoryEntry[]

  // Actions
  executeQuery: (tabId: string, connId: string, sql: string, schema?: string) => Promise<void>
  clearResult: (tabId: string) => void
  getQueryResult: (tabId: string) => QueryResult | undefined
  isExecutingQuery: (tabId: string) => boolean
  clearHistory: () => void
}

export const useQueryStore = create<QueryStore>((set, get) => ({
  queryResults: new Map(),
  isExecuting: new Map(),
  queryHistory: [],

  executeQuery: async (tabId, connId, sql, schema) => {
    const api = (window as any).api
    if (!api) return

    const sqlPreview = sql.trim().length > 60 ? sql.trim().substring(0, 60) + '...' : sql.trim()
    useMessageStore.getState().addMessage('info', `执行查询: ${sqlPreview}`)

    // Set executing state
    set((state) => {
      const newExecuting = new Map(state.isExecuting)
      newExecuting.set(tabId, true)
      return { isExecuting: newExecuting }
    })

    try {
      const result = await api.query.execute(connId, sql, { limit: 1000 })

      // Store result
      set((state) => {
        const newResults = new Map(state.queryResults)
        newResults.set(tabId, result)
        const newExecuting = new Map(state.isExecuting)
        newExecuting.set(tabId, false)

        // Add to history
        const historyEntry: QueryHistoryEntry = {
          id: `hist-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
          sql: sql.trim(),
          connectionId: connId,
          schema,
          timestamp: Date.now(),
          executionTimeMs: result.executionTimeMs,
          rowCount: result.isResultSet ? result.rows.length : result.affectedRows,
          isError: result.isError,
          errorMessage: result.isError ? result.message : undefined
        }

        return {
          queryResults: newResults,
          isExecuting: newExecuting,
          queryHistory: [historyEntry, ...state.queryHistory].slice(0, 200) // Keep last 200 entries
        }
      })

      // Emit result message
      if (result.isError) {
        useMessageStore.getState().addMessage('error', `查询错误: ${result.message}`)
      } else if (result.isResultSet) {
        useMessageStore.getState().addMessage('success', `查询成功: ${result.rows.length} 行, 耗时 ${result.executionTimeMs}ms`)
      } else {
        useMessageStore.getState().addMessage('success', `执行成功: 影响 ${result.affectedRows} 行, 耗时 ${result.executionTimeMs}ms`)
      }
    } catch (err: any) {
      const errorResult: QueryResult = {
        columns: [],
        rows: [],
        executionTimeMs: 0,
        affectedRows: 0,
        message: err.message,
        isError: true,
        isResultSet: false
      }
      set((state) => {
        const newResults = new Map(state.queryResults)
        newResults.set(tabId, errorResult)
        const newExecuting = new Map(state.isExecuting)
        newExecuting.set(tabId, false)
        return { queryResults: newResults, isExecuting: newExecuting }
      })
    }
  },

  clearResult: (tabId) => {
    set((state) => {
      const newResults = new Map(state.queryResults)
      newResults.delete(tabId)
      return { queryResults: newResults }
    })
  },

  getQueryResult: (tabId) => get().queryResults.get(tabId),

  isExecutingQuery: (tabId) => get().isExecuting.get(tabId) || false,

  clearHistory: () => set({ queryHistory: [] })
}))

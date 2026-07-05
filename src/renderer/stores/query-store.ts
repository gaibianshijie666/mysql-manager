import { create } from 'zustand'
import type { QueryResult, ExplainResult } from '../../shared/types'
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
  /** tabId → 正在执行的 queryId（供 cancel 用） */
  activeQueryIds: Map<string, string>

  // Per-tab explain results
  explainResults: Map<string, ExplainResult>
  isExplaining: Map<string, boolean>

  // Query history
  queryHistory: QueryHistoryEntry[]

  // Actions
  executeQuery: (tabId: string, connId: string, sql: string, schema?: string) => Promise<void>
  cancelQuery: (tabId: string) => Promise<void>
  runExplain: (tabId: string, connId: string, sql: string) => Promise<void>
  clearResult: (tabId: string) => void
  clearExplain: (tabId: string) => void
  getQueryResult: (tabId: string) => QueryResult | undefined
  getExplainResult: (tabId: string) => ExplainResult | undefined
  isExecutingQuery: (tabId: string) => boolean
  isExplainingQuery: (tabId: string) => boolean
  clearHistory: () => void
}

export const useQueryStore = create<QueryStore>((set, get) => ({
  queryResults: new Map(),
  isExecuting: new Map(),
  activeQueryIds: new Map(),
  explainResults: new Map(),
  isExplaining: new Map(),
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

      // Store result + 关闭 executing + 入历史
      set((state) => {
        const newResults = new Map(state.queryResults)
        newResults.set(tabId, result)
        const newExecuting = new Map(state.isExecuting)
        newExecuting.set(tabId, false)
        const newActiveIds = new Map(state.activeQueryIds)
        if (result.queryId) newActiveIds.set(tabId, result.queryId)
        else newActiveIds.delete(tabId)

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
          activeQueryIds: newActiveIds,
          queryHistory: [historyEntry, ...state.queryHistory].slice(0, 200) // Keep last 200 entries
        }
      })

      // Emit result message
      if (result.cancelled) {
        useMessageStore.getState().addMessage('warning', `查询已取消`)
      } else if (result.isError) {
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
        const newActiveIds = new Map(state.activeQueryIds)
        newActiveIds.delete(tabId)
        return { queryResults: newResults, isExecuting: newExecuting, activeQueryIds: newActiveIds }
      })
    }
  },

  cancelQuery: async (tabId) => {
    const api = (window as any).api
    if (!api) return
    const queryId = get().activeQueryIds.get(tabId)
    if (!queryId) {
      // 没有正在执行的查询（可能已结束），直接关闭 executing 标志
      set((state) => {
        const newExecuting = new Map(state.isExecuting)
        newExecuting.set(tabId, false)
        const newActiveIds = new Map(state.activeQueryIds)
        newActiveIds.delete(tabId)
        return { isExecuting: newExecuting, activeQueryIds: newActiveIds }
      })
      useMessageStore.getState().addMessage('info', '没有正在执行的查询')
      return
    }

    try {
      const killed = await api.query.cancel(queryId)
      if (killed) {
        useMessageStore.getState().addMessage('warning', '已发送取消指令，等待查询中止…')
        // 不立即清 executing——executeQuery 的 Promise 会因 KILL 抛错返回，届时自动关闭
      } else {
        useMessageStore.getState().addMessage('info', '查询可能已结束，无需取消')
        set((state) => {
          const newExecuting = new Map(state.isExecuting)
          newExecuting.set(tabId, false)
          const newActiveIds = new Map(state.activeQueryIds)
          newActiveIds.delete(tabId)
          return { isExecuting: newExecuting, activeQueryIds: newActiveIds }
        })
      }
    } catch (err: any) {
      useMessageStore.getState().addMessage('error', `取消失败: ${err.message}`)
    }
  },

  runExplain: async (tabId, connId, sql) => {
    const api = (window as any).api
    if (!api) return

    const sqlPreview = sql.trim().length > 60 ? sql.trim().substring(0, 60) + '...' : sql.trim()
    useMessageStore.getState().addMessage('info', `执行计划: ${sqlPreview}`)

    set((state) => {
      const newExplaining = new Map(state.isExplaining)
      newExplaining.set(tabId, true)
      return { isExplaining: newExplaining }
    })

    try {
      const result: ExplainResult = await api.query.explain(connId, sql)
      set((state) => {
        const newResults = new Map(state.explainResults)
        newResults.set(tabId, result)
        const newExplaining = new Map(state.isExplaining)
        newExplaining.set(tabId, false)
        return { explainResults: newResults, isExplaining: newExplaining }
      })

      if (result.ok) {
        useMessageStore.getState().addMessage('success', `执行计划已生成（${result.rows.length} 行）`)
      } else {
        useMessageStore.getState().addMessage('error', `执行计划失败: ${result.error}`)
      }
    } catch (err: any) {
      const errorResult: ExplainResult = {
        ok: false,
        rows: [],
        error: err.message,
        analyzed: false,
        sql
      }
      set((state) => {
        const newResults = new Map(state.explainResults)
        newResults.set(tabId, errorResult)
        const newExplaining = new Map(state.isExplaining)
        newExplaining.set(tabId, false)
        return { explainResults: newResults, isExplaining: newExplaining }
      })
      useMessageStore.getState().addMessage('error', `执行计划失败: ${err.message}`)
    }
  },

  clearResult: (tabId) => {
    set((state) => {
      const newResults = new Map(state.queryResults)
      newResults.delete(tabId)
      return { queryResults: newResults }
    })
  },

  clearExplain: (tabId) => {
    set((state) => {
      const newResults = new Map(state.explainResults)
      newResults.delete(tabId)
      return { explainResults: newResults }
    })
  },

  getQueryResult: (tabId) => get().queryResults.get(tabId),

  getExplainResult: (tabId) => get().explainResults.get(tabId),

  isExecutingQuery: (tabId) => get().isExecuting.get(tabId) || false,

  isExplainingQuery: (tabId) => get().isExplaining.get(tabId) || false,

  clearHistory: () => set({ queryHistory: [] })
}))

import { useCallback } from 'react'
import { useQueryStore } from '../stores/query-store'
import { useApi } from './use-ipc'
import type { QueryResult } from '../../shared/types'

/**
 * 查询相关 Hook — 封装 SQL 执行、格式化、历史记录等操作
 */
export function useQuery() {
  const { getApi } = useApi()
  const {
    executeQuery,
    isExecutingQuery,
    getQueryResult,
  } = useQueryStore()

  /**
   * 执行 SQL 查询
   */
  const execute = useCallback(
    async (tabId: string, connectionId: string, sql: string, schema?: string) => {
      await executeQuery(tabId, connectionId, sql, schema)
    },
    [executeQuery]
  )

  /**
   * 格式化 SQL
   */
  const formatSql = useCallback(
    async (sql: string): Promise<string | null> => {
      const api = getApi()
      const result = await api.query.format(sql)
      return result?.success ? result.sql : null
    },
    [getApi]
  )

  /**
   * 获取查询结果
   */
  const getResult = useCallback(
    (tabId: string): QueryResult | undefined => {
      return getQueryResult(tabId)
    },
    [getQueryResult]
  )

  /**
   * 检查是否正在执行
   */
  const isExecuting = useCallback(
    (tabId: string): boolean => {
      return isExecutingQuery(tabId)
    },
    [isExecutingQuery]
  )

  /**
   * 记录查询到历史
   */
  const recordHistory = useCallback(
    async (params: {
      connectionId: string
      schema?: string
      sql: string
      executionMs: number
      rowCount: number
      isSuccess: boolean
    }) => {
      const api = getApi()
      await api.history.record(params)
    },
    [getApi]
  )

  /**
   * 搜索查询历史
   */
  const searchHistory = useCallback(
    async (keyword: string, filters?: { connectionId?: string }) => {
      const api = getApi()
      return api.history.search(keyword, filters)
    },
    [getApi]
  )

  return {
    execute,
    formatSql,
    getResult,
    isExecuting,
    recordHistory,
    searchHistory,
  }
}

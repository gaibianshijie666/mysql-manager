import { connectionService } from './connection.service'
import type { PoolConnection } from 'mysql2/promise'
import type { QueryResult } from '../../shared/types'
import logger from '../utils/logger'

interface RunningQuery {
  connId: string
  connection: PoolConnection
  threadId: number
}

function genQueryId(): string {
  return `q-${Date.now()}-${Math.random().toString(36).substring(2, 8)}`
}

class QueryService {
  /** 正在执行的查询：queryId → 连接/threadId，供 cancel 用 */
  private runningQueries = new Map<string, RunningQuery>()

  /**
   * 执行 SQL 查询
   */
  async execute(
    connId: string,
    sql: string,
    options?: { limit?: number; timeout?: number }
  ): Promise<QueryResult> {
    const pool = connectionService.getPool(connId)
    if (!pool) {
      return {
        columns: [],
        rows: [],
        executionTimeMs: 0,
        affectedRows: 0,
        message: '连接未建立',
        isError: true,
        isResultSet: false
      }
    }

    const queryId = genQueryId()
    const startTime = Date.now()
    let connection: PoolConnection | null = null

    try {
      connection = await pool.getConnection()

      if (options?.timeout) {
        await connection.query(`SET SESSION max_execution_time = ${options.timeout}`)
      }

      // 注册到运行中查询表，记录 threadId 供 cancel 使用
      this.runningQueries.set(queryId, {
        connId,
        connection,
        threadId: connection.threadId
      })

      let result: any
      try {
        ;[result] = await connection.query(sql)
      } finally {
        // 执行结束（正常或异常或被 KILL）后清理
        this.runningQueries.delete(queryId)
        connection.release()
      }

      const executionTimeMs = Date.now() - startTime

      // 判断是否为结果集 (SELECT, SHOW, EXPLAIN 等)
      if (Array.isArray(result)) {
        const rows = result as Record<string, unknown>[]
        const columns = rows.length > 0 ? Object.keys(rows[0]) : []
        return {
          columns,
          rows: options?.limit ? rows.slice(0, options.limit) : rows,
          executionTimeMs,
          affectedRows: rows.length,
          message: `查询成功，返回 ${rows.length} 行`,
          isError: false,
          isResultSet: true,
          queryId
        }
      } else {
        // INSERT, UPDATE, DELETE, DDL 等
        return {
          columns: [],
          rows: [],
          executionTimeMs,
          affectedRows: result.affectedRows || 0,
          message: result.message || `影响 ${result.affectedRows || 0} 行`,
          isError: false,
          isResultSet: false,
          queryId
        }
      }
    } catch (err: any) {
      const executionTimeMs = Date.now() - startTime
      // 被取消（KILL QUERY）时 MySQL 报 ER_QUERY_INTERRUPTED (1317)
      const cancelled = err?.code === 'ER_QUERY_INTERRUPTED' ||
        /Query execution was interrupted/i.test(err?.message || '')

      if (cancelled) {
        logger.info(`Query ${queryId} was cancelled (KILL QUERY)`)
      } else {
        logger.error(`Query error: ${err.message}`)
      }

      // 若连接仍在运行表中（异常未走 finally），确保释放
      const entry = this.runningQueries.get(queryId)
      if (entry) {
        this.runningQueries.delete(queryId)
        try {
          entry.connection.release()
        } catch {
          /* 连接可能已被 KILL 断开 */
        }
      }

      return {
        columns: [],
        rows: [],
        executionTimeMs,
        affectedRows: 0,
        message: cancelled ? '查询已取消' : err.message,
        isError: !cancelled,
        isResultSet: false,
        queryId,
        cancelled
      }
    }
  }

  /**
   * 取消正在执行的查询（KILL QUERY <threadId>）。
   * 另取一条连接执行 KILL，避免杀掉自己。
   * @returns true=已发送 KILL；false=查询已结束或不存在
   */
  async cancel(queryId: string): Promise<boolean> {
    const entry = this.runningQueries.get(queryId)
    if (!entry) {
      logger.info(`Cancel: query ${queryId} not found (already finished?)`)
      return false
    }

    const { connId, threadId } = entry
    const pool = connectionService.getPool(connId)
    if (!pool) {
      logger.warn(`Cancel: pool for ${connId} gone`)
      return false
    }

    try {
      // 用另一条连接执行 KILL QUERY（仅中止当前语句，不断开连接）
      const killerConn = await pool.getConnection()
      try {
        await killerConn.query(`KILL QUERY ${threadId}`)
        logger.info(`Cancel: KILL QUERY ${threadId} sent for query ${queryId}`)
      } finally {
        killerConn.release()
      }
      return true
    } catch (err: any) {
      logger.error(`Cancel failed: ${err.message}`)
      return false
    }
  }
}

export const queryService = new QueryService()

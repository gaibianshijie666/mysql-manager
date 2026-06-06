import { connectionService } from './connection.service'
import type { QueryResult } from '../../shared/types'
import logger from '../utils/logger'

class QueryService {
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

    const startTime = Date.now()
    try {
      const connection = await pool.getConnection()

      if (options?.timeout) {
        await connection.query(`SET SESSION max_execution_time = ${options.timeout}`)
      }

      let result: any
      try {
        ;[result] = await connection.query(sql)
      } finally {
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
          isResultSet: true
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
          isResultSet: false
        }
      }
    } catch (err: any) {
      const executionTimeMs = Date.now() - startTime
      logger.error(`Query error: ${err.message}`)
      return {
        columns: [],
        rows: [],
        executionTimeMs,
        affectedRows: 0,
        message: err.message,
        isError: true,
        isResultSet: false
      }
    }
  }
}

export const queryService = new QueryService()

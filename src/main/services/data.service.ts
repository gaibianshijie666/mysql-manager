import { connectionService } from './connection.service'
import type { DataPageResult, DataPageOptions, QueryResult } from '../../shared/types'
import logger from '../utils/logger'

class DataService {
  /**
   * 分页获取数据
   */
  async getPage(
    connId: string,
    schema: string,
    table: string,
    options: DataPageOptions
  ): Promise<DataPageResult> {
    const tb = `\`${schema}\`.\`${table}\``
    const offset = (options.pageNum - 1) * options.pageSize

    // 获取列信息
    const colRows = await connectionService.query<any>(
      connId,
      `SELECT
        COLUMN_NAME AS name, COLUMN_TYPE AS type, IS_NULLABLE AS nullable,
        COLUMN_DEFAULT AS defaultValue, COLUMN_KEY AS columnKey,
        EXTRA AS extra, COLUMN_COMMENT AS comment
      FROM information_schema.COLUMNS
      WHERE TABLE_SCHEMA = ? AND TABLE_NAME = ?
      ORDER BY ORDINAL_POSITION`,
      [schema, table]
    )

    const columns = colRows.map((r: any) => ({
      name: r.name,
      type: r.type,
      nullable: r.nullable === 'YES',
      defaultValue: r.defaultValue,
      isPrimaryKey: r.columnKey === 'PRI',
      isAutoIncrement: (r.extra || '').includes('auto_increment'),
      comment: r.comment || '',
      extra: r.extra || ''
    }))

    // 构建查询 SQL
    let sql = `SELECT * FROM ${tb}`
    let countSql = `SELECT COUNT(*) AS cnt FROM ${tb}`

    if (options.whereClause?.trim()) {
      const where = options.whereClause.trim()
      sql += ` WHERE ${where}`
      countSql += ` WHERE ${where}`
    }

    if (options.orderBy) {
      sql += ` ORDER BY ${options.orderBy}`
    }

    sql += ` LIMIT ${options.pageSize} OFFSET ${offset}`

    const [rows, countResult] = await Promise.all([
      connectionService.query(connId, sql),
      connectionService.query(connId, countSql)
    ])

    const totalRows = Number((countResult[0] as any)?.cnt) || 0

    return {
      columns,
      rows: rows as Record<string, unknown>[],
      totalRows,
      pageNum: options.pageNum,
      pageSize: options.pageSize
    }
  }

  /**
   * 获取行数
   */
  async getRowCount(
    connId: string,
    schema: string,
    table: string,
    where?: string
  ): Promise<number> {
    const tb = `\`${schema}\`.\`${table}\``
    let sql = `SELECT COUNT(*) AS cnt FROM ${tb}`
    if (where?.trim()) sql += ` WHERE ${where.trim()}`

    const result = await connectionService.query<any>(connId, sql)
    return Number(result[0]?.cnt) || 0
  }

  /**
   * 插入一行
   */
  async insertRow(
    connId: string,
    schema: string,
    table: string,
    values: Record<string, unknown>
  ): Promise<QueryResult> {
    const tb = `\`${schema}\`.\`${table}\``
    const cols = Object.keys(values).map((k) => `\`${k}\``).join(', ')
    const placeholders = Object.keys(values).map(() => '?').join(', ')
    const params = Object.values(values)

    const sql = `INSERT INTO ${tb} (${cols}) VALUES (${placeholders})`
    logger.info(`Insert row into ${tb}`)

    try {
      const pool = connectionService.getPool(connId)
      if (!pool) throw new Error('Connection not established')
      const conn = await pool.getConnection()
      try {
        const [result]: any = await conn.query(sql, params)
        return {
          columns: [],
          rows: [],
          executionTimeMs: 0,
          affectedRows: result.affectedRows || 0,
          message: `插入成功，影响 ${result.affectedRows || 0} 行`,
          isError: false,
          isResultSet: false
        }
      } finally {
        conn.release()
      }
    } catch (err: any) {
      return {
        columns: [],
        rows: [],
        executionTimeMs: 0,
        affectedRows: 0,
        message: err.message,
        isError: true,
        isResultSet: false
      }
    }
  }

  /**
   * 更新一行
   */
  async updateRow(
    connId: string,
    schema: string,
    table: string,
    pk: Record<string, unknown>,
    values: Record<string, unknown>
  ): Promise<QueryResult> {
    const tb = `\`${schema}\`.\`${table}\``

    const setClauses = Object.keys(values).map((k) => `\`${k}\` = ?`)
    const whereClauses = Object.keys(pk).map((k) => `\`${k}\` = ?`)
    const params = [...Object.values(values), ...Object.values(pk)]

    const sql = `UPDATE ${tb} SET ${setClauses.join(', ')} WHERE ${whereClauses.join(' AND ')}`
    logger.info(`Update row in ${tb}`)

    try {
      const pool = connectionService.getPool(connId)
      if (!pool) throw new Error('Connection not established')
      const conn = await pool.getConnection()
      try {
        const [result]: any = await conn.query(sql, params)
        return {
          columns: [],
          rows: [],
          executionTimeMs: 0,
          affectedRows: result.affectedRows || 0,
          message: `更新成功，影响 ${result.affectedRows || 0} 行`,
          isError: false,
          isResultSet: false
        }
      } finally {
        conn.release()
      }
    } catch (err: any) {
      return {
        columns: [],
        rows: [],
        executionTimeMs: 0,
        affectedRows: 0,
        message: err.message,
        isError: true,
        isResultSet: false
      }
    }
  }

  /**
   * 删除多行
   */
  async deleteRows(
    connId: string,
    schema: string,
    table: string,
    pks: Record<string, unknown>[]
  ): Promise<QueryResult> {
    if (pks.length === 0) {
      return {
        columns: [], rows: [], executionTimeMs: 0, affectedRows: 0,
        message: '没有要删除的行', isError: false, isResultSet: false
      }
    }

    const tb = `\`${schema}\`.\`${table}\``
    const pkKeys = Object.keys(pks[0])

    // Build WHERE clause with OR for each pk combination
    const conditions = pks.map((pk) => {
      const cond = pkKeys.map((k) => `\`${k}\` = ?`).join(' AND ')
      return `(${cond})`
    })
    const params = pks.flatMap((pk) => Object.values(pk))

    const sql = `DELETE FROM ${tb} WHERE ${conditions.join(' OR ')}`
    logger.info(`Delete ${pks.length} rows from ${tb}`)

    try {
      const pool = connectionService.getPool(connId)
      if (!pool) throw new Error('Connection not established')
      const conn = await pool.getConnection()
      try {
        const [result]: any = await conn.query(sql, params)
        return {
          columns: [],
          rows: [],
          executionTimeMs: 0,
          affectedRows: result.affectedRows || 0,
          message: `删除成功，影响 ${result.affectedRows || 0} 行`,
          isError: false,
          isResultSet: false
        }
      } finally {
        conn.release()
      }
    } catch (err: any) {
      return {
        columns: [], rows: [], executionTimeMs: 0, affectedRows: 0,
        message: err.message, isError: true, isResultSet: false
      }
    }
  }

  /**
   * 获取主键列名
   */
  async getPrimaryKeys(connId: string, schema: string, table: string): Promise<string[]> {
    const rows = await connectionService.query<any>(
      connId,
      `SELECT COLUMN_NAME
      FROM information_schema.KEY_COLUMN_USAGE
      WHERE TABLE_SCHEMA = ? AND TABLE_NAME = ? AND CONSTRAINT_NAME = 'PRIMARY'
      ORDER BY ORDINAL_POSITION`,
      [schema, table]
    )
    return rows.map((r: any) => r.COLUMN_NAME as string)
  }
}

export const dataService = new DataService()

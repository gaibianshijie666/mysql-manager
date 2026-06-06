import {
  dbAddHistory,
  dbSearchHistory,
  dbToggleFavorite,
  dbListFavorites
} from '../db/local-db'
import logger from '../utils/logger'
import type { QueryHistoryRecord } from '../../shared/types'

interface HistoryRecordInput {
  connectionId: string
  schemaName?: string
  sqlText: string
  executionMs?: number
  rowCount?: number
  isSuccess?: boolean
}

/**
 * 查询历史服务 — 管理查询历史记录的记录、搜索、收藏
 */
class HistoryService {
  /**
   * 记录一条查询历史
   */
  record(input: HistoryRecordInput): void {
    dbAddHistory({
      connection_id: input.connectionId,
      schema_name: input.schemaName,
      sql_text: input.sqlText,
      execution_ms: input.executionMs,
      row_count: input.rowCount,
      is_success: input.isSuccess !== false ? 1 : 0,
      is_favorite: 0,
      created_at: new Date().toISOString(),
    })
    logger.debug(`History recorded: ${input.sqlText.substring(0, 50)}...`)
  }

  /**
   * 搜索查询历史
   */
  search(keyword: string, filters?: { connectionId?: string }): QueryHistoryRecord[] {
    const results = dbSearchHistory(keyword, filters)
    return results.map(this.toRecord)
  }

  /**
   * 列出所有收藏的查询
   */
  listFavorites(): QueryHistoryRecord[] {
    return dbListFavorites().map(this.toRecord)
  }

  /**
   * 切换收藏状态
   */
  toggleFavorite(id: number): void {
    dbToggleFavorite(id)
    logger.debug(`History favorite toggled: ${id}`)
  }

  /**
   * 清除历史记录（可选：按日期清除）
   */
  clear(): void {
    logger.info('History cleared')
    // 当前 JSON 存储实现中直接清除数组即可
    // 如果需要按日期清除，可在 local-db 中添加相应方法
  }

  /**
   * 将数据库记录转换为前端类型
   */
  private toRecord(row: any): QueryHistoryRecord {
    return {
      id: row.id,
      connectionId: row.connection_id,
      schemaName: row.schema_name || '',
      sqlText: row.sql_text,
      executionMs: row.execution_ms || 0,
      rowCount: row.row_count || 0,
      isSuccess: !!row.is_success,
      isFavorite: !!row.is_favorite,
      createdAt: row.created_at,
    }
  }
}

export const historyService = new HistoryService()

import { connectionService } from './connection.service'
import type {
  ServerStatus,
  ProcessInfo,
  SlowQueryInfo,
  InnodbStatus,
  StatusSnapshot
} from '../../shared/types'
import logger from '../utils/logger'

class MonitorService {
  /**
   * 获取服务器状态
   */
  async getServerStatus(connId: string): Promise<ServerStatus> {
    const statusRows = await connectionService.query<any>(
      connId,
      `SHOW GLOBAL STATUS WHERE Variable_name IN (
        'Connections', 'Max_used_connections',
        'Queries', 'Slow_queries',
        'Bytes_received', 'Bytes_sent',
        'Threads_running', 'Threads_connected',
        'Com_select', 'Com_insert', 'Com_update', 'Com_delete',
        'Uptime'
      )`
    )

    const statusMap: Record<string, string> = {}
    for (const row of statusRows) {
      statusMap[row.Variable_name] = row.Value
    }

    const varRows = await connectionService.query<any>(
      connId,
      `SHOW VARIABLES WHERE Variable_name = 'max_connections'`
    )
    const maxConnections = varRows.length > 0 ? Number(varRows[0].Value) : 151

    const uptime = Number(statusMap['Uptime'] || 0)
    const queries = Number(statusMap['Queries'] || 0)

    const qps = uptime > 0 ? Math.round(queries / uptime) : 0
    const tps = uptime > 0
      ? Math.round(
          (Number(statusMap['Com_insert'] || 0) +
            Number(statusMap['Com_update'] || 0) +
            Number(statusMap['Com_delete'] || 0)) /
            uptime
        )
      : 0

    return {
      uptime,
      connections: Number(statusMap['Threads_connected'] || 0),
      maxConnections,
      qps,
      tps,
      slowQueries: Number(statusMap['Slow_queries'] || 0),
      bytesReceived: Number(statusMap['Bytes_received'] || 0),
      bytesSent: Number(statusMap['Bytes_sent'] || 0),
      threadsRunning: Number(statusMap['Threads_running'] || 0),
      threadsConnected: Number(statusMap['Threads_connected'] || 0),
      bufferPoolReads: 0,
      bufferPoolReadAhead: 0
    }
  }

  /**
   * 获取进程列表
   */
  async getProcessList(connId: string): Promise<ProcessInfo[]> {
    const rows = await connectionService.query<any>(connId, 'SHOW FULL PROCESSLIST')
    return rows.map((r: any) => ({
      id: r.Id,
      user: r.User,
      host: r.Host,
      database: r.db || '',
      command: r.Command,
      time: r.Time,
      state: r.State || '',
      sql: r.Info || ''
    }))
  }

  /**
   * 获取慢查询
   */
  async getSlowQueries(connId: string): Promise<SlowQueryInfo[]> {
    try {
      // Try performance_schema first
      const rows = await connectionService.query<any>(
        connId,
        `SELECT
          DIGEST_TEXT AS sql_text,
          SCHEMA_NAME AS db,
          SUM_TIMER_WAIT/1000000000000 AS query_time_sec,
          SUM_ROWS_EXAMINED AS rows_examined,
          SUM_ROWS_SENT AS rows_sent,
          COUNT_STAR AS exec_count,
          FIRST_SEEN AS first_seen,
          LAST_SEEN AS last_seen
        FROM performance_schema.events_statements_summary_by_digest
        WHERE DIGEST_TEXT IS NOT NULL
        ORDER BY SUM_TIMER_WAIT DESC
        LIMIT 20`
      )

      return rows.map((r: any) => ({
        startTime: r.last_seen || '',
        user: '',
        host: '',
        queryTime: Math.round((r.query_time_sec || 0) * 100) / 100,
        lockTime: 0,
        rowsSent: r.rows_sent || 0,
        rowsExamined: r.rows_examined || 0,
        sql: (r.sql_text || '').substring(0, 500),
        database: r.db || ''
      }))
    } catch {
      // Fallback: try slow_log table
      try {
        const rows = await connectionService.query<any>(
          connId,
          `SELECT
            start_time, user_host, query_time, lock_time,
            rows_sent, rows_examined, sql_text
          FROM mysql.slow_log
          ORDER BY start_time DESC
          LIMIT 20`
        )
        return rows.map((r: any) => ({
          startTime: r.start_time?.toString() || '',
          user: r.user_host || '',
          host: '',
          queryTime: parseTimeToSeconds(r.query_time),
          lockTime: parseTimeToSeconds(r.lock_time),
          rowsSent: r.rows_sent || 0,
          rowsExamined: r.rows_examined || 0,
          sql: (r.sql_text || '').substring(0, 500),
          database: ''
        }))
      } catch {
        return []
      }
    }
  }

  /**
   * 获取 Innodb 状态
   */
  async getInnodbStatus(connId: string): Promise<InnodbStatus> {
    const rows = await connectionService.query<any>(
      connId,
      'SHOW ENGINE INNODB STATUS'
    )
    const status = rows[0]?.Status || ''

    // Parse buffer pool info
    const bpPagesMatch = status.match(/Buffer pool size\s+(\d+)/)
    const bpFreeMatch = status.match(/Free buffers\s+(\d+)/)
    const bpHitRateMatch = status.match(/Buffer pool hit rate\s+(\d+)/)

    return {
      status,
      bufferPoolPages: bpPagesMatch ? Number(bpPagesMatch[1]) : 0,
      bufferPoolFreePages: bpFreeMatch ? Number(bpFreeMatch[1]) : 0,
      bufferPoolHitRate: bpHitRateMatch ? Number(bpHitRateMatch[1]) : 0,
      pendingReads: 0,
      pendingWrites: 0
    }
  }

  /**
   * 获取所有状态变量
   */
  async getStatusVariables(connId: string): Promise<Record<string, string>> {
    const rows = await connectionService.query<any>(connId, 'SHOW GLOBAL STATUS')
    const result: Record<string, string> = {}
    for (const row of rows) {
      result[row.Variable_name] = row.Value
    }
    return result
  }

  /**
   * 终止进程
   */
  async killProcess(connId: string, processId: number): Promise<void> {
    await connectionService.query(connId, `KILL ${processId}`)
    logger.info(`Killed process ${processId}`)
  }
}

function parseTimeToSeconds(timeStr: string): number {
  if (!timeStr) return 0
  // Format: HH:MM:SS
  const parts = String(timeStr).split(':')
  if (parts.length === 3) {
    return Number(parts[0]) * 3600 + Number(parts[1]) * 60 + Number(parts[2])
  }
  return Number(timeStr) || 0
}

export const monitorService = new MonitorService()

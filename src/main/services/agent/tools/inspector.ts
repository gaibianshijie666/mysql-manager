import { connectionService } from '../../connection.service'
import { registerTool, type AgentTool } from './index'
import type { AgentToolResult, InspectionItem } from '../../../../shared/types'
import logger from '../../../utils/logger'

interface InspectionCheck {
  category: string
  name: string
  sql: string
  evaluate: (rows: Record<string, unknown>[]) => Omit<InspectionItem, 'category'>
}

const ALL_CHECKS: InspectionCheck[] = [
  {
    category: 'connections',
    name: '连接数检查',
    sql: `SELECT
      (SELECT VARIABLE_VALUE FROM performance_schema.global_status WHERE VARIABLE_NAME = 'Threads_connected') AS current_connections,
      (SELECT VARIABLE_VALUE FROM performance_schema.global_variables WHERE VARIABLE_NAME = 'max_connections') AS max_connections`,
    evaluate(rows) {
      const current = Number(rows[0]?.current_connections || 0)
      const max = Number(rows[0]?.max_connections || 151)
      const ratio = current / max
      const status = ratio > 0.8 ? 'error' : ratio > 0.5 ? 'warning' : 'ok'
      return {
        name: '连接数使用率',
        status,
        value: `${current} / ${max} (${(ratio * 100).toFixed(1)}%)`,
        suggestion:
          status !== 'ok'
            ? `当前连接数占上限 ${(ratio * 100).toFixed(1)}%，考虑增大 max_connections 或排查连接泄漏`
            : undefined
      }
    }
  },
  {
    category: 'slow_queries',
    name: '慢查询检查',
    sql: `SELECT VARIABLE_VALUE AS slow_queries
      FROM performance_schema.global_status
      WHERE VARIABLE_NAME = 'Slow_queries'`,
    evaluate(rows) {
      const count = Number(rows[0]?.slow_queries || 0)
      const status = count > 1000 ? 'error' : count > 100 ? 'warning' : 'ok'
      return {
        name: '慢查询数量',
        status,
        value: `${count}`,
        suggestion:
          status !== 'ok' ? `累计 ${count} 条慢查询，建议开启慢查询日志并分析 TOP SQL` : undefined
      }
    }
  },
  {
    category: 'disk_usage',
    name: '磁盘使用检查',
    sql: `SELECT
        TABLE_NAME AS table_name,
        ROUND(DATA_LENGTH / 1024 / 1024, 2) AS data_mb,
        ROUND(INDEX_LENGTH / 1024 / 1024, 2) AS index_mb,
        TABLE_ROWS AS row_count
      FROM information_schema.TABLES
      WHERE TABLE_SCHEMA = DATABASE()
      ORDER BY DATA_LENGTH DESC
      LIMIT 10`,
    evaluate(rows) {
      if (rows.length === 0) {
        return { name: '磁盘使用（TOP 10 大表）', status: 'ok', value: '无数据' }
      }
      const totalMb = rows.reduce((sum, r) => sum + Number(r.data_mb || 0), 0)
      const lines = rows.map(
        (r) => `  ${r.table_name}: ${r.data_mb}MB 数据 + ${r.index_mb}MB 索引 (${r.row_count} 行)`
      )
      return {
        name: '磁盘使用（TOP 10 大表）',
        status: totalMb > 10240 ? 'warning' : 'ok',
        value: `总数据量 ~${totalMb.toFixed(1)}MB`,
        suggestion: lines.join('\n')
      }
    }
  },
  {
    category: 'cache',
    name: '缓存命中率检查',
    sql: `SELECT
      (SELECT VARIABLE_VALUE FROM performance_schema.global_status WHERE VARIABLE_NAME = 'Key_read_requests') AS read_requests,
      (SELECT VARIABLE_VALUE FROM performance_schema.global_status WHERE VARIABLE_NAME = 'Key_reads') AS reads_from_disk`,
    evaluate(rows) {
      const readRequests = Number(rows[0]?.read_requests || 1)
      const readsFromDisk = Number(rows[0]?.reads_from_disk || 0)
      const hitRate =
        readRequests > 0 ? ((1 - readsFromDisk / readRequests) * 100).toFixed(2) : 'N/A'
      const rate = Number(hitRate)
      const status = isNaN(rate) ? 'ok' : rate < 90 ? 'error' : rate < 95 ? 'warning' : 'ok'
      return {
        name: 'Key Buffer 命中率',
        status,
        value: `${hitRate}%`,
        suggestion:
          status !== 'ok' ? `Key Buffer 命中率 ${hitRate}%，建议增大 key_buffer_size` : undefined
      }
    }
  },
  {
    category: 'unused_indexes',
    name: '未使用索引检查',
    sql: `SELECT * FROM sys.schema_unused_indexes
      WHERE object_schema = DATABASE()
      LIMIT 20`,
    evaluate(rows) {
      const status = rows.length > 0 ? 'warning' : 'ok'
      const lines = rows.map((r) => `  ${r.object_table}.${r.index_name}`)
      return {
        name: '未使用索引',
        status,
        value: `${rows.length} 个未使用索引`,
        suggestion:
          rows.length > 0 ? `以下索引从未被使用，考虑删除:\n${lines.join('\n')}` : undefined
      }
    }
  },
  {
    category: 'redundant_indexes',
    name: '冗余索引检查',
    sql: `SELECT * FROM sys.schema_redundant_indexes
      WHERE table_schema = DATABASE()
      LIMIT 20`,
    evaluate(rows) {
      const status = rows.length > 0 ? 'warning' : 'ok'
      const lines = rows.map(
        (r) =>
          `  ${r.table_name}: 冗余索引 ${r.redundant_index_name} (已有 ${r.dominant_index_name})`
      )
      return {
        name: '冗余索引',
        status,
        value: `${rows.length} 个冗余索引`,
        suggestion:
          rows.length > 0 ? `以下索引为冗余索引，建议删除:\n${lines.join('\n')}` : undefined
      }
    }
  },
  {
    category: 'deadlocks',
    name: '死锁检查',
    sql: `SHOW ENGINE INNODB STATUS`,
    evaluate(rows) {
      const status = (rows[0]?.Status as string) || ''
      const deadlockSection = status.match(/LATEST DETECTED DEADLOCK[\s\S]*?(?=TRANSACTIONS|$)/i)
      const hasDeadlock = !!deadlockSection && deadlockSection[0].length > 100
      return {
        name: '最近死锁检测',
        status: hasDeadlock ? 'error' : 'ok',
        value: hasDeadlock ? '检测到最近有死锁' : '无最近死锁记录',
        suggestion: hasDeadlock ? '最近发生了死锁，建议检查事务隔离级别和加锁顺序' : undefined
      }
    }
  }
]

/**
 * Tool 5: run_inspection — 数据库健康巡检
 */
const runInspectionTool: AgentTool = {
  name: 'run_inspection',
  async execute(params, context): Promise<AgentToolResult> {
    const requestedCategories = params.categories as string[] | undefined
    const categories = requestedCategories?.length
      ? requestedCategories
      : ALL_CHECKS.map((c) => c.category)

    const checks = ALL_CHECKS.filter((c) => categories.includes(c.category))
    logger.info(`[run_inspection] categories=${categories.join(',')}`)

    const items: InspectionItem[] = []
    let errorCount = 0
    let warningCount = 0
    let privilegeIssue = false

    for (const check of checks) {
      try {
        const rows = await connectionService.query<Record<string, unknown>>(
          context.connectionId,
          check.sql
        )
        const result = check.evaluate(rows)
        items.push({ ...result, category: check.category })

        if (result.status === 'error') errorCount++
        if (result.status === 'warning') warningCount++
      } catch (err: any) {
        logger.warn(`[run_inspection] check '${check.name}' failed: ${err.message}`)
        if (/access denied|privilege|unknown (table|column)|doesn'?t exist/i.test(err.message)) {
          privilegeIssue = true
        }
        items.push({
          category: check.category,
          name: check.name,
          status: 'warning',
          value: privilegeIssue ? '无权限访问相关系统视图' : `检查失败: ${err.message}`
        })
        warningCount++
      }
    }

    // 健康评分 (100 - errors*15 - warnings*5, min 0)
    const healthScore = Math.max(0, 100 - errorCount * 15 - warningCount * 5)

    const statusEmoji = (s: string) => (s === 'ok' ? '✅' : s === 'warning' ? '⚠️' : '❌')
    const lines = items.map(
      (item) => `${statusEmoji(item.status)} [${item.category}] ${item.name}: ${item.value}`
    )
    let content = `🔍 健康巡检报告\n健康评分: ${healthScore}/100\n\n${lines.join('\n')}`

    const suggestions = items.filter((i) => i.suggestion)
    if (suggestions.length > 0) {
      content +=
        '\n\n💡 建议:\n' + suggestions.map((i) => `[${i.category}] ${i.suggestion}`).join('\n')
    }

    if (privilegeIssue) {
      content +=
        '\n\nℹ️ 部分检查依赖 performance_schema / sys / information_schema 视图，当前账号无权限访问已跳过。建议使用具备 PROCESS 权限的账号以获得完整巡检结果。'
    }

    return {
      content,
      riskLevel: 'read',
      data: {
        healthScore,
        items: items.map((i) => ({ ...i, sql: undefined }))
      } as Record<string, unknown>
    }
  }
}

registerTool(runInspectionTool)

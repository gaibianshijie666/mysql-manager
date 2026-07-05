import { connectionService } from '../../connection.service'
import { metadataService } from '../../metadata.service'
import { registerTool, type AgentTool } from './index'
import type { AgentToolResult, RiskLevel, ColumnInfo, IndexInfo, TableInfo } from '../../../../shared/types'
import logger from '../../../utils/logger'

/**
 * 检测 SQL 风险等级
 */
function detectRiskLevel(sql: string): RiskLevel {
  const normalized = sql.trim().toUpperCase()
  if (/^\s*(SELECT|SHOW|EXPLAIN|DESCRIBE|DESC)\s/i.test(normalized)) {
    return 'read'
  }
  if (/^\s*(INSERT|UPDATE|DELETE|REPLACE)\s/i.test(normalized)) {
    return 'write'
  }
  if (/^\s*(TRUNCATE|DROP\s+DATABASE)/i.test(normalized)) {
    return 'dangerous'
  }
  if (/^\s*(CREATE|ALTER|DROP|RENAME)\s/i.test(normalized)) {
    return 'ddl'
  }
  return 'write'
}

/**
 * 格式化查询结果为文本摘要
 */
function formatResultRows(rows: Record<string, unknown>[], limit = 20): string {
  if (rows.length === 0) return '（无结果）'
  const columns = Object.keys(rows[0])
  const header = columns.join(' | ')
  const separator = columns.map(() => '---').join(' | ')
  const dataLines = rows.slice(0, limit).map((row) =>
    columns.map((c) => String(row[c] ?? 'NULL')).join(' | ')
  )
  let text = `${header}\n${separator}\n${dataLines.join('\n')}`
  if (rows.length > limit) {
    text += `\n... 共 ${rows.length} 行（仅显示前 ${limit} 行）`
  }
  return text
}

// ===== Tool 1: execute_sql =====
const executeSqlTool: AgentTool = {
  name: 'execute_sql',
  async execute(params, context): Promise<AgentToolResult> {
    const sql = params.sql as string
    const purpose = params.purpose as string
    logger.info(`[execute_sql] purpose=${purpose}, sql=${sql}`)

    const riskLevel = detectRiskLevel(sql)
    if (riskLevel !== 'read') {
      return {
        content: `该 SQL 属于「${riskLevel}」操作，不能直接执行。请使用 generate_write_sql 工具生成待确认的 SQL。`,
        riskLevel,
        sql
      }
    }

    try {
      const rows = await connectionService.query<Record<string, unknown>>(
        context.connectionId,
        sql
      )
      const content = `查询结果（${rows.length} 行）:\n${formatResultRows(rows)}`
      return { content, riskLevel: 'read' }
    } catch (err: any) {
      logger.error(`[execute_sql] error: ${err.message}`)
      return {
        content: `SQL 执行失败: ${err.message}`,
        riskLevel: 'read'
      }
    }
  }
}

// ===== Tool 2: generate_write_sql =====
const generateWriteSqlTool: AgentTool = {
  name: 'generate_write_sql',
  async execute(params, _context): Promise<AgentToolResult> {
    const sql = params.sql as string
    const explanation = params.explanation as string
    const estimatedRows = (params.estimated_rows as number) | 0
    const riskLevel = detectRiskLevel(sql)

    return {
      content: `已生成待确认的 SQL:\n\n\`\`\`sql\n${sql}\n\`\`\`\n\n**说明**: ${explanation}\n**预估影响行数**: ${estimatedRows || '未知'}\n**风险等级**: ${riskLevel}\n\n请确认是否执行此 SQL。`,
      sql,
      riskLevel,
      data: { explanation, estimatedRows }
    }
  }
}

// ===== Tool 3: get_schema =====
const getSchemaTool: AgentTool = {
  name: 'get_schema',
  async execute(params, context): Promise<AgentToolResult> {
    const tableName = params.table_name as string | undefined
    logger.info(`[get_schema] database=${context.database}, table=${tableName || 'ALL'}`)

    try {
      if (tableName) {
        const columns = await metadataService.listColumns(
          context.connectionId,
          context.database,
          tableName
        )
        const indexes = await metadataService.listIndexes(
          context.connectionId,
          context.database,
          tableName
        )

        const colLines = columns.map(
          (c: ColumnInfo) =>
            `  ${c.name} ${c.type}${c.nullable ? '' : ' NOT NULL'}${c.isPrimaryKey ? ' PRIMARY KEY' : ''}${c.isAutoIncrement ? ' AUTO_INCREMENT' : ''}${c.defaultValue != null ? ` DEFAULT ${c.defaultValue}` : ''}${c.comment ? ` COMMENT '${c.comment}'` : ''}`
        )
        const idxLines = indexes.map(
          (idx: IndexInfo) =>
            `  INDEX ${idx.name} (${idx.columns.join(', ')})${idx.comment ? ` COMMENT '${idx.comment}'` : ''}`
        )

        const content = `表 \`${tableName}\` 结构:\n\n字段:\n${colLines.join('\n')}\n\n索引:\n${idxLines.join('\n') || '  无索引'}`
        return { content, riskLevel: 'read' }
      } else {
        const tables = await metadataService.listTables(
          context.connectionId,
          context.database
        )
        const lines = tables.map(
          (t: TableInfo) =>
            `  ${t.name} (${t.engine}, ${t.rowCount} 行, ${t.dataSize})${t.comment ? ` — ${t.comment}` : ''}`
        )
        const content = `数据库 \`${context.database}\` 共有 ${tables.length} 张表:\n\n${lines.join('\n')}`
        return { content, riskLevel: 'read' }
      }
    } catch (err: any) {
      logger.error(`[get_schema] error: ${err.message}`)
      return { content: `获取表结构失败: ${err.message}`, riskLevel: 'read' }
    }
  }
}

registerTool(executeSqlTool)
registerTool(generateWriteSqlTool)
registerTool(getSchemaTool)

export { detectRiskLevel }

import { connectionService } from '../../connection.service'
import { registerTool, type AgentTool } from './index'
import type { AgentToolResult } from '../../../../shared/types'
import logger from '../../../utils/logger'

/**
 * Tool 4: analyze_query_plan — 分析 SQL 执行计划
 */
const analyzeQueryPlanTool: AgentTool = {
  name: 'analyze_query_plan',
  async execute(params, context): Promise<AgentToolResult> {
    const sql = params.sql as string
    logger.info(`[analyze_query_plan] sql=${sql}`)

    try {
      const rows = await connectionService.query<Record<string, unknown>>(
        context.connectionId,
        `EXPLAIN ${sql}`
      )

      const warnings: string[] = []

      const lines = rows.map((row: Record<string, unknown>) => {
        const table = String(row.table || '')
        const type = String(row.type || '')
        const key = String(row.key || 'NULL')
        const rowsExamined = Number(row.rows || 0)
        const extra = String(row.Extra || '')

        if (type === 'ALL') {
          warnings.push(`表 \`${table}\` 使用了全表扫描 (type=ALL)，建议添加索引`)
        }
        if (extra.includes('Using filesort')) {
          warnings.push(`表 \`${table}\` 使用了 filesort，排序未走索引`)
        }
        if (extra.includes('Using temporary')) {
          warnings.push(`表 \`${table}\` 使用了临时表，建议优化 GROUP BY 或 DISTINCT`)
        }
        if (rowsExamined > 100000) {
          warnings.push(
            `表 \`${table}\` 扫描行数 ${rowsExamined} 过大，考虑添加索引或缩小查询范围`
          )
        }

        return `  table=${table} | type=${type} | key=${key} | rows=${rowsExamined} | Extra=${extra}`
      })

      let content = `执行计划:\n${lines.join('\n')}`
      if (warnings.length > 0) {
        content += `\n\n⚠️ 优化建议:\n${warnings.map((w) => `  - ${w}`).join('\n')}`
      } else {
        content += '\n\n✅ 执行计划看起来良好，未发现明显问题。'
      }

      return { content, riskLevel: 'read' }
    } catch (err: any) {
      logger.error(`[analyze_query_plan] error: ${err.message}`)
      return { content: `EXPLAIN 执行失败: ${err.message}`, riskLevel: 'read' }
    }
  }
}

registerTool(analyzeQueryPlanTool)

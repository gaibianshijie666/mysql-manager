import { connectionService } from '../../connection.service'
import { metadataService } from '../../metadata.service'
import { registerTool, type AgentTool } from './index'
import type { AgentToolResult, DataAnomaly, DataTrend } from '../../../../shared/types'
import logger from '../../../utils/logger'

interface ColumnMeta {
  name: string
  type: string
}

/**
 * 趋势分析：基于首个时间类型列，按天聚合近 30 天数据，判断升降趋势。
 */
async function detectTrends(
  connectionId: string,
  tableName: string,
  columns: ColumnMeta[]
): Promise<DataTrend[]> {
  const trends: DataTrend[] = []
  const timeCol = columns.find((c) => /date|time|year/i.test(c.type))
  if (!timeCol) return trends

  try {
    const trendSql = `SELECT DATE(\`${timeCol.name}\`) AS d, COUNT(*) AS cnt
      FROM \`${tableName}\`
      WHERE \`${timeCol.name}\` IS NOT NULL
        AND \`${timeCol.name}\` >= DATE_SUB(CURDATE(), INTERVAL 30 DAY)
      GROUP BY DATE(\`${timeCol.name}\`)
      ORDER BY d ASC
      LIMIT 30`
    const trendRows = await connectionService.query<Record<string, unknown>>(
      connectionId,
      trendSql
    )
    if (trendRows.length >= 2) {
      const half = Math.floor(trendRows.length / 2)
      const firstHalf = trendRows.slice(0, half).reduce((s, r) => s + Number(r.cnt || 0), 0)
      const secondHalf = trendRows.slice(half).reduce((s, r) => s + Number(r.cnt || 0), 0)
      const ratio = firstHalf > 0 ? (secondHalf - firstHalf) / firstHalf : 0
      const direction: DataTrend['direction'] =
        ratio > 0.15 ? 'up' : ratio < -0.15 ? 'down' : 'stable'
      const directionText = direction === 'up' ? '上升' : direction === 'down' ? '下降' : '平稳'
      trends.push({
        column: timeCol.name,
        direction,
        description: `近 30 天按天聚合，前半段 ${firstHalf} 行 / 后半段 ${secondHalf} 行，趋势${directionText}（变化 ${ratio > 0 ? '+' : ''}${(ratio * 100).toFixed(1)}%）`
      })
    }
  } catch (err: any) {
    logger.warn(`[analyze_table_data] trend analysis failed: ${err.message}`)
  }
  return trends
}

/**
 * Tool 6: analyze_table_data — 数据洞察
 */
const analyzeTableDataTool: AgentTool = {
  name: 'analyze_table_data',
  async execute(params, context): Promise<AgentToolResult> {
    const tableName = params.table_name as string
    const { connectionId, database } = context
    logger.info(`[analyze_table_data] table=${tableName}`)

    try {
      // 1. 获取列信息
      const columns = await metadataService.listColumns(connectionId, database, tableName)
      const columnNames = columns.map((c) => c.name)

      // 2. 获取总行数
      const countRows = await connectionService.query<Record<string, unknown>>(
        connectionId,
        `SELECT COUNT(*) AS total FROM \`${tableName}\``
      )
      const totalRows = Number(countRows[0]?.total || 0)

      if (totalRows === 0) {
        return {
          content: `表 \`${tableName}\` 当前无数据（0 行）`,
          riskLevel: 'read'
        }
      }

      // 3. 分析每列的 NULL 率和唯一值数
      const nullChecks = columnNames.map(
        (col) =>
          `SUM(CASE WHEN \`${col}\` IS NULL THEN 1 ELSE 0 END) AS ${col}_nulls, COUNT(DISTINCT \`${col}\`) AS ${col}_distinct`
      )
      const statsSql = `SELECT ${nullChecks.join(', ')} FROM \`${tableName}\``
      const statsRows = await connectionService.query<Record<string, unknown>>(
        connectionId,
        statsSql
      )
      const stats = statsRows[0] || {}

      // 4. 检测重复数据（选前 3 列组合）
      const checkCols = columnNames.slice(0, 3)
      const duplicateSql = `SELECT \`${checkCols.join('`, `')}\`, COUNT(*) AS cnt
        FROM \`${tableName}\`
        GROUP BY \`${checkCols.join('`, `')}\`
        HAVING COUNT(*) > 1
        LIMIT 10`
      const duplicateRows = await connectionService.query<Record<string, unknown>>(
        connectionId,
        duplicateSql
      )

      // 5. 汇总分析
      const anomalies: DataAnomaly[] = []
      let qualityScore = 100

      const columnStats = columnNames.map((col) => {
        const nullCount = Number(stats[`${col}_nulls`] || 0)
        const nullRate = ((nullCount / totalRows) * 100).toFixed(1)
        const distinctCount = Number(stats[`${col}_distinct`] || 0)

        if (nullCount > 0 && Number(nullRate) > 50) {
          anomalies.push({
            type: 'null_excess',
            description: `列 \`${col}\` NULL 率 ${nullRate}%，超过 50%`,
            column: col,
            count: nullCount
          })
          qualityScore -= 10
        }

        return `  ${col}: NULL率=${nullRate}%, 唯一值=${distinctCount}`
      })

      if (duplicateRows.length > 0) {
        anomalies.push({
          type: 'duplicate',
          description: `基于 (${checkCols.join(', ')}) 检测到 ${duplicateRows.length} 组重复数据`,
          count: duplicateRows.length
        })
        qualityScore -= 15
      }

      qualityScore = Math.max(0, qualityScore)

      // 6. 趋势分析
      const trends = await detectTrends(connectionId, tableName, columns as ColumnMeta[])

      let content = `📊 表 \`${tableName}\` 数据洞察\n\n`
      content += `总行数: ${totalRows}\n数据质量评分: ${qualityScore}/100\n\n`
      content += `列统计:\n${columnStats.join('\n')}`

      if (anomalies.length > 0) {
        content += `\n\n⚠️ 发现问题:\n${anomalies.map((a) => `  - ${a.description}`).join('\n')}`
      } else {
        content += '\n\n✅ 未发现明显数据异常。'
      }

      if (trends.length > 0) {
        content += `\n\n📈 趋势:\n${trends.map((t) => `  - ${t.description}`).join('\n')}`
      }

      return {
        content,
        riskLevel: 'read',
        data: { totalRows, qualityScore, anomalies, trends } as Record<string, unknown>
      }
    } catch (err: any) {
      logger.error(`[analyze_table_data] error: ${err.message}`)
      return { content: `数据分析失败: ${err.message}`, riskLevel: 'read' }
    }
  }
}

registerTool(analyzeTableDataTool)

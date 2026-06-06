import { connectionService } from './connection.service'
import type { ErDiagram, ErNode, ErEdge, ColumnInfo } from '../../shared/types'
import logger from '../utils/logger'

class ErDiagramService {
  /**
   * 从外键关系生成 ER 图
   */
  async generateFromForeignKeys(connId: string, schema: string): Promise<ErDiagram> {
    // 获取所有表
    const tables = await connectionService.query<any>(
      connId,
      `SELECT TABLE_NAME FROM information_schema.TABLES
      WHERE TABLE_SCHEMA = ? AND TABLE_TYPE = 'BASE TABLE'`,
      [schema]
    )

    // 获取所有表的列
    const nodes: ErNode[] = []
    let colIdx = 0
    const colsPerRow = 4
    const nodeWidth = 240
    const nodeHeight = 200

    for (const t of tables) {
      const columns = await this.getColumns(connId, schema, t.TABLE_NAME)
      const row = Math.floor(colIdx / colsPerRow)
      const col = colIdx % colsPerRow
      nodes.push({
        id: t.TABLE_NAME,
        tableName: t.TABLE_NAME,
        columns,
        position: {
          x: col * (nodeWidth + 60) + 40,
          y: row * (nodeHeight + 80) + 40
        }
      })
      colIdx++
    }

    // 获取外键关系
    const fkRows = await connectionService.query<any>(
      connId,
      `SELECT
        kcu.TABLE_NAME, kcu.COLUMN_NAME,
        kcu.REFERENCED_TABLE_NAME, kcu.REFERENCED_COLUMN_NAME
      FROM information_schema.KEY_COLUMN_USAGE kcu
      WHERE kcu.TABLE_SCHEMA = ?
        AND kcu.REFERENCED_TABLE_NAME IS NOT NULL`,
      [schema]
    )

    const edges: ErEdge[] = []
    const edgeSet = new Set<string>()
    for (const fk of fkRows) {
      const edgeId = `${fk.TABLE_NAME}:${fk.COLUMN_NAME}->${fk.REFERENCED_TABLE_NAME}:${fk.REFERENCED_COLUMN_NAME}`
      if (edgeSet.has(edgeId)) continue
      edgeSet.add(edgeId)
      edges.push({
        id: `fk-${fk.TABLE_NAME}-${fk.COLUMN_NAME}`,
        source: fk.TABLE_NAME,
        target: fk.REFERENCED_TABLE_NAME,
        sourceColumn: fk.COLUMN_NAME,
        targetColumn: fk.REFERENCED_COLUMN_NAME,
        type: 'foreign_key'
      })
    }

    return { nodes, edges }
  }

  /**
   * 从命名约定推断关系
   */
  async generateFromNamingConvention(connId: string, schema: string): Promise<ErDiagram> {
    // 获取所有表
    const tables = await connectionService.query<any>(
      connId,
      `SELECT TABLE_NAME FROM information_schema.TABLES
      WHERE TABLE_SCHEMA = ? AND TABLE_TYPE = 'BASE TABLE'`,
      [schema]
    )

    const tableNames = new Set(tables.map((t: any) => (t.TABLE_NAME as string).toLowerCase()))

    // 获取所有表的列
    const tableColumns = new Map<string, ColumnInfo[]>()
    const nodes: ErNode[] = []
    let colIdx = 0
    const colsPerRow = 4
    const nodeWidth = 240
    const nodeHeight = 200

    for (const t of tables) {
      const tableName = t.TABLE_NAME
      const columns = await this.getColumns(connId, schema, tableName)
      tableColumns.set(tableName.toLowerCase(), columns)
      const row = Math.floor(colIdx / colsPerRow)
      const col = colIdx % colsPerRow
      nodes.push({
        id: tableName,
        tableName,
        columns,
        position: {
          x: col * (nodeWidth + 60) + 40,
          y: row * (nodeHeight + 80) + 40
        }
      })
      colIdx++
    }

    const edges: ErEdge[] = []
    const edgeSet = new Set<string>()

    // 推断关系: 表中有 xxx_id 列 → 表 xxx 存在 id 列
    for (const t of tables) {
      const tableName = t.TABLE_NAME
      const columns = tableColumns.get(tableName.toLowerCase()) || []

      for (const col of columns) {
        const colName = col.name.toLowerCase()
        // Pattern: xxx_id or xxxId
        const match = colName.match(/^(.+)_id$/)
        if (match) {
          const refTablePattern = match[1]
          // Find matching table
          for (const otherTable of tables) {
            const otherName = otherTable.TABLE_NAME
            if (otherName.toLowerCase() === refTablePattern && otherName.toLowerCase() !== tableName.toLowerCase()) {
              const edgeId = `${tableName}:${col.name}->${otherName}:id`
              if (edgeSet.has(edgeId)) continue
              edgeSet.add(edgeId)
              edges.push({
                id: `inf-${tableName}-${col.name}`,
                source: tableName,
                target: otherName,
                sourceColumn: col.name,
                targetColumn: 'id',
                type: 'inferred'
              })
              break
            }
          }
        }
      }
    }

    return { nodes, edges }
  }

  // ---- Helpers ----

  private async getColumns(
    connId: string,
    schema: string,
    table: string
  ): Promise<ColumnInfo[]> {
    const rows = await connectionService.query<any>(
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

    return rows.map((r: any) => ({
      name: r.name,
      type: r.type,
      nullable: r.nullable === 'YES',
      defaultValue: r.defaultValue,
      isPrimaryKey: r.columnKey === 'PRI',
      isAutoIncrement: (r.extra || '').includes('auto_increment'),
      comment: r.comment || '',
      extra: r.extra || ''
    }))
  }
}

export const erDiagramService = new ErDiagramService()

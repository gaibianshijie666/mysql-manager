import { connectionService } from './connection.service'
import type {
  TableDefinition,
  TableAlteration,
  ColumnDefinition,
  IndexDefinition,
  ForeignKeyDefinition,
  ColumnInfo
} from '../../shared/types'
import logger from '../utils/logger'

class TableService {
  /**
   * 创建表
   */
  async createTable(connId: string, def: TableDefinition): Promise<void> {
    const ddl = this.generateDdl(def)
    logger.info(`Creating table ${def.schema}.${def.name}`)
    await connectionService.query(connId, ddl)
  }

  /**
   * 修改表
   */
  async alterTable(connId: string, alteration: TableAlteration): Promise<string[]> {
    const statements: string[] = []
    const { schema, tableName } = alteration
    const tb = `\`${schema}\`.\`${tableName}\``

    // 重命名
    if (alteration.newTableName) {
      statements.push(`RENAME TABLE ${tb} TO \`${schema}\`.\`${alteration.newTableName}\``)
    }

    // 添加列
    if (alteration.addColumns?.length) {
      for (const col of alteration.addColumns) {
        statements.push(`ALTER TABLE ${tb} ADD COLUMN ${this.columnDefToSql(col)}`)
      }
    }

    // 修改列
    if (alteration.modifyColumns?.length) {
      for (const { oldName, definition } of alteration.modifyColumns) {
        statements.push(
          `ALTER TABLE ${tb} CHANGE COLUMN \`${oldName}\` ${this.columnDefToSql(definition)}`
        )
      }
    }

    // 删除列
    if (alteration.dropColumns?.length) {
      for (const col of alteration.dropColumns) {
        statements.push(`ALTER TABLE ${tb} DROP COLUMN \`${col}\``)
      }
    }

    // 添加索引
    if (alteration.addIndexes?.length) {
      for (const idx of alteration.addIndexes) {
        const cols = idx.columns.map((c) => `\`${c}\``).join(', ')
        if (idx.isUnique) {
          statements.push(`ALTER TABLE ${tb} ADD UNIQUE INDEX \`${idx.name}\` (${cols})`)
        } else {
          statements.push(`ALTER TABLE ${tb} ADD INDEX \`${idx.name}\` (${cols})`)
        }
      }
    }

    // 删除索引
    if (alteration.dropIndexes?.length) {
      for (const idx of alteration.dropIndexes) {
        statements.push(`ALTER TABLE ${tb} DROP INDEX \`${idx}\``)
      }
    }

    // 添加外键
    if (alteration.addForeignKeys?.length) {
      for (const fk of alteration.addForeignKeys) {
        const cols = fk.columns.map((c) => `\`${c}\``).join(', ')
        const refCols = fk.refColumns.map((c) => `\`${c}\``).join(', ')
        statements.push(
          `ALTER TABLE ${tb} ADD CONSTRAINT \`${fk.name}\` FOREIGN KEY (${cols}) ` +
            `REFERENCES \`${schema}\`.\`${fk.refTable}\` (${refCols}) ` +
            `ON DELETE ${fk.onDelete} ON UPDATE ${fk.onUpdate}`
        )
      }
    }

    // 删除外键
    if (alteration.dropForeignKeys?.length) {
      for (const fk of alteration.dropForeignKeys) {
        statements.push(`ALTER TABLE ${tb} DROP FOREIGN KEY \`${fk}\``)
      }
    }

    // 修改引擎
    if (alteration.changeEngine) {
      statements.push(`ALTER TABLE ${tb} ENGINE = ${alteration.changeEngine}`)
    }

    // 修改字符集
    if (alteration.changeCharset || alteration.changeCollation) {
      let sql = `ALTER TABLE ${tb}`
      if (alteration.changeCharset) {
        sql += ` CHARACTER SET ${alteration.changeCharset}`
      }
      if (alteration.changeCollation) {
        sql += ` COLLATE ${alteration.changeCollation}`
      }
      statements.push(sql)
    }

    // 修改注释
    if (alteration.changeComment !== undefined) {
      statements.push(
        `ALTER TABLE ${tb} COMMENT = '${(alteration.changeComment || '').replace(/'/g, "\\'")}'`
      )
    }

    // 执行所有语句
    for (const sql of statements) {
      logger.info(`Alter table: ${sql}`)
      await connectionService.query(connId, sql)
    }

    return statements
  }

  /**
   * 删除表
   */
  async dropTable(
    connId: string,
    schema: string,
    table: string,
    cascade?: boolean
  ): Promise<void> {
    const sql = `DROP TABLE IF EXISTS \`${schema}\`.\`${table}\`${cascade ? ' CASCADE' : ''}`
    await connectionService.query(connId, sql)
    logger.info(`Dropped table ${schema}.${table}`)
  }

  /**
   * 获取表完整定义
   */
  async getDefinition(
    connId: string,
    schema: string,
    table: string
  ): Promise<TableDefinition> {
    // 获取列信息
    const colRows = await connectionService.query<any>(
      connId,
      `SELECT
        COLUMN_NAME, COLUMN_TYPE, IS_NULLABLE, COLUMN_DEFAULT, COLUMN_KEY,
        EXTRA, COLUMN_COMMENT, CHARACTER_SET_NAME, COLLATION_NAME
      FROM information_schema.COLUMNS
      WHERE TABLE_SCHEMA = ? AND TABLE_NAME = ?
      ORDER BY ORDINAL_POSITION`,
      [schema, table]
    )

    const columns: ColumnDefinition[] = colRows.map((row: any) => {
      const typeRaw = row.COLUMN_TYPE as string
      const parsed = this.parseColumnType(typeRaw)
      return {
        name: row.COLUMN_NAME,
        type: parsed.type,
        length: parsed.length,
        decimals: parsed.decimals,
        nullable: row.IS_NULLABLE === 'YES',
        defaultValue: row.COLUMN_DEFAULT,
        isAutoIncrement: (row.EXTRA || '').includes('auto_increment'),
        comment: row.COLUMN_COMMENT || '',
        charset: row.CHARACTER_SET_NAME || undefined,
        collation: row.COLLATION_NAME || undefined,
        onUpdate: (row.EXTRA || '').includes('on update') ? 'CURRENT_TIMESTAMP' : undefined,
        enumValues: parsed.enumValues
      }
    })

    // 获取索引
    const idxRows = await connectionService.query<any>(
      connId,
      `SELECT INDEX_NAME, NON_UNIQUE, GROUP_CONCAT(COLUMN_NAME ORDER BY SEQ_IN_INDEX) AS columns
      FROM information_schema.STATISTICS
      WHERE TABLE_SCHEMA = ? AND TABLE_NAME = ?
      GROUP BY INDEX_NAME, NON_UNIQUE`,
      [schema, table]
    )

    const indexes: IndexDefinition[] = idxRows
      .filter((r: any) => r.INDEX_NAME !== 'PRIMARY')
      .map((r: any) => ({
        name: r.INDEX_NAME,
        columns: r.columns ? r.columns.split(',') : [],
        isUnique: !r.NON_UNIQUE,
        type: 'BTREE' as const
      }))

    // 获取外键
    const fkRows = await connectionService.query<any>(
      connId,
      `SELECT
        kcu.CONSTRAINT_NAME, kcu.COLUMN_NAME, kcu.REFERENCED_TABLE_NAME,
        kcu.REFERENCED_COLUMN_NAME, rc.DELETE_RULE, rc.UPDATE_RULE
      FROM information_schema.KEY_COLUMN_USAGE kcu
      JOIN information_schema.REFERENTIAL_CONSTRAINTs rc
        ON kcu.CONSTRAINT_NAME = rc.CONSTRAINT_NAME
        AND kcu.TABLE_SCHEMA = rc.CONSTRAINT_SCHEMA
      WHERE kcu.TABLE_SCHEMA = ? AND kcu.TABLE_NAME = ?
        AND kcu.REFERENCED_TABLE_NAME IS NOT NULL`,
      [schema, table]
    )

    const fkMap = new Map<string, ForeignKeyDefinition>()
    for (const row of fkRows) {
      const name = row.CONSTRAINT_NAME
      if (!fkMap.has(name)) {
        fkMap.set(name, {
          name,
          columns: [],
          refTable: row.REFERENCED_TABLE_NAME,
          refColumns: [],
          onDelete: row.DELETE_RULE || 'NO ACTION',
          onUpdate: row.UPDATE_RULE || 'NO ACTION'
        })
      }
      fkMap.get(name)!.columns.push(row.COLUMN_NAME)
      fkMap.get(name)!.refColumns.push(row.REFERENCED_COLUMN_NAME)
    }

    // 获取表信息
    const tableRows = await connectionService.query<any>(
      connId,
      `SELECT ENGINE, TABLE_COMMENT, TABLE_COLLATION FROM information_schema.TABLES
      WHERE TABLE_SCHEMA = ? AND TABLE_NAME = ?`,
      [schema, table]
    )
    const tblInfo = tableRows[0] || {}

    // 提取主键列
    const pkColumns = colRows
      .filter((r: any) => r.COLUMN_KEY === 'PRI')
      .map((r: any) => r.COLUMN_NAME)

    return {
      schema,
      name: table,
      engine: tblInfo.ENGINE,
      comment: tblInfo.TABLE_COMMENT || '',
      charset: tblInfo.TABLE_COLLATION
        ? tblInfo.TABLE_COLLATION.split('_').slice(0, -1).join('_')
        : undefined,
      collation: tblInfo.TABLE_COLLATION || undefined,
      columns,
      primaryKey: pkColumns.length > 0 ? { columns: pkColumns } : undefined,
      indexes,
      foreignKeys: Array.from(fkMap.values())
    }
  }

  /**
   * 生成 CREATE TABLE DDL
   */
  generateDdl(def: TableDefinition): string {
    const lines: string[] = []
    const tb = `\`${def.schema}\`.\`${def.name}\``

    for (const col of def.columns) {
      lines.push(`  ${this.columnDefToSql(col)}`)
    }

    // 主键
    if (def.primaryKey && def.primaryKey.columns.length > 0) {
      const pkCols = def.primaryKey.columns.map((c) => `\`${c}\``).join(', ')
      lines.push(`  PRIMARY KEY (${pkCols})`)
    }

    // 索引
    for (const idx of def.indexes) {
      const cols = idx.columns.map((c) => `\`${c}\``).join(', ')
      if (idx.isUnique) {
        lines.push(`  UNIQUE KEY \`${idx.name}\` (${cols})`)
      } else {
        lines.push(`  KEY \`${idx.name}\` (${cols})`)
      }
    }

    // 外键
    for (const fk of def.foreignKeys) {
      const cols = fk.columns.map((c) => `\`${c}\``).join(', ')
      const refCols = fk.refColumns.map((c) => `\`${c}\``).join(', ')
      lines.push(
        `  CONSTRAINT \`${fk.name}\` FOREIGN KEY (${cols}) ` +
          `REFERENCES \`${def.schema}\`.\`${fk.refTable}\` (${refCols}) ` +
          `ON DELETE ${fk.onDelete} ON UPDATE ${fk.onUpdate}`
      )
    }

    let ddl = `CREATE TABLE ${tb} (\n${lines.join(',\n')}\n)`
    const suffixes: string[] = []

    if (def.engine) suffixes.push(`ENGINE = ${def.engine}`)
    if (def.charset) suffixes.push(`DEFAULT CHARSET = ${def.charset}`)
    if (def.collation) suffixes.push(`COLLATE = ${def.collation}`)
    if (def.comment) suffixes.push(`COMMENT = '${def.comment.replace(/'/g, "\\'")}'`)

    if (suffixes.length) ddl += ' ' + suffixes.join(' ')

    return ddl
  }

  /**
   * 获取可用引擎
   */
  async getEngines(connId: string): Promise<string[]> {
    const rows = await connectionService.query<any>(connId, 'SHOW ENGINES')
    return rows
      .filter((r: any) => r.Support === 'YES' || r.Support === 'DEFAULT')
      .map((r: any) => r.Engine as string)
  }

  /**
   * 获取可用字符集
   */
  async getCharsets(connId: string): Promise<string[]> {
    const rows = await connectionService.query<any>(connId, 'SHOW CHARACTER SET')
    return rows.map((r: any) => r.Charset as string)
  }

  /**
   * 获取可用排序规则
   */
  async getCollations(connId: string, charset?: string): Promise<string[]> {
    let sql = 'SHOW COLLATION'
    const params: string[] = []
    if (charset) {
      sql += ' WHERE Charset = ?'
      params.push(charset)
    }
    const rows = await connectionService.query<any>(connId, sql, params)
    return rows.map((r: any) => r.Collation as string)
  }

  // ---- Helpers ----

  private columnDefToSql(col: ColumnDefinition): string {
    let sql = `\`${col.name}\` ${this.getColumnTypeSql(col)}`

    if (!col.nullable) sql += ' NOT NULL'
    else sql += ' NULL'

    if (col.isAutoIncrement) {
      sql += ' AUTO_INCREMENT'
    } else if (col.defaultValue !== undefined && col.defaultValue !== null) {
      if (col.defaultValue.toUpperCase() === 'CURRENT_TIMESTAMP') {
        sql += ` DEFAULT CURRENT_TIMESTAMP`
      } else if (col.defaultValue.toUpperCase() === 'NULL') {
        sql += ` DEFAULT NULL`
      } else {
        sql += ` DEFAULT '${col.defaultValue.replace(/'/g, "\\'")}'`
      }
    }

    if (col.onUpdate) {
      sql += ` ON UPDATE ${col.onUpdate}`
    }

    if (col.comment) {
      sql += ` COMMENT '${col.comment.replace(/'/g, "\\'")}'`
    }

    return sql
  }

  private getColumnTypeSql(col: ColumnDefinition): string {
    const type = col.type.toUpperCase()

    if (['ENUM', 'SET'].includes(type) && col.enumValues?.length) {
      const vals = col.enumValues.map((v) => `'${v.replace(/'/g, "\\'")}'`).join(',')
      return `${type}(${vals})`
    }

    if (col.length !== undefined && col.length > 0) {
      if (col.decimals !== undefined) {
        return `${type}(${col.length},${col.decimals})`
      }
      return `${type}(${col.length})`
    }

    return type
  }

  private parseColumnType(typeRaw: string): {
    type: string
    length?: number
    decimals?: number
    enumValues?: string[]
  } {
    const match = typeRaw.match(/^(\w+)\((.+)\)$/)
    if (!match) return { type: typeRaw.toUpperCase() }

    const baseType = match[1].toUpperCase()
    const inner = match[2]

    if (['ENUM', 'SET'].includes(baseType)) {
      return {
        type: baseType,
        enumValues: inner.split(',').map((v) => v.replace(/^'(.+)'$/, '$1'))
      }
    }

    const parts = inner.split(',').map(Number)
    return {
      type: baseType,
      length: parts[0],
      decimals: parts.length > 1 ? parts[1] : undefined
    }
  }
}

export const tableService = new TableService()

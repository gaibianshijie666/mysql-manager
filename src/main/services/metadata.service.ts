import { connectionService } from './connection.service'
import type {
  DatabaseInfo,
  TableInfo,
  ColumnInfo,
  IndexInfo,
  ViewInfo,
  ProcedureInfo,
  TriggerInfo
} from '../../shared/types'
import logger from '../utils/logger'

class MetadataService {
  /**
   * 获取数据库列表
   */
  async listDatabases(connId: string): Promise<DatabaseInfo[]> {
    const rows = await connectionService.query<any>(connId,
      `SELECT
        SCHEMA_NAME AS name,
        DEFAULT_CHARACTER_SET_NAME AS charset,
        (SELECT COUNT(*) FROM information_schema.TABLES T WHERE T.TABLE_SCHEMA = S.SCHEMA_NAME) AS tableCount
      FROM information_schema.SCHEMATA S
      ORDER BY SCHEMA_NAME`
    )

    const systemDbs = ['information_schema', 'mysql', 'performance_schema', 'sys']

    return rows.map((row) => ({
      name: row.name,
      charset: row.charset,
      tableCount: row.tableCount || 0,
      isSystem: systemDbs.includes(row.name)
    }))
  }

  /**
   * 获取数据库表列表
   */
  async listTables(connId: string, schema: string): Promise<TableInfo[]> {
    const rows = await connectionService.query<any>(connId,
      `SELECT
        TABLE_NAME AS name,
        ENGINE AS engine,
        TABLE_ROWS AS rowCount,
        DATA_LENGTH AS dataSize,
        TABLE_COMMENT AS comment,
        TABLE_TYPE AS type
      FROM information_schema.TABLES
      WHERE TABLE_SCHEMA = ?
      ORDER BY TABLE_NAME`,
      [schema]
    )

    return rows.map((row) => ({
      name: row.name,
      engine: row.engine || '',
      rowCount: row.rowCount || 0,
      dataSize: formatBytes(row.dataSize),
      comment: row.comment || '',
      type: row.type === 'VIEW' ? 'view' : 'table'
    }))
  }

  /**
   * 获取表的列信息
   */
  async listColumns(connId: string, schema: string, table: string): Promise<ColumnInfo[]> {
    const rows = await connectionService.query<any>(connId,
      `SELECT
        COLUMN_NAME AS name,
        COLUMN_TYPE AS type,
        IS_NULLABLE AS nullable,
        COLUMN_DEFAULT AS defaultValue,
        COLUMN_KEY AS columnKey,
        EXTRA AS extra,
        COLUMN_COMMENT AS comment
      FROM information_schema.COLUMNS
      WHERE TABLE_SCHEMA = ? AND TABLE_NAME = ?
      ORDER BY ORDINAL_POSITION`,
      [schema, table]
    )

    return rows.map((row) => ({
      name: row.name,
      type: row.type,
      nullable: row.nullable === 'YES',
      defaultValue: row.defaultValue,
      isPrimaryKey: row.columnKey === 'PRI',
      isAutoIncrement: (row.extra || '').includes('auto_increment'),
      comment: row.comment || '',
      extra: row.extra || ''
    }))
  }

  /**
   * 获取表的索引信息
   */
  async listIndexes(connId: string, schema: string, table: string): Promise<IndexInfo[]> {
    const rows = await connectionService.query<any>(connId,
      `SELECT
        INDEX_NAME AS name,
        GROUP_CONCAT(COLUMN_NAME ORDER BY SEQ_IN_INDEX) AS columns,
        NON_UNIQUE AS nonUnique,
        INDEX_NAME AS isPrimary
      FROM information_schema.STATISTICS
      WHERE TABLE_SCHEMA = ? AND TABLE_NAME = ?
      GROUP BY INDEX_NAME, NON_UNIQUE`,
      [schema, table]
    )

    return rows.map((row) => ({
      name: row.name,
      columns: row.columns ? row.columns.split(',') : [],
      isUnique: !row.nonUnique,
      isPrimary: row.name === 'PRIMARY',
      type: row.name === 'PRIMARY' ? 'PRIMARY' : (!row.nonUnique ? 'UNIQUE' : 'INDEX')
    }))
  }

  /**
   * 获取视图列表
   */
  async listViews(connId: string, schema: string): Promise<ViewInfo[]> {
    const rows = await connectionService.query<any>(connId,
      `SELECT TABLE_NAME AS name, VIEW_DEFINITION AS definition
      FROM information_schema.VIEWS
      WHERE TABLE_SCHEMA = ?`,
      [schema]
    )

    return rows.map((row) => ({
      name: row.name,
      definition: row.definition || ''
    }))
  }

  /**
   * 获取存储过程和函数列表
   */
  async listProcedures(connId: string, schema: string): Promise<ProcedureInfo[]> {
    const rows = await connectionService.query<any>(connId,
      `SELECT ROUTINE_NAME AS name, ROUTINE_TYPE AS type, ROUTINE_DEFINITION AS definition
      FROM information_schema.ROUTINES
      WHERE ROUTINE_SCHEMA = ?`,
      [schema]
    )

    return rows.map((row) => ({
      name: row.name,
      type: row.type === 'FUNCTION' ? 'FUNCTION' : 'PROCEDURE',
      definition: row.definition || ''
    }))
  }

  /**
   * 获取触发器列表
   */
  async listTriggers(connId: string, schema: string): Promise<TriggerInfo[]> {
    const rows = await connectionService.query<any>(connId,
      `SELECT TRIGGER_NAME AS name, EVENT_MANIPULATION AS event,
        EVENT_OBJECT_TABLE AS table, ACTION_TIMING AS timing,
        ACTION_STATEMENT AS definition
      FROM information_schema.TRIGGERS
      WHERE TRIGGER_SCHEMA = ?`,
      [schema]
    )

    return rows.map((row) => ({
      name: row.name,
      event: row.event,
      table: row.table,
      timing: row.timing,
      definition: row.definition || ''
    }))
  }

  /**
   * 获取表的 DDL 语句
   */
  async getTableDdl(connId: string, schema: string, table: string): Promise<string> {
    const result = await connectionService.query<any>(connId,
      `SHOW CREATE TABLE \`${schema}\`.\`${table}\``
    )
    if (result.length > 0) {
      return result[0]['Create Table'] || result[0]['Create View'] || ''
    }
    return ''
  }
}

function formatBytes(bytes: number): string {
  if (!bytes || bytes === 0) return '0 B'
  const k = 1024
  const sizes = ['B', 'KB', 'MB', 'GB']
  const i = Math.floor(Math.log(bytes) / Math.log(k))
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i]
}

export const metadataService = new MetadataService()

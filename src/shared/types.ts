// ===== 连接管理相关类型 =====

export interface SshTunnelConfig {
  host: string
  port: number
  username: string
  password?: string
  privateKey?: string
  passphrase?: string
}

export interface ConnectionConfig {
  id: string
  name: string
  groupName: string
  host: string
  port: number
  username: string
  password: string
  defaultSchema?: string
  charset: string
  useSsl: boolean
  autoReconnect: boolean
  ssh?: SshTunnelConfig
  connectionTimeout: number
  color?: string
  sortOrder: number
  createdAt: string
  updatedAt: string
}

export interface ConnectionTestResult {
  success: boolean
  version?: string
  message: string
}

// ===== 数据库元数据类型 =====

export interface DatabaseInfo {
  name: string
  charset: string
  tableCount: number
  isSystem: boolean
}

export interface TableInfo {
  name: string
  engine: string
  rowCount: number
  dataSize: string
  comment: string
  type: 'table' | 'view'
}

export interface ColumnInfo {
  name: string
  type: string
  length?: number
  nullable: boolean
  defaultValue?: string
  isPrimaryKey: boolean
  isAutoIncrement: boolean
  comment: string
  extra?: string
}

export interface IndexInfo {
  name: string
  columns: string[]
  isUnique: boolean
  isPrimary: boolean
  type: string
  comment?: string
}

export interface ViewInfo {
  name: string
  definition: string
}

export interface ProcedureInfo {
  name: string
  type: 'PROCEDURE' | 'FUNCTION'
  definition: string
}

export interface TriggerInfo {
  name: string
  event: string
  table: string
  timing: string
  definition: string
}

// ===== 查询相关类型 =====

export interface QueryResult {
  columns: string[]
  rows: Record<string, unknown>[]
  executionTimeMs: number
  affectedRows: number
  message: string
  isError: boolean
  isResultSet: boolean
  /** 本次执行的服务端追踪 ID（用于取消查询） */
  queryId?: string
  /** 是否被用户取消（KILL QUERY） */
  cancelled?: boolean
}

export interface QueryOptions {
  limit?: number
  timeout?: number
}

// ===== 数据管理类型 =====

export interface DataPageOptions {
  whereClause?: string
  orderBy?: string
  pageNum: number
  pageSize: number
}

export interface DataPageResult {
  columns: ColumnInfo[]
  rows: Record<string, unknown>[]
  totalRows: number
  pageNum: number
  pageSize: number
}

// ===== 表管理类型 (Phase 4) =====

export interface ColumnDefinition {
  name: string
  type: string
  length?: number
  decimals?: number
  nullable: boolean
  defaultValue?: string
  isAutoIncrement: boolean
  comment: string
  charset?: string
  collation?: string
  onUpdate?: string
  enumValues?: string[]
}

export interface PrimaryKeyDefinition {
  columns: string[]
  name?: string
}

export interface IndexDefinition {
  name: string
  columns: string[]
  isUnique: boolean
  type: 'BTREE' | 'HASH' | 'FULLTEXT' | 'SPATIAL'
  comment?: string
}

export interface ForeignKeyDefinition {
  name: string
  columns: string[]
  refTable: string
  refColumns: string[]
  onDelete: 'CASCADE' | 'SET NULL' | 'NO ACTION' | 'RESTRICT'
  onUpdate: 'CASCADE' | 'SET NULL' | 'NO ACTION' | 'RESTRICT'
}

export interface TableDefinition {
  schema: string
  name: string
  charset?: string
  collation?: string
  engine?: string
  comment?: string
  columns: ColumnDefinition[]
  primaryKey?: PrimaryKeyDefinition
  indexes: IndexDefinition[]
  foreignKeys: ForeignKeyDefinition[]
}

export interface TableAlteration {
  schema: string
  tableName: string
  newTableName?: string
  addColumns?: ColumnDefinition[]
  modifyColumns?: { oldName: string; definition: ColumnDefinition }[]
  dropColumns?: string[]
  addIndexes?: IndexDefinition[]
  dropIndexes?: string[]
  addForeignKeys?: ForeignKeyDefinition[]
  dropForeignKeys?: string[]
  changeEngine?: string
  changeCharset?: string
  changeCollation?: string
  changeComment?: string
}

// ===== 导入导出类型 (Phase 5) =====

export interface ExportOptions {
  schema: string
  tables?: string[]
  format: 'sql' | 'csv' | 'json' | 'excel'
  includeSchema: boolean
  includeData: boolean
  includeRoutines: boolean
  includeTriggers: boolean
  outputPath: string
  delimiter?: string
}

export interface ImportOptions {
  schema: string
  table?: string
  format: 'sql' | 'csv' | 'json' | 'excel'
  filePath: string
  delimiter?: string
  hasHeader?: boolean
  createTable?: boolean
}

export interface ImportExportProgress {
  percent: number
  currentTable?: string
  totalTables?: number
  processedRows?: number
  totalRows?: number
  status: 'running' | 'completed' | 'error'
  message?: string
}

export interface ImportResult {
  success: boolean
  message: string
  rowsAffected: number
  errors: string[]
}

// ===== 用户权限管理类型 (Phase 5) =====

export interface UserInfo {
  username: string
  host: string
  grants: GrantInfo[]
}

export interface GrantInfo {
  privilege: string
  schema: string
  table: string
  grantOption: boolean
}

export interface CreateUserInput {
  username: string
  host: string
  password: string
}

export interface GrantInput {
  username: string
  host: string
  privileges: string[]
  schema?: string
  table?: string
  grantOption: boolean
}

// ===== 备份恢复类型 (Phase 5) =====

export interface BackupConfig {
  connectionId: string
  connectionConfig: ConnectionConfig
  databases: string[]
  tables?: string[]
  includeSchema: boolean
  includeData: boolean
  includeRoutines: boolean
  includeTriggers: boolean
  compress: boolean
  singleTransaction: boolean
  outputPath: string
}

export interface RestoreConfig {
  connectionId: string
  connectionConfig: ConnectionConfig
  filePath: string
  database?: string
}

export interface BackupProgress {
  percent: number
  currentTable?: string
  status: 'running' | 'completed' | 'error'
  message?: string
  outputPath?: string
}

// ===== 性能监控类型 (Phase 6) =====

export interface ServerStatus {
  uptime: number
  connections: number
  maxConnections: number
  qps: number
  tps: number
  slowQueries: number
  bytesReceived: number
  bytesSent: number
  threadsRunning: number
  threadsConnected: number
  bufferPoolReads: number
  bufferPoolReadAhead: number
  totalQueries: number
  totalWrites: number
}

export interface ProcessInfo {
  id: number
  user: string
  host: string
  database: string
  command: string
  time: number
  state: string
  sql: string
}

export interface SlowQueryInfo {
  startTime: string
  user: string
  host: string
  queryTime: number
  lockTime: number
  rowsSent: number
  rowsExamined: number
  sql: string
  database: string
  execCount?: number
  avgQueryTime?: number
}

export interface InnodbStatus {
  status: string
  bufferPoolPages: number
  bufferPoolFreePages: number
  bufferPoolHitRate: number
  pendingReads: number
  pendingWrites: number
  rowInserts: number
  rowUpdates: number
  rowDeletes: number
  rowReads: number
  lastDeadlock: string | null
}

export interface StatusSnapshot {
  timestamp: number
  status: ServerStatus
}

// ===== EXPLAIN 结果 =====
export interface ExplainRow {
  id: number | null
  selectType: string | null
  table: string | null
  type: string | null
  key: string | null
  rows: number | null
  extra: string | null
  [k: string]: string | number | null
}

export interface ExplainResult {
  ok: boolean
  rows: ExplainRow[]
  error?: string
  analyzed: boolean
  sql: string
}

// ===== ER 图类型 (Phase 6) =====

export interface ErNode {
  id: string
  tableName: string
  columns: ColumnInfo[]
  position: { x: number; y: number }
}

export interface ErEdge {
  id: string
  source: string
  target: string
  sourceColumn: string
  targetColumn: string
  type: 'foreign_key' | 'inferred'
}

export interface ErDiagram {
  nodes: ErNode[]
  edges: ErEdge[]
}

// ===== 查询历史类型 =====

export interface QueryHistoryRecord {
  id: number
  connectionId: string
  schemaName: string
  sqlText: string
  executionMs: number
  rowCount: number
  isSuccess: boolean
  isFavorite: boolean
  createdAt: string
}

// ===== 树节点类型 =====

export type TreeNodeType =
  | 'root'
  | 'connection'
  | 'database'
  | 'tables-group'
  | 'views-group'
  | 'procedures-group'
  | 'triggers-group'
  | 'table'
  | 'view'
  | 'procedure'
  | 'trigger'
  | 'column'
  | 'index'
  | 'primary-key'

export interface TreeNodeData {
  key: string
  title: string
  type: TreeNodeType
  icon?: string
  isLeaf: boolean
  connectionId?: string
  schema?: string
  table?: string
  extra?: unknown
}

// ===== 工作区标签页类型 =====

export type TabType =
  | 'sql-editor'
  | 'data-browser'
  | 'table-designer'
  | 'monitor'
  | 'er-diagram'
  | 'user-manager'
  | 'backup-restore'
  | 'import-export'
  | 'agent-center'

export interface Tab {
  id: string
  type: TabType
  title: string
  icon: string
  connectionId?: string
  schema?: string
  table?: string
  props?: Record<string, unknown>
}

// ===== 错误类型 =====

export class AppError extends Error {
  code: string
  details?: unknown

  constructor(code: string, message: string, details?: unknown) {
    super(message)
    this.code = code
    this.details = details
  }
}

export class ConnectionError extends AppError {
  constructor(message: string, details?: unknown) {
    super('CONNECTION_ERROR', message, details)
  }
}

export class QueryError extends AppError {
  constructor(message: string, details?: unknown) {
    super('QUERY_ERROR', message, details)
  }
}

// ===== Agent 相关类型 =====

export type RiskLevel = 'read' | 'write' | 'ddl' | 'dangerous'

export interface AgentMessage {
  id: string
  role: 'user' | 'assistant' | 'system' | 'tool'
  content: string
  timestamp: number
  sql?: string
  riskLevel?: RiskLevel
  toolCallId?: string
  toolName?: string
  isStreaming?: boolean
}

export interface AgentConversation {
  id: string
  connectionId: string
  database: string
  title: string
  messages: AgentMessage[]
  createdAt: number
  updatedAt: number
}

export interface AgentToolResult {
  content: string
  sql?: string
  riskLevel?: RiskLevel
  data?: Record<string, unknown>
}

export interface AgentApprovalRequest {
  id: string
  sql: string
  riskLevel: RiskLevel
  explanation: string
  estimatedRows?: number
}

export interface InspectionReport {
  id: string
  connectionId: string
  database: string
  healthScore: number
  items: InspectionItem[]
  createdAt: number
}

export interface InspectionItem {
  category: string
  name: string
  status: 'ok' | 'warning' | 'error'
  value: string
  suggestion?: string
  sql?: string
}

export interface DataInsightReport {
  id: string
  connectionId: string
  database: string
  table: string
  qualityScore: number
  anomalies: DataAnomaly[]
  trends: DataTrend[]
  createdAt: number
}

export interface DataAnomaly {
  type: 'duplicate' | 'null_excess' | 'orphan' | 'type_mismatch'
  description: string
  column?: string
  count?: number
  sql?: string
}

export interface DataTrend {
  column: string
  direction: 'up' | 'down' | 'stable'
  description: string
}

export interface AgentSettings {
  apiKey: string
  model: 'deepseek-chat' | 'deepseek-coder'
  autoInspect: boolean
  inspectInterval: 'daily' | 'weekly'
  confirmLevels: RiskLevel[]
}

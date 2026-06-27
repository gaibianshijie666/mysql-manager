// IPC 通道常量
export const IPC_CHANNELS = {
  // 连接管理
  CONNECTION_TEST: 'connection:test',
  CONNECTION_SAVE: 'connection:save',
  CONNECTION_DELETE: 'connection:delete',
  CONNECTION_LIST: 'connection:list',
  CONNECTION_CONNECT: 'connection:connect',
  CONNECTION_DISCONNECT: 'connection:disconnect',
  CONNECTION_UPDATE: 'connection:update',

  // 元数据
  METADATA_LIST_DATABASES: 'metadata:listDatabases',
  METADATA_LIST_TABLES: 'metadata:listTables',
  METADATA_LIST_COLUMNS: 'metadata:listColumns',
  METADATA_LIST_INDEXES: 'metadata:listIndexes',
  METADATA_LIST_VIEWS: 'metadata:listViews',
  METADATA_LIST_PROCEDURES: 'metadata:listProcedures',
  METADATA_LIST_TRIGGERS: 'metadata:listTriggers',
  METADATA_GET_TABLE_DDL: 'metadata:getTableDdl',

  // 查询
  QUERY_EXECUTE: 'query:execute',
  QUERY_CANCEL: 'query:cancel',
  QUERY_EXPLAIN: 'query:explain',
  QUERY_FORMAT: 'query:format',

  // 表管理 (Phase 4)
  TABLE_CREATE: 'table:create',
  TABLE_ALTER: 'table:alter',
  TABLE_DROP: 'table:drop',
  TABLE_GET_DEFINITION: 'table:getDefinition',
  TABLE_GENERATE_DDL: 'table:generateDdl',
  TABLE_COPY: 'table:copy',
  TABLE_RENAME: 'table:rename',
  TABLE_GET_ENGINES: 'table:getEngines',
  TABLE_GET_CHARSETS: 'table:getCharsets',
  TABLE_GET_COLLATIONS: 'table:getCollations',

  // 数据管理 (Phase 5)
  DATA_GET_PAGE: 'data:getPage',
  DATA_INSERT_ROW: 'data:insertRow',
  DATA_UPDATE_ROW: 'data:updateRow',
  DATA_DELETE_ROWS: 'data:deleteRows',
  DATA_GET_PRIMARY_KEYS: 'data:getPrimaryKeys',
  DATA_GET_ROW_COUNT: 'data:getRowCount',

  // 导入导出 (Phase 5)
  IMPORT_EXPORT_EXPORT_SQL: 'importExport:exportSql',
  IMPORT_EXPORT_EXPORT_CSV: 'importExport:exportCsv',
  IMPORT_EXPORT_EXPORT_JSON: 'importExport:exportJson',
  IMPORT_EXPORT_EXPORT_EXCEL: 'importExport:exportExcel',
  IMPORT_EXPORT_IMPORT_SQL: 'importExport:importSql',
  IMPORT_EXPORT_IMPORT_CSV: 'importExport:importCsv',
  IMPORT_EXPORT_IMPORT_JSON: 'importExport:importJson',
  IMPORT_EXPORT_IMPORT_EXCEL: 'importExport:importExcel',
  IMPORT_EXPORT_ON_PROGRESS: 'importExport:progress',

  // 用户权限管理 (Phase 5)
  USER_LIST: 'user:list',
  USER_CREATE: 'user:create',
  USER_DROP: 'user:drop',
  USER_SET_PASSWORD: 'user:setPassword',
  USER_SHOW_GRANTS: 'user:showGrants',
  USER_GRANT: 'user:grant',
  USER_REVOKE: 'user:revoke',

  // 备份恢复 (Phase 5)
  BACKUP_START: 'backup:start',
  BACKUP_RESTORE: 'backup:restore',
  BACKUP_ON_PROGRESS: 'backup:progress',

  // 性能监控 (Phase 6)
  MONITOR_GET_STATUS: 'monitor:getStatus',
  MONITOR_GET_PROCESS_LIST: 'monitor:getProcessList',
  MONITOR_GET_SLOW_QUERIES: 'monitor:getSlowQueries',
  MONITOR_GET_INNODB_STATUS: 'monitor:getInnodbStatus',
  MONITOR_GET_STATUS_VARIABLES: 'monitor:getStatusVariables',
  MONITOR_KILL_PROCESS: 'monitor:killProcess',

  // ER 图 (Phase 6)
  ER_GENERATE_FROM_FK: 'er:generateFromFk',
  ER_GENERATE_FROM_NAMING: 'er:generateFromNaming',
  ER_AUTO_LAYOUT: 'er:autoLayout',

  // 查询历史
  HISTORY_RECORD: 'history:record',
  HISTORY_SEARCH: 'history:search',
  HISTORY_LIST_FAVORITES: 'history:listFavorites',
  HISTORY_TOGGLE_FAVORITE: 'history:toggleFavorite',
  HISTORY_CLEAR: 'history:clear',

  // 设置
  SETTINGS_GET: 'settings:get',
  SETTINGS_SET: 'settings:set',
  SETTINGS_GET_ALL: 'settings:getAll',

  // 文件对话框
  DIALOG_OPEN_FILE: 'dialog:openFile',
  DIALOG_SAVE_FILE: 'dialog:saveFile',

  // Agent
  AGENT_CHAT: 'agent:chat',
  AGENT_CHAT_STREAM: 'agent:chatStream',
  AGENT_APPROVE: 'agent:approve',
  AGENT_REJECT: 'agent:reject',
  AGENT_INSPECT: 'agent:inspect',
  AGENT_INSIGHT: 'agent:insight',
  AGENT_GET_CONVERSATIONS: 'agent:getConversations',
  AGENT_GET_CONVERSATION: 'agent:getConversation',
  AGENT_DELETE_CONVERSATION: 'agent:deleteConversation',
  AGENT_GET_SETTINGS: 'agent:getSettings',
  AGENT_SAVE_SETTINGS: 'agent:saveSettings',
  AGENT_GET_INSPECTION_REPORTS: 'agent:getInspectionReports',
  AGENT_GET_INSIGHT_REPORT: 'agent:getInsightReport',
  AGENT_STOP: 'agent:stop'
} as const

// 默认值
export const DEFAULTS = {
  PORT: 3306,
  CHARSET: 'utf8mb4',
  CONNECTION_TIMEOUT: 30000,
  PAGE_SIZE: 50,
  FONT_SIZE: 14,
  SIDEBAR_WIDTH: 260,
  OUTPUT_PANEL_HEIGHT: 200,
  SSH_PORT: 22,
  AGENT_MAX_TOKENS: 4096,
  AGENT_MAX_HISTORY: 20
} as const

// 分组名称
export const DEFAULT_GROUP = '默认分组'

// MySQL 列类型列表
export const MYSQL_COLUMN_TYPES = [
  // 数值
  'TINYINT',
  'SMALLINT',
  'MEDIUMINT',
  'INT',
  'BIGINT',
  'FLOAT',
  'DOUBLE',
  'DECIMAL',
  // 字符串
  'CHAR',
  'VARCHAR',
  'TINYTEXT',
  'TEXT',
  'MEDIUMTEXT',
  'LONGTEXT',
  // 二进制
  'BINARY',
  'VARBINARY',
  'TINYBLOB',
  'BLOB',
  'MEDIUMBLOB',
  'LONGBLOB',
  // 日期时间
  'DATE',
  'TIME',
  'DATETIME',
  'TIMESTAMP',
  'YEAR',
  // 其他
  'ENUM',
  'SET',
  'JSON',
  'BOOLEAN',
  'BIT',
  // 空间
  'GEOMETRY',
  'POINT',
  'LINESTRING',
  'POLYGON'
] as const

// MySQL 权限列表
export const MYSQL_PRIVILEGES = [
  'SELECT',
  'INSERT',
  'UPDATE',
  'DELETE',
  'CREATE',
  'ALTER',
  'DROP',
  'INDEX',
  'CREATE VIEW',
  'SHOW VIEW',
  'CREATE ROUTINE',
  'ALTER ROUTINE',
  'EXECUTE',
  'TRIGGER',
  'EVENT',
  'REFERENCES',
  'GRANT OPTION',
  'CREATE TEMPORARY TABLES',
  'LOCK TABLES',
  'SHOW DATABASES',
  'RELOAD',
  'SHUTDOWN',
  'PROCESS',
  'FILE',
  'REPLICATION SLAVE',
  'REPLICATION CLIENT',
  'CREATE USER',
  'SUPER'
] as const

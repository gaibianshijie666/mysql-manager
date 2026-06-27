import { contextBridge, ipcRenderer } from 'electron'
import { IPC_CHANNELS } from '../shared/constants'

const api = {
  // 窗口控制
  window: {
    minimize: () => ipcRenderer.send('window:minimize'),
    maximize: () => ipcRenderer.send('window:maximize'),
    close: () => ipcRenderer.send('window:close')
  },

  // 连接管理
  connection: {
    test: (config: any) => ipcRenderer.invoke(IPC_CHANNELS.CONNECTION_TEST, config),
    save: (config: any) => ipcRenderer.invoke(IPC_CHANNELS.CONNECTION_SAVE, config),
    update: (config: any) => ipcRenderer.invoke(IPC_CHANNELS.CONNECTION_UPDATE, config),
    delete: (id: string) => ipcRenderer.invoke(IPC_CHANNELS.CONNECTION_DELETE, id),
    list: () => ipcRenderer.invoke(IPC_CHANNELS.CONNECTION_LIST),
    connect: (id: string) => ipcRenderer.invoke(IPC_CHANNELS.CONNECTION_CONNECT, id),
    disconnect: (id: string) => ipcRenderer.invoke(IPC_CHANNELS.CONNECTION_DISCONNECT, id)
  },

  // 元数据
  metadata: {
    listDatabases: (connId: string) =>
      ipcRenderer.invoke(IPC_CHANNELS.METADATA_LIST_DATABASES, connId),
    listTables: (connId: string, schema: string) =>
      ipcRenderer.invoke(IPC_CHANNELS.METADATA_LIST_TABLES, connId, schema),
    listColumns: (connId: string, schema: string, table: string) =>
      ipcRenderer.invoke(IPC_CHANNELS.METADATA_LIST_COLUMNS, connId, schema, table),
    listIndexes: (connId: string, schema: string, table: string) =>
      ipcRenderer.invoke(IPC_CHANNELS.METADATA_LIST_INDEXES, connId, schema, table),
    listViews: (connId: string, schema: string) =>
      ipcRenderer.invoke(IPC_CHANNELS.METADATA_LIST_VIEWS, connId, schema),
    listProcedures: (connId: string, schema: string) =>
      ipcRenderer.invoke(IPC_CHANNELS.METADATA_LIST_PROCEDURES, connId, schema),
    listTriggers: (connId: string, schema: string) =>
      ipcRenderer.invoke(IPC_CHANNELS.METADATA_LIST_TRIGGERS, connId, schema),
    getTableDdl: (connId: string, schema: string, table: string) =>
      ipcRenderer.invoke(IPC_CHANNELS.METADATA_GET_TABLE_DDL, connId, schema, table)
  },

  // 查询
  query: {
    execute: (connId: string, sql: string, options?: any) =>
      ipcRenderer.invoke(IPC_CHANNELS.QUERY_EXECUTE, connId, sql, options),
    format: (sql: string) => ipcRenderer.invoke(IPC_CHANNELS.QUERY_FORMAT, sql)
  },

  // 表管理
  table: {
    create: (connId: string, def: any) =>
      ipcRenderer.invoke(IPC_CHANNELS.TABLE_CREATE, connId, def),
    alter: (connId: string, alteration: any) =>
      ipcRenderer.invoke(IPC_CHANNELS.TABLE_ALTER, connId, alteration),
    drop: (connId: string, schema: string, table: string, cascade?: boolean) =>
      ipcRenderer.invoke(IPC_CHANNELS.TABLE_DROP, connId, schema, table, cascade),
    getDefinition: (connId: string, schema: string, table: string) =>
      ipcRenderer.invoke(IPC_CHANNELS.TABLE_GET_DEFINITION, connId, schema, table),
    generateDdl: (def: any) => ipcRenderer.invoke(IPC_CHANNELS.TABLE_GENERATE_DDL, def),
    getEngines: (connId: string) => ipcRenderer.invoke(IPC_CHANNELS.TABLE_GET_ENGINES, connId),
    getCharsets: (connId: string) => ipcRenderer.invoke(IPC_CHANNELS.TABLE_GET_CHARSETS, connId),
    getCollations: (connId: string, charset?: string) =>
      ipcRenderer.invoke(IPC_CHANNELS.TABLE_GET_COLLATIONS, connId, charset)
  },

  // 数据管理
  data: {
    getPage: (connId: string, schema: string, table: string, options: any) =>
      ipcRenderer.invoke(IPC_CHANNELS.DATA_GET_PAGE, connId, schema, table, options),
    insertRow: (connId: string, schema: string, table: string, values: any) =>
      ipcRenderer.invoke(IPC_CHANNELS.DATA_INSERT_ROW, connId, schema, table, values),
    updateRow: (connId: string, schema: string, table: string, pk: any, values: any) =>
      ipcRenderer.invoke(IPC_CHANNELS.DATA_UPDATE_ROW, connId, schema, table, pk, values),
    deleteRows: (connId: string, schema: string, table: string, pks: any[]) =>
      ipcRenderer.invoke(IPC_CHANNELS.DATA_DELETE_ROWS, connId, schema, table, pks),
    getPrimaryKeys: (connId: string, schema: string, table: string) =>
      ipcRenderer.invoke(IPC_CHANNELS.DATA_GET_PRIMARY_KEYS, connId, schema, table),
    getRowCount: (connId: string, schema: string, table: string, where?: string) =>
      ipcRenderer.invoke(IPC_CHANNELS.DATA_GET_ROW_COUNT, connId, schema, table, where)
  },

  // 导入导出
  importExport: {
    exportSql: (connId: string, options: any) =>
      ipcRenderer.invoke(IPC_CHANNELS.IMPORT_EXPORT_EXPORT_SQL, connId, options),
    exportCsv: (connId: string, sql: string, outputPath: string, delimiter?: string) =>
      ipcRenderer.invoke(IPC_CHANNELS.IMPORT_EXPORT_EXPORT_CSV, connId, sql, outputPath, delimiter),
    exportJson: (connId: string, sql: string, outputPath: string) =>
      ipcRenderer.invoke(IPC_CHANNELS.IMPORT_EXPORT_EXPORT_JSON, connId, sql, outputPath),
    exportExcel: (connId: string, sql: string, outputPath: string) =>
      ipcRenderer.invoke(IPC_CHANNELS.IMPORT_EXPORT_EXPORT_EXCEL, connId, sql, outputPath),
    importSql: (connId: string, filePath: string) =>
      ipcRenderer.invoke(IPC_CHANNELS.IMPORT_EXPORT_IMPORT_SQL, connId, filePath),
    importCsv: (
      connId: string,
      schema: string,
      table: string,
      filePath: string,
      delimiter?: string,
      hasHeader?: boolean
    ) =>
      ipcRenderer.invoke(
        IPC_CHANNELS.IMPORT_EXPORT_IMPORT_CSV,
        connId,
        schema,
        table,
        filePath,
        delimiter,
        hasHeader
      ),
    importJson: (connId: string, schema: string, table: string, filePath: string) =>
      ipcRenderer.invoke(IPC_CHANNELS.IMPORT_EXPORT_IMPORT_JSON, connId, schema, table, filePath),
    importExcel: (connId: string, schema: string, table: string, filePath: string) =>
      ipcRenderer.invoke(IPC_CHANNELS.IMPORT_EXPORT_IMPORT_EXCEL, connId, schema, table, filePath),
    onProgress: (callback: (progress: any) => void) => {
      ipcRenderer.on(IPC_CHANNELS.IMPORT_EXPORT_ON_PROGRESS, (_e, progress) => callback(progress))
    }
  },

  // 用户权限管理
  user: {
    list: (connId: string) => ipcRenderer.invoke(IPC_CHANNELS.USER_LIST, connId),
    create: (connId: string, input: any) =>
      ipcRenderer.invoke(IPC_CHANNELS.USER_CREATE, connId, input),
    drop: (connId: string, username: string, host: string) =>
      ipcRenderer.invoke(IPC_CHANNELS.USER_DROP, connId, username, host),
    setPassword: (connId: string, username: string, host: string, password: string) =>
      ipcRenderer.invoke(IPC_CHANNELS.USER_SET_PASSWORD, connId, username, host, password),
    showGrants: (connId: string, username: string, host: string) =>
      ipcRenderer.invoke(IPC_CHANNELS.USER_SHOW_GRANTS, connId, username, host),
    grant: (connId: string, input: any) =>
      ipcRenderer.invoke(IPC_CHANNELS.USER_GRANT, connId, input),
    revoke: (connId: string, input: any) =>
      ipcRenderer.invoke(IPC_CHANNELS.USER_REVOKE, connId, input)
  },

  // 备份恢复
  backup: {
    start: (config: any) => ipcRenderer.invoke(IPC_CHANNELS.BACKUP_START, config),
    restore: (config: any) => ipcRenderer.invoke(IPC_CHANNELS.BACKUP_RESTORE, config),
    onProgress: (callback: (progress: any) => void) => {
      ipcRenderer.on(IPC_CHANNELS.BACKUP_ON_PROGRESS, (_e, progress) => callback(progress))
    }
  },

  // 性能监控
  monitor: {
    getStatus: (connId: string) => ipcRenderer.invoke(IPC_CHANNELS.MONITOR_GET_STATUS, connId),
    getProcessList: (connId: string) =>
      ipcRenderer.invoke(IPC_CHANNELS.MONITOR_GET_PROCESS_LIST, connId),
    getSlowQueries: (connId: string) =>
      ipcRenderer.invoke(IPC_CHANNELS.MONITOR_GET_SLOW_QUERIES, connId),
    getInnodbStatus: (connId: string) =>
      ipcRenderer.invoke(IPC_CHANNELS.MONITOR_GET_INNODB_STATUS, connId),
    getStatusVariables: (connId: string) =>
      ipcRenderer.invoke(IPC_CHANNELS.MONITOR_GET_STATUS_VARIABLES, connId),
    killProcess: (connId: string, processId: number) =>
      ipcRenderer.invoke(IPC_CHANNELS.MONITOR_KILL_PROCESS, connId, processId)
  },

  // ER 图
  er: {
    generateFromFk: (connId: string, schema: string) =>
      ipcRenderer.invoke(IPC_CHANNELS.ER_GENERATE_FROM_FK, connId, schema),
    generateFromNaming: (connId: string, schema: string) =>
      ipcRenderer.invoke(IPC_CHANNELS.ER_GENERATE_FROM_NAMING, connId, schema)
  },

  // 查询历史
  history: {
    record: (record: any) => ipcRenderer.invoke(IPC_CHANNELS.HISTORY_RECORD, record),
    search: (keyword: string, filters?: any) =>
      ipcRenderer.invoke(IPC_CHANNELS.HISTORY_SEARCH, keyword, filters),
    listFavorites: () => ipcRenderer.invoke(IPC_CHANNELS.HISTORY_LIST_FAVORITES),
    toggleFavorite: (id: number) => ipcRenderer.invoke(IPC_CHANNELS.HISTORY_TOGGLE_FAVORITE, id),
    clear: () => ipcRenderer.invoke(IPC_CHANNELS.HISTORY_CLEAR)
  },

  // 文件对话框
  dialog: {
    openFile: (filters?: any[]) => ipcRenderer.invoke(IPC_CHANNELS.DIALOG_OPEN_FILE, filters),
    saveFile: (defaultPath?: string) =>
      ipcRenderer.invoke(IPC_CHANNELS.DIALOG_SAVE_FILE, defaultPath)
  },

  // 设置
  settings: {
    get: (key: string) => ipcRenderer.invoke(IPC_CHANNELS.SETTINGS_GET, key),
    set: (key: string, value: any) => ipcRenderer.invoke(IPC_CHANNELS.SETTINGS_SET, key, value),
    getAll: () => ipcRenderer.invoke(IPC_CHANNELS.SETTINGS_GET_ALL)
  },

  // Agent
  agent: {
    chatStream: (params: any) => ipcRenderer.invoke(IPC_CHANNELS.AGENT_CHAT_STREAM, params),
    approve: (approvalId: string) => ipcRenderer.invoke(IPC_CHANNELS.AGENT_APPROVE, approvalId),
    reject: (approvalId: string) => ipcRenderer.invoke(IPC_CHANNELS.AGENT_REJECT, approvalId),
    getConversations: () => ipcRenderer.invoke(IPC_CHANNELS.AGENT_GET_CONVERSATIONS),
    getConversation: (id: string) => ipcRenderer.invoke(IPC_CHANNELS.AGENT_GET_CONVERSATION, id),
    deleteConversation: (id: string) =>
      ipcRenderer.invoke(IPC_CHANNELS.AGENT_DELETE_CONVERSATION, id),
    getSettings: () => ipcRenderer.invoke(IPC_CHANNELS.AGENT_GET_SETTINGS),
    saveSettings: (settings: any) => ipcRenderer.invoke(IPC_CHANNELS.AGENT_SAVE_SETTINGS, settings),
    stop: () => ipcRenderer.invoke(IPC_CHANNELS.AGENT_STOP),
    getInspectionReports: (connectionId?: string) =>
      ipcRenderer.invoke(IPC_CHANNELS.AGENT_GET_INSPECTION_REPORTS, connectionId),
    inspect: (connectionId: string, database: string) =>
      ipcRenderer.invoke(IPC_CHANNELS.AGENT_INSPECT, connectionId, database),
    getInsightReports: (connectionId?: string) =>
      ipcRenderer.invoke(IPC_CHANNELS.AGENT_GET_INSIGHT_REPORT, connectionId),
    analyzeTable: (connectionId: string, database: string, tableName: string) =>
      ipcRenderer.invoke(IPC_CHANNELS.AGENT_INSIGHT, connectionId, database, tableName),
    onStreamEvent: (callback: (event: any) => void) => {
      ipcRenderer.on(IPC_CHANNELS.AGENT_CHAT_STREAM, (_e, data) => callback(data))
    }
  }
}

contextBridge.exposeInMainWorld('api', api)

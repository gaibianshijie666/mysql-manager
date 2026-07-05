export {}

declare global {
  interface Window {
    api: {
      window: {
        minimize: () => void
        maximize: () => void
        close: () => void
      }
      connection: {
        test: (config: import('../../shared/types').ConnectionConfig) => Promise<import('../../shared/types').ConnectionTestResult>
        save: (config: import('../../shared/types').ConnectionConfig) => Promise<import('../../shared/types').ConnectionConfig>
        update: (config: import('../../shared/types').ConnectionConfig) => Promise<import('../../shared/types').ConnectionConfig>
        delete: (id: string) => Promise<void>
        list: () => Promise<import('../../shared/types').ConnectionConfig[]>
        connect: (id: string) => Promise<import('../../shared/types').ConnectionTestResult>
        disconnect: (id: string) => Promise<void>
      }
      metadata: {
        listDatabases: (connId: string) => Promise<import('../../shared/types').DatabaseInfo[]>
        listTables: (connId: string, schema: string) => Promise<import('../../shared/types').TableInfo[]>
        listColumns: (connId: string, schema: string, table: string) => Promise<import('../../shared/types').ColumnInfo[]>
        listIndexes: (connId: string, schema: string, table: string) => Promise<import('../../shared/types').IndexInfo[]>
        listViews: (connId: string, schema: string) => Promise<import('../../shared/types').ViewInfo[]>
        listProcedures: (connId: string, schema: string) => Promise<import('../../shared/types').ProcedureInfo[]>
        listTriggers: (connId: string, schema: string) => Promise<import('../../shared/types').TriggerInfo[]>
        getTableDdl: (connId: string, schema: string, table: string) => Promise<string>
      }
      query: {
        execute: (
          connId: string,
          sql: string,
          options?: { limit?: number; timeout?: number }
        ) => Promise<import('../../shared/types').QueryResult>
        cancel: (queryId: string) => Promise<boolean>
        explain: (connId: string, sql: string) => Promise<import('../../shared/types').ExplainResult>
        format: (sql: string) => Promise<{ success: boolean; sql?: string; error?: string }>
      }
      table: {
        create: (connId: string, def: any) => Promise<void>
        alter: (connId: string, alteration: any) => Promise<string[]>
        drop: (connId: string, schema: string, table: string, cascade?: boolean) => Promise<void>
        getDefinition: (connId: string, schema: string, table: string) => Promise<import('../../shared/types').TableDefinition>
        generateDdl: (def: any) => Promise<string>
        getEngines: (connId: string) => Promise<string[]>
        getCharsets: (connId: string) => Promise<string[]>
        getCollations: (connId: string, charset?: string) => Promise<string[]>
      }
      data: {
        getPage: (connId: string, schema: string, table: string, options: any) => Promise<import('../../shared/types').DataPageResult>
        insertRow: (connId: string, schema: string, table: string, values: any) => Promise<import('../../shared/types').QueryResult>
        updateRow: (connId: string, schema: string, table: string, pk: any, values: any) => Promise<import('../../shared/types').QueryResult>
        deleteRows: (connId: string, schema: string, table: string, pks: any[]) => Promise<import('../../shared/types').QueryResult>
        getPrimaryKeys: (connId: string, schema: string, table: string) => Promise<string[]>
        getRowCount: (connId: string, schema: string, table: string, where?: string) => Promise<number>
      }
      importExport: {
        exportSql: (connId: string, options: any) => Promise<string>
        exportCsv: (connId: string, sql: string, outputPath: string, delimiter?: string) => Promise<void>
        exportJson: (connId: string, sql: string, outputPath: string) => Promise<void>
        exportExcel: (connId: string, sql: string, outputPath: string) => Promise<void>
        importSql: (connId: string, filePath: string) => Promise<import('../../shared/types').ImportResult>
        importCsv: (connId: string, schema: string, table: string, filePath: string, delimiter?: string, hasHeader?: boolean) => Promise<import('../../shared/types').ImportResult>
        importJson: (connId: string, schema: string, table: string, filePath: string) => Promise<import('../../shared/types').ImportResult>
        importExcel: (connId: string, schema: string, table: string, filePath: string) => Promise<import('../../shared/types').ImportResult>
        onProgress: (callback: (progress: import('../../shared/types').ImportExportProgress) => void) => void
      }
      user: {
        list: (connId: string) => Promise<import('../../shared/types').UserInfo[]>
        create: (connId: string, input: any) => Promise<void>
        drop: (connId: string, username: string, host: string) => Promise<void>
        setPassword: (connId: string, username: string, host: string, password: string) => Promise<void>
        showGrants: (connId: string, username: string, host: string) => Promise<import('../../shared/types').GrantInfo[]>
        grant: (connId: string, input: any) => Promise<void>
        revoke: (connId: string, input: any) => Promise<void>
      }
      backup: {
        start: (config: any) => Promise<void>
        restore: (config: any) => Promise<void>
        onProgress: (callback: (progress: any) => void) => void
      }
      monitor: {
        getStatus: (connId: string) => Promise<import('../../shared/types').ServerStatus>
        getProcessList: (connId: string) => Promise<import('../../shared/types').ProcessInfo[]>
        getSlowQueries: (connId: string) => Promise<import('../../shared/types').SlowQueryInfo[]>
        getInnodbStatus: (connId: string) => Promise<import('../../shared/types').InnodbStatus>
        getStatusVariables: (connId: string) => Promise<Record<string, string>>
        killProcess: (connId: string, processId: number) => Promise<void>
        explain: (connId: string, sql: string, analyze: boolean) => Promise<import('../../shared/types').ExplainResult>
      }
      er: {
        generateFromFk: (connId: string, schema: string) => Promise<import('../../shared/types').ErDiagram>
        generateFromNaming: (connId: string, schema: string) => Promise<import('../../shared/types').ErDiagram>
      }
      history: {
        record: (record: any) => Promise<void>
        search: (keyword: string, filters?: any) => Promise<any[]>
        listFavorites: () => Promise<any[]>
        toggleFavorite: (id: number) => Promise<void>
        clear: () => Promise<void>
      }
      dialog: {
        openFile: (filters?: any[]) => Promise<string | null>
        saveFile: (defaultPath?: string) => Promise<string | null>
      }
      settings: {
        get: (key: string) => Promise<any>
        set: (key: string, value: any) => Promise<void>
        getAll: () => Promise<Record<string, any>>
      }
    }
  }
}

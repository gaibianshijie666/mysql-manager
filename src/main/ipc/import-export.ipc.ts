import { ipcMain } from 'electron'
import { importExportService } from '../services/import-export.service'
import { IPC_CHANNELS } from '../../shared/constants'
import logger from '../utils/logger'

export function registerImportExportIpc(): void {
  ipcMain.handle(
    IPC_CHANNELS.IMPORT_EXPORT_EXPORT_SQL,
    async (_event, connId: string, options: any) => {
      logger.info('IPC: importExport:exportSql', options.schema)
      return importExportService.exportToSql(connId, options)
    }
  )

  ipcMain.handle(
    IPC_CHANNELS.IMPORT_EXPORT_EXPORT_CSV,
    async (_event, connId: string, sql: string, outputPath: string, delimiter?: string) => {
      return importExportService.exportToCsv(connId, sql, outputPath, delimiter)
    }
  )

  ipcMain.handle(
    IPC_CHANNELS.IMPORT_EXPORT_EXPORT_JSON,
    async (_event, connId: string, sql: string, outputPath: string) => {
      return importExportService.exportToJson(connId, sql, outputPath)
    }
  )

  ipcMain.handle(
    IPC_CHANNELS.IMPORT_EXPORT_EXPORT_EXCEL,
    async (_event, connId: string, sql: string, outputPath: string) => {
      return importExportService.exportToExcel(connId, sql, outputPath)
    }
  )

  ipcMain.handle(
    IPC_CHANNELS.IMPORT_EXPORT_IMPORT_SQL,
    async (_event, connId: string, filePath: string) => {
      logger.info('IPC: importExport:importSql', filePath)
      return importExportService.importFromSql(connId, filePath)
    }
  )

  ipcMain.handle(
    IPC_CHANNELS.IMPORT_EXPORT_IMPORT_CSV,
    async (_event, connId: string, schema: string, table: string, filePath: string, delimiter?: string, hasHeader?: boolean) => {
      return importExportService.importFromCsv(connId, schema, table, filePath, delimiter, hasHeader)
    }
  )

  ipcMain.handle(
    IPC_CHANNELS.IMPORT_EXPORT_IMPORT_JSON,
    async (_event, connId: string, schema: string, table: string, filePath: string) => {
      return importExportService.importFromJson(connId, schema, table, filePath)
    }
  )

  ipcMain.handle(
    IPC_CHANNELS.IMPORT_EXPORT_IMPORT_EXCEL,
    async (_event, connId: string, schema: string, table: string, filePath: string) => {
      return importExportService.importFromExcel(connId, schema, table, filePath)
    }
  )

  logger.info('Import/Export IPC handlers registered')
}

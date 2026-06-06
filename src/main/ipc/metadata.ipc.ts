import { ipcMain } from 'electron'
import { metadataService } from '../services/metadata.service'
import { IPC_CHANNELS } from '../../shared/constants'
import logger from '../utils/logger'

export function registerMetadataIpc(): void {
  ipcMain.handle(IPC_CHANNELS.METADATA_LIST_DATABASES, async (_event, connId: string) => {
    logger.info('IPC: metadata:listDatabases', connId)
    return metadataService.listDatabases(connId)
  })

  ipcMain.handle(IPC_CHANNELS.METADATA_LIST_TABLES, async (_event, connId: string, schema: string) => {
    logger.info('IPC: metadata:listTables', connId, schema)
    return metadataService.listTables(connId, schema)
  })

  ipcMain.handle(IPC_CHANNELS.METADATA_LIST_COLUMNS, async (_event, connId: string, schema: string, table: string) => {
    logger.info('IPC: metadata:listColumns', connId, schema, table)
    return metadataService.listColumns(connId, schema, table)
  })

  ipcMain.handle(IPC_CHANNELS.METADATA_LIST_INDEXES, async (_event, connId: string, schema: string, table: string) => {
    logger.info('IPC: metadata:listIndexes', connId, schema, table)
    return metadataService.listIndexes(connId, schema, table)
  })

  ipcMain.handle(IPC_CHANNELS.METADATA_LIST_VIEWS, async (_event, connId: string, schema: string) => {
    logger.info('IPC: metadata:listViews', connId, schema)
    return metadataService.listViews(connId, schema)
  })

  ipcMain.handle(IPC_CHANNELS.METADATA_LIST_PROCEDURES, async (_event, connId: string, schema: string) => {
    logger.info('IPC: metadata:listProcedures', connId, schema)
    return metadataService.listProcedures(connId, schema)
  })

  ipcMain.handle(IPC_CHANNELS.METADATA_LIST_TRIGGERS, async (_event, connId: string, schema: string) => {
    logger.info('IPC: metadata:listTriggers', connId, schema)
    return metadataService.listTriggers(connId, schema)
  })

  ipcMain.handle(IPC_CHANNELS.METADATA_GET_TABLE_DDL, async (_event, connId: string, schema: string, table: string) => {
    logger.info('IPC: metadata:getTableDdl', connId, schema, table)
    return metadataService.getTableDdl(connId, schema, table)
  })

  logger.info('Metadata IPC handlers registered')
}

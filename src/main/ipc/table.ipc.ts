import { ipcMain } from 'electron'
import { tableService } from '../services/table.service'
import { IPC_CHANNELS } from '../../shared/constants'
import logger from '../utils/logger'

export function registerTableIpc(): void {
  ipcMain.handle(
    IPC_CHANNELS.TABLE_CREATE,
    async (_event, connId: string, def: any) => {
      logger.info('IPC: table:create', connId, def.name)
      return tableService.createTable(connId, def)
    }
  )

  ipcMain.handle(
    IPC_CHANNELS.TABLE_ALTER,
    async (_event, connId: string, alteration: any) => {
      logger.info('IPC: table:alter', connId, alteration.tableName)
      return tableService.alterTable(connId, alteration)
    }
  )

  ipcMain.handle(
    IPC_CHANNELS.TABLE_DROP,
    async (_event, connId: string, schema: string, table: string, cascade?: boolean) => {
      logger.info('IPC: table:drop', connId, schema, table)
      return tableService.dropTable(connId, schema, table, cascade)
    }
  )

  ipcMain.handle(
    IPC_CHANNELS.TABLE_GET_DEFINITION,
    async (_event, connId: string, schema: string, table: string) => {
      logger.info('IPC: table:getDefinition', connId, schema, table)
      return tableService.getDefinition(connId, schema, table)
    }
  )

  ipcMain.handle(
    IPC_CHANNELS.TABLE_GENERATE_DDL,
    async (_event, def: any) => {
      return tableService.generateDdl(def)
    }
  )

  ipcMain.handle(
    IPC_CHANNELS.TABLE_GET_ENGINES,
    async (_event, connId: string) => {
      return tableService.getEngines(connId)
    }
  )

  ipcMain.handle(
    IPC_CHANNELS.TABLE_GET_CHARSETS,
    async (_event, connId: string) => {
      return tableService.getCharsets(connId)
    }
  )

  ipcMain.handle(
    IPC_CHANNELS.TABLE_GET_COLLATIONS,
    async (_event, connId: string, charset?: string) => {
      return tableService.getCollations(connId, charset)
    }
  )

  logger.info('Table IPC handlers registered')
}

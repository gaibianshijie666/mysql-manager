import { ipcMain } from 'electron'
import { dataService } from '../services/data.service'
import { IPC_CHANNELS } from '../../shared/constants'
import logger from '../utils/logger'

export function registerDataIpc(): void {
  ipcMain.handle(
    IPC_CHANNELS.DATA_GET_PAGE,
    async (_event, connId: string, schema: string, table: string, options: any) => {
      return dataService.getPage(connId, schema, table, options)
    }
  )

  ipcMain.handle(
    IPC_CHANNELS.DATA_INSERT_ROW,
    async (_event, connId: string, schema: string, table: string, values: any) => {
      logger.info('IPC: data:insertRow', schema, table)
      return dataService.insertRow(connId, schema, table, values)
    }
  )

  ipcMain.handle(
    IPC_CHANNELS.DATA_UPDATE_ROW,
    async (_event, connId: string, schema: string, table: string, pk: any, values: any) => {
      logger.info('IPC: data:updateRow', schema, table)
      return dataService.updateRow(connId, schema, table, pk, values)
    }
  )

  ipcMain.handle(
    IPC_CHANNELS.DATA_DELETE_ROWS,
    async (_event, connId: string, schema: string, table: string, pks: any[]) => {
      logger.info('IPC: data:deleteRows', schema, table, pks.length)
      return dataService.deleteRows(connId, schema, table, pks)
    }
  )

  ipcMain.handle(
    IPC_CHANNELS.DATA_GET_PRIMARY_KEYS,
    async (_event, connId: string, schema: string, table: string) => {
      return dataService.getPrimaryKeys(connId, schema, table)
    }
  )

  ipcMain.handle(
    IPC_CHANNELS.DATA_GET_ROW_COUNT,
    async (_event, connId: string, schema: string, table: string, where?: string) => {
      return dataService.getRowCount(connId, schema, table, where)
    }
  )

  logger.info('Data IPC handlers registered')
}

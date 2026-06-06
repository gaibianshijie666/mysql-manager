import { ipcMain } from 'electron'
import { connectionService } from '../services/connection.service'
import { IPC_CHANNELS } from '../../shared/constants'
import type { ConnectionConfig } from '../../shared/types'
import logger from '../utils/logger'

export function registerConnectionIpc(): void {
  ipcMain.handle(IPC_CHANNELS.CONNECTION_TEST, async (_event, config: ConnectionConfig) => {
    logger.info('IPC: connection:test')
    return connectionService.testConnection(config)
  })

  ipcMain.handle(IPC_CHANNELS.CONNECTION_SAVE, async (_event, config: ConnectionConfig) => {
    logger.info('IPC: connection:save')
    return connectionService.saveConfig(config)
  })

  ipcMain.handle(IPC_CHANNELS.CONNECTION_UPDATE, async (_event, config: ConnectionConfig) => {
    logger.info('IPC: connection:update')
    return connectionService.saveConfig(config)
  })

  ipcMain.handle(IPC_CHANNELS.CONNECTION_DELETE, async (_event, id: string) => {
    logger.info('IPC: connection:delete')
    await connectionService.deleteConfig(id)
  })

  ipcMain.handle(IPC_CHANNELS.CONNECTION_LIST, async () => {
    logger.info('IPC: connection:list')
    return connectionService.listConfigs()
  })

  ipcMain.handle(IPC_CHANNELS.CONNECTION_CONNECT, async (_event, id: string) => {
    logger.info('IPC: connection:connect')
    return connectionService.connect(id)
  })

  ipcMain.handle(IPC_CHANNELS.CONNECTION_DISCONNECT, async (_event, id: string) => {
    logger.info('IPC: connection:disconnect')
    await connectionService.disconnect(id)
  })

  logger.info('Connection IPC handlers registered')
}

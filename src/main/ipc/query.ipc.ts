import { ipcMain } from 'electron'
import { queryService } from '../services/query.service'
import { IPC_CHANNELS } from '../../shared/constants'
import logger from '../utils/logger'

export function registerQueryIpc(): void {
  ipcMain.handle(
    IPC_CHANNELS.QUERY_EXECUTE,
    async (_event, connId: string, sql: string, options?: { limit?: number; timeout?: number }) => {
      logger.info('IPC: query:execute', connId)
      return queryService.execute(connId, sql, options)
    }
  )

  logger.info('Query IPC handlers registered')
}

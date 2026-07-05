import { ipcMain } from 'electron'
import { queryService } from '../services/query.service'
import { monitorService } from '../services/monitor.service'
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

  ipcMain.handle(IPC_CHANNELS.QUERY_CANCEL, async (_event, queryId: string) => {
    logger.info('IPC: query:cancel', queryId)
    return queryService.cancel(queryId)
  })

  // SQL 编辑器的执行计划：复用 monitorService.explain（analyze 固定 false）
  ipcMain.handle(
    IPC_CHANNELS.QUERY_EXPLAIN,
    async (_event, connId: string, sql: string) => {
      logger.info('IPC: query:explain', connId)
      return monitorService.explain(connId, sql, false)
    }
  )

  logger.info('Query IPC handlers registered')
}

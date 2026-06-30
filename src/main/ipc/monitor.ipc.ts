import { ipcMain } from 'electron'
import { monitorService } from '../services/monitor.service'
import { IPC_CHANNELS } from '../../shared/constants'
import logger from '../utils/logger'

export function registerMonitorIpc(): void {
  ipcMain.handle(
    IPC_CHANNELS.MONITOR_GET_STATUS,
    async (_event, connId: string) => {
      return monitorService.getServerStatus(connId)
    }
  )

  ipcMain.handle(
    IPC_CHANNELS.MONITOR_GET_PROCESS_LIST,
    async (_event, connId: string) => {
      return monitorService.getProcessList(connId)
    }
  )

  ipcMain.handle(
    IPC_CHANNELS.MONITOR_GET_SLOW_QUERIES,
    async (_event, connId: string) => {
      return monitorService.getSlowQueries(connId)
    }
  )

  ipcMain.handle(
    IPC_CHANNELS.MONITOR_GET_INNODB_STATUS,
    async (_event, connId: string) => {
      return monitorService.getInnodbStatus(connId)
    }
  )

  ipcMain.handle(
    IPC_CHANNELS.MONITOR_GET_STATUS_VARIABLES,
    async (_event, connId: string) => {
      return monitorService.getStatusVariables(connId)
    }
  )

  ipcMain.handle(
    IPC_CHANNELS.MONITOR_KILL_PROCESS,
    async (_event, connId: string, processId: number) => {
      logger.info('IPC: monitor:killProcess', processId)
      return monitorService.killProcess(connId, processId)
    }
  )

  ipcMain.handle(
    IPC_CHANNELS.MONITOR_EXPLAIN,
    async (_event, connId: string, sql: string, analyze: boolean) => {
      return monitorService.explain(connId, sql, analyze)
    }
  )

  logger.info('Monitor IPC handlers registered')
}

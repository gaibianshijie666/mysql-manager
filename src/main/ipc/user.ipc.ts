import { ipcMain } from 'electron'
import { userService } from '../services/user.service'
import { IPC_CHANNELS } from '../../shared/constants'
import logger from '../utils/logger'

export function registerUserIpc(): void {
  ipcMain.handle(
    IPC_CHANNELS.USER_LIST,
    async (_event, connId: string) => {
      logger.info('IPC: user:list')
      return userService.listUsers(connId)
    }
  )

  ipcMain.handle(
    IPC_CHANNELS.USER_CREATE,
    async (_event, connId: string, input: any) => {
      logger.info('IPC: user:create', input.username)
      return userService.createUser(connId, input)
    }
  )

  ipcMain.handle(
    IPC_CHANNELS.USER_DROP,
    async (_event, connId: string, username: string, host: string) => {
      logger.info('IPC: user:drop', username)
      return userService.dropUser(connId, username, host)
    }
  )

  ipcMain.handle(
    IPC_CHANNELS.USER_SET_PASSWORD,
    async (_event, connId: string, username: string, host: string, password: string) => {
      return userService.setPassword(connId, username, host, password)
    }
  )

  ipcMain.handle(
    IPC_CHANNELS.USER_SHOW_GRANTS,
    async (_event, connId: string, username: string, host: string) => {
      return userService.showGrants(connId, username, host)
    }
  )

  ipcMain.handle(
    IPC_CHANNELS.USER_GRANT,
    async (_event, connId: string, input: any) => {
      logger.info('IPC: user:grant', input.username)
      return userService.grantPrivileges(connId, input)
    }
  )

  ipcMain.handle(
    IPC_CHANNELS.USER_REVOKE,
    async (_event, connId: string, input: any) => {
      logger.info('IPC: user:revoke', input.username)
      return userService.revokePrivileges(connId, input)
    }
  )

  logger.info('User IPC handlers registered')
}

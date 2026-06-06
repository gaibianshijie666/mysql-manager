import { ipcMain } from 'electron'
import { backupService } from '../services/backup.service'
import { IPC_CHANNELS } from '../../shared/constants'
import logger from '../utils/logger'

export function registerBackupIpc(): void {
  ipcMain.handle(
    IPC_CHANNELS.BACKUP_START,
    async (_event, config: any) => {
      logger.info('IPC: backup:start', config.databases)
      return backupService.backup(config)
    }
  )

  ipcMain.handle(
    IPC_CHANNELS.BACKUP_RESTORE,
    async (_event, config: any) => {
      logger.info('IPC: backup:restore', config.filePath)
      return backupService.restore(config)
    }
  )

  logger.info('Backup IPC handlers registered')
}

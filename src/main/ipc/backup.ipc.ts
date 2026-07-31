import { ipcMain } from 'electron'
import { backupService } from '../services/backup.service'
import { IPC_CHANNELS } from '../../shared/constants'
import { dbGetSetting } from '../db/local-db'
import logger from '../utils/logger'

export function registerBackupIpc(): void {
  ipcMain.handle(
    IPC_CHANNELS.BACKUP_START,
    async (_event, config: any) => {
      logger.info('IPC: backup:start', config.databases)
      // 从设置读取自定义 mysqldump 路径（用户可配置）
      const binPath = dbGetSetting('mysqldumpBinPath') || undefined
      return backupService.backup(config, binPath ? { binPath } : undefined)
    }
  )

  ipcMain.handle(
    IPC_CHANNELS.BACKUP_RESTORE,
    async (_event, config: any) => {
      logger.info('IPC: backup:restore', config.filePath)
      const binPath = dbGetSetting('mysqlBinPath') || undefined
      return backupService.restore(config, binPath ? { binPath } : undefined)
    }
  )

  logger.info('Backup IPC handlers registered')
}

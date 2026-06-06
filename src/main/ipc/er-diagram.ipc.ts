import { ipcMain } from 'electron'
import { erDiagramService } from '../services/er-diagram.service'
import { IPC_CHANNELS } from '../../shared/constants'
import logger from '../utils/logger'

export function registerErDiagramIpc(): void {
  ipcMain.handle(
    IPC_CHANNELS.ER_GENERATE_FROM_FK,
    async (_event, connId: string, schema: string) => {
      logger.info('IPC: er:generateFromFk', schema)
      return erDiagramService.generateFromForeignKeys(connId, schema)
    }
  )

  ipcMain.handle(
    IPC_CHANNELS.ER_GENERATE_FROM_NAMING,
    async (_event, connId: string, schema: string) => {
      logger.info('IPC: er:generateFromNaming', schema)
      return erDiagramService.generateFromNamingConvention(connId, schema)
    }
  )

  logger.info('ER Diagram IPC handlers registered')
}

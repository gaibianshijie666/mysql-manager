import { ipcMain } from 'electron'
import { historyService } from '../services/history.service'
import { IPC_CHANNELS } from '../../shared/constants'
import logger from '../utils/logger'

export function registerHistoryIpc(): void {
  ipcMain.handle(
    IPC_CHANNELS.HISTORY_RECORD,
    async (_event, record: any) => {
      historyService.record(record)
    }
  )

  ipcMain.handle(
    IPC_CHANNELS.HISTORY_SEARCH,
    async (_event, keyword: string, filters?: any) => {
      return historyService.search(keyword, filters)
    }
  )

  ipcMain.handle(
    IPC_CHANNELS.HISTORY_LIST_FAVORITES,
    async () => {
      return historyService.listFavorites()
    }
  )

  ipcMain.handle(
    IPC_CHANNELS.HISTORY_TOGGLE_FAVORITE,
    async (_event, id: number) => {
      historyService.toggleFavorite(id)
    }
  )

  ipcMain.handle(
    IPC_CHANNELS.HISTORY_CLEAR,
    async () => {
      historyService.clear()
    }
  )

  logger.info('History IPC handlers registered')
}

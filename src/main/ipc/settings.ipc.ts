import { ipcMain } from 'electron'
import { dbGetSetting, dbSetSetting, dbGetAllSettings } from '../db/local-db'
import { IPC_CHANNELS } from '../../shared/constants'
import logger from '../utils/logger'

export function registerSettingsIpc(): void {
  ipcMain.handle(IPC_CHANNELS.SETTINGS_GET, async (_event, key: string) => {
    const value = dbGetSetting(key)
    if (value === null) return null
    try {
      return JSON.parse(value)
    } catch {
      return value
    }
  })

  ipcMain.handle(IPC_CHANNELS.SETTINGS_SET, async (_event, key: string, value: unknown) => {
    const serialized = typeof value === 'string' ? value : JSON.stringify(value)
    dbSetSetting(key, serialized)
    logger.info('Setting updated:', key)
  })

  ipcMain.handle(IPC_CHANNELS.SETTINGS_GET_ALL, async () => {
    const raw = dbGetAllSettings()
    const settings: Record<string, unknown> = {}
    for (const [key, value] of Object.entries(raw)) {
      try {
        settings[key] = JSON.parse(value)
      } catch {
        settings[key] = value
      }
    }
    return settings
  })

  logger.info('Settings IPC handlers registered')
}

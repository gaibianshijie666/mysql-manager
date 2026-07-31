import { app, BrowserWindow, shell, ipcMain, dialog } from 'electron'
import { join } from 'path'
import { initDb, closeDb } from './db/local-db'
import { connectionService } from './services/connection.service'
import { registerConnectionIpc } from './ipc/connection.ipc'
import { registerMetadataIpc } from './ipc/metadata.ipc'
import { registerQueryIpc } from './ipc/query.ipc'
import { registerSettingsIpc } from './ipc/settings.ipc'
import { registerFormatIpc } from './ipc/format.ipc'
import { registerTableIpc } from './ipc/table.ipc'
import { registerDataIpc } from './ipc/data.ipc'
import { registerImportExportIpc } from './ipc/import-export.ipc'
import { registerUserIpc } from './ipc/user.ipc'
import { registerBackupIpc } from './ipc/backup.ipc'
import { registerMonitorIpc } from './ipc/monitor.ipc'
import { registerErDiagramIpc } from './ipc/er-diagram.ipc'
import { registerHistoryIpc } from './ipc/history.ipc'
import { registerAgentIpc } from './ipc/agent.ipc'
import { IPC_CHANNELS } from '../shared/constants'
import logger from './utils/logger'

let mainWindow: BrowserWindow | null = null

// ===== Auto-updater =====
let autoUpdater: any = null
try {
  const { autoUpdater: _autoUpdater } = require('electron-updater')
  autoUpdater = _autoUpdater
  autoUpdater.autoDownload = false
  autoUpdater.logger = logger

  autoUpdater.on('update-available', (info: any) => {
    logger.info('Update available:', info.version)
    dialog.showMessageBox(mainWindow!, {
      type: 'info',
      title: '发现新版本',
      message: `发现新版本 ${info.version}，是否立即下载？`,
      buttons: ['下载', '稍后提醒'],
      defaultId: 0
    }).then(({ response }) => {
      if (response === 0) {
        autoUpdater.downloadUpdate()
      }
    })
  })

  autoUpdater.on('update-downloaded', () => {
    logger.info('Update downloaded')
    dialog.showMessageBox(mainWindow!, {
      type: 'info',
      title: '更新已下载',
      message: '新版本已下载完成，重启应用以安装更新',
      buttons: ['立即重启', '稍后'],
      defaultId: 0
    }).then(({ response }) => {
      if (response === 0) {
        autoUpdater.quitAndInstall()
      }
    })
  })
} catch {
  // electron-updater not available in dev
  logger.info('electron-updater not loaded (development mode)')
}

function createWindow(): void {
  mainWindow = new BrowserWindow({
    width: 1400,
    height: 900,
    minWidth: 1024,
    minHeight: 700,
    frame: false,
    titleBarStyle: 'hidden',
    show: false,
    backgroundColor: '#17171A',
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      sandbox: true,
      contextIsolation: true,
      nodeIntegration: false
    }
  })

  mainWindow.on('ready-to-show', () => {
    mainWindow?.show()
  })

  mainWindow.webContents.setWindowOpenHandler((details) => {
    try {
      // 仅放行 http/https 外链，避免 file:/javascript: 等危险协议
      const url = new URL(details.url)
      if (url.protocol === 'http:' || url.protocol === 'https:') {
        shell.openExternal(details.url)
      }
    } catch {
      // 非法 URL 直接拒绝
    }
    return { action: 'deny' }
  })

  // 文件对话框 IPC
  ipcMain.handle(IPC_CHANNELS.DIALOG_OPEN_FILE, async (_event, filters) => {
    const result = await dialog.showOpenDialog(mainWindow!, {
      properties: ['openFile'],
      filters: filters || [{ name: 'All Files', extensions: ['*'] }]
    })
    return result.canceled ? null : result.filePaths[0]
  })

  ipcMain.handle(IPC_CHANNELS.DIALOG_SAVE_FILE, async (_event, defaultPath) => {
    const result = await dialog.showSaveDialog(mainWindow!, { defaultPath })
    return result.canceled ? null : result.filePath
  })

  // 开发环境加载 dev server，生产环境加载打包后的文件
  if (process.env.ELECTRON_RENDERER_URL) {
    mainWindow.loadURL(process.env.ELECTRON_RENDERER_URL)
  } else if (app.isPackaged) {
    // 打包后 renderer 在 extraResources 中，不在 ASAR 内
    mainWindow.loadFile(join(process.resourcesPath, 'renderer', 'index.html'))
  } else {
    mainWindow.loadFile(join(__dirname, '../renderer/index.html'))
  }

  // 检查更新（仅生产环境）
  if (autoUpdater && app.isPackaged) {
    autoUpdater.checkForUpdates().catch(() => {
      // Silently fail - network issues etc
    })
  }
}

app.whenReady().then(() => {
  logger.info('App starting...')

  registerWindowIpc()

  // 初始化本地数据库
  initDb()

  // 注册 IPC handlers — Phase 1-3
  registerConnectionIpc()
  registerMetadataIpc()
  registerQueryIpc()
  registerSettingsIpc()
  registerFormatIpc()

  // Phase 4: 表管理
  registerTableIpc()

  // Phase 5: 数据管理 + 导入导出 + 用户管理 + 备份恢复 + 查询历史
  registerDataIpc()
  registerImportExportIpc()
  registerUserIpc()
  registerBackupIpc()
  registerHistoryIpc()

  // Phase 6: 性能监控 + ER 图
  registerMonitorIpc()
  registerErDiagramIpc()

  // Agent: AI DBA 助手
  registerAgentIpc()

  // 创建窗口
  createWindow()

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow()
    }
  })
})

app.on('window-all-closed', () => {
  connectionService.closeAll()
  closeDb()

  if (process.platform !== 'darwin') {
    app.quit()
  }
})

app.on('before-quit', () => {
  connectionService.closeAll()
  closeDb()
})

// 窗口控制 IPC（仅注册一次，避免 macOS activate 重建窗口时重复监听）
function registerWindowIpc(): void {
  ipcMain.on('window:minimize', () => mainWindow?.minimize())
  ipcMain.on('window:maximize', () => {
    if (mainWindow?.isMaximized()) {
      mainWindow.unmaximize()
    } else {
      mainWindow?.maximize()
    }
  })
  ipcMain.on('window:close', () => mainWindow?.close())
}

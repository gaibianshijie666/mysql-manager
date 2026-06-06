import { ipcMain } from 'electron'
import { Parser } from 'node-sql-parser'
import { IPC_CHANNELS } from '../../shared/constants'
import logger from '../utils/logger'

const parser = new Parser()
const sqlify = (ast: any) => (parser as any).sqlify(ast)

export function registerFormatIpc(): void {
  ipcMain.handle(IPC_CHANNELS.QUERY_FORMAT, async (_event, sql: string) => {
    try {
      // Parse and re-format the SQL
      const ast = parser.astify(sql)
      const formatted = Array.isArray(ast)
        ? ast.map((a) => sqlify(a)).join(';\n')
        : sqlify(ast)
      return { success: true, sql: formatted + ';' }
    } catch (err: any) {
      logger.error(`SQL format error: ${err.message}`)
      return { success: false, error: err.message }
    }
  })

  logger.info('Format IPC handlers registered')
}

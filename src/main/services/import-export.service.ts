import { BrowserWindow } from 'electron'
import { connectionService } from './connection.service'
import { IPC_CHANNELS } from '../../shared/constants'
import type { ExportOptions, ImportOptions, ImportResult, ImportExportProgress } from '../../shared/types'
import logger from '../utils/logger'
import { createReadStream, createWriteStream, readFileSync, writeFileSync } from 'fs'
import Papa from 'papaparse'

class ImportExportService {
  /**
   * 导出为 SQL
   */
  async exportToSql(connId: string, options: ExportOptions): Promise<string> {
    const { schema, tables, includeSchema, includeData, includeRoutines, includeTriggers } = options
    const lines: string[] = []
    lines.push('-- MySQL Manager Export')
    lines.push(`-- Date: ${new Date().toISOString()}`)
    lines.push(`-- Database: ${schema}`)
    lines.push('')

    const tableList = tables?.length ? tables : await this.getTableList(connId, schema)
    let processed = 0
    const total = tableList.length

    for (const table of tableList) {
      processed++
      this.sendProgress({
        percent: Math.round((processed / total) * 100),
        currentTable: table,
        totalTables: total,
        status: 'running'
      })

      if (includeSchema) {
        const ddl = await this.getTableDdl(connId, schema, table)
        if (ddl) {
          lines.push(`-- Table: ${table}`)
          lines.push(`DROP TABLE IF EXISTS \`${schema}\`.\`${table}\`;`)
          lines.push(ddl + ';')
          lines.push('')
        }
      }

      if (includeData) {
        const rows = await connectionService.query<any>(
          connId,
          `SELECT * FROM \`${schema}\`.\`${table}\``
        )
        if (rows.length > 0) {
          lines.push(`-- Data for table: ${table}`)
          const cols = Object.keys(rows[0])
          for (const row of rows) {
            const vals = cols.map((c) => this.escapeValue(row[c]))
            lines.push(
              `INSERT INTO \`${schema}\`.\`${table}\` (\`${cols.join('`, `')}\`) VALUES (${vals.join(', ')});`
            )
          }
          lines.push('')
        }
      }
    }

    if (includeRoutines) {
      const routines = await connectionService.query<any>(
        connId,
        `SELECT ROUTINE_TYPE, ROUTINE_NAME, ROUTINE_DEFINITION
        FROM information_schema.ROUTINES WHERE ROUTINE_SCHEMA = ?`,
        [schema]
      )
      for (const r of routines) {
        lines.push(`-- ${r.ROUTINE_TYPE}: ${r.ROUTINE_NAME}`)
        lines.push(r.ROUTINE_DEFINITION + ';')
        lines.push('')
      }
    }

    if (includeTriggers) {
      const triggers = await connectionService.query<any>(
        connId,
        `SELECT TRIGGER_NAME, ACTION_STATEMENT FROM information_schema.TRIGGERS WHERE TRIGGER_SCHEMA = ?`,
        [schema]
      )
      for (const t of triggers) {
        lines.push(`-- Trigger: ${t.TRIGGER_NAME}`)
        lines.push(t.ACTION_STATEMENT + ';')
        lines.push('')
      }
    }

    const sql = lines.join('\n')
    if (options.outputPath) {
      writeFileSync(options.outputPath, sql, 'utf-8')
    }

    this.sendProgress({ percent: 100, status: 'completed' })
    return sql
  }

  /**
   * 导出为 CSV
   */
  async exportToCsv(
    connId: string,
    sql: string,
    outputPath: string,
    delimiter: string = ','
  ): Promise<void> {
    const rows = await connectionService.query<any>(connId, sql)
    const csv = Papa.unparse(rows, { delimiter })
    writeFileSync(outputPath, csv, 'utf-8')
    this.sendProgress({ percent: 100, status: 'completed' })
  }

  /**
   * 导出为 JSON
   */
  async exportToJson(connId: string, sql: string, outputPath: string): Promise<void> {
    const rows = await connectionService.query<any>(connId, sql)
    writeFileSync(outputPath, JSON.stringify(rows, null, 2), 'utf-8')
    this.sendProgress({ percent: 100, status: 'completed' })
  }

  /**
   * 导出为 Excel
   */
  async exportToExcel(connId: string, sql: string, outputPath: string): Promise<void> {
    const rows = await connectionService.query<any>(connId, sql)
    const ExcelJS = require('exceljs')
    const workbook = new ExcelJS.Workbook()
    const worksheet = workbook.addWorksheet('Data')

    if (rows.length > 0) {
      const cols = Object.keys(rows[0])
      worksheet.columns = cols.map((c) => ({ header: c, key: c }))
      for (const row of rows) {
        worksheet.addRow(row)
      }
    }

    await workbook.xlsx.writeFile(outputPath)
    this.sendProgress({ percent: 100, status: 'completed' })
  }

  /**
   * 导入 SQL 文件
   */
  async importFromSql(connId: string, filePath: string): Promise<ImportResult> {
    try {
      const content = readFileSync(filePath, 'utf-8')
      const statements = content
        .split(';')
        .map((s) => s.trim())
        .filter((s) => s.length > 0 && !s.startsWith('--'))

      let processedRows = 0
      const errors: string[] = []

      for (let i = 0; i < statements.length; i++) {
        this.sendProgress({
          percent: Math.round(((i + 1) / statements.length) * 100),
          status: 'running',
          processedRows,
          message: `执行第 ${i + 1}/${statements.length} 条语句`
        })

        try {
          await connectionService.query(connId, statements[i])
          processedRows++
        } catch (err: any) {
          errors.push(`语句 ${i + 1}: ${err.message}`)
        }
      }

      this.sendProgress({ percent: 100, status: 'completed', processedRows })
      return { success: errors.length === 0, message: `执行 ${statements.length} 条语句`, rowsAffected: processedRows, errors }
    } catch (err: any) {
      this.sendProgress({ percent: 0, status: 'error', message: err.message })
      return { success: false, message: err.message, rowsAffected: 0, errors: [err.message] }
    }
  }

  /**
   * 导入 CSV 文件
   */
  async importFromCsv(
    connId: string,
    schema: string,
    table: string,
    filePath: string,
    delimiter: string = ',',
    hasHeader: boolean = true
  ): Promise<ImportResult> {
    try {
      const content = readFileSync(filePath, 'utf-8')
      const result = Papa.parse(content, {
        header: hasHeader,
        delimiter,
        skipEmptyLines: true
      })

      const rows = result.data as Record<string, unknown>[]
      return await this.batchInsert(connId, schema, table, rows)
    } catch (err: any) {
      this.sendProgress({ percent: 0, status: 'error', message: err.message })
      return { success: false, message: err.message, rowsAffected: 0, errors: [err.message] }
    }
  }

  /**
   * 导入 JSON 文件
   */
  async importFromJson(
    connId: string,
    schema: string,
    table: string,
    filePath: string
  ): Promise<ImportResult> {
    try {
      const content = readFileSync(filePath, 'utf-8')
      const rows = JSON.parse(content) as Record<string, unknown>[]
      return await this.batchInsert(connId, schema, table, rows)
    } catch (err: any) {
      this.sendProgress({ percent: 0, status: 'error', message: err.message })
      return { success: false, message: err.message, rowsAffected: 0, errors: [err.message] }
    }
  }

  /**
   * 导入 Excel 文件
   */
  async importFromExcel(
    connId: string,
    schema: string,
    table: string,
    filePath: string
  ): Promise<ImportResult> {
    try {
      const ExcelJS = require('exceljs')
      const workbook = new ExcelJS.Workbook()
      await workbook.xlsx.readFile(filePath)
      const worksheet = workbook.worksheets[0]
      if (!worksheet) throw new Error('Excel 文件没有工作表')

      const rows: Record<string, unknown>[] = []
      const headers: string[] = []

      worksheet.eachRow((row: any, rowNumber: number) => {
        if (rowNumber === 1) {
          row.eachCell((cell: any, colNumber: number) => {
            headers[colNumber] = String(cell.value)
          })
        } else {
          const record: Record<string, unknown> = {}
          row.eachCell((cell: any, colNumber: number) => {
            record[headers[colNumber] || `col${colNumber}`] = cell.value
          })
          rows.push(record)
        }
      })

      return await this.batchInsert(connId, schema, table, rows)
    } catch (err: any) {
      this.sendProgress({ percent: 0, status: 'error', message: err.message })
      return { success: false, message: err.message, rowsAffected: 0, errors: [err.message] }
    }
  }

  // ---- Helpers ----

  private async batchInsert(
    connId: string,
    schema: string,
    table: string,
    rows: Record<string, unknown>[]
  ): Promise<ImportResult> {
    if (rows.length === 0) {
      return { success: true, message: '没有数据可导入', rowsAffected: 0, errors: [] }
    }

    const tb = `\`${schema}\`.\`${table}\``
    const cols = Object.keys(rows[0])
    const colList = cols.map((c) => `\`${c}\``).join(', ')
    const placeholder = cols.map(() => '?').join(', ')
    const batchSize = 100
    let processedRows = 0
    const errors: string[] = []

    const pool = connectionService.getPool(connId)
    if (!pool) throw new Error('Connection not established')

    for (let i = 0; i < rows.length; i += batchSize) {
      const batch = rows.slice(i, i + batchSize)

      this.sendProgress({
        percent: Math.round(((i + batch.length) / rows.length) * 100),
        status: 'running',
        processedRows: i,
        totalRows: rows.length,
        message: `已处理 ${i + batch.length}/${rows.length} 行`
      })

      const conn = await pool.getConnection()
      try {
        for (const row of batch) {
          const params = cols.map((c) => row[c] ?? null)
          try {
            await conn.query(`INSERT INTO ${tb} (${colList}) VALUES (${placeholder})`, params)
            processedRows++
          } catch (err: any) {
            errors.push(`行 ${processedRows + 1}: ${err.message}`)
          }
        }
      } finally {
        conn.release()
      }
    }

    this.sendProgress({ percent: 100, status: 'completed', processedRows })
    return {
      success: errors.length === 0,
      message: `导入完成，${processedRows} 行成功`,
      rowsAffected: processedRows,
      errors
    }
  }

  private async getTableList(connId: string, schema: string): Promise<string[]> {
    const rows = await connectionService.query<any>(
      connId,
      `SELECT TABLE_NAME FROM information_schema.TABLES WHERE TABLE_SCHEMA = ? AND TABLE_TYPE = 'BASE TABLE'`,
      [schema]
    )
    return rows.map((r: any) => r.TABLE_NAME)
  }

  private async getTableDdl(connId: string, schema: string, table: string): Promise<string> {
    const result = await connectionService.query<any>(
      connId,
      `SHOW CREATE TABLE \`${schema}\`.\`${table}\``
    )
    return result[0]?.['Create Table'] || ''
  }

  private escapeValue(val: unknown): string {
    if (val === null || val === undefined) return 'NULL'
    if (typeof val === 'number') return String(val)
    if (typeof val === 'boolean') return val ? '1' : '0'
    return `'${String(val).replace(/'/g, "\\'").replace(/\\/g, '\\\\')}'`
  }

  private sendProgress(progress: ImportExportProgress): void {
    try {
      const win = BrowserWindow.getAllWindows()[0]
      if (win) {
        win.webContents.send(IPC_CHANNELS.IMPORT_EXPORT_ON_PROGRESS, progress)
      }
    } catch {
      // Ignore
    }
  }
}

export const importExportService = new ImportExportService()

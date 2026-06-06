import { BrowserWindow } from 'electron'
import { spawn } from 'child_process'
import { createReadStream, createWriteStream, existsSync, statSync } from 'fs'
import { createGunzip, createGzip } from 'zlib'
import { pipeline } from 'stream/promises'
import { connectionService } from './connection.service'
import { IPC_CHANNELS } from '../../shared/constants'
import type { BackupConfig, RestoreConfig, BackupProgress } from '../../shared/types'
import logger from '../utils/logger'

class BackupService {
  /**
   * 执行备份
   */
  async backup(config: BackupConfig): Promise<void> {
    const { connectionConfig, databases, tables, includeSchema, includeData,
      includeRoutines, includeTriggers, compress, singleTransaction, outputPath } = config

    const args: string[] = [
      '-h', connectionConfig.host,
      '-P', String(connectionConfig.port),
      '-u', connectionConfig.username,
      `-p${connectionConfig.password}`,
      '--single-transaction'
    ]

    if (includeRoutines) args.push('--routines')
    if (includeTriggers) args.push('--triggers')
    if (!includeSchema) args.push('--no-create-info')
    if (!includeData) args.push('--no-data')
    if (!singleTransaction) {
      const idx = args.indexOf('--single-transaction')
      if (idx >= 0) args.splice(idx, 1)
    }

    // 添加数据库
    for (const db of databases) {
      args.push(db)
    }

    // 如果指定了表，添加表名（只对第一个数据库有效）
    if (tables?.length && databases.length === 1) {
      args.push(...tables)
    }

    logger.info(`Backup: mysqldump ${args.filter(a => !a.startsWith('-p')).join(' ')}`)

    this.sendProgress({ percent: 0, status: 'running', message: '开始备份...' })

    return new Promise((resolve, reject) => {
      const proc = spawn('mysqldump', args)
      const outStream = createWriteStream(outputPath)
      let stderrData = ''

      if (compress) {
        const gzip = createGzip()
        proc.stdout.pipe(gzip).pipe(outStream)
      } else {
        proc.stdout.pipe(outStream)
      }

      proc.stderr.on('data', (data: Buffer) => {
        stderrData += data.toString()
      })

      proc.on('close', (code) => {
        if (code === 0) {
          const stats = existsSync(outputPath) ? statSync(outputPath) : null
          this.sendProgress({
            percent: 100,
            status: 'completed',
            message: `备份完成 (${formatBytes(stats?.size || 0)})`,
            outputPath
          })
          resolve()
        } else {
          const errMsg = stderrData || `mysqldump exited with code ${code}`
          this.sendProgress({ percent: 0, status: 'error', message: errMsg })
          reject(new Error(errMsg))
        }
      })

      proc.on('error', (err) => {
        this.sendProgress({ percent: 0, status: 'error', message: err.message })
        reject(err)
      })
    })
  }

  /**
   * 执行恢复
   */
  async restore(config: RestoreConfig): Promise<void> {
    const { connectionConfig, filePath, database } = config

    const args: string[] = [
      '-h', connectionConfig.host,
      '-P', String(connectionConfig.port),
      '-u', connectionConfig.username,
      `-p${connectionConfig.password}`
    ]

    if (database) args.push(database)

    logger.info(`Restore: mysql ${args.filter(a => !a.startsWith('-p')).join(' ')}`)

    this.sendProgress({ percent: 0, status: 'running', message: '开始恢复...' })

    return new Promise((resolve, reject) => {
      const proc = spawn('mysql', args)
      let stderrData = ''

      // 判断是否是 gzip 文件
      const isGzip = filePath.endsWith('.gz')
      const readStream = createReadStream(filePath)

      if (isGzip) {
        const gunzip = createGunzip()
        readStream.pipe(gunzip).pipe(proc.stdin)
      } else {
        readStream.pipe(proc.stdin)
      }

      proc.stderr.on('data', (data: Buffer) => {
        stderrData += data.toString()
      })

      proc.on('close', (code) => {
        if (code === 0) {
          this.sendProgress({ percent: 100, status: 'completed', message: '恢复完成' })
          resolve()
        } else {
          const errMsg = stderrData || `mysql exited with code ${code}`
          this.sendProgress({ percent: 0, status: 'error', message: errMsg })
          reject(new Error(errMsg))
        }
      })

      proc.on('error', (err) => {
        this.sendProgress({ percent: 0, status: 'error', message: err.message })
        reject(err)
      })
    })
  }

  private sendProgress(progress: BackupProgress): void {
    try {
      const win = BrowserWindow.getAllWindows()[0]
      if (win) {
        win.webContents.send(IPC_CHANNELS.BACKUP_ON_PROGRESS, progress)
      }
    } catch {
      // Ignore
    }
  }
}

function formatBytes(bytes: number): string {
  if (!bytes || bytes === 0) return '0 B'
  const k = 1024
  const sizes = ['B', 'KB', 'MB', 'GB']
  const i = Math.floor(Math.log(bytes) / Math.log(k))
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i]
}

export const backupService = new BackupService()

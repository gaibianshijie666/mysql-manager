import { BrowserWindow } from 'electron'
import { spawn } from 'child_process'
import { createReadStream, createWriteStream, existsSync, statSync } from 'fs'
import { createGunzip, createGzip } from 'zlib'
import { pipeline } from 'stream/promises'
import { connectionService } from './connection.service'
import { IPC_CHANNELS } from '../../shared/constants'
import type { BackupConfig, RestoreConfig, BackupProgress } from '../../shared/types'
import logger from '../utils/logger'
import { resolveBin, binNotFoundMessage } from '../utils/mysql-bin'

class BackupService {
  /**
   * 执行备份
   * @param options.binPath mysqldump 自定义路径（来自设置，可选）
   */
  async backup(config: BackupConfig, options?: { binPath?: string }): Promise<void> {
    const { connectionConfig, databases, tables, includeSchema, includeData,
      includeRoutines, includeTriggers, compress, singleTransaction, outputPath } = config

    // 探测 mysqldump 可用性：自定义路径 → PATH
    const mysqldumpBin = resolveBin('mysqldump', options?.binPath)
    if (!mysqldumpBin) {
      const msg = binNotFoundMessage('mysqldump')
      this.sendProgress({ percent: 0, status: 'error', message: msg })
      throw new Error(msg)
    }

    const args: string[] = [
      '-h', connectionConfig.host,
      '-P', String(connectionConfig.port),
      '-u', connectionConfig.username,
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

    // 密码经 MYSQL_PWD 环境变量传递，避免出现在命令行/进程列表中
    const env = { ...process.env, MYSQL_PWD: connectionConfig.password }
    logger.info(`Backup: mysqldump ${args.join(' ')}`)

    this.sendProgress({ percent: 0, status: 'running', message: '开始备份...' })

    return new Promise((resolve, reject) => {
      const proc = spawn(mysqldumpBin, args, { env })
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
   * @param options.binPath mysql 自定义路径（来自设置，可选）
   */
  async restore(config: RestoreConfig, options?: { binPath?: string }): Promise<void> {
    const { connectionConfig, filePath, database } = config

    // 探测 mysql 可用性
    const mysqlBin = resolveBin('mysql', options?.binPath)
    if (!mysqlBin) {
      const msg = binNotFoundMessage('mysql')
      this.sendProgress({ percent: 0, status: 'error', message: msg })
      throw new Error(msg)
    }

    const args: string[] = [
      '-h', connectionConfig.host,
      '-P', String(connectionConfig.port),
      '-u', connectionConfig.username
    ]

    if (database) args.push(database)

    // 密码经 MYSQL_PWD 环境变量传递，避免出现在命令行/进程列表中
    const env = { ...process.env, MYSQL_PWD: connectionConfig.password }
    logger.info(`Restore: mysql ${args.join(' ')}`)

    this.sendProgress({ percent: 0, status: 'running', message: '开始恢复...' })

    return new Promise((resolve, reject) => {
      const proc = spawn(mysqlBin, args, { env })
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

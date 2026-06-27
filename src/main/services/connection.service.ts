import mysql, { Pool, PoolOptions, ResultSetHeader } from 'mysql2/promise'
import {
  dbListConnections,
  dbGetConnection,
  dbSaveConnection,
  dbDeleteConnection
} from '../db/local-db'
import { encrypt, decrypt } from '../utils/crypto'
import logger from '../utils/logger'
import { createSshTunnel, closeSshTunnel, closeAllTunnels } from '../utils/ssh-tunnel'
import type { ConnectionConfig, ConnectionTestResult } from '../../shared/types'
import { DEFAULTS, DEFAULT_GROUP } from '../../shared/constants'

interface ConnectionRecord {
  id: string
  name: string
  group_name: string
  host: string
  port: number
  username: string
  password: string
  schema?: string
  charset: string
  use_ssl: number
  auto_reconnect: number
  ssh_host?: string
  ssh_port: number
  ssh_user?: string
  ssh_password?: string
  timeout: number
  color?: string
  sort_order: number
  created_at: string
  updated_at: string
}

class ConnectionService {
  private pools: Map<string, Pool> = new Map()

  /**
   * 测试连接（不保存配置）
   */
  async testConnection(config: ConnectionConfig): Promise<ConnectionTestResult> {
    logger.info(`Testing connection to ${config.host}:${config.port}`)
    let connection: mysql.Connection | null = null
    try {
      connection = await mysql.createConnection({
        host: config.host,
        port: config.port,
        user: config.username,
        password: config.password,
        connectTimeout: config.connectionTimeout || DEFAULTS.CONNECTION_TIMEOUT,
        ssl: config.useSsl ? { rejectUnauthorized: false } : undefined
      })

      const [rows] = await connection.execute('SELECT VERSION() AS version')
      const version = (rows as any[])[0]?.version || 'Unknown'

      logger.info(`Connection test success: ${config.host}:${config.port} MySQL ${version}`)
      return { success: true, version, message: `连接成功 (MySQL ${version})` }
    } catch (err: any) {
      logger.error(`Connection test failed: ${err.message}`)
      return { success: false, message: `连接失败: ${err.message}` }
    } finally {
      if (connection) {
        await connection.end()
      }
    }
  }

  /**
   * 保存连接配置
   */
  async saveConfig(config: ConnectionConfig): Promise<ConnectionConfig> {
    const now = new Date().toISOString()

    if (!config.id) {
      config.id = generateId()
      config.createdAt = now
    }
    config.updatedAt = now

    const encryptedPassword = encrypt(config.password)
    const encryptedSshPassword = config.ssh?.password ? encrypt(config.ssh.password) : undefined

    const record: ConnectionRecord = {
      id: config.id,
      name: config.name,
      group_name: config.groupName || DEFAULT_GROUP,
      host: config.host,
      port: config.port,
      username: config.username,
      password: encryptedPassword,
      schema: config.defaultSchema || undefined,
      charset: config.charset || DEFAULTS.CHARSET,
      use_ssl: config.useSsl ? 1 : 0,
      auto_reconnect: config.autoReconnect ? 1 : 0,
      ssh_host: config.ssh?.host || undefined,
      ssh_port: config.ssh?.port || DEFAULTS.SSH_PORT,
      ssh_user: config.ssh?.username || undefined,
      ssh_password: encryptedSshPassword,
      timeout: config.connectionTimeout || DEFAULTS.CONNECTION_TIMEOUT,
      color: config.color || undefined,
      sort_order: config.sortOrder || 0,
      created_at: config.createdAt,
      updated_at: config.updatedAt
    }

    dbSaveConnection(record)
    logger.info(`Connection config saved: ${config.name} (${config.id})`)
    return config
  }

  /**
   * 列出所有保存的连接配置
   */
  async listConfigs(): Promise<ConnectionConfig[]> {
    const rows = dbListConnections()
    return rows.map((row) => this.recordToConfig(row))
  }

  /**
   * 获取单个连接配置
   */
  async getConfig(id: string): Promise<ConnectionConfig | null> {
    const row = dbGetConnection(id)
    return row ? this.recordToConfig(row) : null
  }

  /**
   * 删除连接配置
   */
  async deleteConfig(id: string): Promise<void> {
    if (this.pools.has(id)) {
      await this.disconnect(id)
    }
    dbDeleteConnection(id)
    logger.info(`Connection config deleted: ${id}`)
  }

  /**
   * 连接到 MySQL（创建连接池），支持 SSH 隧道
   */
  async connect(id: string): Promise<ConnectionTestResult> {
    const config = await this.getConfig(id)
    if (!config) {
      return { success: false, message: '连接配置不存在' }
    }

    if (this.pools.has(id)) {
      await this.disconnect(id)
    }

    try {
      let targetHost = config.host
      let targetPort = config.port

      // 如果配置了 SSH 隧道，先建立隧道
      if (config.ssh?.host) {
        logger.info(`Establishing SSH tunnel via ${config.ssh.host}:${config.ssh.port}`)
        const localPort = await createSshTunnel(id, {
          host: config.ssh.host,
          port: config.ssh.port,
          username: config.ssh.username,
          password: config.ssh.password,
          privateKey: config.ssh.privateKey,
          passphrase: config.ssh.passphrase,
          targetHost: config.host,
          targetPort: config.port
        })
        targetHost = '127.0.0.1'
        targetPort = localPort
        logger.info(`SSH tunnel active: 127.0.0.1:${localPort} -> ${config.host}:${config.port}`)
      }

      const poolOptions: PoolOptions = {
        host: targetHost,
        port: targetPort,
        user: config.username,
        password: config.password,
        database: config.defaultSchema,
        charset: config.charset,
        waitForConnections: true,
        connectionLimit: 5,
        connectTimeout: config.connectionTimeout || DEFAULTS.CONNECTION_TIMEOUT,
        ssl: config.useSsl ? { rejectUnauthorized: false } : undefined
      }

      const pool = mysql.createPool(poolOptions)
      const conn = await pool.getConnection()
      const [rows] = await conn.execute('SELECT VERSION() AS version')
      conn.release()

      const version = (rows as any[])[0]?.version || 'Unknown'
      this.pools.set(id, pool)

      logger.info(
        `Connected to ${config.host}:${config.port}${config.ssh ? ' via SSH' : ''} (MySQL ${version})`
      )
      return { success: true, version, message: `已连接 (MySQL ${version})` }
    } catch (err: any) {
      logger.error(`Connect failed: ${err.message}`)
      return { success: false, message: `连接失败: ${err.message}` }
    }
  }

  /**
   * 断开连接（销毁连接池 + 关闭 SSH 隧道）
   */
  async disconnect(id: string): Promise<void> {
    const pool = this.pools.get(id)
    if (pool) {
      await pool.end()
      this.pools.delete(id)
      logger.info(`Disconnected: ${id}`)
    }
    // 关闭 SSH 隧道
    closeSshTunnel(id)
  }

  /**
   * 从连接池执行查询
   */
  async query<T>(connectionId: string, sql: string, params?: unknown[]): Promise<T[]> {
    const pool = this.pools.get(connectionId)
    if (!pool) {
      throw new Error(`Connection ${connectionId} not established`)
    }
    const [rows] = await pool.execute(sql, params as any[])
    return rows as T[]
  }

  /**
   * 执行写操作 SQL（INSERT/UPDATE/DELETE/DDL），返回影响行数等信息。
   * 支持多条语句：自动包裹在事务中，任一失败则回滚。
   */
  async executeWrite(
    connectionId: string,
    sql: string
  ): Promise<{ affectedRows: number; insertId: number; changedRows: number; statements: number }> {
    const pool = this.pools.get(connectionId)
    if (!pool) {
      throw new Error(`Connection ${connectionId} not established`)
    }

    const statements = this.splitSqlStatements(sql)
    if (statements.length === 0) {
      throw new Error('空的 SQL')
    }

    const toHeader = (result: unknown): ResultSetHeader => {
      // 写操作返回 ResultSetHeader；极少数情况（如 CALL）返回数组
      return (Array.isArray(result) ? (result as unknown[])[0] : result) as ResultSetHeader
    }

    // 单条语句直接执行
    if (statements.length === 1) {
      const [result] = await pool.query(statements[0])
      const rs = toHeader(result)
      return {
        affectedRows: rs?.affectedRows ?? 0,
        insertId: rs?.insertId ?? 0,
        changedRows: rs?.changedRows ?? 0,
        statements: 1
      }
    }

    // 多条语句：事务包裹逐条执行
    const conn = await pool.getConnection()
    let affectedRows = 0
    let changedRows = 0
    let insertId = 0
    try {
      await conn.query('START TRANSACTION')
      for (const stmt of statements) {
        const [result] = await conn.query(stmt)
        const rs = toHeader(result)
        affectedRows += rs?.affectedRows ?? 0
        changedRows += rs?.changedRows ?? 0
        if (rs?.insertId) insertId = rs.insertId
      }
      await conn.query('COMMIT')
      return { affectedRows, insertId, changedRows, statements: statements.length }
    } catch (err) {
      await conn.query('ROLLBACK').catch(() => {})
      throw err
    } finally {
      conn.release()
    }
  }

  /**
   * 简单按分号拆分 SQL 语句，跳过字符串字面量与行注释中的分号。
   * 注意：不支持存储过程/触发器等含 DELIMITER 变更的复杂场景。
   */
  private splitSqlStatements(sql: string): string[] {
    const trimmed = sql.trim().replace(/;\s*$/, '')
    if (!trimmed) return []

    const result: string[] = []
    let current = ''
    let inSingle = false
    let inDouble = false
    let inLineComment = false

    for (let i = 0; i < trimmed.length; i++) {
      const ch = trimmed[i]
      const prev = trimmed[i - 1]

      if (inLineComment) {
        if (ch === '\n') inLineComment = false
        current += ch
        continue
      }

      if (!inSingle && !inDouble && ch === '-' && trimmed[i + 1] === '-') {
        inLineComment = true
        current += ch
        continue
      }

      if (ch === "'" && prev !== '\\' && !inDouble) {
        inSingle = !inSingle
      } else if (ch === '"' && prev !== '\\' && !inSingle) {
        inDouble = !inDouble
      }

      if (ch === ';' && !inSingle && !inDouble) {
        const stmt = current.trim()
        if (stmt) result.push(stmt)
        current = ''
      } else {
        current += ch
      }
    }

    const last = current.trim()
    if (last) result.push(last)
    return result
  }

  isConnected(id: string): boolean {
    return this.pools.has(id)
  }

  getPool(id: string): Pool | undefined {
    return this.pools.get(id)
  }

  async closeAll(): Promise<void> {
    // 防止重复调用（window-all-closed 和 before-quit 都会触发）
    if (this.pools.size === 0) {
      closeAllTunnels()
      return
    }

    // 先取出 entries 再 clear，确保幂等
    const entries = [...this.pools.entries()]
    this.pools.clear()

    for (const [id, pool] of entries) {
      try {
        await pool.end()
        logger.info(`Closed pool: ${id}`)
      } catch {
        // 连接可能已由服务端关闭，pool.end() 发 QUIT 时会抛错，属于正常关闭时序
        logger.info(`Pool ${id} already closed`)
      }
    }
    closeAllTunnels()
  }

  private recordToConfig(row: ConnectionRecord): ConnectionConfig {
    let password = ''
    try {
      password = row.password ? decrypt(row.password) : ''
    } catch {
      password = row.password || ''
    }

    let sshPassword: string | undefined
    if (row.ssh_password) {
      try {
        sshPassword = decrypt(row.ssh_password)
      } catch {
        sshPassword = row.ssh_password
      }
    }

    return {
      id: row.id,
      name: row.name,
      groupName: row.group_name || DEFAULT_GROUP,
      host: row.host,
      port: row.port,
      username: row.username,
      password,
      defaultSchema: row.schema || undefined,
      charset: row.charset || DEFAULTS.CHARSET,
      useSsl: !!row.use_ssl,
      autoReconnect: !!row.auto_reconnect,
      ssh: row.ssh_host
        ? {
            host: row.ssh_host,
            port: row.ssh_port || DEFAULTS.SSH_PORT,
            username: row.ssh_user || '',
            password: sshPassword
          }
        : undefined,
      connectionTimeout: row.timeout || DEFAULTS.CONNECTION_TIMEOUT,
      color: row.color || undefined,
      sortOrder: row.sort_order || 0,
      createdAt: row.created_at,
      updatedAt: row.updated_at
    }
  }
}

function generateId(): string {
  try {
    return crypto.randomUUID()
  } catch {
    return Date.now().toString(36) + Math.random().toString(36).substring(2, 10)
  }
}

export const connectionService = new ConnectionService()

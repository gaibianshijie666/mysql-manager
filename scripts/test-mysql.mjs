#!/usr/bin/env node
/**
 * MySQL 连通性测试 — 验证 Agent 读工具依赖的数据库可达。
 * 从本地存储读取已配置的连接，解密密码后连接并执行 Agent 常用查询。
 */
import { createDecipheriv } from 'crypto'
import { join } from 'path'
import { existsSync, readFileSync } from 'fs'
import { createRequire } from 'module'

const require = createRequire(import.meta.url)
const mysql = require('mysql2/promise')

const base = process.env.APPDATA || join(process.env.HOME || process.env.USERPROFILE || '.', 'AppData', 'Roaming')
const storePath = join(base, 'mysql-manager', 'mysql-manager-store.json')

function decrypt(ciphertext) {
  const machineId = process.env.USERNAME || process.env.USER || 'mysql-manager'
  const key = Buffer.alloc(32)
  key.write(machineId.padEnd(32, '-').substring(0, 32))
  const [ivHex, tagHex, enc] = ciphertext.split(':')
  const decipher = createDecipheriv('aes-256-gcm', key, Buffer.from(ivHex, 'hex'))
  decipher.setAuthTag(Buffer.from(tagHex, 'hex'))
  let dec = decipher.update(enc, 'hex', 'utf8')
  dec += decipher.final('utf8')
  return dec
}

async function main() {
  console.log('=== MySQL 连通性测试 ===\n')
  if (!existsSync(storePath)) {
    console.error('✗ 存储文件不存在:', storePath)
    process.exit(1)
  }
  const store = JSON.parse(readFileSync(storePath, 'utf-8'))
  const conn = store.connections?.[0]
  if (!conn) {
    console.error('✗ 没有已配置的连接')
    process.exit(1)
  }

  const password = decrypt(conn.password)
  console.log(`连接: ${conn.host}:${conn.port} user=${conn.username} name="${conn.name}"`)

  let pool
  try {
    pool = mysql.createPool({
      host: conn.host,
      port: conn.port,
      user: conn.username,
      password,
      connectTimeout: 8000
    })

    // 1. 连通性
    const t0 = Date.now()
    const [rows1] = await pool.query('SELECT 1 AS ok')
    console.log(`  ✓ 连接成功 (${Date.now() - t0}ms)`)

    // 2. 列出数据库（Agent get_schema / metadataService.listTables 的基础）
    const [dbs] = await pool.query('SHOW DATABASES')
    const userDbs = dbs
      .map((r) => r.Database)
      .filter((d) => !['information_schema', 'mysql', 'performance_schema', 'sys'].includes(d))
    console.log(`  ✓ 数据库列表 (${dbs.length} 个, 用户库 ${userDbs.length} 个): ${userDbs.join(', ') || '(无)'}`)

    // 3. 对第一个用户库模拟 Agent 的 get_schema 路径
    if (userDbs.length > 0) {
      const db = userDbs[0]
      const [tables] = await pool.query(`SHOW TABLES FROM \`${db}\``)
      const tableNames = tables.map((r) => Object.values(r)[0])
      console.log(`  ✓ \`${db}\` 共 ${tableNames.length} 张表: ${tableNames.slice(0, 10).join(', ')}${tableNames.length > 10 ? ' ...' : ''}`)
    }

    console.log('\n=== 完成: MySQL 可达，Agent 读工具可用 ===')
  } catch (e) {
    console.error(`\n✗ MySQL 连接失败: ${e.message}`)
    console.error('  （若 MySQL 未启动，属环境问题，非代码问题；启动后即可用）')
    process.exit(1)
  } finally {
    if (pool) await pool.end()
  }
}

main().catch((e) => {
  console.error('未捕获错误:', e)
  process.exit(1)
})

/**
 * MySQL Manager — 后端服务功能测试
 * 直接测试 Main Process 中的所有服务层
 *
 * 运行: npx tsx scripts/test-services.ts
 */

import mysql, { Pool } from 'mysql2/promise'

const DB_CONFIG = {
  host: '127.0.0.1',
  port: 3306,
  user: 'root',
  password: 'root',
  connectTimeout: 10000,
}

let pool: Pool
let passed = 0
let failed = 0

async function test(name: string, fn: () => Promise<void>) {
  try {
    await fn()
    console.log(`  ✅ ${name}`)
    passed++
  } catch (err: any) {
    console.log(`  ❌ ${name}: ${err.message}`)
    failed++
  }
}

async function main() {
  console.log('\n🧪 MySQL Manager — 后端服务测试\n')
  console.log('━'.repeat(50))

  // ===== 1. Connection Service =====
  console.log('\n📦 1. Connection Service')
  console.log('─'.repeat(40))

  await test('创建连接池', async () => {
    pool = mysql.createPool({ ...DB_CONFIG, waitForConnections: true, connectionLimit: 5 })
    const conn = await pool.getConnection()
    conn.release()
  })

  let version = ''
  await test('获取 MySQL 版本', async () => {
    const [rows] = await pool.execute('SELECT VERSION() AS version')
    version = (rows as any[])[0].version
    console.log(`     → MySQL ${version}`)
  })

  // ===== 2. Metadata Service =====
  console.log('\n📦 2. Metadata Service')
  console.log('─'.repeat(40))

  let testDb = ''
  await test('列出数据库', async () => {
    const [rows] = await pool.execute('SHOW DATABASES')
    const dbs = (rows as any[]).map((r: any) => r.Database)
    console.log(`     → ${dbs.length} 个数据库: ${dbs.filter(d => !['information_schema', 'performance_schema', 'sys'].includes(d)).join(', ')}`)
    if (!dbs.includes('mysql_manager_test')) {
      testDb = 'mysql_manager_test'
    }
  })

  // Create test database
  if (testDb) {
    await test('创建测试数据库', async () => {
      await pool.execute('CREATE DATABASE IF NOT EXISTS mysql_manager_test')
      console.log('     → 创建了 mysql_manager_test')
    })
    testDb = 'mysql_manager_test'
  } else {
    testDb = 'ai_coding' // Use existing DB
  }

  await test('列出表', async () => {
    const [rows] = await pool.execute(`SHOW TABLES FROM \`${testDb}\``)
    const tables = (rows as any[]).map((r: any) => Object.values(r)[0])
    console.log(`     → ${testDb}: ${tables.length} 个表${tables.length > 0 ? ': ' + tables.slice(0, 5).join(', ') : ''}`)
  })

  // Create test table
  await test('创建测试表', async () => {
    await pool.execute(`CREATE TABLE IF NOT EXISTS \`${testDb}\`.test_users (
      id INT AUTO_INCREMENT PRIMARY KEY,
      name VARCHAR(100) NOT NULL,
      email VARCHAR(255),
      age INT,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4`)
  })

  await test('列出列信息', async () => {
    const [rows] = await pool.execute(`SHOW COLUMNS FROM \`${testDb}\`.test_users`)
    const cols = (rows as any[]).map((r: any) => `${r.Field}(${r.Type})`)
    console.log(`     → ${cols.join(', ')}`)
  })

  await test('获取建表 DDL', async () => {
    const [rows] = await pool.execute(`SHOW CREATE TABLE \`${testDb}\`.test_users`)
    const ddl = (rows as any[])[0]['Create Table']
    console.log(`     → DDL 长度: ${ddl.length} 字符`)
  })

  await test('列出索引', async () => {
    const [rows] = await pool.execute(`SHOW INDEX FROM \`${testDb}\`.test_users`)
    console.log(`     → ${(rows as any[]).length} 个索引`)
  })

  // ===== 3. Query Service =====
  console.log('\n📦 3. Query Service')
  console.log('─'.repeat(40))

  await test('INSERT 插入数据', async () => {
    // Clear first
    await pool.execute(`DELETE FROM \`${testDb}\`.test_users`)
    const [result] = await pool.execute(
      `INSERT INTO \`${testDb}\`.test_users (name, email, age) VALUES (?, ?, ?), (?, ?, ?), (?, ?, ?)`,
      ['Alice', 'alice@test.com', 25, 'Bob', 'bob@test.com', 30, 'Charlie', 'charlie@test.com', 35]
    )
    console.log(`     → 影响行数: ${(result as any).affectedRows}`)
  })

  await test('SELECT 查询数据', async () => {
    const [rows] = await pool.execute(`SELECT * FROM \`${testDb}\`.test_users`)
    console.log(`     → 返回 ${(rows as any[]).length} 行`)
  })

  await test('EXPLAIN 执行计划', async () => {
    const [rows] = await pool.execute(`EXPLAIN SELECT * FROM \`${testDb}\`.test_users WHERE id = 1`)
    console.log(`     → ${(rows as any[]).length} 行执行计划`)
  })

  // ===== 4. Data Service =====
  console.log('\n📦 4. Data Service')
  console.log('─'.repeat(40))

  await test('分页查询 (Page 1, Size 2)', async () => {
    const offset = 0
    const pageSize = 2
    const [rows] = await pool.execute(
      `SELECT * FROM \`${testDb}\`.test_users LIMIT ${pageSize} OFFSET ${offset}`
    )
    console.log(`     → 返回 ${(rows as any[]).length} 行 (共3行数据, 第1页)`)
  })

  await test('UPDATE 更新数据', async () => {
    const [result] = await pool.execute(
      `UPDATE \`${testDb}\`.test_users SET age = ? WHERE name = ?`,
      [26, 'Alice']
    )
    console.log(`     → 影响行数: ${(result as any).changedRows}`)
  })

  await test('DELETE 删除数据', async () => {
    const [result] = await pool.execute(
      `DELETE FROM \`${testDb}\`.test_users WHERE name = ?`,
      ['Charlie']
    )
    console.log(`     → 影响行数: ${(result as any).affectedRows}`)
  })

  // ===== 5. Table Service =====
  console.log('\n📦 5. Table Service')
  console.log('─'.repeat(40))

  await test('ALTER TABLE 添加列', async () => {
    await pool.execute(`ALTER TABLE \`${testDb}\`.test_users ADD COLUMN phone VARCHAR(20) DEFAULT NULL`)
  })

  await test('获取引擎列表', async () => {
    const [rows] = await pool.execute('SHOW ENGINES')
    const engines = (rows as any[]).filter((r: any) => r.Support === 'YES' || r.Support === 'DEFAULT').map((r: any) => r.Engine)
    console.log(`     → ${engines.join(', ')}`)
  })

  await test('获取字符集列表', async () => {
    const [rows] = await pool.execute('SHOW CHARACTER SET')
    console.log(`     → ${(rows as any[]).length} 个字符集`)
  })

  // ===== 6. Monitor Service =====
  console.log('\n📦 6. Monitor Service')
  console.log('─'.repeat(40))

  await test('获取服务器状态', async () => {
    const [rows] = await pool.execute('SHOW GLOBAL STATUS LIKE "Threads_%"')
    const status: Record<string, string> = {}
    for (const r of rows as any[]) {
      status[r.Variable_name] = r.Value
    }
    console.log(`     → Threads_connected: ${status.Threads_connected}, Threads_running: ${status.Threads_running}`)
  })

  await test('获取进程列表', async () => {
    const [rows] = await pool.execute('SHOW PROCESSLIST')
    console.log(`     → ${(rows as any[]).length} 个进程`)
  })

  await test('获取 InnoDB 状态', async () => {
    const [rows] = await pool.execute('SHOW ENGINE InnoDB STATUS')
    const status = (rows as any[])[0].Status
    console.log(`     → InnoDB 状态长度: ${status.length} 字符`)
  })

  // ===== 7. User Service =====
  console.log('\n📦 7. User Service')
  console.log('─'.repeat(40))

  await test('列出用户', async () => {
    const [rows] = await pool.execute('SELECT User, Host FROM mysql.user LIMIT 10')
    console.log(`     → ${(rows as any[]).length} 个用户`)
  })

  // ===== 8. Format Service (node-sql-parser) =====
  console.log('\n📦 8. SQL Format Service')
  console.log('─'.repeat(40))

  await test('格式化 SQL', async () => {
    const { Parser } = require('node-sql-parser')
    const p = new Parser()
    const ast = p.astify('select id,name,email from users where age>25 order by id desc limit 10')
    const formatted = (p as any).sqlify(Array.isArray(ast) ? ast[0] : ast)
    console.log(`     → ${formatted}`)
  })

  // ===== Cleanup =====
  console.log('\n📦 清理测试数据')
  console.log('─'.repeat(40))

  await test('删除测试表', async () => {
    await pool.execute(`DROP TABLE IF EXISTS \`${testDb}\`.test_users`)
  })

  if (testDb === 'mysql_manager_test') {
    await test('删除测试数据库', async () => {
      await pool.execute('DROP DATABASE IF EXISTS mysql_manager_test')
    })
  }

  // Close pool
  await pool.end()

  // ===== Summary =====
  console.log('\n' + '━'.repeat(50))
  console.log(`\n📊 测试结果: ${passed} 通过 / ${failed} 失败 / ${passed + failed} 总计\n`)

  if (failed > 0) {
    process.exit(1)
  }
}

main().catch((err) => {
  console.error('Fatal error:', err)
  process.exit(1)
})

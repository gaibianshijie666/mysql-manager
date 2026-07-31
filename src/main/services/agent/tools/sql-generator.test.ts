import { describe, it, expect, vi, beforeEach } from 'vitest'
import type { ColumnInfo, IndexInfo, TableInfo } from '../../../../shared/types'

// ---- mock 依赖（vi.mock 路径相对【测试文件】解析；测试文件与被测模块同在 tools/，到 services/ 是两级）----
vi.mock('../../connection.service', () => ({
  connectionService: { query: vi.fn() }
}))
vi.mock('../../metadata.service', () => ({
  metadataService: {
    listColumns: vi.fn(),
    listIndexes: vi.fn(),
    listTables: vi.fn()
  }
}))

// 导入要在 mock 声明之后（被测模块内部引用了被 mock 的单例）
import { connectionService } from '../../connection.service'
import { metadataService } from '../../metadata.service'
// 注意：被测模块通过 registerTool 注册到全局 registry，导入即执行注册副作用
import './sql-generator'
import { detectRiskLevel } from './sql-generator'

const CTX = { connectionId: 'conn-1', database: 'shop' }
const queryMock = vi.mocked(connectionService.query)

describe('detectRiskLevel — 风险分级', () => {
  it('只读语句 → read', () => {
    expect(detectRiskLevel('SELECT * FROM t')).toBe('read')
    expect(detectRiskLevel('SHOW TABLES')).toBe('read')
    expect(detectRiskLevel('EXPLAIN SELECT 1')).toBe('read')
    expect(detectRiskLevel('DESCRIBE t')).toBe('read')
    expect(detectRiskLevel('DESC t')).toBe('read')
  })
  it('DML → write', () => {
    expect(detectRiskLevel('INSERT INTO t VALUES(1)')).toBe('write')
    expect(detectRiskLevel('UPDATE t SET a=1')).toBe('write')
    expect(detectRiskLevel('DELETE FROM t')).toBe('write')
    expect(detectRiskLevel('REPLACE INTO t VALUES(1)')).toBe('write')
  })
  it('危险语句 → dangerous', () => {
    expect(detectRiskLevel('TRUNCATE t')).toBe('dangerous')
    expect(detectRiskLevel('DROP DATABASE d')).toBe('dangerous')
  })
  it('DDL → ddl', () => {
    expect(detectRiskLevel('CREATE TABLE t (id int)')).toBe('ddl')
    expect(detectRiskLevel('ALTER TABLE t ADD COLUMN a int')).toBe('ddl')
    expect(detectRiskLevel('DROP TABLE t')).toBe('ddl')
    expect(detectRiskLevel('RENAME TABLE a TO b')).toBe('ddl')
  })
  it('大小写 / 前导空格 不敏感', () => {
    expect(detectRiskLevel('   select 1')).toBe('read')
    expect(detectRiskLevel('Select 1')).toBe('read')
    expect(detectRiskLevel('UPDATE t SET a=1')).toBe('write')
  })
  it('未知语句默认 write（保守）', () => {
    expect(detectRiskLevel('GRANT ALL ON *.* TO u')).toBe('write')
    expect(detectRiskLevel('FLUSH PRIVILEGES')).toBe('write')
  })
})

describe('execute_sql 工具', () => {
  beforeEach(() => { vi.clearAllMocks() })

  it('只读 SQL 放行执行并格式化结果', async () => {
    queryMock.mockResolvedValue([
      { id: 1, name: 'a' },
      { id: 2, name: 'b' }
    ])
    const { getTool } = await import('./index')
    const tool = getTool('execute_sql')!
    const res = await tool.execute({ sql: 'SELECT * FROM users', purpose: '查用户' }, CTX)

    expect(res.riskLevel).toBe('read')
    expect(res.content).toContain('查询结果（2 行）')
    expect(res.content).toContain('id | name')
    expect(queryMock).toHaveBeenCalledWith('conn-1', 'SELECT * FROM users')
  })

  it('写操作被拒绝，并提示改用 generate_write_sql', async () => {
    const { getTool } = await import('./index')
    const tool = getTool('execute_sql')!
    const res = await tool.execute({ sql: 'DELETE FROM users', purpose: '清空' }, CTX)

    expect(res.riskLevel).toBe('write')
    expect(res.content).toContain('generate_write_sql')
    expect(queryMock).not.toHaveBeenCalled()
  })

  it('执行抛错时返回错误文本而不中断', async () => {
    queryMock.mockRejectedValue(new Error('boom'))
    const { getTool } = await import('./index')
    const tool = getTool('execute_sql')!
    const res = await tool.execute({ sql: 'SELECT 1', purpose: 't' }, CTX)

    expect(res.riskLevel).toBe('read')
    expect(res.content).toContain('SQL 执行失败')
    expect(res.content).toContain('boom')
  })
})

describe('generate_write_sql 工具', () => {
  beforeEach(() => { vi.clearAllMocks() })

  it('返回带说明、风险等级、预估行数的结果，SQL 原样回传', async () => {
    const { getTool } = await import('./index')
    const tool = getTool('generate_write_sql')!
    const res = await tool.execute(
      {
        sql: 'UPDATE users SET active=1 WHERE id=5',
        explanation: '激活用户 5',
        estimated_rows: 1
      },
      CTX
    )

    expect(res.sql).toBe('UPDATE users SET active=1 WHERE id=5')
    expect(res.riskLevel).toBe('write')
    expect(res.content).toContain('```sql')
    expect(res.content).toContain('激活用户 5')
    expect(res.content).toContain('1')
    expect(res.data).toMatchObject({ explanation: '激活用户 5', estimatedRows: 1 })
  })
})

describe('get_schema 工具', () => {
  beforeEach(() => { vi.clearAllMocks() })

  it('指定表名 → 渲染字段 + 索引', async () => {
    vi.mocked(metadataService.listColumns).mockResolvedValue([
      { name: 'id', type: 'int', nullable: false, isPrimaryKey: true, isAutoIncrement: true, comment: '' },
      { name: 'email', type: 'varchar', length: 100, nullable: false, isPrimaryKey: false, isAutoIncrement: false, comment: '邮箱' }
    ] as ColumnInfo[])
    vi.mocked(metadataService.listIndexes).mockResolvedValue([
      { name: 'uk_email', columns: ['email'], isUnique: true, isPrimary: false, type: 'BTREE' }
    ] as IndexInfo[])

    const { getTool } = await import('./index')
    const tool = getTool('get_schema')!
    const res = await tool.execute({ table_name: 'users' }, CTX)

    expect(res.content).toContain('`users` 结构')
    expect(res.content).toContain('id int NOT NULL PRIMARY KEY AUTO_INCREMENT')
    // get_schema 渲染字段时仅取 type，不带 length（length 属于元数据透传）
    expect(res.content).toContain('email varchar NOT NULL')
    // get_schema 索引渲染统一使用 INDEX 前缀（见 sql-generator.ts:123）
    expect(res.content).toContain('INDEX uk_email (email)')
  })

  it('未指定表名 → 渲染整库表列表', async () => {
    vi.mocked(metadataService.listTables).mockResolvedValue([
      { name: 'users', engine: 'InnoDB', rowCount: 100, dataSize: '1.0 MB', comment: '用户表', type: 'table' }
    ] as TableInfo[])

    const { getTool } = await import('./index')
    const tool = getTool('get_schema')!
    const res = await tool.execute({}, CTX)

    expect(res.content).toContain('`shop` 共有 1 张表')
    expect(res.content).toContain('users (InnoDB, 100 行, 1.0 MB)')
    expect(res.content).toContain('用户表')
  })

  it('获取失败 → 返回错误文本', async () => {
    vi.mocked(metadataService.listTables).mockRejectedValue(new Error('network'))
    const { getTool } = await import('./index')
    const tool = getTool('get_schema')!
    const res = await tool.execute({}, CTX)
    expect(res.content).toContain('获取表结构失败')
    expect(res.content).toContain('network')
  })
})

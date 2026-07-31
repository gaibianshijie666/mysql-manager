import { describe, it, expect, vi, beforeEach } from 'vitest'

vi.mock('../../connection.service', () => ({
  connectionService: { query: vi.fn() }
}))

import { connectionService } from '../../connection.service'
import './sql-optimizer'
import { getTool } from './index'

const CTX = { connectionId: 'conn-1', database: 'shop' }
const queryMock = vi.mocked(connectionService.query)
const tool = () => getTool('analyze_query_plan')!

describe('analyze_query_plan 工具', () => {
  beforeEach(() => { vi.clearAllMocks() })

  it('type=ALL 全表扫描 → 生成警告', async () => {
    queryMock.mockResolvedValue([
      { table: 'users', type: 'ALL', key: null, rows: 500, Extra: '' }
    ])
    const res = await tool().execute({ sql: 'SELECT * FROM users' }, CTX)

    expect(res.riskLevel).toBe('read')
    expect(res.content).toContain('全表扫描')
    expect(res.content).toContain('`users`')
    // 触发了警告，不应显示「良好」
    expect(res.content).not.toContain('✅')
  })

  it('Extra 含 Using filesort → filesort 警告', async () => {
    queryMock.mockResolvedValue([
      { table: 'orders', type: 'ref', key: 'idx_user', rows: 100, Extra: 'Using filesort' }
    ])
    const res = await tool().execute({ sql: 'SELECT * FROM orders ORDER BY total' }, CTX)
    expect(res.content).toContain('filesort')
  })

  it('Extra 含 Using temporary → 临时表警告', async () => {
    queryMock.mockResolvedValue([
      { table: 't', type: 'ref', key: 'idx', rows: 10, Extra: 'Using temporary' }
    ])
    const res = await tool().execute({ sql: 'SELECT dept, COUNT(*) FROM t GROUP BY dept' }, CTX)
    expect(res.content).toContain('临时表')
  })

  it('rows > 100000 → 扫描行数过大警告', async () => {
    queryMock.mockResolvedValue([
      { table: 'logs', type: 'ALL', key: null, rows: 200000, Extra: '' }
    ])
    const res = await tool().execute({ sql: 'SELECT * FROM logs' }, CTX)
    expect(res.content).toContain('200000')
    expect(res.content).toContain('扫描行数')
  })

  it('正常计划无警告 → 显示 ✅ 良好', async () => {
    queryMock.mockResolvedValue([
      { table: 'users', type: 'const', key: 'PRIMARY', rows: 1, Extra: '' }
    ])
    const res = await tool().execute({ sql: 'SELECT * FROM users WHERE id=1' }, CTX)
    expect(res.content).toContain('执行计划')
    expect(res.content).toContain('key=PRIMARY')
    expect(res.content).toContain('✅')
  })

  it('多行计划逐行渲染', async () => {
    queryMock.mockResolvedValue([
      { table: 'users', type: 'const', key: 'PRIMARY', rows: 1, Extra: '' },
      { table: 'orders', type: 'ref', key: 'idx_uid', rows: 50, Extra: '' }
    ])
    const res = await tool().execute({ sql: 'SELECT * FROM users JOIN orders' }, CTX)
    expect(res.content).toContain('table=users')
    expect(res.content).toContain('table=orders')
  })

  it('EXPLAIN 抛错 → 返回错误文本', async () => {
    queryMock.mockRejectedValue(new Error('syntax error'))
    const res = await tool().execute({ sql: 'BAD SQL' }, CTX)
    expect(res.riskLevel).toBe('read')
    expect(res.content).toContain('EXPLAIN 执行失败')
    expect(res.content).toContain('syntax error')
  })
})

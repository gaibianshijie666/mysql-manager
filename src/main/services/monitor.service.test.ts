import { describe, it, expect, vi, beforeEach } from 'vitest'

vi.mock('./connection.service', () => ({
  connectionService: { query: vi.fn() }
}))

import { connectionService } from './connection.service'
import { monitorService } from './monitor.service'

const queryMock = vi.mocked(connectionService.query)

/** 按 SQL 内容分流注入不同 mock 返回 */
function mockBySql(map: { match: RegExp; rows: any[] }[]) {
  queryMock.mockImplementation(async (_id: string, sql: string) => {
    for (const m of map) {
      if (m.match.test(sql)) return m.rows
    }
    return []
  })
}

describe('getServerStatus — 派生计算', () => {
  beforeEach(() => { vi.clearAllMocks() })

  it('由 uptime/queries 计算 qps，由 DML 计数计算 tps', async () => {
    mockBySql([
      {
        match: /SHOW GLOBAL STATUS WHERE/i,
        rows: [
          { Variable_name: 'Uptime', Value: '100' },
          { Variable_name: 'Queries', Value: '1000' },
          { Variable_name: 'Threads_connected', Value: '5' },
          { Variable_name: 'Slow_queries', Value: '3' },
          { Variable_name: 'Bytes_received', Value: '1024' },
          { Variable_name: 'Bytes_sent', Value: '2048' },
          { Variable_name: 'Threads_running', Value: '2' },
          { Variable_name: 'Com_insert', Value: '100' },
          { Variable_name: 'Com_update', Value: '200' },
          { Variable_name: 'Com_delete', Value: '50' }
        ]
      },
      { match: /SHOW VARIABLES/i, rows: [{ Variable_name: 'max_connections', Value: '200' }] },
      { match: /SHOW ENGINE INNODB STATUS/i, rows: [{ Status: 'Buffer pool size 100\n' }] }
    ])
    const s = await monitorService.getServerStatus('c1')
    expect(s.uptime).toBe(100)
    expect(s.qps).toBe(10) // 1000/100
    expect(s.tps).toBe(4) // (100+200+50)/100 = 3.5 → round 4
    expect(s.maxConnections).toBe(200)
    expect(s.slowQueries).toBe(3)
    expect(s.totalWrites).toBe(350)
  })

  it('uptime=0 时 qps/tps=0（不除零）', async () => {
    mockBySql([
      { match: /SHOW GLOBAL STATUS WHERE/i, rows: [{ Variable_name: 'Uptime', Value: '0' }, { Variable_name: 'Queries', Value: '50' }] },
      { match: /SHOW VARIABLES/i, rows: [] },
      { match: /SHOW ENGINE INNODB STATUS/i, rows: [] }
    ])
    const s = await monitorService.getServerStatus('c1')
    expect(s.qps).toBe(0)
    expect(s.tps).toBe(0)
  })

  it('max_connections 未取到时默认 151', async () => {
    mockBySql([
      { match: /SHOW GLOBAL STATUS WHERE/i, rows: [{ Variable_name: 'Uptime', Value: '10' }] },
      { match: /SHOW VARIABLES/i, rows: [] },
      { match: /SHOW ENGINE INNODB STATUS/i, rows: [] }
    ])
    const s = await monitorService.getServerStatus('c1')
    expect(s.maxConnections).toBe(151)
  })
})

describe('getProcessList — 字段映射', () => {
  beforeEach(() => { vi.clearAllMocks() })

  it('映射并兜底空值', async () => {
    mockBySql([{ match: /SHOW FULL PROCESSLIST/i, rows: [
      { Id: 1, User: 'root', Host: 'localhost', db: 'shop', Command: 'Query', Time: 5, State: 'executing', Info: 'SELECT 1' }
    ] }])
    const list = await monitorService.getProcessList('c1')
    expect(list).toHaveLength(1)
    expect(list[0]).toMatchObject({
      id: 1, user: 'root', host: 'localhost', database: 'shop',
      command: 'Query', time: 5, state: 'executing', sql: 'SELECT 1'
    })
  })

  it('db/State/Info 为空时兜底为空串', async () => {
    mockBySql([{ match: /SHOW FULL PROCESSLIST/i, rows: [
      { Id: 2, User: 'u', Host: 'h', Command: 'Sleep', Time: 0 }
    ] }])
    const list = await monitorService.getProcessList('c1')
    expect(list[0].database).toBe('')
    expect(list[0].state).toBe('')
    expect(list[0].sql).toBe('')
  })
})

describe('getSlowQueries — 主路径与 fallback', () => {
  beforeEach(() => { vi.clearAllMocks() })

  it('performance_schema 路径：字段映射 + avgQueryTime 计算', async () => {
    mockBySql([{
      match: /performance_schema.events_statements_summary_by_digest/i,
      rows: [{
        sql_text: 'SELECT ?', db: 'shop', query_time_sec: 6,
        rows_examined: 100, rows_sent: 10, exec_count: 3,
        first_seen: '2020-01-01', last_seen: '2020-01-02'
      }]
    }])
    const list = await monitorService.getSlowQueries('c1')
    expect(list).toHaveLength(1)
    expect(list[0].execCount).toBe(3)
    expect(list[0].avgQueryTime).toBe(2) // 6/3
    expect(list[0].queryTime).toBe(6)
    expect(list[0].sql).toBe('SELECT ?')
  })

  it('exec_count=0 时 avgQueryTime=undefined（不除零）', async () => {
    mockBySql([{
      match: /performance_schema.events_statements_summary_by_digest/i,
      rows: [{ sql_text: 'SELECT 1', exec_count: 0, query_time_sec: 0 }]
    }])
    const list = await monitorService.getSlowQueries('c1')
    expect(list[0].avgQueryTime).toBeUndefined()
  })

  it('performance_schema 抛错 → fallback mysql.slow_log', async () => {
    queryMock.mockImplementation(async (_id: string, sql: string) => {
      if (/performance_schema/i.test(sql)) throw new Error('no table')
      if (/mysql\.slow_log/i.test(sql)) {
        return [{
          start_time: '2020-01-01 10:00:00', user_host: 'root[root]',
          query_time: '00:00:02', lock_time: '00:00:00',
          rows_sent: 1, rows_examined: 50, sql_text: 'SELECT sleep(2)'
        }]
      }
      return []
    })
    const list = await monitorService.getSlowQueries('c1')
    expect(list).toHaveLength(1)
    expect(list[0].queryTime).toBe(2) // 00:00:02 → 2s
    expect(list[0].lockTime).toBe(0)
    expect(list[0].sql).toBe('SELECT sleep(2)')
  })

  it('主路径与 fallback 都失败 → 返回空数组', async () => {
    queryMock.mockRejectedValue(new Error('boom'))
    const list = await monitorService.getSlowQueries('c1')
    expect(list).toEqual([])
  })
})

describe('getInnodbStatus / getStatusVariables / killProcess', () => {
  beforeEach(() => { vi.clearAllMocks() })

  it('getInnodbStatus 透传解析结果', async () => {
    mockBySql([{
      match: /SHOW ENGINE INNODB STATUS/i,
      rows: [{ Status: 'Buffer pool size 8191\nBuffer pool hit rate 1000 / 1000\n' }]
    }])
    const s = await monitorService.getInnodbStatus('c1')
    expect(s.bufferPoolPages).toBe(8191)
    expect(s.bufferPoolHitRate).toBe(100)
    expect(s.lastDeadlock).toBeNull()
  })

  it('getStatusVariables 聚合为键值表', async () => {
    mockBySql([{
      match: /SHOW GLOBAL STATUS$/i,
      rows: [{ Variable_name: 'A', Value: '1' }, { Variable_name: 'B', Value: '2' }]
    }])
    const m = await monitorService.getStatusVariables('c1')
    expect(m).toEqual({ A: '1', B: '2' })
  })

  it('killProcess 生成 KILL <id>', async () => {
    mockBySql([])
    await monitorService.killProcess('c1', 42)
    expect(queryMock).toHaveBeenCalledWith('c1', 'KILL 42')
  })
})

describe('explain — 安全校验（重点）', () => {
  beforeEach(() => { vi.clearAllMocks() })

  it('空语句 → 拒绝', async () => {
    const r = await monitorService.explain('c1', '   ', false)
    expect(r.ok).toBe(false)
    expect(r.error).toContain('单条')
  })

  it('含分号的多语句 → 拒绝（防注入）', async () => {
    const r = await monitorService.explain('c1', 'SELECT 1; DROP TABLE t', false)
    expect(r.ok).toBe(false)
  })

  it('纯尾部分号被清理后放行', async () => {
    mockBySql([{ match: /^EXPLAIN /i, rows: [{ id: 1, select_type: 'SIMPLE', table: 't', type: 'ALL', key: null, rows: 1, Extra: '' }] }])
    const r = await monitorService.explain('c1', 'SELECT 1;', false)
    expect(r.ok).toBe(true)
    expect(queryMock).toHaveBeenCalledWith('c1', 'EXPLAIN SELECT 1')
  })

  it('ANALYZE + 非 SELECT/WITH（如 UPDATE）→ 拦截写操作', async () => {
    const r = await monitorService.explain('c1', 'UPDATE t SET a=1', true)
    expect(r.ok).toBe(false)
    expect(r.error).toContain('ANALYZE')
    expect(queryMock).not.toHaveBeenCalled()
  })

  it('ANALYZE + SELECT → 拼 EXPLAIN ANALYZE', async () => {
    mockBySql([{ match: /^EXPLAIN ANALYZE /i, rows: [] }])
    const r = await monitorService.explain('c1', 'SELECT * FROM t', true)
    expect(r.ok).toBe(true)
    expect(queryMock).toHaveBeenCalledWith('c1', 'EXPLAIN ANALYZE SELECT * FROM t')
  })

  it('ANALYZE + WITH → 放行', async () => {
    mockBySql([{ match: /^EXPLAIN ANALYZE /i, rows: [] }])
    const r = await monitorService.explain('c1', 'WITH cte AS (SELECT 1) SELECT * FROM cte', true)
    expect(r.ok).toBe(true)
  })

  it('正常 EXPLAIN 字段映射（select_type→selectType、Extra→extra）', async () => {
    mockBySql([{
      match: /^EXPLAIN /i,
      rows: [{ id: 1, select_type: 'SIMPLE', table: 'users', type: 'const', key: 'PRIMARY', rows: 1, Extra: 'Using index' }]
    }])
    const r = await monitorService.explain('c1', 'SELECT 1', false)
    expect(r.ok).toBe(true)
    const row = r.rows[0]
    expect(row.selectType).toBe('SIMPLE')
    expect(row.table).toBe('users')
    expect(row.extra).toBe('Using index')
  })

  it('执行抛错 → ok:false 且带 error', async () => {
    queryMock.mockRejectedValue(new Error('explain failed'))
    const r = await monitorService.explain('c1', 'SELECT 1', false)
    expect(r.ok).toBe(false)
    expect(r.error).toContain('explain failed')
  })
})

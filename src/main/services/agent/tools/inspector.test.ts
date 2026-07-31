import { describe, it, expect, vi, beforeEach } from 'vitest'

vi.mock('../../connection.service', () => ({
  connectionService: { query: vi.fn() }
}))

import { connectionService } from '../../connection.service'
import './inspector'
import { getTool } from './index'

const CTX = { connectionId: 'conn-1', database: 'shop' }
const queryMock = vi.mocked(connectionService.query)
const tool = () => getTool('run_inspection')!

/**
 * 按 SQL 关键词把多次 query 调用映射到不同的 mock 返回。
 * inspector 会按 checks 顺序调用 query，这里用 mockImplementation 根据 SQL 分流。
 */
function mockBySql(map: { match: RegExp; rows: unknown[] }[]) {
  queryMock.mockImplementation(async (_id: string, sql: string) => {
    for (const m of map) {
      if (m.match.test(sql)) return m.rows
    }
    return []
  })
}

describe('run_inspection — 连接数检查', () => {
  beforeEach(() => { vi.clearAllMocks() })

  it('ratio > 0.8 → error', async () => {
    mockBySql([
      { match: /current_connections/i, rows: [{ current_connections: 130, max_connections: 151 }] }
    ])
    const res = await tool().execute({ categories: ['connections'] }, CTX)
    const item = (res.data!.items as any[]).find((i) => i.category === 'connections')
    expect(item.status).toBe('error')
    expect(res.content).toContain('连接数使用率')
  })

  it('0.5 < ratio ≤ 0.8 → warning', async () => {
    mockBySql([
      { match: /current_connections/i, rows: [{ current_connections: 90, max_connections: 151 }] }
    ])
    const res = await tool().execute({ categories: ['connections'] }, CTX)
    expect((res.data!.items as any[])[0].status).toBe('warning')
  })

  it('ratio ≤ 0.5 → ok', async () => {
    mockBySql([
      { match: /current_connections/i, rows: [{ current_connections: 10, max_connections: 151 }] }
    ])
    const res = await tool().execute({ categories: ['connections'] }, CTX)
    expect((res.data!.items as any[])[0].status).toBe('ok')
  })
})

describe('run_inspection — 慢查询检查', () => {
  beforeEach(() => { vi.clearAllMocks() })

  it('> 1000 → error', async () => {
    mockBySql([{ match: /Slow_queries/i, rows: [{ slow_queries: 2000 }] }])
    const res = await tool().execute({ categories: ['slow_queries'] }, CTX)
    expect((res.data!.items as any[])[0].status).toBe('error')
  })

  it('100 < n ≤ 1000 → warning', async () => {
    mockBySql([{ match: /Slow_queries/i, rows: [{ slow_queries: 500 }] }])
    const res = await tool().execute({ categories: ['slow_queries'] }, CTX)
    expect((res.data!.items as any[])[0].status).toBe('warning')
  })

  it('≤ 100 → ok', async () => {
    mockBySql([{ match: /Slow_queries/i, rows: [{ slow_queries: 50 }] }])
    const res = await tool().execute({ categories: ['slow_queries'] }, CTX)
    expect((res.data!.items as any[])[0].status).toBe('ok')
  })
})

describe('run_inspection — 缓存命中率检查', () => {
  beforeEach(() => { vi.clearAllMocks() })

  it('命中率 < 90% → error', async () => {
    mockBySql([
      { match: /Key_read_requests/i, rows: [{ read_requests: 100, reads_from_disk: 20 }] }
    ])
    const res = await tool().execute({ categories: ['cache'] }, CTX)
    expect((res.data!.items as any[])[0].status).toBe('error')
    // (1 - 20/100)*100 = 80%
    expect(res.content).toContain('80')
  })

  it('90% ≤ 命中率 < 95% → warning', async () => {
    mockBySql([
      { match: /Key_read_requests/i, rows: [{ read_requests: 100, reads_from_disk: 8 }] }
    ])
    const res = await tool().execute({ categories: ['cache'] }, CTX)
    expect((res.data!.items as any[])[0].status).toBe('warning')
  })

  it('命中率 ≥ 95% → ok', async () => {
    mockBySql([
      { match: /Key_read_requests/i, rows: [{ read_requests: 100, reads_from_disk: 3 }] }
    ])
    const res = await tool().execute({ categories: ['cache'] }, CTX)
    expect((res.data!.items as any[])[0].status).toBe('ok')
  })

  it('read_requests=0 → hitRate=N/A 视为 ok（不崩溃）', async () => {
    mockBySql([
      { match: /Key_read_requests/i, rows: [{ read_requests: 0, reads_from_disk: 0 }] }
    ])
    const res = await tool().execute({ categories: ['cache'] }, CTX)
    expect((res.data!.items as any[])[0].status).toBe('ok')
  })
})

describe('run_inspection — 索引检查', () => {
  beforeEach(() => { vi.clearAllMocks() })

  it('存在未使用索引 → warning', async () => {
    mockBySql([
      { match: /schema_unused_indexes/i, rows: [{ object_table: 't', index_name: 'idx_a' }] }
    ])
    const res = await tool().execute({ categories: ['unused_indexes'] }, CTX)
    expect((res.data!.items as any[])[0].status).toBe('warning')
    expect(res.content).toContain('idx_a')
  })

  it('存在冗余索引 → warning', async () => {
    mockBySql([
      {
        match: /schema_redundant_indexes/i,
        rows: [{ table_name: 't', redundant_index_name: 'idx_a', dominant_index_name: 'idx_ab' }]
      }
    ])
    const res = await tool().execute({ categories: ['redundant_indexes'] }, CTX)
    expect((res.data!.items as any[])[0].status).toBe('warning')
    expect(res.content).toContain('idx_a')
  })
})

describe('run_inspection — 磁盘使用检查', () => {
  beforeEach(() => { vi.clearAllMocks() })

  it('空数据 → ok 兜底', async () => {
    mockBySql([{ match: /information_schema.TABLES/i, rows: [] }])
    const res = await tool().execute({ categories: ['disk_usage'] }, CTX)
    expect((res.data!.items as any[])[0].status).toBe('ok')
  })

  it('总量 > 10240MB → warning', async () => {
    mockBySql([
      {
        match: /information_schema.TABLES/i,
        rows: [{ table_name: 'big', data_mb: 20000, index_mb: 100, row_count: 999 }]
      }
    ])
    const res = await tool().execute({ categories: ['disk_usage'] }, CTX)
    expect((res.data!.items as any[])[0].status).toBe('warning')
  })
})

describe('run_inspection — 死锁检查', () => {
  beforeEach(() => { vi.clearAllMocks() })

  it('检测到死锁段 → error', async () => {
    const deadlockStatus = 'LATEST DETECTED DEADLOCK\n' + 'x'.repeat(150) + '\nTRANSACTIONS'
    mockBySql([{ match: /SHOW ENGINE INNODB STATUS/i, rows: [{ Status: deadlockStatus }] }])
    const res = await tool().execute({ categories: ['deadlocks'] }, CTX)
    expect((res.data!.items as any[])[0].status).toBe('error')
  })

  it('无死锁 → ok', async () => {
    mockBySql([{ match: /SHOW ENGINE INNODB STATUS/i, rows: [{ Status: 'no deadlock here' }] }])
    const res = await tool().execute({ categories: ['deadlocks'] }, CTX)
    expect((res.data!.items as any[])[0].status).toBe('ok')
  })
})

describe('run_inspection — 健康评分与汇总', () => {
  beforeEach(() => { vi.clearAllMocks() })

  it('健康评分 = max(0, 100 - error*15 - warning*5)', async () => {
    // 1 error + 1 warning
    mockBySql([
      { match: /current_connections/i, rows: [{ current_connections: 140, max_connections: 151 }] }, // error
      { match: /Slow_queries/i, rows: [{ slow_queries: 500 }] }, // warning
      { match: /Key_read_requests/i, rows: [{ read_requests: 100, reads_from_disk: 3 }] }, // ok
      { match: /schema_unused_indexes/i, rows: [] }, // ok
      { match: /schema_redundant_indexes/i, rows: [] }, // ok
      { match: /information_schema.TABLES/i, rows: [] }, // ok
      { match: /SHOW ENGINE INNODB STATUS/i, rows: [{ Status: '' }] } // ok
    ])
    const res = await tool().execute({}, CTX) // 不传 categories → 跑全部
    expect(res.data!.healthScore).toBe(100 - 15 - 5) // 80
    expect(res.content).toContain('健康评分: 80/100')
  })

  it('不传 categories 时执行全部 7 类', async () => {
    mockBySql([
      { match: /current_connections/i, rows: [{ current_connections: 1, max_connections: 151 }] },
      { match: /Slow_queries/i, rows: [{ slow_queries: 0 }] },
      { match: /Key_read_requests/i, rows: [{ read_requests: 100, reads_from_disk: 0 }] },
      { match: /schema_unused_indexes/i, rows: [] },
      { match: /schema_redundant_indexes/i, rows: [] },
      { match: /information_schema.TABLES/i, rows: [] },
      { match: /SHOW ENGINE INNODB STATUS/i, rows: [{ Status: '' }] }
    ])
    const res = await tool().execute({}, CTX)
    expect((res.data!.items as any[])).toHaveLength(7)
    expect(queryMock).toHaveBeenCalledTimes(7)
  })
})

describe('run_inspection — 容错', () => {
  beforeEach(() => { vi.clearAllMocks() })

  it('单个检查抛错 → 记 warning、不中断其他检查', async () => {
    // connections 抛错，其余正常
    let callCount = 0
    queryMock.mockImplementation(async (_id: string, sql: string) => {
      callCount++
      if (/current_connections/i.test(sql)) throw new Error('db unreachable')
      if (/Slow_queries/i.test(sql)) return [{ slow_queries: 50 }]
      return []
    })
    const res = await tool().execute({ categories: ['connections', 'slow_queries'] }, CTX)
    const items = res.data!.items as any[]
    expect(items).toHaveLength(2)
    expect(items.find((i) => i.category === 'connections').status).toBe('warning')
    expect(items.find((i) => i.category === 'connections').value).toContain('检查失败')
    expect(items.find((i) => i.category === 'slow_queries')).toBeDefined()
  })
})

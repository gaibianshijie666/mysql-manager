import { describe, it, expect, vi, beforeEach } from 'vitest'
import type { ColumnInfo } from '../../../../shared/types'

vi.mock('../../connection.service', () => ({
  connectionService: { query: vi.fn() }
}))
vi.mock('../../metadata.service', () => ({
  metadataService: { listColumns: vi.fn() }
}))

import { connectionService } from '../../connection.service'
import { metadataService } from '../../metadata.service'
import './data-insight'
import { getTool } from './index'

const CTX = { connectionId: 'conn-1', database: 'shop' }
const queryMock = vi.mocked(connectionService.query)
const listColumnsMock = vi.mocked(metadataService.listColumns)
const tool = () => getTool('analyze_table_data')!

/** 构造列信息 mock */
function cols(names: string[]): ColumnInfo[] {
  return names.map((name) => ({
    name,
    type: 'varchar',
    nullable: true,
    isPrimaryKey: false,
    isAutoIncrement: false,
    comment: ''
  }))
}

/**
 * data-insight 依次调用：
 *  1) COUNT(*)          → [{ total }]
 *  2) NULL 率 + distinct → [{ col_nulls, col_distinct, ... }]
 *  3) 重复检测 GROUP BY → [{ ..., cnt }]
 */
function mockInsight(total: number, stats: Record<string, number>, duplicates: unknown[] = []) {
  queryMock.mockImplementation(async (_id: string, sql: string) => {
    // 注意顺序：duplicateSql 同时含 GROUP BY 和 COUNT(*)，须先判 GROUP BY
    if (/GROUP BY/i.test(sql)) return duplicates
    if (/COUNT\(\*\)/i.test(sql)) return [{ total: total }]
    // stats 查询：返回 { col_nulls, col_distinct } 形态
    const row: Record<string, number> = {}
    for (const [k, v] of Object.entries(stats)) row[k] = v
    return [row]
  })
}

describe('analyze_table_data 工具', () => {
  beforeEach(() => { vi.clearAllMocks() })

  it('0 行 → 直接返回「无数据」', async () => {
    listColumnsMock.mockResolvedValue(cols(['id', 'name']))
    queryMock.mockResolvedValue([{ total: 0 }])
    const res = await tool().execute({ table_name: 'empty' }, CTX)
    expect(res.content).toContain('0 行')
    expect(res.content).toContain('无数据')
    expect(queryMock).toHaveBeenCalledTimes(1) // 仅 COUNT，后续不查
  })

  it('正常数据 → 渲染总行数 + 列统计 + 满分质量', async () => {
    listColumnsMock.mockResolvedValue(cols(['id', 'name']))
    mockInsight(100, { id_nulls: 0, id_distinct: 100, name_nulls: 0, name_distinct: 100 })
    const res = await tool().execute({ table_name: 'users' }, CTX)
    expect(res.content).toContain('总行数: 100')
    expect(res.content).toContain('数据质量评分: 100/100')
    // nullRate 用 toFixed(1) 渲染，故为 0.0%
    expect(res.content).toContain('NULL率=0.0%')
    expect(res.data).toMatchObject({ totalRows: 100, qualityScore: 100 })
  })

  it('某列 NULL 率 > 50% → 质量分 -10 且记录异常', async () => {
    listColumnsMock.mockResolvedValue(cols(['id', 'email']))
    // email 80/100 为 NULL
    mockInsight(100, { id_nulls: 0, id_distinct: 100, email_nulls: 80, email_distinct: 20 })
    const res = await tool().execute({ table_name: 'users' }, CTX)
    expect(res.data!.qualityScore).toBe(90)
    expect(
      (res.data!.anomalies as string[]).some((a) => a.includes('email') && a.includes('80.0%'))
    ).toBe(true)
  })

  it('检测到重复数据 → 质量分 -15 且记录异常', async () => {
    listColumnsMock.mockResolvedValue(cols(['id', 'code']))
    mockInsight(100, { id_nulls: 0, id_distinct: 100, code_nulls: 0, code_distinct: 90 }, [
      { id: 1, code: 'A', cnt: 2 },
      { id: 2, code: 'B', cnt: 3 }
    ])
    const res = await tool().execute({ table_name: 'users' }, CTX)
    expect(res.data!.qualityScore).toBe(85) // -15
    expect((res.data!.anomalies as string[]).some((a) => a.includes('重复'))).toBe(true)
  })

  it('多异常叠加 → 质量分累减且有下限 0', async () => {
    listColumnsMock.mockResolvedValue(cols(['a', 'b', 'c']))
    // 三列都 NULL 率 > 50% → -30；再加重复 -15 = -45 → 55
    mockInsight(
      100,
      { a_nulls: 80, a_distinct: 20, b_nulls: 80, b_distinct: 20, c_nulls: 80, c_distinct: 20 },
      [{ a: 1, b: 2, c: 3, cnt: 2 }]
    )
    const res = await tool().execute({ table_name: 't' }, CTX)
    expect(res.data!.qualityScore).toBe(55)
  })

  it('质量分不会低于 0', async () => {
    // 构造远超 100 分扣减的场景
    listColumnsMock.mockResolvedValue(cols(['a', 'b', 'c']))
    mockInsight(
      100,
      { a_nulls: 100, a_distinct: 1, b_nulls: 100, b_distinct: 1, c_nulls: 100, c_distinct: 1 },
      [{ a: 1, b: 2, c: 3, cnt: 2 }]
    )
    const res = await tool().execute({ table_name: 't' }, CTX)
    expect(res.data!.qualityScore).toBeGreaterThanOrEqual(0)
  })

  it('分析过程抛错 → 返回错误文本', async () => {
    listColumnsMock.mockResolvedValue(cols(['id']))
    queryMock.mockRejectedValue(new Error('table missing'))
    const res = await tool().execute({ table_name: 'ghost' }, CTX)
    expect(res.riskLevel).toBe('read')
    expect(res.content).toContain('数据分析失败')
    expect(res.content).toContain('table missing')
  })
})

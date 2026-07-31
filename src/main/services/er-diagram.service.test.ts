import { describe, it, expect, vi, beforeEach } from 'vitest'

vi.mock('./connection.service', () => ({
  connectionService: { query: vi.fn() }
}))

import { connectionService } from './connection.service'
import { erDiagramService } from './er-diagram.service'

const queryMock = vi.mocked(connectionService.query)

/** 列定义 mock：information_schema.COLUMNS 的行 */
function colRow(name: string, type: string, over: Partial<Record<string, string>> = {}) {
  return {
    name,
    type,
    nullable: 'YES',
    defaultValue: null,
    columnKey: '',
    extra: '',
    comment: '',
    ...over
  }
}

/**
 * 按 SQL 关键词 + 绑定参数分流。query 第三参是 params 数组。
 * - information_schema.TABLES → 表名列表
 * - KEY_COLUMN_USAGE → 外键行
 * - information_schema.COLUMNS → 按 params[1]（表名）返回对应列
 */
function mockSchema(tables: string[], fks: any[] = [], colsByTable: Record<string, any[]> = {}) {
  queryMock.mockImplementation(async (_id: string, sql: string, params?: any) => {
    if (/information_schema\.TABLES/i.test(sql)) {
      return tables.map((t) => ({ TABLE_NAME: t }))
    }
    if (/KEY_COLUMN_USAGE/i.test(sql)) {
      return fks
    }
    if (/information_schema\.COLUMNS/i.test(sql)) {
      const tableName = params?.[1]
      return colsByTable[tableName] || []
    }
    return []
  })
}

describe('generateFromForeignKeys', () => {
  beforeEach(() => { vi.clearAllMocks() })

  it('为每张表生成节点，列字段正确映射', async () => {
    mockSchema(['users'], [], {
      users: [
        colRow('id', 'int', { columnKey: 'PRI', extra: 'auto_increment' }),
        colRow('name', 'varchar(50)', { nullable: 'NO' })
      ]
    })
    const er = await erDiagramService.generateFromForeignKeys('c1', 'shop')
    expect(er.nodes).toHaveLength(1)
    const node = er.nodes[0]
    expect(node.id).toBe('users')
    expect(node.columns[0].isPrimaryKey).toBe(true)
    expect(node.columns[0].isAutoIncrement).toBe(true)
    expect(node.columns[1].nullable).toBe(false)
    expect(node.columns[1].comment).toBe('')
  })

  it('节点位置按网格布局（每行 4 个）', async () => {
    mockSchema(['t0', 't1', 't2', 't3', 't4'], [], { t0: [], t1: [], t2: [], t3: [], t4: [] })
    const er = await erDiagramService.generateFromForeignKeys('c1', 'shop')
    // 第 5 张表 t4 应在第二行第一列（row=1, col=0）
    const t4 = er.nodes.find((n) => n.id === 't4')!
    expect(t4.position.y).toBeGreaterThan(er.nodes[0].position.y)
    // t0 与 t1 同行，x 递增
    expect(er.nodes[1].position.x).toBeGreaterThan(er.nodes[0].position.x)
  })

  it('外键行生成边，且重复外键去重', async () => {
    mockSchema(['orders', 'users'], [
      { TABLE_NAME: 'orders', COLUMN_NAME: 'user_id', REFERENCED_TABLE_NAME: 'users', REFERENCED_COLUMN_NAME: 'id' },
      { TABLE_NAME: 'orders', COLUMN_NAME: 'user_id', REFERENCED_TABLE_NAME: 'users', REFERENCED_COLUMN_NAME: 'id' } // 重复
    ], { orders: [], users: [] })
    const er = await erDiagramService.generateFromForeignKeys('c1', 'shop')
    expect(er.edges).toHaveLength(1)
    expect(er.edges[0].source).toBe('orders')
    expect(er.edges[0].target).toBe('users')
    expect(er.edges[0].type).toBe('foreign_key')
  })
})

describe('generateFromNamingConvention — 命名推断算法', () => {
  beforeEach(() => { vi.clearAllMocks() })

  it('xxx_id 列 + 存在对应表 → 推断 inferred 边', async () => {
    // 算法：列 order_id → 前缀 order → 找名为 order 的表（精确匹配，非复数）
    mockSchema(['order', 'order_item'], [], {
      order: [colRow('id', 'int', { columnKey: 'PRI' })],
      order_item: [colRow('id', 'int', { columnKey: 'PRI' }), colRow('order_id', 'int')]
    })
    const er = await erDiagramService.generateFromNamingConvention('c1', 'shop')
    const edge = er.edges.find((e) => e.type === 'inferred')
    expect(edge).toBeDefined()
    expect(edge!.source).toBe('order_item')
    expect(edge!.target).toBe('order')
    expect(edge!.sourceColumn).toBe('order_id')
    expect(edge!.targetColumn).toBe('id')
  })

  it('xxx_id 但目标表不存在 → 不生成边', async () => {
    mockSchema(['order_item'], [], {
      order_item: [colRow('id', 'int'), colRow('ghost_id', 'int')]
    })
    const er = await erDiagramService.generateFromNamingConvention('c1', 'shop')
    expect(er.edges.filter((e) => e.type === 'inferred')).toHaveLength(0)
  })

  it('自引用（表内 xxx_id 指向自己）→ 不生成边', async () => {
    // 表 order 有 order_id 列 → 匹配表 order（自己）→ 跳过
    mockSchema(['order'], [], {
      order: [colRow('id', 'int'), colRow('order_id', 'int')]
    })
    const er = await erDiagramService.generateFromNamingConvention('c1', 'shop')
    expect(er.edges.filter((e) => e.type === 'inferred')).toHaveLength(0)
  })

  it('多个 xxx_id 列 → 多条 inferred 边', async () => {
    // link 表有 tag_id 和 post_id，分别指向表 tag、post
    mockSchema(['tag', 'post', 'link'], [], {
      tag: [colRow('id', 'int')],
      post: [colRow('id', 'int')],
      link: [colRow('id', 'int'), colRow('tag_id', 'int'), colRow('post_id', 'int')]
    })
    const er = await erDiagramService.generateFromNamingConvention('c1', 'shop')
    const inferred = er.edges.filter((e) => e.type === 'inferred')
    expect(inferred).toHaveLength(2)
    expect(inferred.map((e) => e.target).sort()).toEqual(['post', 'tag'])
  })

  it('相同列重复出现时去重', async () => {
    // link 表出现两次 tag_id → 只生成一条边
    mockSchema(['tag', 'link'], [], {
      tag: [colRow('id', 'int')],
      link: [colRow('id', 'int'), colRow('tag_id', 'int'), colRow('tag_id', 'int')]
    })
    const er = await erDiagramService.generateFromNamingConvention('c1', 'shop')
    const inferred = er.edges.filter((e) => e.type === 'inferred')
    expect(inferred).toHaveLength(1)
  })

  it('无 _id 后缀的列不参与推断', async () => {
    mockSchema(['tag', 'link'], [], {
      tag: [colRow('id', 'int')],
      link: [colRow('id', 'int'), colRow('tagname', 'varchar(50)')]
    })
    const er = await erDiagramService.generateFromNamingConvention('c1', 'shop')
    expect(er.edges).toHaveLength(0)
  })
})

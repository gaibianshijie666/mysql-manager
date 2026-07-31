import { describe, it, expect } from 'vitest'
import { buildSystemPrompt } from './system'

describe('buildSystemPrompt', () => {
  it('包含核心能力与规则约束', () => {
    const p = buildSystemPrompt('')
    expect(p).toContain('MySQL 数据库 AI 助手')
    expect(p).toContain('自然语言转 SQL')
    expect(p).toContain('SQL 优化')
    expect(p).toContain('健康巡检')
    // 安全规则：写操作必须经用户确认
    expect(p).toContain('INSERT/UPDATE/DELETE')
    expect(p).toContain('确认')
    // 中文交互约束
    expect(p).toContain('回答使用中文')
    // 危险操作警告
    expect(p).toContain('DROP')
    expect(p).toContain('TRUNCATE')
  })

  it('未提供 schema 时提示用 get_schema 获取', () => {
    const p = buildSystemPrompt('')
    expect(p).toContain('get_schema')
  })

  it('提供 schema 时拼入当前数据库结构段', () => {
    const schema = 'CREATE TABLE users (id int, name varchar(50));'
    const p = buildSystemPrompt(schema)
    expect(p).toContain('当前数据库结构')
    expect(p).toContain(schema)
    // 不应再显示「尚未获取」提示
    expect(p).not.toContain('尚未获取')
  })

  it('不同 schema 入参产出不同 prompt', () => {
    expect(buildSystemPrompt('A')).not.toBe(buildSystemPrompt('B'))
  })
})

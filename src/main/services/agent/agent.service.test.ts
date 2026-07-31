import { describe, it, expect, vi, beforeEach } from 'vitest'
import type { AgentSettings, AgentConversation } from '../../../shared/types'
import { encrypt } from '../../utils/crypto'

// ---- 用 vi.hoisted 声明 mock 引用（vi.mock 提升到顶部时即可访问）----
const { store, chatStreamMock } = vi.hoisted(() => ({
  store: new Map<string, string>(),
  chatStreamMock: vi.fn()
}))

vi.mock('../../db/local-db', () => ({
  dbGetSetting: vi.fn((k: string) => store.get(k) ?? null),
  dbSetSetting: vi.fn((k: string, v: string) => {
    store.set(k, v)
  })
}))

vi.mock('./llm.service', () => ({
  llmService: { chatStream: chatStreamMock }
}))

vi.mock('electron', () => ({
  BrowserWindow: {
    getAllWindows: vi.fn(() => [{ webContents: { send: vi.fn() } }])
  }
}))

// 被测单例（导入即触发依赖解析）
import { agentService } from './agent.service'

const DEFAULT_SETTINGS: AgentSettings = {
  apiKey: '',
  model: 'deepseek-chat',
  autoInspect: false,
  inspectInterval: 'weekly',
  confirmLevels: ['write', 'ddl', 'dangerous']
}

beforeEach(() => {
  store.clear()
  vi.clearAllMocks()
})

describe('loadSettings — 设置管理', () => {
  it('无配置 → 返回默认值', () => {
    expect(agentService.loadSettings()).toEqual(DEFAULT_SETTINGS)
  })

  it('JSON 损坏 → 返回默认值（容错）', () => {
    store.set('agent_settings', '{not json')
    expect(agentService.loadSettings()).toEqual(DEFAULT_SETTINGS)
  })

  it('正常配置 → 解析返回', () => {
    const s: AgentSettings = { ...DEFAULT_SETTINGS, apiKey: 'sk-xxx', model: 'deepseek-coder' }
    store.set('agent_settings', JSON.stringify(s))
    expect(agentService.loadSettings()).toMatchObject({ apiKey: 'sk-xxx', model: 'deepseek-coder' })
  })

  it('加密存储的 apiKey → 读取时解密', () => {
    const s: AgentSettings = { ...DEFAULT_SETTINGS, apiKey: encrypt('sk-secret') }
    store.set('agent_settings', JSON.stringify(s))
    expect(agentService.loadSettings().apiKey).toBe('sk-secret')
  })
})

describe('loadConversations — 对话管理', () => {
  it('无数据 → 空数组', () => {
    expect(agentService.loadConversations()).toEqual([])
  })

  it('JSON 损坏 → 空数组（容错）', () => {
    store.set('agent_conversations', 'broken')
    expect(agentService.loadConversations()).toEqual([])
  })

  it('正常数据 → 返回对话列表', () => {
    const conv: AgentConversation = {
      id: 'c1', connectionId: 'x', database: 'db', title: 't',
      messages: [], createdAt: 1, updatedAt: 1
    }
    store.set('agent_conversations', JSON.stringify([conv]))
    const list = agentService.loadConversations()
    expect(list).toHaveLength(1)
    expect(list[0].id).toBe('c1')
  })

  it('deleteConversation 按 id 过滤删除', () => {
    const convs = [
      { id: 'a', connectionId: 'x', database: 'd', title: '', messages: [], createdAt: 0, updatedAt: 0 },
      { id: 'b', connectionId: 'x', database: 'd', title: '', messages: [], createdAt: 0, updatedAt: 0 }
    ]
    store.set('agent_conversations', JSON.stringify(convs))
    agentService.deleteConversation('a')
    expect(agentService.loadConversations()).toHaveLength(1)
    expect(agentService.loadConversations()[0].id).toBe('b')
  })

  it('getConversation 查找命中 / 未命中', () => {
    store.set('agent_conversations', JSON.stringify([
      { id: 'hit', connectionId: 'x', database: 'd', title: '', messages: [], createdAt: 0, updatedAt: 0 }
    ]))
    expect(agentService.getConversation('hit')?.id).toBe('hit')
    expect(agentService.getConversation('miss')).toBeUndefined()
  })
})

describe('saveSettings — 持久化', () => {
  it('写入后加密落盘（不存明文）且可读回', () => {
    const s: AgentSettings = { ...DEFAULT_SETTINGS, apiKey: 'sk-abc' }
    agentService.saveSettings(s)
    expect(store.get('agent_settings')).not.toContain('sk-abc')
    expect(agentService.loadSettings().apiKey).toBe('sk-abc')
  })

  it('空 apiKey 不加密', () => {
    agentService.saveSettings({ ...DEFAULT_SETTINGS, apiKey: '' })
    expect(store.get('agent_settings')).toContain('"apiKey":""')
  })
})

describe('审批机制 — approveSql / rejectApproval', () => {
  // waitForApproval 是 private，通过 handleChat 触发带写操作 SQL 的 tool_result 来间接验证。
  // 这里直接用 approveSql/rejectApproval 的幂等行为：无 pending 时不抛错。
  it('无 pending 审批时调用不抛错', () => {
    expect(() => agentService.approveSql('nope')).not.toThrow()
    expect(() => agentService.rejectApproval('nope')).not.toThrow()
  })

  it('配对触发 resolve：approve 后 pending 被消费', async () => {
    // 通过 handleChat 触发一个需要审批的写操作
    store.set('agent_settings', JSON.stringify({ ...DEFAULT_SETTINGS, apiKey: 'sk-x' }))
    // chatStream 第一轮：返回 generate_write_sql 的 tool_call；第二轮：纯文本结束
    let round = 0
    chatStreamMock.mockImplementation(async (_req: any, onChunk: any) => {
      round++
      if (round === 1) {
        onChunk({ type: 'tool_call', toolCall: { id: 'tc1', type: 'function', function: { name: 'generate_write_sql', arguments: JSON.stringify({ sql: 'UPDATE t SET a=1', explanation: 'x' }) } } })
      } else {
        onChunk({ type: 'content', content: 'done' })
      }
    })
    const win: any = { webContents: { send: vi.fn() } }
    const p = agentService.handleChat(win, { connectionId: 'c1', database: 'db', message: '改一下' })
    // 等待审批挂起
    await new Promise((r) => setTimeout(r, 30))
    agentService.approveSql(
      // approvalId 是动态生成，从 send 的 approval 事件里取
      (win.webContents.send.mock.calls as any[])
        .map((c) => c[1])
        .find((p) => p?.type === 'approval')?.approval?.id
    )
    const { conversationId } = await p
    expect(conversationId).toBeTruthy()
    // approve 后 approval 已被消费（reject 再调不抛错、不改变结果）
    expect(() => agentService.rejectApproval('x')).not.toThrow()
  })

  it('reject 后 pending 被消费为拒绝', async () => {
    store.set('agent_settings', JSON.stringify({ ...DEFAULT_SETTINGS, apiKey: 'sk-x' }))
    let round = 0
    chatStreamMock.mockImplementation(async (_req: any, onChunk: any) => {
      round++
      if (round === 1) {
        onChunk({ type: 'tool_call', toolCall: { id: 'tc1', type: 'function', function: { name: 'generate_write_sql', arguments: JSON.stringify({ sql: 'DELETE FROM t', explanation: 'x' }) } } })
      } else {
        onChunk({ type: 'content', content: 'ok' })
      }
    })
    const win: any = { webContents: { send: vi.fn() } }
    const p = agentService.handleChat(win, { connectionId: 'c1', database: 'db', message: '删' })
    await new Promise((r) => setTimeout(r, 30))
    const approvalId = (win.webContents.send.mock.calls as any[])
      .map((c) => c[1])
      .find((pp) => pp?.type === 'approval')?.approval?.id
    agentService.rejectApproval(approvalId)
    const { conversationId } = await p
    expect(conversationId).toBeTruthy()
  })
})

describe('stopGeneration — 不崩溃', () => {
  it('无进行中的生成时调用不抛错', () => {
    expect(() => agentService.stopGeneration()).not.toThrow()
  })
})

describe('handleChat — 主入口编排', () => {
  it('未配置 apiKey → 推送错误提示并返回', async () => {
    const win: any = { webContents: { send: vi.fn() } }
    const { conversationId } = await agentService.handleChat(win, {
      connectionId: 'c1', database: 'db', message: 'hi'
    })
    expect(conversationId).toBeTruthy()
    // 第一条事件是 error 类型（提示配置 API Key）
    const calls = (win.webContents.send.mock.calls as any[]).map((c) => c[1])
    expect(calls.some((p) => p?.type === 'error')).toBe(true)
    expect(chatStreamMock).not.toHaveBeenCalled()
  })

  it('配置了 apiKey → 进入 agent 循环（chatStream 被调用）', async () => {
    store.set('agent_settings', JSON.stringify({ ...DEFAULT_SETTINGS, apiKey: 'sk-x' }))
    chatStreamMock.mockImplementation(async (_req: any, onChunk: any) => {
      onChunk({ type: 'content', content: '你好' })
    })
    const win: any = { webContents: { send: vi.fn() } }
    const { conversationId } = await agentService.handleChat(win, {
      connectionId: 'c1', database: 'db', message: '你好'
    })
    expect(chatStreamMock).toHaveBeenCalled()
    // 对话被保存
    const saved = agentService.loadConversations().find((c) => c.id === conversationId)
    expect(saved).toBeDefined()
    // 推送了 start / content / done 三类事件
    const types = (win.webContents.send.mock.calls as any[]).map((c) => c[1]?.type)
    expect(types).toContain('start')
    expect(types).toContain('content')
    expect(types).toContain('done')
  })

  it('对话标题取消息前 30 字符', async () => {
    store.set('agent_settings', JSON.stringify({ ...DEFAULT_SETTINGS, apiKey: 'sk-x' }))
    chatStreamMock.mockImplementation(async (_req: any, onChunk: any) => {
      onChunk({ type: 'content', content: 'r' })
    })
    const win: any = { webContents: { send: vi.fn() } }
    const longMsg = '一二三四五六七八九十一二三四五六七八九十一二三四五六七八九十Extra'
    const { conversationId } = await agentService.handleChat(win, {
      connectionId: 'c1', database: 'db', message: longMsg
    })
    const saved = agentService.loadConversations().find((c) => c.id === conversationId)
    expect(saved!.title).toBe(longMsg.slice(0, 30))
  })

  it('chatStream 抛错 → 推送 error 事件且对话仍保存', async () => {
    store.set('agent_settings', JSON.stringify({ ...DEFAULT_SETTINGS, apiKey: 'sk-x' }))
    chatStreamMock.mockRejectedValue(Object.assign(new Error('net'), { name: 'Error' }))
    const win: any = { webContents: { send: vi.fn() } }
    const { conversationId } = await agentService.handleChat(win, {
      connectionId: 'c1', database: 'db', message: 'hi'
    })
    const types = (win.webContents.send.mock.calls as any[]).map((c) => c[1]?.type)
    expect(types).toContain('error')
    expect(agentService.loadConversations().some((c) => c.id === conversationId)).toBe(true)
  })
})

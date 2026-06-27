import { BrowserWindow } from 'electron'
import { llmService, type ChatMessage, type ToolCall } from './llm.service'
import { buildSystemPrompt } from './prompts/system'
import { TOOL_DEFINITIONS } from './prompts/tools'
import { getTool, type AgentToolContext } from './tools/index'
// 副作用导入：触发各 tool 模块的 registerTool 自注册（必须在 ./tools/index 之后，确保注册表已就绪）
import './tools/sql-generator'
import './tools/sql-optimizer'
import './tools/inspector'
import './tools/data-insight'
import { connectionService } from '../connection.service'
import { metadataService } from '../metadata.service'
import { dbGetSetting, dbSetSetting } from '../../db/local-db'
import { encrypt, decrypt } from '../../utils/crypto'
import { IPC_CHANNELS } from '../../../shared/constants'
import type {
  AgentMessage,
  AgentConversation,
  AgentApprovalRequest,
  AgentSettings,
  AgentToolResult,
  InspectionReport,
  DataInsightReport
} from '../../../shared/types'
import logger from '../../utils/logger'

const SETTINGS_KEY = 'agent_settings'
const CONVERSATIONS_KEY = 'agent_conversations'
const INSPECTION_REPORTS_KEY = 'agent_inspection_reports'
const INSIGHT_REPORTS_KEY = 'agent_insight_reports'
const MAX_REPORTS = 20
const MAX_HISTORY = 20
const MAX_STORED_MESSAGES = 100
const MAX_CONVERSATIONS = 50
const SCHEMA_CACHE_TTL = 5 * 60 * 1000
const APPROVAL_TIMEOUT_MS = 5 * 60 * 1000

type ApprovalDecision = 'approved' | 'rejected' | 'timeout'

interface AgentLoopStats {
  totalTokens: number
  iterations: number
}

class AgentService {
  private abortController: AbortController | null = null
  private pendingApprovals = new Map<string, { resolve: (approved: boolean) => void }>()
  private inspectionTimer: ReturnType<typeof setInterval> | null = null
  private mainWindow: BrowserWindow | null = null
  private schemaCache = new Map<string, { summary: string; ts: number }>()

  // ===== 设置管理 =====

  private defaultSettings(): AgentSettings {
    return {
      apiKey: '',
      model: 'deepseek-chat',
      autoInspect: false,
      inspectInterval: 'weekly',
      confirmLevels: ['write', 'ddl', 'dangerous'],
      maxIterations: 10,
      temperature: 0.1
    }
  }

  loadSettings(): AgentSettings {
    const raw = dbGetSetting(SETTINGS_KEY)
    if (!raw) return this.defaultSettings()
    try {
      const parsed = JSON.parse(raw) as AgentSettings
      // 解密 apiKey（兼容历史明文：解密失败则视为明文，下次保存时再加密）
      if (parsed.apiKey) {
        try {
          parsed.apiKey = decrypt(parsed.apiKey)
        } catch {
          // 历史明文，保持原样
        }
      }
      return { ...this.defaultSettings(), ...parsed }
    } catch {
      return this.defaultSettings()
    }
  }

  saveSettings(settings: AgentSettings): void {
    const toStore: AgentSettings = { ...settings }
    if (toStore.apiKey) {
      try {
        toStore.apiKey = encrypt(toStore.apiKey)
      } catch (err: any) {
        logger.warn(`[AgentService] apiKey 加密失败，按明文存储: ${err.message}`)
      }
    }
    dbSetSetting(SETTINGS_KEY, JSON.stringify(toStore))
    logger.info('[AgentService] settings saved')
  }

  // ===== 对话管理 =====

  loadConversations(): AgentConversation[] {
    const raw = dbGetSetting(CONVERSATIONS_KEY)
    if (!raw) return []
    try {
      return JSON.parse(raw)
    } catch {
      return []
    }
  }

  private saveConversations(conversations: AgentConversation[]): void {
    dbSetSetting(CONVERSATIONS_KEY, JSON.stringify(conversations))
  }

  getConversation(conversationId: string): AgentConversation | undefined {
    return this.loadConversations().find((c) => c.id === conversationId)
  }

  deleteConversation(conversationId: string): void {
    const conversations = this.loadConversations().filter((c) => c.id !== conversationId)
    this.saveConversations(conversations)
  }

  // ===== 主入口：处理用户消息 =====

  async handleChat(
    mainWindow: BrowserWindow,
    params: {
      connectionId: string
      database: string
      message: string
      conversationId?: string
    }
  ): Promise<{ conversationId: string }> {
    const { connectionId, database, message } = params
    const settings = this.loadSettings()

    if (!settings.apiKey) {
      const errorMsg: AgentMessage = {
        id: this.genId(),
        role: 'assistant',
        content: '⚠️ 请先在设置中配置 DeepSeek API Key。',
        timestamp: Date.now()
      }
      mainWindow.webContents.send(IPC_CHANNELS.AGENT_CHAT_STREAM, {
        type: 'error',
        message: errorMsg
      })
      return { conversationId: params.conversationId || this.genId() }
    }

    // 创建或获取对话
    let conversations = this.loadConversations()
    let conversationId = params.conversationId
    let conversation: AgentConversation

    if (conversationId) {
      conversation = conversations.find((c) => c.id === conversationId)!
      if (!conversation) {
        conversation = this.createConversation(connectionId, database)
        conversationId = conversation.id
        conversations.push(conversation)
      }
    } else {
      conversation = this.createConversation(connectionId, database)
      conversationId = conversation.id
      conversations.push(conversation)
    }

    // 添加用户消息
    const userMessage: AgentMessage = {
      id: this.genId(),
      role: 'user',
      content: message,
      timestamp: Date.now()
    }
    conversation.messages.push(userMessage)

    // 创建助手消息占位
    const assistantMessage: AgentMessage = {
      id: this.genId(),
      role: 'assistant',
      content: '',
      timestamp: Date.now(),
      isStreaming: true
    }

    // 通知前端开始流式
    mainWindow.webContents.send(IPC_CHANNELS.AGENT_CHAT_STREAM, {
      type: 'start',
      conversationId,
      message: assistantMessage
    })

    // 创建 AbortController
    this.abortController = new AbortController()

    let stats: AgentLoopStats = { totalTokens: 0, iterations: 0 }

    try {
      // 运行 Agent 循环
      stats = await this.agentLoop(mainWindow, conversation, assistantMessage, {
        connectionId,
        database,
        settings
      })

      assistantMessage.isStreaming = false
      mainWindow.webContents.send(IPC_CHANNELS.AGENT_CHAT_STREAM, {
        type: 'done',
        conversationId,
        message: assistantMessage
      })

      if (stats.totalTokens > 0) {
        mainWindow.webContents.send(IPC_CHANNELS.AGENT_CHAT_STREAM, {
          type: 'usage',
          conversationId,
          usage: { totalTokens: stats.totalTokens, iterations: stats.iterations }
        })
      }
    } catch (err: any) {
      if (err.name === 'AbortError') {
        assistantMessage.content += '\n\n⏹ 生成已停止。'
      } else {
        assistantMessage.content = `❌ 错误: ${err.message}`
      }
      assistantMessage.isStreaming = false
      mainWindow.webContents.send(IPC_CHANNELS.AGENT_CHAT_STREAM, {
        type: 'error',
        conversationId,
        message: assistantMessage
      })
    } finally {
      this.abortController = null
      // 限制单对话消息数，避免无界增长
      conversation.messages = trimMessages(conversation.messages, MAX_STORED_MESSAGES)
      conversation.updatedAt = Date.now()
      if (!conversation.title && message.length > 0) {
        conversation.title = message.slice(0, 30)
      }
      conversations = this.loadConversations()
      const idx = conversations.findIndex((c) => c.id === conversationId)
      if (idx >= 0) {
        conversations[idx] = conversation
      } else {
        conversations.push(conversation)
      }
      // 限制对话总数，淘汰最久未更新的
      conversations = trimConversations(conversations, MAX_CONVERSATIONS)
      this.saveConversations(conversations)
    }

    return { conversationId }
  }

  // ===== Agent 循环：LLM → tool_calls → execute → LLM =====

  private async agentLoop(
    mainWindow: BrowserWindow,
    conversation: AgentConversation,
    assistantMessage: AgentMessage,
    ctx: { connectionId: string; database: string; settings: AgentSettings }
  ): Promise<AgentLoopStats> {
    const toolContext: AgentToolContext = {
      connectionId: ctx.connectionId,
      database: ctx.database
    }

    const maxIterations = ctx.settings.maxIterations ?? 10
    const temperature = ctx.settings.temperature ?? 0.1
    let iteration = 0
    let totalTokens = 0

    // 预取 schema 概要注入 system prompt，减少每轮 get_schema 往返
    const schemaSummary = await this.getSchemaSummary(ctx.connectionId, ctx.database)

    while (iteration < maxIterations) {
      iteration++

      // 构建消息
      const messages = this.buildLlmMessages(conversation, schemaSummary)

      // 调用 LLM（流式）
      let content = ''
      const toolCalls: ToolCall[] = []

      await llmService.chatStream(
        {
          messages,
          tools: TOOL_DEFINITIONS,
          apiKey: ctx.settings.apiKey,
          model: ctx.settings.model,
          temperature
        },
        (chunk) => {
          if (chunk.type === 'content' && chunk.content) {
            content += chunk.content
            assistantMessage.content = content
            mainWindow.webContents.send(IPC_CHANNELS.AGENT_CHAT_STREAM, {
              type: 'content',
              conversationId: conversation.id,
              content: chunk.content
            })
          }
          if (chunk.type === 'tool_call' && chunk.toolCall) {
            toolCalls.push(chunk.toolCall)
          }
          if (chunk.type === 'done' && chunk.usage) {
            totalTokens += chunk.usage.totalTokens
          }
        },
        this.abortController?.signal
      )

      // 如果没有 tool_calls，循环结束
      if (toolCalls.length === 0) {
        assistantMessage.content = content
        conversation.messages.push(assistantMessage)
        break
      }

      // 保存当前 assistant 消息（含完整 tool_calls，用于正确回放，避免 API 400）
      const toolCallMessage: AgentMessage = {
        id: assistantMessage.id,
        role: 'assistant',
        content,
        timestamp: Date.now(),
        toolCalls: toolCalls.map((tc) => ({
          id: tc.id,
          name: tc.function.name,
          arguments: tc.function.arguments
        }))
      }
      conversation.messages.push(toolCallMessage)

      // 执行 tool_calls
      for (const tc of toolCalls) {
        // 通知前端工具开始执行（前端可展示"正在执行 X..."进度）
        mainWindow.webContents.send(IPC_CHANNELS.AGENT_CHAT_STREAM, {
          type: 'tool_start',
          conversationId: conversation.id,
          toolName: tc.function.name
        })

        let toolArgs: Record<string, unknown>
        try {
          toolArgs = JSON.parse(tc.function.arguments || '{}')
        } catch {
          toolArgs = {}
        }

        const tool = getTool(tc.function.name)
        let toolResult: AgentToolResult

        if (tool) {
          toolResult = await tool.execute(toolArgs, toolContext)

          // 如果有待审批的写操作 SQL
          if (toolResult.sql && toolResult.riskLevel && toolResult.riskLevel !== 'read') {
            const needsApproval = (ctx.settings.confirmLevels ?? []).includes(toolResult.riskLevel)
            if (needsApproval) {
              const approvalId = this.genId()
              const approval: AgentApprovalRequest = {
                id: approvalId,
                sql: toolResult.sql,
                riskLevel: toolResult.riskLevel,
                explanation: toolResult.content,
                estimatedRows: (toolResult.data as { estimatedRows?: number } | undefined)
                  ?.estimatedRows
              }
              mainWindow.webContents.send(IPC_CHANNELS.AGENT_CHAT_STREAM, {
                type: 'approval',
                conversationId: conversation.id,
                approval
              })

              // 等待审批结果（区分"拒绝"与"超时"）
              const decision = await this.waitForApproval(approvalId)
              if (decision === 'approved') {
                try {
                  const result = await connectionService.executeWrite(
                    toolContext.connectionId,
                    toolResult.sql
                  )
                  const scope =
                    result.statements > 1 ? `（${result.statements} 条语句，事务提交）` : ''
                  toolResult.content += `\n\n✅ 已执行${scope}，影响 ${result.affectedRows} 行。`
                  // DDL/DROP 改变了 schema，清除缓存
                  if (toolResult.riskLevel === 'ddl' || toolResult.riskLevel === 'dangerous') {
                    this.invalidateSchemaCache(toolContext.connectionId, toolContext.database)
                  }
                } catch (err: any) {
                  toolResult.content += `\n\n❌ 执行失败: ${err.message}`
                }
              } else if (decision === 'timeout') {
                toolResult.content += '\n\n⏱ 审批超时（5 分钟未响应），未执行。'
              } else {
                toolResult.content += '\n\n🚫 用户已拒绝执行。'
              }
            }
          }
        } else {
          toolResult = {
            content: `工具 ${tc.function.name} 不存在`,
            riskLevel: 'read'
          }
        }

        // 添加 tool 结果到对话
        const toolResultMessage: AgentMessage = {
          id: this.genId(),
          role: 'tool',
          content: toolResult.content,
          timestamp: Date.now(),
          toolCallId: tc.id,
          toolName: tc.function.name,
          sql: toolResult.sql,
          riskLevel: toolResult.riskLevel
        }
        conversation.messages.push(toolResultMessage)

        // 推送 tool 结果给前端
        mainWindow.webContents.send(IPC_CHANNELS.AGENT_CHAT_STREAM, {
          type: 'tool_result',
          conversationId: conversation.id,
          message: toolResultMessage
        })
      }

      // 重置 assistantMessage 给下一轮
      assistantMessage.id = this.genId()
      assistantMessage.content = ''
      assistantMessage.timestamp = Date.now()
    }

    if (iteration >= maxIterations) {
      logger.warn(`[AgentService] reached max iterations (${maxIterations})`)
    }

    return { totalTokens, iterations: iteration }
  }

  // ===== 审批机制 =====

  private waitForApproval(approvalId: string): Promise<ApprovalDecision> {
    return new Promise<ApprovalDecision>((resolve) => {
      this.pendingApprovals.set(approvalId, {
        resolve: (approved: boolean) => resolve(approved ? 'approved' : 'rejected')
      })
      // 超时自动判定为 timeout（区别于用户主动拒绝）
      setTimeout(
        () => {
          if (this.pendingApprovals.has(approvalId)) {
            this.pendingApprovals.delete(approvalId)
            resolve('timeout')
          }
        },
        APPROVAL_TIMEOUT_MS
      )
    })
  }

  approveSql(approvalId: string): void {
    const pending = this.pendingApprovals.get(approvalId)
    if (pending) {
      this.pendingApprovals.delete(approvalId)
      pending.resolve(true)
    }
  }

  rejectApproval(approvalId: string): void {
    const pending = this.pendingApprovals.get(approvalId)
    if (pending) {
      this.pendingApprovals.delete(approvalId)
      pending.resolve(false)
    }
  }

  // ===== 停止生成 =====

  stopGeneration(): void {
    this.abortController?.abort()
    this.abortController = null
  }

  // ===== 构建 LLM 消息 =====

  private buildLlmMessages(conversation: AgentConversation, schemaInfo: string): ChatMessage[] {
    const systemPrompt = buildSystemPrompt(schemaInfo)
    const messages: ChatMessage[] = [{ role: 'system', content: systemPrompt }]

    // 取最近 MAX_HISTORY 条消息
    let recentMessages = conversation.messages.slice(-MAX_HISTORY)
    // 跳过开头孤立的 tool 消息（tool 消息前必须有 assistant tool_calls，否则 API 报错）
    while (recentMessages.length > 0 && recentMessages[0].role === 'tool') {
      recentMessages = recentMessages.slice(1)
    }

    for (const msg of recentMessages) {
      if (msg.role === 'user') {
        messages.push({ role: 'user', content: msg.content })
      } else if (msg.role === 'assistant') {
        const chatMsg: ChatMessage = { role: 'assistant', content: msg.content }
        if (msg.toolCalls && msg.toolCalls.length > 0) {
          chatMsg.tool_calls = msg.toolCalls.map(
            (tc): ToolCall => ({
              id: tc.id,
              type: 'function',
              function: { name: tc.name, arguments: tc.arguments || '{}' }
            })
          )
        } else if (msg.toolCallId) {
          // 兼容历史消息（旧格式只存了单个 id/name）
          chatMsg.tool_calls = [
            {
              id: msg.toolCallId,
              type: 'function',
              function: { name: msg.toolName || '', arguments: '{}' }
            }
          ]
        }
        messages.push(chatMsg)
      } else if (msg.role === 'tool') {
        messages.push({
          role: 'tool',
          content: msg.content,
          tool_call_id: msg.toolCallId || '',
          name: msg.toolName || ''
        })
      }
    }

    return messages
  }

  // ===== Schema 缓存（注入 system prompt，减少 get_schema 往返） =====

  private async getSchemaSummary(connectionId: string, database: string): Promise<string> {
    const key = `${connectionId}|${database}`
    const cached = this.schemaCache.get(key)
    if (cached && Date.now() - cached.ts < SCHEMA_CACHE_TTL) {
      return cached.summary
    }
    try {
      const tables = await metadataService.listTables(connectionId, database)
      const summary = tables.length
        ? `数据库 \`${database}\` 共 ${tables.length} 张表: ${tables.map((t) => t.name).join(', ')}`
        : ''
      this.schemaCache.set(key, { summary, ts: Date.now() })
      return summary
    } catch (err: any) {
      logger.warn(`[AgentService] schema prefetch failed: ${err.message}`)
      return ''
    }
  }

  /** 表结构变更后调用，清除对应连接的 schema 缓存。 */
  invalidateSchemaCache(connectionId?: string, database?: string): void {
    if (!connectionId) {
      this.schemaCache.clear()
      return
    }
    if (database) {
      this.schemaCache.delete(`${connectionId}|${database}`)
    } else {
      const prefix = `${connectionId}|`
      for (const k of [...this.schemaCache.keys()]) {
        if (k.startsWith(prefix)) this.schemaCache.delete(k)
      }
    }
  }

  // ===== 巡检报告管理 =====

  loadInspectionReports(connectionId?: string): InspectionReport[] {
    const raw = dbGetSetting(INSPECTION_REPORTS_KEY)
    if (!raw) return []
    try {
      const all: InspectionReport[] = JSON.parse(raw)
      if (connectionId) {
        return all.filter((r) => r.connectionId === connectionId)
      }
      return all
    } catch {
      return []
    }
  }

  saveInspectionReport(report: InspectionReport): void {
    const reports = this.loadInspectionReports()
    reports.unshift(report)
    // 保留最近 MAX_REPORTS 条
    const trimmed = reports.slice(0, MAX_REPORTS)
    dbSetSetting(INSPECTION_REPORTS_KEY, JSON.stringify(trimmed))
    logger.info(`[AgentService] inspection report saved, total=${trimmed.length}`)
  }

  async runInspection(connectionId: string, database: string): Promise<InspectionReport> {
    const tool = getTool('run_inspection')
    if (!tool) {
      throw new Error('run_inspection tool not found')
    }

    const result = await tool.execute({ categories: undefined }, { connectionId, database })

    const report: InspectionReport = {
      id: this.genId(),
      connectionId,
      database,
      healthScore: ((result.data as Record<string, unknown>)?.healthScore as number) ?? 0,
      items: ((result.data as Record<string, unknown>)?.items as InspectionReport['items']) ?? [],
      createdAt: Date.now()
    }

    this.saveInspectionReport(report)
    return report
  }

  // ===== 洞察报告管理 =====

  loadInsightReports(connectionId?: string): DataInsightReport[] {
    const raw = dbGetSetting(INSIGHT_REPORTS_KEY)
    if (!raw) return []
    try {
      const all: DataInsightReport[] = JSON.parse(raw)
      if (connectionId) {
        return all.filter((r) => r.connectionId === connectionId)
      }
      return all
    } catch {
      return []
    }
  }

  saveInsightReport(report: DataInsightReport): void {
    const reports = this.loadInsightReports()
    reports.unshift(report)
    const trimmed = reports.slice(0, MAX_REPORTS)
    dbSetSetting(INSIGHT_REPORTS_KEY, JSON.stringify(trimmed))
    logger.info(`[AgentService] insight report saved, total=${trimmed.length}`)
  }

  async analyzeTable(
    connectionId: string,
    database: string,
    tableName: string
  ): Promise<DataInsightReport> {
    const tool = getTool('analyze_table_data')
    if (!tool) {
      throw new Error('analyze_table_data tool not found')
    }

    const result = await tool.execute({ table_name: tableName }, { connectionId, database })
    const data = (result.data as Record<string, unknown>) ?? {}

    const report: DataInsightReport = {
      id: this.genId(),
      connectionId,
      database,
      table: tableName,
      qualityScore: (data.qualityScore as number) ?? 0,
      anomalies: (data.anomalies as DataInsightReport['anomalies']) ?? [],
      trends: (data.trends as DataInsightReport['trends']) ?? [],
      createdAt: Date.now()
    }

    this.saveInsightReport(report)
    return report
  }

  // ===== 自动巡检调度 =====

  setMainWindow(win: BrowserWindow): void {
    this.mainWindow = win
  }

  startAutoInspection(connectionId: string, database: string): void {
    this.stopAutoInspection()
    const settings = this.loadSettings()
    if (!settings.autoInspect) return

    const intervalMs =
      settings.inspectInterval === 'daily' ? 24 * 60 * 60 * 1000 : 7 * 24 * 60 * 60 * 1000
    logger.info(
      `[AgentService] auto-inspection started, interval=${settings.inspectInterval}, db=${database}`
    )

    // 立即执行一次
    this.executeAutoInspection(connectionId, database)

    this.inspectionTimer = setInterval(() => {
      this.executeAutoInspection(connectionId, database)
    }, intervalMs)
  }

  stopAutoInspection(): void {
    if (this.inspectionTimer) {
      clearInterval(this.inspectionTimer)
      this.inspectionTimer = null
      logger.info('[AgentService] auto-inspection stopped')
    }
  }

  private async executeAutoInspection(connectionId: string, database: string): Promise<void> {
    try {
      logger.info(`[AgentService] running scheduled inspection for ${database}`)
      const report = await this.runInspection(connectionId, database)
      if (this.mainWindow && !this.mainWindow.isDestroyed()) {
        this.mainWindow.webContents.send(IPC_CHANNELS.AGENT_CHAT_STREAM, {
          type: 'auto_inspection_done',
          report
        })
      }
    } catch (err: any) {
      logger.warn(`[AgentService] auto inspection failed: ${err.message}`)
    }
  }

  private createConversation(connectionId: string, database: string): AgentConversation {
    return {
      id: this.genId(),
      connectionId,
      database,
      title: '',
      messages: [],
      createdAt: Date.now(),
      updatedAt: Date.now()
    }
  }

  private genId(): string {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 8)
  }
}

/**
 * 裁剪消息列表，保留最近 limit 条，并确保起始不是孤立的 tool 消息。
 */
function trimMessages(messages: AgentMessage[], limit: number): AgentMessage[] {
  if (messages.length <= limit) return messages
  let trimmed = messages.slice(-limit)
  while (trimmed.length > 0 && trimmed[0].role === 'tool') {
    trimmed = trimmed.slice(1)
  }
  return trimmed
}

/**
 * 裁剪对话列表，按 updatedAt 淘汰最旧的，保留最近 limit 条。
 */
function trimConversations(conversations: AgentConversation[], limit: number): AgentConversation[] {
  if (conversations.length <= limit) return conversations
  return [...conversations]
    .sort((a, b) => b.updatedAt - a.updatedAt)
    .slice(0, limit)
    .sort((a, b) => a.updatedAt - b.updatedAt)
}

export const agentService = new AgentService()

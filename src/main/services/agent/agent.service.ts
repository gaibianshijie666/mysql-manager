import { BrowserWindow } from 'electron'
import { llmService, type ChatMessage, type ToolCall } from './llm.service'
import { buildSystemPrompt } from './prompts/system'
import { TOOL_DEFINITIONS } from './prompts/tools'
import { getTool, type AgentToolContext } from './tools/index'
import { connectionService } from '../connection.service'
import { dbGetSetting, dbSetSetting } from '../../db/local-db'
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

class AgentService {
  private abortController: AbortController | null = null
  private pendingApprovals = new Map<string, { resolve: (approved: boolean) => void }>()
  private inspectionTimer: ReturnType<typeof setInterval> | null = null
  private mainWindow: BrowserWindow | null = null

  // ===== 设置管理 =====

  loadSettings(): AgentSettings {
    const raw = dbGetSetting(SETTINGS_KEY)
    if (!raw) {
      return {
        apiKey: '',
        model: 'deepseek-chat',
        autoInspect: false,
        inspectInterval: 'weekly',
        confirmLevels: ['write', 'ddl', 'dangerous']
      }
    }
    try {
      return JSON.parse(raw)
    } catch {
      return {
        apiKey: '',
        model: 'deepseek-chat',
        autoInspect: false,
        inspectInterval: 'weekly',
        confirmLevels: ['write', 'ddl', 'dangerous']
      }
    }
  }

  saveSettings(settings: AgentSettings): void {
    dbSetSetting(SETTINGS_KEY, JSON.stringify(settings))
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

    try {
      // 运行 Agent 循环
      await this.agentLoop(mainWindow, conversation, assistantMessage, {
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
      // 保存对话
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
  ): Promise<void> {
    const toolContext: AgentToolContext = {
      connectionId: ctx.connectionId,
      database: ctx.database
    }

    const maxIterations = 10
    let iteration = 0

    while (iteration < maxIterations) {
      iteration++

      // 构建消息
      const messages = this.buildLlmMessages(conversation, ctx.database)

      // 调用 LLM（流式）
      let content = ''
      const toolCalls: ToolCall[] = []

      await llmService.chatStream(
        {
          messages,
          tools: TOOL_DEFINITIONS,
          apiKey: ctx.settings.apiKey,
          model: ctx.settings.model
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
        },
        this.abortController?.signal
      )

      // 如果没有 tool_calls，循环结束
      if (toolCalls.length === 0) {
        assistantMessage.content = content
        conversation.messages.push(assistantMessage)
        break
      }

      // 先保存当前 assistant 消息（含 tool_calls）
      const toolCallMessage: AgentMessage = {
        id: assistantMessage.id,
        role: 'assistant',
        content: content,
        timestamp: Date.now(),
        toolCallId: toolCalls[0]?.id,
        toolName: toolCalls[0]?.function?.name
      }
      conversation.messages.push(toolCallMessage)

      // 执行 tool_calls
      for (const tc of toolCalls) {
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
            const needsApproval = ctx.settings.confirmLevels?.includes(toolResult.riskLevel)
            if (needsApproval) {
              const approvalId = this.genId()
              const approval: AgentApprovalRequest = {
                id: approvalId,
                sql: toolResult.sql,
                riskLevel: toolResult.riskLevel,
                explanation: toolResult.content
              }
              mainWindow.webContents.send(IPC_CHANNELS.AGENT_CHAT_STREAM, {
                type: 'approval',
                conversationId: conversation.id,
                approval
              })

              // 等待审批结果
              const approved = await this.waitForApproval(approvalId)
              if (approved) {
                try {
                  const rows = await connectionService.query(
                    toolContext.connectionId,
                    toolResult.sql
                  )
                  toolResult.content += `\n\n✅ 已执行，影响 ${rows.length} 行。`
                } catch (err: any) {
                  toolResult.content += `\n\n❌ 执行失败: ${err.message}`
                }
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
  }

  // ===== 审批机制 =====

  private waitForApproval(approvalId: string): Promise<boolean> {
    return new Promise<boolean>((resolve) => {
      this.pendingApprovals.set(approvalId, { resolve })
      // 超时 5 分钟自动拒绝
      setTimeout(
        () => {
          if (this.pendingApprovals.has(approvalId)) {
            this.pendingApprovals.delete(approvalId)
            resolve(false)
          }
        },
        5 * 60 * 1000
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

  private buildLlmMessages(conversation: AgentConversation, _database: string): ChatMessage[] {
    const schemaInfo = '' // Schema 由 get_schema tool 动态获取
    const systemPrompt = buildSystemPrompt(schemaInfo)

    const messages: ChatMessage[] = [{ role: 'system', content: systemPrompt }]

    // 取最近 MAX_HISTORY 条消息
    const recentMessages = conversation.messages.slice(-MAX_HISTORY)

    for (const msg of recentMessages) {
      if (msg.role === 'user') {
        messages.push({ role: 'user', content: msg.content })
      } else if (msg.role === 'assistant') {
        const chatMsg: ChatMessage = { role: 'assistant', content: msg.content }
        if (msg.toolCallId) {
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

  // ===== 工具方法 =====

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

    const report: DataInsightReport = {
      id: this.genId(),
      connectionId,
      database,
      table: tableName,
      qualityScore: ((result.data as Record<string, unknown>)?.qualityScore as number) ?? 0,
      anomalies:
        ((result.data as Record<string, unknown>)?.anomalies as DataInsightReport['anomalies']) ??
        [],
      trends:
        ((result.data as Record<string, unknown>)?.trends as DataInsightReport['trends']) ?? [],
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

export const agentService = new AgentService()

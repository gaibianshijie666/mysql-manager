import { BrowserWindow } from 'electron'
import { llmService, type ChatMessage, type ToolCall } from './llm.service'
import { buildSystemPrompt } from './prompts/system'
import { TOOL_DEFINITIONS } from './prompts/tools'
import { getTool, type AgentToolContext } from './tools/index'
import { dbGetSetting, dbSetSetting } from '../../db/local-db'
import { encrypt, decrypt } from '../../utils/crypto'
import { IPC_CHANNELS } from '../../../shared/constants'
import type {
  AgentMessage,
  AgentConversation,
  AgentApprovalRequest,
  AgentSettings,
  AgentToolResult
} from '../../../shared/types'
import logger from '../../utils/logger'

const SETTINGS_KEY = 'agent_settings'
const CONVERSATIONS_KEY = 'agent_conversations'
const MAX_HISTORY = 20

class AgentService {
  private abortController: AbortController | null = null
  private pendingApprovals = new Map<string, { resolve: (approved: boolean) => void }>()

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
      const settings: AgentSettings = JSON.parse(raw)
      // 旧版本明文存储的 apiKey：解密失败时原样保留（下次 saveSettings 会自动加密迁移）
      if (settings.apiKey) {
        try {
          settings.apiKey = decrypt(settings.apiKey)
        } catch {
          // 明文存量数据，保持兼容
        }
      }
      return settings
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
    // apiKey 与连接密码同标准：AES-256-GCM 加密后落盘，避免明文存储在本地 JSON
    const toSave: AgentSettings = {
      ...settings,
      apiKey: settings.apiKey ? encrypt(settings.apiKey) : ''
    }
    dbSetSetting(SETTINGS_KEY, JSON.stringify(toSave))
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
                  const { connectionService } = await import('../connection.service')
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
      setTimeout(() => {
        if (this.pendingApprovals.has(approvalId)) {
          this.pendingApprovals.delete(approvalId)
          resolve(false)
        }
      }, 5 * 60 * 1000)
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

  private buildLlmMessages(
    conversation: AgentConversation,
    _database: string
  ): ChatMessage[] {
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

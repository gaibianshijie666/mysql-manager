# Database Agent 实现计划

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 在 MySQL Manager 中集成一个 AI DBA Agent，支持自然语言对话、SQL 生成/优化、智能问答、表结构分析、主动巡检和数据洞察。

**Architecture:** 一体化内置架构，Main Process 新增 AgentService + LlmService + 6 个 Tool，复用现有 Service 层；Renderer 新增侧边 AgentChat 和独立 AgentCenter 页面，通过 IPC 与 Main Process 通信。

**Tech Stack:** DeepSeek API（OpenAI 兼容）、node-sql-parser（已有）、Zustand、Arco Design、Monaco Editor。

---

## 文件结构总览

### 新增文件

| 文件 | 职责 |
|------|------|
| `src/main/services/agent/llm.service.ts` | DeepSeek API 封装（流式、重试、Token） |
| `src/main/services/agent/prompts/system.ts` | 系统 Prompt 模板 |
| `src/main/services/agent/prompts/tools.ts` | Tool 描述定义（function calling schema） |
| `src/main/services/agent/tools/index.ts` | Tool 注册表 + AgentTool 接口 |
| `src/main/services/agent/tools/sql-generator.ts` | ① 自然语言转 SQL |
| `src/main/services/agent/tools/sql-optimizer.ts` | ② SQL 优化建议 |
| `src/main/services/agent/tools/db-qa.ts` | ③ 智能问答 |
| `src/main/services/agent/tools/schema-analyzer.ts` | ④ 表结构分析 |
| `src/main/services/agent/tools/inspector.ts` | ⑤ 主动巡检 |
| `src/main/services/agent/tools/data-insight.ts` | ⑥ 数据洞察 |
| `src/main/services/agent/agent.service.ts` | Agent 核心调度（对话管理、Tool 调度、审批） |
| `src/main/ipc/agent.ipc.ts` | Agent IPC Handler |
| `src/renderer/stores/agent-store.ts` | Agent Zustand Store |
| `src/renderer/hooks/use-agent.ts` | Agent Hook |
| `src/renderer/components/AgentChat/AgentChat.tsx` | 侧边对话面板 |
| `src/renderer/components/AgentChat/MessageBubble.tsx` | 消息气泡 |
| `src/renderer/components/AgentChat/ApprovalCard.tsx` | 执行审批卡片 |
| `src/renderer/components/AgentChat/ChatInput.tsx` | 输入框 |
| `src/renderer/components/AgentCenter/AgentCenter.tsx` | Agent 独立页面 |
| `src/renderer/components/AgentCenter/OverviewPanel.tsx` | 总览面板 |
| `src/renderer/components/AgentCenter/InspectionPanel.tsx` | 巡检报告 |
| `src/renderer/components/AgentCenter/InsightPanel.tsx` | 数据洞察 |
| `src/renderer/components/AgentCenter/AgentSettings.tsx` | Agent 设置 |

### 修改文件

| 文件 | 修改内容 |
|------|----------|
| `src/shared/types.ts` | 追加 Agent 相关类型 |
| `src/shared/constants.ts` | 追加 Agent IPC 通道 |
| `src/main/preload.ts` | 追加 agent namespace |
| `src/main/index.ts` | 注册 registerAgentIpc() |
| `src/renderer/layouts/MainLayout.tsx` | 集成 AgentChat 侧边栏 |

---

## Task 1: Agent 类型定义 + IPC 常量

**Files:**
- Modify: `src/shared/types.ts` (追加到文件末尾)
- Modify: `src/shared/constants.ts` (追加 IPC_CHANNELS + DEFAULTS)

- [ ] **Step 1: 在 `src/shared/types.ts` 末尾追加 Agent 类型**

在文件最后的 `QueryError` 类之后追加：

```typescript
// ===== Agent 相关类型 =====

export type RiskLevel = 'read' | 'write' | 'ddl' | 'dangerous'

export interface AgentMessage {
  id: string
  role: 'user' | 'assistant' | 'system' | 'tool'
  content: string
  timestamp: number
  sql?: string
  riskLevel?: RiskLevel
  toolCallId?: string
  toolName?: string
  isStreaming?: boolean
}

export interface AgentConversation {
  id: string
  connectionId: string
  database: string
  title: string
  messages: AgentMessage[]
  createdAt: number
  updatedAt: number
}

export interface AgentToolResult {
  content: string
  sql?: string
  riskLevel?: RiskLevel
  data?: Record<string, unknown>
}

export interface AgentApprovalRequest {
  id: string
  sql: string
  riskLevel: RiskLevel
  explanation: string
  estimatedRows?: number
}

export interface InspectionReport {
  id: string
  connectionId: string
  database: string
  healthScore: number
  items: InspectionItem[]
  createdAt: number
}

export interface InspectionItem {
  category: string
  name: string
  status: 'ok' | 'warning' | 'error'
  value: string
  suggestion?: string
  sql?: string
}

export interface DataInsightReport {
  id: string
  connectionId: string
  database: string
  table: string
  qualityScore: number
  anomalies: DataAnomaly[]
  trends: DataTrend[]
  createdAt: number
}

export interface DataAnomaly {
  type: 'duplicate' | 'null_excess' | 'orphan' | 'type_mismatch'
  description: string
  column?: string
  count?: number
  sql?: string
}

export interface DataTrend {
  column: string
  direction: 'up' | 'down' | 'stable'
  description: string
}

export interface AgentSettings {
  apiKey: string
  model: 'deepseek-chat' | 'deepseek-coder'
  autoInspect: boolean
  inspectInterval: 'daily' | 'weekly'
  confirmLevels: RiskLevel[]
}
```

- [ ] **Step 2: 在 `src/shared/constants.ts` 的 IPC_CHANNELS 对象末尾追加 Agent 通道**

在 `DIALOG_SAVE_FILE` 之后，`}` 之前追加：

```typescript
  // Agent
  AGENT_CHAT: 'agent:chat',
  AGENT_CHAT_STREAM: 'agent:chatStream',
  AGENT_APPROVE: 'agent:approve',
  AGENT_REJECT: 'agent:reject',
  AGENT_INSPECT: 'agent:inspect',
  AGENT_INSIGHT: 'agent:insight',
  AGENT_GET_CONVERSATIONS: 'agent:getConversations',
  AGENT_GET_CONVERSATION: 'agent:getConversation',
  AGENT_DELETE_CONVERSATION: 'agent:deleteConversation',
  AGENT_GET_SETTINGS: 'agent:getSettings',
  AGENT_SAVE_SETTINGS: 'agent:saveSettings',
  AGENT_GET_INSPECTION_REPORTS: 'agent:getInspectionReports',
  AGENT_GET_INSIGHT_REPORT: 'agent:getInsightReport',
  AGENT_STOP: 'agent:stop'
```

在 `DEFAULTS` 对象末尾追加：

```typescript
  AGENT_MAX_TOKENS: 4096,
  AGENT_MAX_HISTORY: 20
```

- [ ] **Step 3: Commit**

```bash
git add src/shared/types.ts src/shared/constants.ts
git commit -m "feat(agent): add Agent type definitions and IPC constants"
```

---

## Task 2: LlmService — DeepSeek API 封装

**Files:**
- Create: `src/main/services/agent/llm.service.ts`

- [ ] **Step 1: 创建 LlmService**

```typescript
// src/main/services/agent/llm.service.ts
import logger from '../../utils/logger'

interface ChatMessage {
  role: 'system' | 'user' | 'assistant' | 'tool'
  content: string
  tool_call_id?: string
  tool_calls?: ToolCall[]
  name?: string
}

interface ToolCall {
  id: string
  type: 'function'
  function: {
    name: string
    arguments: string
  }
}

interface ToolDefinition {
  type: 'function'
  function: {
    name: string
    description: string
    parameters: Record<string, unknown>
  }
}

interface LlmResponse {
  content: string | null
  toolCalls: ToolCall[]
  usage: { promptTokens: number; completionTokens: number; totalTokens: number }
  finishReason: string
}

interface StreamChunk {
  type: 'content' | 'tool_call' | 'done' | 'error'
  content?: string
  toolCall?: ToolCall
  usage?: { promptTokens: number; completionTokens: number; totalTokens: number }
  error?: string
}

class LlmService {
  private baseUrl = 'https://api.deepseek.com/v1/chat/completions'
  private maxRetries = 3

  /**
   * 发送聊天请求（非流式），用于 Agent 内部 Tool 调用循环
   */
  async chat(params: {
    messages: ChatMessage[]
    tools?: ToolDefinition[]
    apiKey: string
    model: string
    maxTokens?: number
  }): Promise<LlmResponse> {
    const { messages, tools, apiKey, model, maxTokens = 4096 } = params

    const body: Record<string, unknown> = {
      model,
      messages,
      max_tokens: maxTokens,
      temperature: 0.1
    }

    if (tools && tools.length > 0) {
      body.tools = tools
      body.tool_choice = 'auto'
    }

    return this.withRetry(async () => {
      const response = await fetch(this.baseUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`
        },
        body: JSON.stringify(body)
      })

      if (!response.ok) {
        const errorText = await response.text()
        throw new Error(`DeepSeek API error ${response.status}: ${errorText}`)
      }

      const data = await response.json()
      const choice = data.choices?.[0]

      return {
        content: choice?.message?.content || null,
        toolCalls: choice?.message?.tool_calls || [],
        usage: {
          promptTokens: data.usage?.prompt_tokens || 0,
          completionTokens: data.usage?.completion_tokens || 0,
          totalTokens: data.usage?.total_tokens || 0
        },
        finishReason: choice?.finish_reason || 'stop'
      }
    })
  }

  /**
   * 流式聊天，用于前端打字效果
   */
  async chatStream(
    params: {
      messages: ChatMessage[]
      tools?: ToolDefinition[]
      apiKey: string
      model: string
      maxTokens?: number
    },
    onChunk: (chunk: StreamChunk) => void,
    signal?: AbortSignal
  ): Promise<void> {
    const { messages, tools, apiKey, model, maxTokens = 4096 } = params

    const body: Record<string, unknown> = {
      model,
      messages,
      max_tokens: maxTokens,
      temperature: 0.1,
      stream: true
    }

    if (tools && tools.length > 0) {
      body.tools = tools
      body.tool_choice = 'auto'
    }

    const response = await fetch(this.baseUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`
      },
      body: JSON.stringify(body),
      signal
    })

    if (!response.ok) {
      const errorText = await response.text()
      throw new Error(`DeepSeek API error ${response.status}: ${errorText}`)
    }

    const reader = response.body?.getReader()
    if (!reader) throw new Error('No response body')

    const decoder = new TextDecoder()
    let buffer = ''
    let totalContent = ''

    try {
      while (true) {
        const { done, value } = await reader.read()
        if (done) break

        buffer += decoder.decode(value, { stream: true })
        const lines = buffer.split('\n')
        buffer = lines.pop() || ''

        for (const line of lines) {
          const trimmed = line.trim()
          if (!trimmed || trimmed === 'data: [DONE]') {
            if (trimmed === 'data: [DONE]') {
              onChunk({ type: 'done' })
            }
            continue
          }

          if (!trimmed.startsWith('data: ')) continue

          try {
            const data = JSON.parse(trimmed.slice(6))
            const choice = data.choices?.[0]
            if (!choice) continue

            const delta = choice.delta
            if (delta?.content) {
              totalContent += delta.content
              onChunk({ type: 'content', content: delta.content })
            }

            if (delta?.tool_calls) {
              for (const tc of delta.tool_calls) {
                onChunk({
                  type: 'tool_call',
                  toolCall: {
                    id: tc.id || '',
                    type: 'function',
                    function: {
                      name: tc.function?.name || '',
                      arguments: tc.function?.arguments || ''
                    }
                  }
                })
              }
            }

            if (data.usage) {
              onChunk({
                type: 'done',
                usage: {
                  promptTokens: data.usage.prompt_tokens || 0,
                  completionTokens: data.usage.completion_tokens || 0,
                  totalTokens: data.usage.total_tokens || 0
                }
              })
            }
          } catch {
            // Skip malformed JSON chunks
          }
        }
      }
    } finally {
      reader.releaseLock()
    }
  }

  /**
   * 带重试的请求
   */
  private async withRetry<T>(fn: () => Promise<T>): Promise<T> {
    let lastError: Error | null = null
    for (let i = 0; i < this.maxRetries; i++) {
      try {
        return await fn()
      } catch (err: any) {
        lastError = err instanceof Error ? err : new Error(err.message || String(err))
        const isRetryable = err.message?.includes('429') || err.message?.includes('5')
        if (!isRetryable || i === this.maxRetries - 1) break
        const delay = Math.pow(2, i) * 1000
        logger.warn(`LLM retry ${i + 1}/${this.maxRetries} after ${delay}ms: ${err.message}`)
        await new Promise((r) => setTimeout(r, delay))
      }
    }
    throw lastError!
  }

  /**
   * 估算 Token 数
   */
  estimateTokens(text: string): number {
    const chineseChars = (text.match(/[一-鿿]/g) || []).length
    const otherChars = text.length - chineseChars
    return Math.ceil(chineseChars * 1.5 + otherChars * 0.25)
  }
}

export const llmService = new LlmService()
export type { ChatMessage, ToolCall, ToolDefinition, LlmResponse, StreamChunk }
```

- [ ] **Step 2: Commit**

```bash
git add src/main/services/agent/llm.service.ts
git commit -m "feat(agent): add LlmService with DeepSeek API streaming and retry"
```

---

## Task 3: Prompt 模板 + Tool 注册表

**Files:**
- Create: `src/main/services/agent/prompts/system.ts`
- Create: `src/main/services/agent/prompts/tools.ts`
- Create: `src/main/services/agent/tools/index.ts`

- [ ] **Step 1: 创建系统 Prompt 模板**

```typescript
// src/main/services/agent/prompts/system.ts

export function buildSystemPrompt(schemaInfo: string): string {
  return `你是一个专业的 MySQL 数据库 AI 助手（DB Agent），你的职责是帮助用户管理和优化数据库。

## 你的能力
1. **自然语言转 SQL** — 根据用户的自然语言描述生成准确的 SQL 查询
2. **SQL 优化** — 分析 SQL 性能问题并给出优化建议
3. **数据库问答** — 回答关于数据库状态、结构、数据的问题
4. **表结构分析** — 分析表设计问题并给出改进建议
5. **健康巡检** — 检查数据库健康状况
6. **数据洞察** — 发现数据异常、趋势和质量问题

## 重要规则
- 始终使用标准 MySQL 语法
- 生成 SQL 时必须基于提供的表结构，不要编造表名或列名
- 对于可能修改数据的操作（INSERT/UPDATE/DELETE）或结构变更（DDL），必须通过 tool 返回 sql 字段让用户确认
- 回答使用中文
- 如果没有足够的表结构信息，使用 get_schema 工具获取
- 危险操作（DROP、TRUNCATE）必须明确警告用户

## 当前数据库结构
${schemaInfo || '（尚未获取，请使用 get_schema 工具获取当前数据库的表结构）'}
`
}
```

- [ ] **Step 2: 创建 Tool 描述定义**

```typescript
// src/main/services/agent/prompts/tools.ts
import type { ToolDefinition } from '../llm.service'

export const TOOL_DEFINITIONS: ToolDefinition[] = [
  {
    type: 'function',
    function: {
      name: 'execute_sql',
      description:
        '执行 SQL 语句并返回结果。用于查询数据、获取执行计划等。仅用于 SELECT/SHOW/EXPLAIN/DESCRIBE 等只读操作。',
      parameters: {
        type: 'object',
        properties: {
          sql: { type: 'string', description: '要执行的 SQL 语句' },
          purpose: { type: 'string', description: '执行此 SQL 的目的说明' }
        },
        required: ['sql', 'purpose']
      }
    }
  },
  {
    type: 'function',
    function: {
      name: 'generate_write_sql',
      description:
        '生成需要用户确认的写操作 SQL（INSERT/UPDATE/DELETE/ALTER/DROP 等）。',
      parameters: {
        type: 'object',
        properties: {
          sql: { type: 'string', description: '写操作 SQL' },
          explanation: { type: 'string', description: '向用户解释这个 SQL 会做什么' },
          estimated_rows: { type: 'number', description: '预估影响行数' }
        },
        required: ['sql', 'explanation']
      }
    }
  },
  {
    type: 'function',
    function: {
      name: 'get_schema',
      description: '获取当前数据库的表结构信息。',
      parameters: {
        type: 'object',
        properties: {
          table_name: { type: 'string', description: '指定表名。不传则获取所有表概要。' }
        }
      }
    }
  },
  {
    type: 'function',
    function: {
      name: 'analyze_query_plan',
      description: '分析 SQL 的执行计划（EXPLAIN）。',
      parameters: {
        type: 'object',
        properties: {
          sql: { type: 'string', description: '需要分析的 SQL' }
        },
        required: ['sql']
      }
    }
  },
  {
    type: 'function',
    function: {
      name: 'run_inspection',
      description: '对当前数据库执行健康巡检。',
      parameters: {
        type: 'object',
        properties: {
          categories: {
            type: 'array',
            items: { type: 'string' },
            description: '检查类别: connections, slow_queries, disk_usage, cache, unused_indexes, redundant_indexes, deadlocks'
          }
        }
      }
    }
  },
  {
    type: 'function',
    function: {
      name: 'analyze_table_data',
      description: '分析指定表的数据分布、质量、异常和趋势。',
      parameters: {
        type: 'object',
        properties: {
          table_name: { type: 'string', description: '要分析的表名' }
        },
        required: ['table_name']
      }
    }
  }
]
```

- [ ] **Step 3: 创建 Tool 注册表**

```typescript
// src/main/services/agent/tools/index.ts
import type { AgentToolResult } from '../../../../shared/types'

export interface AgentToolContext {
  connectionId: string
  database: string
}

export interface AgentTool {
  name: string
  execute(params: Record<string, unknown>, context: AgentToolContext): Promise<AgentToolResult>
}

const toolRegistry = new Map<string, AgentTool>()

export function registerTool(tool: AgentTool): void {
  toolRegistry.set(tool.name, tool)
}

export function getTool(name: string): AgentTool | undefined {
  return toolRegistry.get(name)
}

export function getAllTools(): AgentTool[] {
  return Array.from(toolRegistry.values())
}
```

- [ ] **Step 4: Commit**

```bash
git add src/main/services/agent/prompts/ src/main/services/agent/tools/index.ts
git commit -m "feat(agent): add system prompt templates, tool definitions, and tool registry"
```

---

## Task 4: 六个 Agent Tool 实现

**Files:**
- Create: `src/main/services/agent/tools/sql-generator.ts`
- Create: `src/main/services/agent/tools/sql-optimizer.ts`
- Create: `src/main/services/agent/tools/inspector.ts`
- Create: `src/main/services/agent/tools/data-insight.ts`
- Modify: `src/main/services/agent/tools/index.ts` (追加注册)

- [ ] **Step 1: 创建 SQL 执行 + Schema 获取工具**

文件 `src/main/services/agent/tools/sql-generator.ts`，包含 `executeSqlTool`、`generateWriteSqlTool`、`getSchemaTool` 三个工具。使用 `connectionService.query()` 执行只读 SQL，使用 `metadataService` 获取表结构，使用正则检测 SQL 风险等级（`detectRiskLevel` 函数）。

- [ ] **Step 2: 创建 SQL 优化工具**

文件 `src/main/services/agent/tools/sql-optimizer.ts`，包含 `analyzeQueryPlanTool`。执行 `EXPLAIN <sql>` 获取执行计划，检测全表扫描、filesort、临时表、大扫描行数等警告。

- [ ] **Step 3: 创建巡检工具**

文件 `src/main/services/agent/tools/inspector.ts`，包含 `runInspectionTool`。分 7 个类别检查：connections（连接数）、slow_queries、disk_usage（含 TOP 大表）、cache（Key Buffer 命中率）、unused_indexes（sys.schema_unused_indexes）、redundant_indexes（sys.schema_redundant_indexes）、deadlocks（InnoDB status）。计算健康评分。

- [ ] **Step 4: 创建数据洞察工具**

文件 `src/main/services/agent/tools/data-insight.ts`，包含 `analyzeTableDataTool`。分析每列的 NULL 率和唯一值数，检测重复数据（GROUP BY HAVING COUNT > 1），计算数据质量评分。

- [ ] **Step 5: 在 tools/index.ts 末尾注册所有 Tool**

追加 import 和 `registerTool()` 调用。

- [ ] **Step 6: Commit**

```bash
git add src/main/services/agent/tools/
git commit -m "feat(agent): implement all agent tools (SQL gen, optimize, schema, inspect, insight)"
```

---

## Task 5: AgentService — 核心调度器

**Files:**
- Create: `src/main/services/agent/agent.service.ts`

- [ ] **Step 1: 创建 AgentService**

核心方法：
- `loadSettings()` / `saveSettings()` — 管理配置
- `handleChat()` — 处理用户消息入口，创建/获取对话
- `agentLoop()` — LLM → tool_calls → execute → LLM 循环，流式推送到 renderer
- `approveSql()` — 审批通过后执行 SQL
- `rejectApproval()` — 拒绝审批
- `stopGeneration()` — 中断流式生成
- `getSchemaSummary()` — 获取表结构摘要注入 system prompt
- `buildLlmMessages()` — 构建消息历史（截断最近 20 条）

导出单例 `agentService`。

- [ ] **Step 2: Commit**

```bash
git add src/main/services/agent/agent.service.ts
git commit -m "feat(agent): add AgentService core orchestrator with streaming and approval"
```

---

## Task 6: IPC Handler + Preload + Main 注册

**Files:**
- Create: `src/main/ipc/agent.ipc.ts`
- Modify: `src/main/preload.ts` (追加 agent namespace)
- Modify: `src/main/index.ts` (注册 registerAgentIpc)

- [ ] **Step 1: 创建 Agent IPC Handler**

`registerAgentIpc()` 注册所有 IPC_CHANNELS 中 AGENT_* 通道的 handler。流式事件通过 `mainWindow.webContents.send('agent:chatStream', data)` 推送。

- [ ] **Step 2: 在 preload.ts 追加 agent namespace**

追加 `agent` 对象包含 `chatStream`、`approve`、`reject`、`inspect`、`insight`、`getConversations`、`getConversation`、`deleteConversation`、`getSettings`、`saveSettings`、`stop`、`onStreamEvent`。

- [ ] **Step 3: 在 index.ts 注册**

import + 调用 `registerAgentIpc()`。

- [ ] **Step 4: Commit**

```bash
git add src/main/ipc/agent.ipc.ts src/main/preload.ts src/main/index.ts
git commit -m "feat(agent): add Agent IPC handler, preload bridge, and main registration"
```

---

## Task 7: Agent Store + Hook

**Files:**
- Create: `src/renderer/stores/agent-store.ts`
- Create: `src/renderer/hooks/use-agent.ts`

- [ ] **Step 1: 创建 Agent Zustand Store**

状态：`chatOpen`、`chatCollapsed`、`activeTab`、`currentConversationId`、`conversations`、`streamingMessages`（Map）、`isGenerating`、`pendingApproval`、`settings`。对应 actions。

- [ ] **Step 2: 创建 use-agent Hook**

封装 `sendMessage`（调用 api.agent.chatStream）、`approve`、`reject`、`stop`、`loadSettings`、`saveSettings`。注册 `onStreamEvent` 监听流式事件并更新 store。

- [ ] **Step 3: Commit**

```bash
git add src/renderer/stores/agent-store.ts src/renderer/hooks/use-agent.ts
git commit -m "feat(agent): add Agent Zustand store and use-agent hook"
```

---

## Task 8: AgentChat 侧边对话组件

**Files:**
- Create: `src/renderer/components/AgentChat/AgentChat.tsx`
- Create: `src/renderer/components/AgentChat/MessageBubble.tsx`
- Create: `src/renderer/components/AgentChat/ApprovalCard.tsx`
- Create: `src/renderer/components/AgentChat/ChatInput.tsx`

- [ ] **Step 1: 创建 MessageBubble** — 消息气泡，区分 user/assistant 样式，支持流式光标动画
- [ ] **Step 2: 创建 ApprovalCard** — 审批卡片，显示 SQL + 风险标签 + 确认/取消按钮
- [ ] **Step 3: 创建 ChatInput** — 输入框 + 发送/停止按钮，Enter 发送，Shift+Enter 换行
- [ ] **Step 4: 创建 AgentChat** — 主面板：头部 + 消息列表 + 审批区 + 输入框，未打开时显示浮动按钮
- [ ] **Step 5: Commit**

```bash
git add src/renderer/components/AgentChat/
git commit -m "feat(agent): add AgentChat sidebar with messages, approval, and streaming"
```

---

## Task 9: AgentCenter 独立页面

**Files:**
- Create: `src/renderer/components/AgentCenter/AgentCenter.tsx`
- Create: `src/renderer/components/AgentCenter/OverviewPanel.tsx`
- Create: `src/renderer/components/AgentCenter/InspectionPanel.tsx`
- Create: `src/renderer/components/AgentCenter/InsightPanel.tsx`
- Create: `src/renderer/components/AgentCenter/AgentSettings.tsx`

- [ ] **Step 1: 创建 OverviewPanel** — 健康评分卡片 + 统计卡片 + 快速巡检按钮 + 巡检结果展示
- [ ] **Step 2: 创建 InspectionPanel** — 巡检报告列表（V1 占位）
- [ ] **Step 3: 创建 InsightPanel** — 数据洞察看板（V1 占位）
- [ ] **Step 4: 创建 AgentSettings** — API Key 输入、模型选择、自动巡检开关、保存按钮
- [ ] **Step 5: 创建 AgentCenter** — 侧边导航菜单 + 内容区路由
- [ ] **Step 6: Commit**

```bash
git add src/renderer/components/AgentCenter/
git commit -m "feat(agent): add AgentCenter page with overview, inspection, insight, settings"
```

---

## Task 10: 集成到主布局

**Files:**
- Modify: `src/shared/types.ts` (TabType 追加 'agent-center')
- Modify: `src/renderer/layouts/MainLayout.tsx` (引入 AgentChat)

- [ ] **Step 1: TabType 追加** `'agent-center'`
- [ ] **Step 2: MainLayout 引入 AgentChat** 组件
- [ ] **Step 3: Commit**

```bash
git add src/shared/types.ts src/renderer/layouts/MainLayout.tsx
git commit -m "feat(agent): integrate AgentChat into MainLayout, add agent-center TabType"
```

---

## Task 11: 添加打字动画 CSS

**Files:**
- Modify: 全局样式文件

- [ ] **Step 1: 追加 `@keyframes blink` 动画和 `.agent-cursor` 样式**
- [ ] **Step 2: Commit**

```bash
git add src/renderer/styles/
git commit -m "feat(agent): add streaming cursor animation CSS"
```

---

## Task 12: 最终编译验证

- [ ] **Step 1: `npm run build` 编译**
- [ ] **Step 2: 修复编译错误**
- [ ] **Step 3: `npm run dev` 启动验证**
- [ ] **Step 4: 最终 Commit**

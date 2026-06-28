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
    temperature?: number
  }): Promise<LlmResponse> {
    const { messages, tools, apiKey, model, maxTokens = 4096, temperature = 0.1 } = params

    const body: Record<string, unknown> = {
      model,
      messages,
      max_tokens: maxTokens,
      temperature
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

      const data: any = await response.json()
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
      temperature?: number
    },
    onChunk: (chunk: StreamChunk) => void,
    signal?: AbortSignal
  ): Promise<void> {
    const { messages, tools, apiKey, model, maxTokens = 4096, temperature = 0.1 } = params

    const body: Record<string, unknown> = {
      model,
      messages,
      max_tokens: maxTokens,
      temperature,
      stream: true,
      // 让 DeepSeek 在流的末尾返回 usage 统计
      stream_options: { include_usage: true }
    }

    if (tools && tools.length > 0) {
      body.tools = tools
      body.tool_choice = 'auto'
    }

    // 仅对"建立连接 + 状态码校验"做重试；流式读取阶段不再重试，避免重复输出
    const response = await this.withRetry(async () => {
      const res = await fetch(this.baseUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`
        },
        body: JSON.stringify(body),
        signal
      })

      if (!res.ok) {
        const errorText = await res.text()
        throw new Error(`DeepSeek API error ${res.status}: ${errorText}`)
      }
      return res
    })

    const reader = response.body?.getReader()
    if (!reader) throw new Error('No response body')

    const decoder = new TextDecoder()
    let buffer = ''
    // 流式 tool_call 的参数按 index 分片到达（首帧带 id/name，后续帧只带 arguments 片段），
    // 须按 index 累积，流结束后再整体发出，否则会收到一堆参数残片。
    const toolCallAccumulator = new Map<number, { id: string; name: string; arguments: string }>()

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
            if (choice) {
              const delta = choice.delta
              if (delta?.content) {
                onChunk({ type: 'content', content: delta.content })
              }

              if (delta?.tool_calls) {
                for (const tc of delta.tool_calls) {
                  const idx = typeof tc.index === 'number' ? tc.index : toolCallAccumulator.size
                  const existing = toolCallAccumulator.get(idx)
                  if (existing) {
                    // 后续片段：追加 arguments（id/name 仅首帧携带）
                    existing.arguments += tc.function?.arguments || ''
                    if (tc.id) existing.id = tc.id
                    if (tc.function?.name) existing.name = tc.function.name
                  } else {
                    toolCallAccumulator.set(idx, {
                      id: tc.id || '',
                      name: tc.function?.name || '',
                      arguments: tc.function?.arguments || ''
                    })
                  }
                }
              }
            }

            // usage 通常出现在最后一帧（choices 为空数组），需独立处理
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

      // 流结束后，按 index 顺序发出完整的 tool_call（参数已累积完毕）
      for (const idx of [...toolCallAccumulator.keys()].sort((a, b) => a - b)) {
        const tc = toolCallAccumulator.get(idx)!
        onChunk({
          type: 'tool_call',
          toolCall: {
            id: tc.id,
            type: 'function',
            function: { name: tc.name, arguments: tc.arguments }
          }
        })
      }
    } finally {
      reader.releaseLock()
    }
  }

  /**
   * 判断错误是否值得重试（429 限流 / 5xx 服务端 / 常见网络错误）
   */
  private isRetryableError(err: unknown): boolean {
    const msg = err instanceof Error ? err.message : String(err)
    const statusMatch = msg.match(/DeepSeek API error (\d+)/)
    if (statusMatch) {
      const status = Number(statusMatch[1])
      return status === 429 || status >= 500
    }
    return /ECONNRESET|ETIMEDOUT|ENOTFOUND|EAI_AGAIN|fetch failed|network|timeout/i.test(msg)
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
        lastError = err instanceof Error ? err : new Error(err?.message || String(err))
        if (!this.isRetryableError(err) || i === this.maxRetries - 1) break
        const delay = Math.pow(2, i) * 1000
        logger.warn(`LLM retry ${i + 1}/${this.maxRetries} after ${delay}ms: ${lastError.message}`)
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

import React, { useEffect, useRef, useMemo, useState } from 'react'
import { X, Plus, Trash2, Sparkles, ChevronDown, Zap, Loader2 } from 'lucide-react'
import { useAgent } from '../../hooks/use-agent'
import { useAgentStore } from '../../stores/agent-store'
import { useUIStore } from '../../stores/ui-store'
import { useWorkspaceStore } from '../../stores/workspace-store'
import type { AgentMessage } from '../../../shared/types'
import MessageBubble from './MessageBubble'
import ApprovalCard from './ApprovalCard'
import ChatInput from './ChatInput'

/* ---------- 快捷提示 ---------- */
const QUICK_PROMPTS = [
  { icon: '🔍', text: '查看数据库表结构' },
  { icon: '⚡', text: '分析慢查询' },
  { icon: '🛡️', text: '健康巡检' },
  { icon: '📊', text: '统计表数据量' }
]

/* ---------- 工具名 → 中文标签（tool_start 事件展示） ---------- */
const TOOL_LABELS: Record<string, string> = {
  execute_sql: '执行查询',
  generate_write_sql: '生成写操作',
  get_schema: '获取表结构',
  analyze_query_plan: '分析执行计划',
  run_inspection: '健康巡检',
  analyze_table_data: '数据分析'
}

/* ========== 浮动打开按钮（独立渲染） ========== */
export const AgentChatButton: React.FC = () => {
  const toggleChat = useAgentStore((s) => s.toggleChat)
  return (
    <button
      onClick={toggleChat}
      style={{
        position: 'fixed',
        right: 24,
        bottom: 56,
        width: 48,
        height: 48,
        borderRadius: 14,
        border: 'none',
        background:
          'linear-gradient(135deg, var(--color-primary-6, #165DFF), var(--color-primary-5, #4080FF))',
        color: '#fff',
        cursor: 'pointer',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        boxShadow: '0 4px 16px rgba(22, 93, 255, 0.35)',
        zIndex: 1000,
        transition: 'all 0.25s cubic-bezier(0.4, 0, 0.2, 1)'
      }}
      onMouseEnter={(e) => {
        e.currentTarget.style.transform = 'scale(1.08)'
        e.currentTarget.style.boxShadow = '0 6px 20px rgba(22, 93, 255, 0.45)'
      }}
      onMouseLeave={(e) => {
        e.currentTarget.style.transform = 'scale(1)'
        e.currentTarget.style.boxShadow = '0 4px 16px rgba(22, 93, 255, 0.35)'
      }}
      title="AI 助手"
    >
      <Sparkles size={22} />
    </button>
  )
}

/* ========== 对话面板（作为右侧栏内联渲染） ========== */
const AgentChat: React.FC = () => {
  const {
    chatOpen,
    toggleChat,
    conversations,
    currentConversationId,
    setCurrentConversation,
    streamingContent,
    isGenerating,
    pendingUserMessage,
    activeTool,
    lastUsage,
    pendingApproval,
    sendMessage,
    approve,
    reject,
    stop,
    loadConversations,
    deleteConversation
  } = useAgent()

  const activeConnectionId = useUIStore((s) => s.activeConnectionId)
  const activeDatabase = useUIStore((s) => s.activeDatabase)
  const activeTabId = useWorkspaceStore((s) => s.activeTabId)
  const tabs = useWorkspaceStore((s) => s.tabs)
  const messagesEndRef = useRef<HTMLDivElement>(null)
  const [showConvMenu, setShowConvMenu] = useState(false)

  const currentTab = tabs.find((t) => t.id === activeTabId)
  const connectionId = activeConnectionId || currentTab?.connectionId || ''
  const database = currentTab?.schema || activeDatabase || ''

  useEffect(() => {
    if (chatOpen) {
      loadConversations()
    }
  }, [chatOpen])

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [streamingContent, conversations, activeTool])

  const currentConversation = useMemo(
    () => conversations.find((c) => c.id === currentConversationId),
    [conversations, currentConversationId]
  )

  const messages = currentConversation?.messages || []

  const handleSend = (message: string) => {
    if (!connectionId) return
    sendMessage({
      connectionId,
      database,
      message,
      conversationId: currentConversationId || undefined
    })
  }

  const handleQuickPrompt = (text: string) => {
    handleSend(text)
  }

  const handleNewChat = () => {
    setCurrentConversation(null)
    setShowConvMenu(false)
  }

  /* ====== 浮动按钮（面板关闭时） ====== */
  if (!chatOpen) {
    return <AgentChatButton />
  }

  /* ====== 对话面板（作为右侧栏内联渲染） ====== */
  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        borderLeft: '1px solid var(--color-border-1, #e5e6eb)',
        background: 'var(--color-bg-1)',
        overflow: 'hidden',
        position: 'relative'
      }}
    >
      {/* ---- 头部 ---- */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '10px 14px',
          borderBottom: '1px solid var(--color-border-1, #e5e6eb)',
          flexShrink: 0,
          background: 'var(--color-bg-2)'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <div
            style={{
              width: 28,
              height: 28,
              borderRadius: 8,
              background:
                'linear-gradient(135deg, var(--color-primary-6, #165DFF), var(--color-primary-5, #4080FF))',
              color: '#fff',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center'
            }}
          >
            <Sparkles size={14} />
          </div>
          <div>
            <div style={{ fontWeight: 600, fontSize: 13, lineHeight: '18px' }}>AI 助手</div>
            {database && (
              <div style={{ fontSize: 11, color: 'var(--color-text-3)', lineHeight: '16px' }}>
                📎 {database}
              </div>
            )}
          </div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 2 }}>
          {conversations.length > 0 && (
            <button
              onClick={() => setShowConvMenu(!showConvMenu)}
              title="历史对话"
              style={{
                background: 'none',
                border: 'none',
                cursor: 'pointer',
                color: 'var(--color-text-2)',
                display: 'flex',
                alignItems: 'center',
                gap: 2,
                padding: '4px 6px',
                borderRadius: 6,
                fontSize: 12,
                transition: 'background 0.15s'
              }}
            >
              <ChevronDown
                size={14}
                style={{
                  transition: 'transform 0.2s',
                  transform: showConvMenu ? 'rotate(180deg)' : 'none'
                }}
              />
            </button>
          )}
          <button
            onClick={handleNewChat}
            title="新建对话"
            style={{
              background: 'none',
              border: 'none',
              cursor: 'pointer',
              color: 'var(--color-text-2)',
              display: 'flex',
              padding: '4px 6px',
              borderRadius: 6,
              transition: 'background 0.15s'
            }}
          >
            <Plus size={16} />
          </button>
          <button
            onClick={toggleChat}
            title="关闭"
            style={{
              background: 'none',
              border: 'none',
              cursor: 'pointer',
              color: 'var(--color-text-2)',
              display: 'flex',
              padding: '4px 6px',
              borderRadius: 6,
              transition: 'background 0.15s'
            }}
          >
            <X size={16} />
          </button>
        </div>
      </div>

      {/* ---- 对话选择下拉 ---- */}
      {showConvMenu && conversations.length > 0 && (
        <div
          className="animate-slideIn"
          style={{
            position: 'absolute',
            right: 56,
            top: 46,
            width: 220,
            maxHeight: 260,
            overflowY: 'auto',
            background: 'var(--color-bg-2)',
            border: '1px solid var(--color-border-1)',
            borderRadius: 8,
            boxShadow: 'var(--shadow-popup)',
            zIndex: 100,
            padding: 4
          }}
        >
          {conversations
            .slice()
            .reverse()
            .map((conv) => (
              <div
                key={conv.id}
                onClick={() => {
                  setCurrentConversation(conv.id)
                  setShowConvMenu(false)
                }}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '8px 10px',
                  borderRadius: 6,
                  fontSize: 12,
                  cursor: 'pointer',
                  background:
                    conv.id === currentConversationId ? 'var(--color-fill-2)' : 'transparent',
                  color: 'var(--color-text-1)',
                  transition: 'background 0.1s',
                  marginBottom: 2
                }}
                onMouseEnter={(e) => {
                  if (conv.id !== currentConversationId)
                    e.currentTarget.style.background = 'var(--color-fill-1)'
                }}
                onMouseLeave={(e) => {
                  if (conv.id !== currentConversationId)
                    e.currentTarget.style.background = 'transparent'
                }}
              >
                <span
                  style={{
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                    flex: 1
                  }}
                >
                  {conv.title || '新对话'}
                </span>
                <Trash2
                  size={12}
                  style={{ flexShrink: 0, opacity: 0.4, marginLeft: 8 }}
                  onClick={(e) => {
                    e.stopPropagation()
                    deleteConversation(conv.id)
                  }}
                />
              </div>
            ))}
        </div>
      )}

      {/* ---- 消息列表 ---- */}
      <div
        className="agent-messages-scroll"
        style={{
          flex: 1,
          overflowY: 'auto',
          padding: '8px 0'
        }}
      >
        {messages.length === 0 && !isGenerating && (
          <div
            style={{
              textAlign: 'center',
              padding: '32px 20px 20px'
            }}
          >
            {/* 空状态图标 */}
            <div
              style={{
                width: 56,
                height: 56,
                borderRadius: 16,
                background:
                  'linear-gradient(135deg, var(--color-primary-light-1, rgba(22,93,255,0.08)), var(--color-fill-2))',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                margin: '0 auto 16px',
                fontSize: 28
              }}
            >
              💬
            </div>
            <div
              style={{
                fontSize: 15,
                fontWeight: 600,
                color: 'var(--color-text-1)',
                marginBottom: 4
              }}
            >
              你好，我是 AI 数据库助手
            </div>
            <div
              style={{
                fontSize: 12,
                color: 'var(--color-text-3)',
                marginBottom: 20,
                lineHeight: 1.5
              }}
            >
              可以帮你查询数据、优化 SQL、分析数据库健康状态
            </div>

            {/* 快捷提示 */}
            <div
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                gap: 6,
                justifyContent: 'center'
              }}
            >
              {QUICK_PROMPTS.map((p) => (
                <button
                  key={p.text}
                  onClick={() => handleQuickPrompt(p.text)}
                  disabled={!connectionId}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 6,
                    padding: '6px 12px',
                    borderRadius: 8,
                    border: '1px solid var(--color-border-1)',
                    background: 'var(--color-bg-2)',
                    color: 'var(--color-text-2)',
                    fontSize: 12,
                    cursor: connectionId ? 'pointer' : 'not-allowed',
                    opacity: connectionId ? 1 : 0.5,
                    transition: 'all 0.15s'
                  }}
                  onMouseEnter={(e) => {
                    if (connectionId) {
                      e.currentTarget.style.borderColor = 'var(--color-primary-6)'
                      e.currentTarget.style.color = 'var(--color-primary-6)'
                      e.currentTarget.style.background =
                        'var(--color-primary-light-1, rgba(22,93,255,0.05))'
                    }
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.borderColor = 'var(--color-border-1)'
                    e.currentTarget.style.color = 'var(--color-text-2)'
                    e.currentTarget.style.background = 'var(--color-bg-2)'
                  }}
                >
                  <span>{p.icon}</span>
                  {p.text}
                </button>
              ))}
            </div>
          </div>
        )}

        {messages.map((msg: AgentMessage) => (
          <MessageBubble key={msg.id} message={msg} />
        ))}

        {/* 乐观用户消息：发送瞬间即显示，不等后端 */}
        {isGenerating && pendingUserMessage && (
          <MessageBubble key={pendingUserMessage.id} message={pendingUserMessage} />
        )}

        {/* 流式回复气泡：token 到达即填充，不依赖会话里已存在 assistant 消息 */}
        {isGenerating && streamingContent && (
          <MessageBubble
            key="__streaming"
            message={
              {
                id: '__streaming',
                role: 'assistant',
                content: streamingContent,
                timestamp: Date.now(),
                isStreaming: true
              } as AgentMessage
            }
          />
        )}

        {pendingApproval && (
          <ApprovalCard approval={pendingApproval} onApprove={approve} onReject={reject} />
        )}

        {isGenerating && activeTool && (
          <div style={{ padding: '0 14px', marginBottom: 10, display: 'flex' }}>
            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 8,
                padding: '7px 13px',
                borderRadius: 10,
                background: 'var(--color-fill-1, #f7f8fa)',
                border: '1px solid var(--color-border-1, #e5e6eb)',
                fontSize: 12,
                color: 'var(--color-text-2)',
                fontWeight: 500
              }}
            >
              <Loader2
                size={13}
                className="animate-spin"
                style={{ color: 'var(--color-primary-6)' }}
              />
              正在执行 {TOOL_LABELS[activeTool] || activeTool}…
            </div>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* ---- 用量统计 ---- */}
      {lastUsage && !isGenerating && (
        <div
          style={{
            flexShrink: 0,
            padding: '6px 14px',
            borderTop: '1px solid var(--color-border-1, #e5e6eb)',
            background: 'var(--color-fill-1, #f7f8fa)',
            fontSize: 11,
            color: 'var(--color-text-3)',
            display: 'flex',
            alignItems: 'center',
            gap: 6
          }}
        >
          <Zap size={11} style={{ color: 'var(--color-primary-6)' }} />
          {lastUsage.totalTokens.toLocaleString()} tokens · {lastUsage.iterations} 轮迭代
        </div>
      )}

      {/* ---- 输入框 ---- */}
      <ChatInput
        onSend={handleSend}
        onStop={stop}
        isGenerating={isGenerating}
        disabled={!connectionId}
      />
    </div>
  )
}

export default AgentChat

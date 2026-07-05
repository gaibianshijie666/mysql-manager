import React, { useEffect, useRef, useMemo } from 'react'
import { X, MessageSquare, Plus, Trash2 } from 'lucide-react'
import { useAgent } from '../../hooks/use-agent'
import { useUIStore } from '../../stores/ui-store'
import { useWorkspaceStore } from '../../stores/workspace-store'
import type { AgentMessage } from '../../../shared/types'
import MessageBubble from './MessageBubble'
import ApprovalCard from './ApprovalCard'
import ChatInput from './ChatInput'

const AgentChat: React.FC = () => {
  const {
    chatOpen,
    toggleChat,
    conversations,
    currentConversationId,
    setCurrentConversation,
    streamingContent,
    isGenerating,
    pendingApproval,
    sendMessage,
    approve,
    reject,
    stop,
    loadConversations,
    deleteConversation
  } = useAgent()

  const activeConnectionId = useUIStore((s) => s.activeConnectionId)
  const activeTabId = useWorkspaceStore((s) => s.activeTabId)
  const tabs = useWorkspaceStore((s) => s.tabs)
  const messagesEndRef = useRef<HTMLDivElement>(null)

  const currentTab = tabs.find((t) => t.id === activeTabId)
  const connectionId = activeConnectionId || currentTab?.connectionId || ''
  const database = currentTab?.schema || ''

  useEffect(() => {
    if (chatOpen) {
      loadConversations()
    }
  }, [chatOpen])

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [streamingContent, conversations])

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

  const handleNewChat = () => {
    setCurrentConversation(null)
  }

  if (!chatOpen) {
    return (
      <button
        onClick={toggleChat}
        style={{
          position: 'fixed',
          right: 24,
          bottom: 80,
          width: 48,
          height: 48,
          borderRadius: 24,
          border: 'none',
          background: 'var(--color-primary-6, #165DFF)',
          color: '#fff',
          cursor: 'pointer',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          boxShadow: '0 4px 12px rgba(22, 93, 255, 0.4)',
          zIndex: 1000,
          transition: 'transform 0.2s'
        }}
        onMouseEnter={(e) => (e.currentTarget.style.transform = 'scale(1.1)')}
        onMouseLeave={(e) => (e.currentTarget.style.transform = 'scale(1)')}
        title="AI 助手"
      >
        <MessageSquare size={22} />
      </button>
    )
  }

  return (
    <div
      style={{
        width: 380,
        minWidth: 320,
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        borderLeft: '1px solid var(--color-border-1, #e5e6eb)',
        background: 'var(--color-bg-1)',
        overflow: 'hidden'
      }}
    >
      {/* 头部 */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '12px 16px',
          borderBottom: '1px solid var(--color-border-1, #e5e6eb)',
          flexShrink: 0
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <MessageSquare size={18} style={{ color: 'var(--color-primary-6)' }} />
          <span style={{ fontWeight: 600, fontSize: 14 }}>AI 助手</span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
          <button
            onClick={handleNewChat}
            title="新建对话"
            style={{
              background: 'none',
              border: 'none',
              cursor: 'pointer',
              color: 'var(--color-text-2)',
              display: 'flex',
              padding: 4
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
              padding: 4
            }}
          >
            <X size={16} />
          </button>
        </div>
      </div>

      {/* 对话切换 */}
      {conversations.length > 1 && (
        <div
          style={{
            display: 'flex',
            gap: 4,
            padding: '8px 16px',
            overflowX: 'auto',
            borderBottom: '1px solid var(--color-border-1)',
            flexShrink: 0
          }}
        >
          {conversations.slice().reverse().map((conv) => (
            <div
              key={conv.id}
              onClick={() => setCurrentConversation(conv.id)}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 4,
                padding: '4px 10px',
                borderRadius: 6,
                fontSize: 12,
                cursor: 'pointer',
                background:
                  conv.id === currentConversationId
                    ? 'var(--color-primary-6, #165DFF)'
                    : 'var(--color-fill-2)',
                color:
                  conv.id === currentConversationId
                    ? '#fff'
                    : 'var(--color-text-2)',
                whiteSpace: 'nowrap',
                maxWidth: 120,
                overflow: 'hidden',
                textOverflow: 'ellipsis'
              }}
            >
              <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>
                {conv.title || '新对话'}
              </span>
              <Trash2
                size={12}
                onClick={(e) => {
                  e.stopPropagation()
                  deleteConversation(conv.id)
                }}
                style={{ flexShrink: 0, opacity: 0.6 }}
              />
            </div>
          ))}
        </div>
      )}

      {/* 消息列表 */}
      <div
        style={{
          flex: 1,
          overflowY: 'auto',
          padding: '12px 0'
        }}
      >
        {messages.length === 0 && !isGenerating && (
          <div
            style={{
              textAlign: 'center',
              color: 'var(--color-text-3)',
              fontSize: 13,
              padding: '40px 20px'
            }}
          >
            <MessageSquare
              size={32}
              style={{ marginBottom: 12, opacity: 0.3 }}
            />
            <div>👋 你好！我是 AI 数据库助手</div>
            <div style={{ marginTop: 8, fontSize: 12 }}>
              可以问我关于数据库的任何问题
            </div>
          </div>
        )}

        {messages.map((msg: AgentMessage, idx: number) => {
          const isLastAssistant =
            msg.role === 'assistant' &&
            idx === messages.length - 1 &&
            isGenerating &&
            streamingContent

          return (
            <MessageBubble
              key={msg.id}
              message={msg}
              streamingContent={isLastAssistant ? streamingContent : undefined}
            />
          )
        })}

        {pendingApproval && (
          <ApprovalCard
            approval={pendingApproval}
            onApprove={approve}
            onReject={reject}
          />
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* 输入框 */}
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

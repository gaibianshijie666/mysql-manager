import React from 'react'
import { Bot, User, Wrench } from 'lucide-react'
import type { AgentMessage } from '../../../shared/types'

interface MessageBubbleProps {
  message: AgentMessage
  streamingContent?: string
}

/* ---------- 头像组件 ---------- */
const Avatar: React.FC<{ role: string }> = ({ role }) => {
  if (role === 'user') {
    return (
      <div
        style={{
          width: 28,
          height: 28,
          borderRadius: 8,
          background: 'var(--color-fill-3, #c9cdd4)',
          color: '#fff',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          flexShrink: 0
        }}
      >
        <User size={14} />
      </div>
    )
  }
  if (role === 'tool') {
    return (
      <div
        style={{
          width: 28,
          height: 28,
          borderRadius: 8,
          background: 'var(--color-warning-light, #fff7e8)',
          color: 'var(--warning, #ff7d00)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          flexShrink: 0
        }}
      >
        <Wrench size={14} />
      </div>
    )
  }
  return (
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
        justifyContent: 'center',
        flexShrink: 0
      }}
    >
      <Bot size={14} />
    </div>
  )
}

/* ========== 消息气泡 ========== */
const MessageBubble: React.FC<MessageBubbleProps> = ({ message, streamingContent }) => {
  const isUser = message.role === 'user'
  const isTool = message.role === 'tool'
  const content = streamingContent || message.content

  return (
    <div
      style={{
        display: 'flex',
        gap: 8,
        marginBottom: 10,
        padding: '0 14px',
        alignItems: 'flex-start'
      }}
    >
      {/* 非用户头像（左侧） */}
      {!isUser && <Avatar role={message.role} />}

      {/* 气泡内容 */}
      <div
        style={{
          flex: 1,
          display: 'flex',
          flexDirection: isUser ? 'row-reverse' : 'row',
          gap: 8
        }}
      >
        {/* 气泡 */}
        <div
          style={{
            maxWidth: isUser ? '80%' : '90%',
            padding: '9px 13px',
            borderRadius: isUser ? '12px 12px 2px 12px' : '12px 12px 12px 2px',
            background: isUser
              ? 'var(--color-primary-6, #165DFF)'
              : isTool
                ? 'var(--color-fill-1, #f7f8fa)'
                : 'var(--color-bg-2, #ffffff)',
            color: isUser ? '#fff' : 'var(--color-text-1, #1d2129)',
            fontSize: 13,
            lineHeight: 1.6,
            whiteSpace: 'pre-wrap',
            wordBreak: 'break-word',
            border: !isUser ? '1px solid var(--color-border-1, #e5e6eb)' : 'none'
          }}
        >
          {isTool && message.toolName && (
            <div
              style={{
                fontSize: 11,
                color: 'var(--color-text-3)',
                marginBottom: 4,
                fontWeight: 600,
                display: 'flex',
                alignItems: 'center',
                gap: 4
              }}
            >
              🔧 {message.toolName}
            </div>
          )}
          {content}
          {message.isStreaming && <span className="agent-cursor">▊</span>}
        </div>

        {/* 用户头像（右侧） */}
        {isUser && <Avatar role="user" />}
      </div>
    </div>
  )
}

export default MessageBubble

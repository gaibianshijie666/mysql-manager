import React from 'react'
import type { AgentMessage } from '../../../shared/types'

interface MessageBubbleProps {
  message: AgentMessage
  streamingContent?: string
}

const MessageBubble: React.FC<MessageBubbleProps> = ({ message, streamingContent }) => {
  const isUser = message.role === 'user'
  const isTool = message.role === 'tool'
  const content = streamingContent || message.content

  return (
    <div
      style={{
        display: 'flex',
        justifyContent: isUser ? 'flex-end' : 'flex-start',
        marginBottom: 12,
        padding: '0 16px'
      }}
    >
      <div
        style={{
          maxWidth: '85%',
          padding: '10px 14px',
          borderRadius: isUser ? '12px 12px 2px 12px' : '12px 12px 12px 2px',
          background: isUser
            ? 'var(--color-primary-6, #165DFF)'
            : isTool
              ? 'var(--color-fill-2, #f2f3f5)'
              : 'var(--color-bg-2, #ffffff)',
          color: isUser
            ? '#fff'
            : 'var(--color-text-1, #1d2129)',
          fontSize: 13,
          lineHeight: 1.6,
          whiteSpace: 'pre-wrap',
          wordBreak: 'break-word',
          position: 'relative'
        }}
      >
        {isTool && message.toolName && (
          <div
            style={{
              fontSize: 11,
              color: 'var(--color-text-3)',
              marginBottom: 4,
              fontWeight: 600
            }}
          >
            🔧 {message.toolName}
          </div>
        )}
        {content}
        {message.isStreaming && (
          <span className="agent-cursor">▊</span>
        )}
      </div>
    </div>
  )
}

export default MessageBubble

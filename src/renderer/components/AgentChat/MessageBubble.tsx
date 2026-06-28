import React, { useRef, useState } from 'react'
import type { Components } from 'react-markdown'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import rehypeHighlight from 'rehype-highlight'
import { Bot, User, Wrench, Check, Copy } from 'lucide-react'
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

/* ---------- 代码块：语言标签 + 复制按钮 ---------- */
const CodeBlock: React.FC<{ className?: string; children?: React.ReactNode }> = ({
  className,
  children
}) => {
  const preRef = useRef<HTMLPreElement>(null)
  const [copied, setCopied] = useState(false)
  const lang = /language-([\w-]+)/.exec(className || '')?.[1] || ''

  const handleCopy = () => {
    const text = preRef.current?.textContent || ''
    navigator.clipboard?.writeText(text).then(() => {
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    })
  }

  return (
    <div className="agent-codeblock">
      <div className="agent-codeblock-bar">
        <span className="agent-codeblock-lang">{lang || 'text'}</span>
        <button type="button" className="agent-codeblock-copy" onClick={handleCopy}>
          {copied ? (
            <>
              <Check size={12} /> 已复制
            </>
          ) : (
            <>
              <Copy size={12} /> 复制
            </>
          )}
        </button>
      </div>
      <pre ref={preRef} className="agent-codeblock-pre">
        <code className={className}>{children}</code>
      </pre>
    </div>
  )
}

/* ---------- Markdown 组件覆写 ---------- */
const mdComponents: Components = {
  // 外层 <pre> 透传，避免与 CodeBlock 内部 <pre> 嵌套
  pre: ({ children }) => <>{children}</>,
  code: ({ className, children }) => {
    const text = children == null ? '' : String(children)
    const isBlock = /language-/.test(className || '') || text.includes('\n')
    return isBlock ? (
      <CodeBlock className={className}>{children}</CodeBlock>
    ) : (
      <code className="agent-md-inline">{children}</code>
    )
  }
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
          className={isUser ? 'agent-bubble-user' : isTool ? 'agent-bubble-tool' : 'agent-bubble-ai'}
          style={{
            maxWidth: isUser ? '80%' : '92%',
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
            wordBreak: 'break-word',
            border: !isUser ? '1px solid var(--color-border-1, #e5e6eb)' : 'none'
          }}
        >
          {isTool && message.toolName && <div className="agent-tool-tag">🔧 {message.toolName}</div>}

          {isUser ? (
            <div style={{ whiteSpace: 'pre-wrap' }}>{content}</div>
          ) : (
            <div className="agent-md">
              <ReactMarkdown
                remarkPlugins={[remarkGfm]}
                rehypePlugins={[rehypeHighlight]}
                components={mdComponents}
              >
                {content}
              </ReactMarkdown>
            </div>
          )}
          {message.isStreaming && <span className="agent-cursor">▊</span>}
        </div>

        {/* 用户头像（右侧） */}
        {isUser && <Avatar role="user" />}
      </div>
    </div>
  )
}

export default MessageBubble

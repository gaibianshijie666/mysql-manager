import React, { useState, useRef, useCallback } from 'react'
import { Send, Square } from 'lucide-react'

interface ChatInputProps {
  onSend: (message: string) => void
  onStop: () => void
  isGenerating: boolean
  disabled?: boolean
}

const ChatInput: React.FC<ChatInputProps> = ({ onSend, onStop, isGenerating, disabled }) => {
  const [input, setInput] = useState('')
  const textareaRef = useRef<HTMLTextAreaElement>(null)

  const handleSend = useCallback(() => {
    const trimmed = input.trim()
    if (!trimmed || isGenerating || disabled) return
    onSend(trimmed)
    setInput('')
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto'
    }
  }, [input, onSend, isGenerating, disabled])

  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent) => {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault()
        handleSend()
      }
    },
    [handleSend]
  )

  const handleInput = useCallback((e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setInput(e.target.value)
    const el = e.target
    el.style.height = 'auto'
    el.style.height = Math.min(el.scrollHeight, 120) + 'px'
  }, [])

  return (
    <div
      style={{
        padding: '10px 14px',
        borderTop: '1px solid var(--color-border-1, #e5e6eb)',
        background: 'var(--color-bg-2)',
        flexShrink: 0
      }}
    >
      <div
        className="agent-input-wrap"
        style={{
          display: 'flex',
          alignItems: 'flex-end',
          gap: 8,
          background: 'var(--color-bg-1)',
          border: '1px solid var(--color-border-2, #e5e6eb)',
          borderRadius: 10,
          padding: '6px 8px 6px 12px',
          transition: 'border-color 0.2s, box-shadow 0.2s'
        }}
        onFocus={(e) => {
          e.currentTarget.style.borderColor = 'var(--color-primary-6, #165DFF)'
          e.currentTarget.style.boxShadow = '0 0 0 2px rgba(22, 93, 255, 0.1)'
        }}
        onBlur={(e) => {
          e.currentTarget.style.borderColor = 'var(--color-border-2, #e5e6eb)'
          e.currentTarget.style.boxShadow = 'none'
        }}
      >
        <textarea
          ref={textareaRef}
          value={input}
          onChange={handleInput}
          onKeyDown={handleKeyDown}
          placeholder={disabled ? '请先连接数据库...' : '输入消息，Enter 发送'}
          disabled={disabled}
          rows={1}
          style={{
            flex: 1,
            resize: 'none',
            border: 'none',
            background: 'transparent',
            padding: '4px 0',
            fontSize: 13,
            lineHeight: 1.5,
            color: 'var(--color-text-1)',
            outline: 'none',
            fontFamily: 'inherit',
            maxHeight: 120
          }}
        />
        {isGenerating ? (
          <button
            onClick={onStop}
            title="停止生成"
            style={{
              width: 32,
              height: 32,
              borderRadius: 8,
              border: 'none',
              background: 'var(--color-danger-6, #f53f3f)',
              color: '#fff',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
              transition: 'opacity 0.15s'
            }}
          >
            <Square size={14} />
          </button>
        ) : (
          <button
            onClick={handleSend}
            disabled={disabled || !input.trim()}
            title="发送"
            style={{
              width: 32,
              height: 32,
              borderRadius: 8,
              border: 'none',
              background:
                disabled || !input.trim()
                  ? 'var(--color-fill-3, #c9cdd4)'
                  : 'var(--color-primary-6, #165DFF)',
              color: '#fff',
              cursor: disabled || !input.trim() ? 'not-allowed' : 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
              transition: 'all 0.15s',
              opacity: disabled || !input.trim() ? 0.5 : 1
            }}
          >
            <Send size={14} />
          </button>
        )}
      </div>
      {disabled && (
        <div
          style={{
            fontSize: 11,
            color: 'var(--color-text-3)',
            marginTop: 6,
            textAlign: 'center'
          }}
        >
          请先在左侧面板连接数据库
        </div>
      )}
    </div>
  )
}

export default ChatInput

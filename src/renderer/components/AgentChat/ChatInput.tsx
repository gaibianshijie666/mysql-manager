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
        display: 'flex',
        alignItems: 'flex-end',
        gap: 8,
        padding: '12px 16px',
        borderTop: '1px solid var(--color-border-1, #e5e6eb)'
      }}
    >
      <textarea
        ref={textareaRef}
        value={input}
        onChange={handleInput}
        onKeyDown={handleKeyDown}
        placeholder={disabled ? '请先连接数据库...' : '输入消息，Enter 发送，Shift+Enter 换行'}
        disabled={disabled}
        rows={1}
        style={{
          flex: 1,
          resize: 'none',
          border: '1px solid var(--color-border-2, #e5e6eb)',
          borderRadius: 8,
          padding: '8px 12px',
          fontSize: 13,
          lineHeight: 1.5,
          background: 'var(--color-bg-1)',
          color: 'var(--color-text-1)',
          outline: 'none',
          fontFamily: 'inherit',
          maxHeight: 120
        }}
      />
      {isGenerating ? (
        <button
          onClick={onStop}
          style={{
            width: 36,
            height: 36,
            borderRadius: 8,
            border: 'none',
            background: 'var(--color-danger-6, #f53f3f)',
            color: '#fff',
            cursor: 'pointer',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0
          }}
        >
          <Square size={16} />
        </button>
      ) : (
        <button
          onClick={handleSend}
          disabled={disabled || !input.trim()}
          style={{
            width: 36,
            height: 36,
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
            flexShrink: 0
          }}
        >
          <Send size={16} />
        </button>
      )}
    </div>
  )
}

export default ChatInput

import React, { useState, useEffect, useMemo } from 'react'
import { ChevronUp, ChevronDown, MessageSquare, Clock, Terminal, Trash2 } from 'lucide-react'
import { useQueryStore, type QueryHistoryEntry } from '../stores/query-store'
import { useWorkspaceStore } from '../stores/workspace-store'
import { useMessageStore } from '../stores/message-store'

const OutputPanel: React.FC = () => {
  const [collapsed, setCollapsed] = useState(false)
  const [activeTab, setActiveTab] = useState<'messages' | 'history' | 'output'>('messages')

  const { queryHistory, clearHistory } = useQueryStore()
  const { activeTabId } = useWorkspaceStore()
  const messages = useMessageStore((s) => s.messages)
  const clearMessages = useMessageStore((s) => s.clearMessages)

  const displayMessages = useMemo(() => [...messages], [messages])

  const messagesEndRef = React.useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!collapsed && activeTab === 'messages') {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' })
    }
  }, [messages.length, collapsed, activeTab])

  return (
    <div
      style={{
        height: '100%',
        minHeight: 32,
        background: 'var(--bg-secondary)',
        borderTop: '1px solid var(--border-primary)',
        display: 'flex',
        flexDirection: 'column',
        overflow: 'hidden'
      }}
    >
      {/* Panel header — 使用 CSS 类 */}
      <div
        className="panel-header-sm"
        style={{
          borderBottom: collapsed ? 'none' : '1px solid var(--border-primary)',
          gap: 0,
          userSelect: 'none'
        }}
      >
        <button
          className={`output-tab-btn ${activeTab === 'messages' ? 'output-tab-btn-active' : ''}`}
          onClick={() => {
            setActiveTab('messages')
            if (collapsed) setCollapsed(false)
          }}
        >
          <MessageSquare size={13} />
          消息
          {messages.length > 2 && (
            <span
              style={{
                fontSize: 10,
                background: 'var(--accent)',
                color: '#fff',
                borderRadius: 8,
                padding: '0 4px',
                minWidth: 14,
                textAlign: 'center',
                lineHeight: '14px'
              }}
            >
              {messages.length > 99 ? '99+' : messages.length}
            </span>
          )}
        </button>
        <button
          className={`output-tab-btn ${activeTab === 'history' ? 'output-tab-btn-active' : ''}`}
          onClick={() => {
            setActiveTab('history')
            if (collapsed) setCollapsed(false)
          }}
        >
          <Clock size={13} />
          历史
          {queryHistory.length > 0 && (
            <span
              style={{
                fontSize: 10,
                background: 'var(--accent)',
                color: '#fff',
                borderRadius: 8,
                padding: '0 4px',
                minWidth: 14,
                textAlign: 'center',
                lineHeight: '14px'
              }}
            >
              {queryHistory.length > 99 ? '99+' : queryHistory.length}
            </span>
          )}
        </button>
        <button
          className={`output-tab-btn ${activeTab === 'output' ? 'output-tab-btn-active' : ''}`}
          onClick={() => {
            setActiveTab('output')
            if (collapsed) setCollapsed(false)
          }}
        >
          <Terminal size={13} />
          输出
        </button>
        <div className="spacer" />
        {activeTab === 'messages' && messages.length > 2 && (
          <button
            className="act-btn"
            onClick={clearMessages}
            title="清除消息"
            style={{ marginRight: 4 }}
          >
            <Trash2 size={12} />
          </button>
        )}
        {activeTab === 'history' && queryHistory.length > 0 && (
          <button
            className="act-btn"
            onClick={clearHistory}
            title="清除历史"
            style={{ marginRight: 4 }}
          >
            <Trash2 size={12} />
          </button>
        )}
        <button className="act-btn" onClick={() => setCollapsed(!collapsed)}>
          {collapsed ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
        </button>
      </div>

      {/* Panel content */}
      {!collapsed && (
        <div style={{ flex: 1, overflow: 'auto', padding: '4px 12px', fontSize: 12 }}>
          {activeTab === 'messages' && (
            <div>
              {displayMessages.map((msg) => (
                <div
                  key={msg.id}
                  style={{
                    display: 'flex',
                    gap: 8,
                    padding: '2px 0',
                    fontFamily: "'JetBrains Mono', 'Consolas', monospace",
                    fontSize: 12,
                    color:
                      msg.type === 'error'
                        ? 'var(--error)'
                        : msg.type === 'success'
                          ? 'var(--success)'
                          : msg.type === 'warning'
                            ? 'var(--warning)'
                            : 'var(--text-secondary)'
                  }}
                >
                  <span style={{ opacity: 0.6, flexShrink: 0 }}>{msg.time}</span>
                  <span>
                    {msg.type === 'success' && '✅ '}
                    {msg.type === 'error' && '❌ '}
                    {msg.type === 'warning' && '⚠️ '}
                    {msg.type === 'info' && 'ℹ️ '}
                    {msg.type === 'system' && '🔧 '}
                  </span>
                  <span style={{ wordBreak: 'break-all' }}>{msg.text}</span>
                </div>
              ))}
              <div ref={messagesEndRef} />
            </div>
          )}
          {activeTab === 'history' && (
            <div>
              {queryHistory.length === 0 ? (
                <div style={{ color: 'var(--text-tertiary)', padding: '8px 0' }}>暂无查询历史</div>
              ) : (
                queryHistory.map((entry) => <HistoryEntry key={entry.id} entry={entry} />)
              )}
            </div>
          )}
          {activeTab === 'output' && (
            <div style={{ color: 'var(--text-tertiary)', padding: '8px 0' }}>暂无输出</div>
          )}
        </div>
      )}
    </div>
  )
}

const HistoryEntry: React.FC<{ entry: QueryHistoryEntry }> = ({ entry }) => {
  const [expanded, setExpanded] = useState(false)
  const sqlPreview = entry.sql.length > 80 ? entry.sql.substring(0, 80) + '...' : entry.sql
  const timeStr = new Date(entry.timestamp).toLocaleTimeString()

  return (
    <div
      className="hover-item"
      style={{ padding: '4px 0', borderBottom: '1px solid var(--border-secondary)' }}
      onClick={() => setExpanded(!expanded)}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
        <span style={{ fontSize: 10, opacity: 0.6, flexShrink: 0 }}>{timeStr}</span>
        <span style={{ color: entry.isError ? 'var(--error)' : 'var(--success)', fontSize: 10 }}>
          {entry.isError ? '✗' : '✓'}
        </span>
        <span
          style={{
            fontFamily: "'JetBrains Mono', 'Consolas', monospace",
            fontSize: 11,
            color: 'var(--text-primary)',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: expanded ? 'normal' : 'nowrap'
          }}
        >
          {expanded ? entry.sql : sqlPreview}
        </span>
      </div>
      <div style={{ display: 'flex', gap: 12, marginTop: 2 }}>
        <span style={{ fontSize: 10, color: 'var(--text-tertiary)' }}>
          {entry.executionTimeMs}ms
        </span>
        <span style={{ fontSize: 10, color: 'var(--text-tertiary)' }}>{entry.rowCount} 行</span>
        {entry.isError && (
          <span style={{ fontSize: 10, color: 'var(--error)' }}>{entry.errorMessage}</span>
        )}
      </div>
    </div>
  )
}

export default OutputPanel

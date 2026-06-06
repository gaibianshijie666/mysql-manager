import React, { useState, useCallback } from 'react'
import {
  Plus,
  Server,
  Plug,
  Unplug,
  Trash2,
  Edit3,
  FolderOpen,
  ChevronRight,
  ChevronDown,
  Wifi,
  WifiOff,
  Loader2
} from 'lucide-react'
import { useConnectionStore } from '../../stores/connection-store'
import { useUIStore } from '../../stores/ui-store'
import type { ConnectionConfig } from '../../../shared/types'
import { DEFAULT_GROUP } from '../../../shared/constants'
import ConnectionDialog from './ConnectionDialog'

const ConnectionPanel: React.FC = () => {
  const {
    connections,
    connectedIds,
    connectionResults,
    loadConnections,
    connect,
    disconnect,
    removeConnection
  } = useConnectionStore()
  const { activeConnectionId, setActiveConnectionId } = useUIStore()
  const [dialogVisible, setDialogVisible] = useState(false)
  const [editingConfig, setEditingConfig] = useState<ConnectionConfig | undefined>()
  const [connectingId, setConnectingId] = useState<string | null>(null)
  const [expandedGroups, setExpandedGroups] = useState<Set<string>>(new Set([DEFAULT_GROUP]))
  const [hoveredId, setHoveredId] = useState<string | null>(null)

  // 按分组组织连接
  const grouped = connections.reduce<Record<string, ConnectionConfig[]>>((acc, conn) => {
    const group = conn.groupName || DEFAULT_GROUP
    if (!acc[group]) acc[group] = []
    acc[group].push(conn)
    return acc
  }, {})

  const handleConnect = useCallback(
    async (id: string) => {
      setConnectingId(id)
      try {
        const result = await connect(id)
        if (result.success) {
          setActiveConnectionId(id)
        }
      } finally {
        setConnectingId(null)
      }
    },
    [connect, setActiveConnectionId]
  )

  const handleDisconnect = useCallback(
    async (id: string) => {
      await disconnect(id)
      if (activeConnectionId === id) {
        setActiveConnectionId(null)
      }
    },
    [disconnect, activeConnectionId, setActiveConnectionId]
  )

  const handleSelectConnection = useCallback(
    (id: string) => {
      if (connectedIds.has(id)) {
        setActiveConnectionId(id)
      }
    },
    [connectedIds, setActiveConnectionId]
  )

  const handleEdit = useCallback((config: ConnectionConfig) => {
    setEditingConfig(config)
    setDialogVisible(true)
  }, [])

  const handleDelete = useCallback(
    async (id: string, name: string) => {
      if (window.confirm(`确定要删除连接 "${name}" 吗？`)) {
        await removeConnection(id)
        if (activeConnectionId === id) {
          setActiveConnectionId(null)
        }
      }
    },
    [removeConnection, activeConnectionId, setActiveConnectionId]
  )

  const toggleGroup = (group: string) => {
    setExpandedGroups((prev) => {
      const next = new Set(prev)
      if (next.has(group)) {
        next.delete(group)
      } else {
        next.add(group)
      }
      return next
    })
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
      {/* 头部 */}
      <div className="panel-header" style={{ justifyContent: 'space-between' }}>
        <span className="panel-label">连接</span>
        <button
          className="act-btn"
          style={{ color: 'var(--accent)' }}
          onClick={() => {
            setEditingConfig(undefined)
            setDialogVisible(true)
          }}
          title="新建连接"
        >
          <Plus size={15} />
        </button>
      </div>

      {/* 连接列表 */}
      <div style={{ flex: 1, overflow: 'auto', padding: '4px 0' }}>
        {Object.keys(grouped).length === 0 ? (
          <div
            style={{
              padding: '20px 16px',
              textAlign: 'center',
              color: 'var(--text-tertiary)',
              fontSize: 12
            }}
          >
            <Server size={32} style={{ opacity: 0.3, marginBottom: 8 }} />
            <div>暂无连接</div>
            <button
              onClick={() => {
                setEditingConfig(undefined)
                setDialogVisible(true)
              }}
              style={{
                marginTop: 8,
                border: '1px dashed var(--border-primary)',
                background: 'transparent',
                color: 'var(--accent)',
                padding: '6px 16px',
                borderRadius: 6,
                cursor: 'pointer',
                fontSize: 12,
                transition: 'all 0.15s'
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.background = 'var(--accent-light)'
                e.currentTarget.style.borderColor = 'var(--accent)'
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.background = 'transparent'
                e.currentTarget.style.borderColor = 'var(--border-primary)'
              }}
            >
              + 新建连接
            </button>
          </div>
        ) : (
          Object.entries(grouped).map(([group, conns]) => (
            <div key={group}>
              {/* 分组头 */}
              <div
                className="hover-item"
                onClick={() => toggleGroup(group)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 4,
                  padding: '4px 8px',
                  fontSize: 11,
                  fontWeight: 600,
                  color: 'var(--text-tertiary)',
                  userSelect: 'none'
                }}
              >
                {expandedGroups.has(group) ? <ChevronDown size={12} /> : <ChevronRight size={12} />}
                <FolderOpen size={12} />
                <span>{group}</span>
                <span style={{ opacity: 0.5, marginLeft: 4 }}>({conns.length})</span>
              </div>

              {/* 分组内的连接 — 使用 React state 替代 DOM query */}
              {expandedGroups.has(group) &&
                conns.map((conn) => {
                  const isConn = connectedIds.has(conn.id)
                  const isActive = activeConnectionId === conn.id
                  const isConnecting = connectingId === conn.id
                  const isHovered = hoveredId === conn.id

                  return (
                    <div
                      key={conn.id}
                      className="hover-item"
                      onClick={() => handleSelectConnection(conn.id)}
                      onDoubleClick={() => {
                        if (!isConn) handleConnect(conn.id)
                      }}
                      onMouseEnter={() => setHoveredId(conn.id)}
                      onMouseLeave={() => setHoveredId(null)}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 8,
                        padding: '5px 12px 5px 24px',
                        background: isActive ? 'var(--accent-light)' : undefined,
                        borderLeft: isActive ? '2px solid var(--accent)' : '2px solid transparent'
                      }}
                    >
                      {/* 连接状态图标 */}
                      <div style={{ display: 'flex', alignItems: 'center', flexShrink: 0 }}>
                        {isConnecting ? (
                          <Loader2
                            size={14}
                            className="animate-pulse"
                            style={{ color: 'var(--accent)' }}
                          />
                        ) : isConn ? (
                          <Wifi size={14} style={{ color: 'var(--success)' }} />
                        ) : (
                          <WifiOff size={14} style={{ color: 'var(--text-tertiary)' }} />
                        )}
                      </div>

                      {/* 连接信息 */}
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div
                          style={{
                            fontSize: 12,
                            fontWeight: isActive ? 600 : 400,
                            color: isActive ? 'var(--text-primary)' : 'var(--text-secondary)',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            whiteSpace: 'nowrap'
                          }}
                        >
                          {conn.name}
                        </div>
                        <div
                          style={{
                            fontSize: 10,
                            color: 'var(--text-tertiary)',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            whiteSpace: 'nowrap'
                          }}
                        >
                          {conn.host}:{conn.port}
                          {conn.username && `@${conn.username}`}
                        </div>
                      </div>

                      {/* 操作按钮 — CSS + state 控制显隐 */}
                      <div
                        className="conn-actions"
                        style={{ opacity: isHovered || isActive ? 1 : 0 }}
                      >
                        {isConn ? (
                          <ActionButton
                            icon={<Unplug size={12} />}
                            title="断开"
                            onClick={(e) => {
                              e.stopPropagation()
                              handleDisconnect(conn.id)
                            }}
                          />
                        ) : (
                          <ActionButton
                            icon={<Plug size={12} />}
                            title="连接"
                            onClick={(e) => {
                              e.stopPropagation()
                              handleConnect(conn.id)
                            }}
                          />
                        )}
                        <ActionButton
                          icon={<Edit3 size={12} />}
                          title="编辑"
                          onClick={(e) => {
                            e.stopPropagation()
                            handleEdit(conn)
                          }}
                        />
                        <ActionButton
                          icon={<Trash2 size={12} />}
                          title="删除"
                          color="var(--error)"
                          onClick={(e) => {
                            e.stopPropagation()
                            handleDelete(conn.id, conn.name)
                          }}
                        />
                      </div>
                    </div>
                  )
                })}
            </div>
          ))
        )}
      </div>

      {/* 连接对话框 */}
      <ConnectionDialog
        visible={dialogVisible}
        config={editingConfig}
        onClose={() => {
          setDialogVisible(false)
          setEditingConfig(undefined)
        }}
        onSaved={() => {
          setDialogVisible(false)
          setEditingConfig(undefined)
          loadConnections()
        }}
      />
    </div>
  )
}

interface ActionButtonProps {
  icon: React.ReactNode
  title: string
  color?: string
  onClick: (e: React.MouseEvent) => void
}

const ActionButton: React.FC<ActionButtonProps> = ({ icon, title, color, onClick }) => (
  <button
    className="act-btn"
    onClick={onClick}
    title={title}
    style={{ color: color || 'var(--text-tertiary)' }}
  >
    {icon}
  </button>
)

export default ConnectionPanel

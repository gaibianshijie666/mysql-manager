import React, { useEffect, useState } from 'react'
import {
  Plus,
  RefreshCw,
  Settings,
  PanelLeftClose,
  PanelLeft,
  BarChart3,
  Users,
  Database,
  GitBranch,
  Bot
} from 'lucide-react'
import { useUIStore } from '../stores/ui-store'
import { useWorkspaceStore } from '../stores/workspace-store'
import { useConnectionStore } from '../stores/connection-store'
import { useAgentStore } from '../stores/agent-store'

const Toolbar: React.FC = () => {
  const { sidebarCollapsed, toggleSidebar, activeConnectionId } = useUIStore()
  const { openTab } = useWorkspaceStore()
  const { isConnected, connections } = useConnectionStore()
  const { toggleChat } = useAgentStore()
  const [activeSchema, setActiveSchema] = useState<string | undefined>()

  const activeConn = connections.find((c) => c.id === activeConnectionId)
  const connected = activeConnectionId ? isConnected(activeConnectionId) : false

  const handleNewQuery = () => {
    if (activeConnectionId && connected) {
      openTab('sql-editor', `查询 ${new Date().toLocaleTimeString()}`, 'terminal', {
        connectionId: activeConnectionId,
        schema: activeSchema || activeConn?.defaultSchema
      })
    }
  }

  const handleOpenMonitor = () => {
    if (activeConnectionId && connected) {
      openTab('monitor', '性能监控', 'bar-chart', {
        connectionId: activeConnectionId
      })
    }
  }

  const handleOpenUsers = () => {
    if (activeConnectionId && connected) {
      openTab('user-manager', '用户管理', 'users', {
        connectionId: activeConnectionId
      })
    }
  }

  const handleOpenErDiagram = () => {
    if (activeConnectionId && connected && activeSchema) {
      openTab('er-diagram', `ER 图: ${activeSchema}`, 'git-branch', {
        connectionId: activeConnectionId,
        schema: activeSchema
      })
    }
  }

  // Update schema when connection changes
  useEffect(() => {
    if (activeConn?.defaultSchema) {
      setActiveSchema(activeConn.defaultSchema)
    } else {
      setActiveSchema(undefined)
    }
  }, [activeConnectionId, activeConn?.defaultSchema])

  return (
    <div
      style={{
        height: 40,
        background: 'var(--bg-toolbar)',
        borderBottom: '1px solid var(--border-primary)',
        display: 'flex',
        alignItems: 'center',
        padding: '0 8px',
        gap: 4
      }}
    >
      {/* Sidebar toggle */}
      <button
        className="tb-btn"
        title={sidebarCollapsed ? '展开侧边栏' : '收起侧边栏'}
        onClick={toggleSidebar}
      >
        {sidebarCollapsed ? <PanelLeft size={16} /> : <PanelLeftClose size={16} />}
      </button>

      <div className="divider-v" />

      {/* New Query */}
      <button
        className={`tb-btn ${connected ? 'tb-btn-accent' : ''}`}
        title="新建 SQL 查询 (Ctrl+N)"
        onClick={handleNewQuery}
        disabled={!connected}
      >
        <Plus size={16} />
        新建查询
      </button>

      {/* Refresh */}
      <button className="tb-btn" title="刷新" onClick={() => window.location.reload()}>
        <RefreshCw size={16} />
      </button>

      <div className="divider-v" />

      {/* Feature buttons - only show when connected */}
      {connected && (
        <>
          <button className="tb-btn" title="性能监控" onClick={handleOpenMonitor}>
            <BarChart3 size={15} />
            监控
          </button>
          <button className="tb-btn" title="用户权限管理" onClick={handleOpenUsers}>
            <Users size={15} />
            用户
          </button>
          <button
            className="tb-btn"
            title="ER 关系图"
            onClick={handleOpenErDiagram}
            disabled={!activeSchema}
          >
            <GitBranch size={15} />
            ER 图
          </button>
        </>
      )}

      <div className="spacer" />

      {/* Schema indicator */}
      {connected && activeSchema && (
        <div className="status-badge">
          <Database size={11} />
          {activeSchema}
        </div>
      )}

      <div className="divider-v" />

      {/* Agent */}
      <button
        className="tb-btn"
        title="AI 助手"
        onClick={toggleChat}
      >
        <Bot size={15} />
        AI 助手
      </button>

      {/* Settings */}
      <button
        className="tb-btn"
        title="设置"
        onClick={() => {
          openTab('agent-center', 'Agent 设置', 'bot', {})
        }}
      >
        <Settings size={16} />
      </button>
    </div>
  )
}

export default Toolbar

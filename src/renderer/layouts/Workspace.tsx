import React, { useRef, useState, useEffect, useCallback } from 'react'
import { Allotment } from 'allotment'
import 'allotment/dist/style.css'
import {
  X,
  Terminal,
  Table2,
  BarChart3,
  GitBranch,
  Users,
  Download,
  Upload,
  Wrench,
  Bot,
  Server,
  Play,
  Keyboard,
  ChevronLeft,
  ChevronRight
} from 'lucide-react'
import { useWorkspaceStore } from '../stores/workspace-store'
import { useQueryStore } from '../stores/query-store'
import type { TabType, Tab } from '../../shared/types'
import SqlEditor from '../components/SqlEditor/SqlEditor'
import ResultPanel from '../components/ResultPanel/ResultPanel'
import DataBrowser from '../components/DataBrowser/DataBrowser'
import TableDesigner from '../components/TableDesigner/TableDesigner'
import Dashboard from '../components/Monitor/Dashboard'
import ErDiagramView from '../components/ErDiagram/ErDiagramView'
import UserManager from '../components/UserManager/UserManager'
import AgentCenter from '../components/AgentCenter/AgentCenter'

const TAB_ICONS: Record<TabType, React.ReactNode> = {
  'sql-editor': <Terminal size={14} />,
  'data-browser': <Table2 size={14} />,
  'table-designer': <Wrench size={14} />,
  monitor: <BarChart3 size={14} />,
  'er-diagram': <GitBranch size={14} />,
  'user-manager': <Users size={14} />,
  'backup-restore': <Download size={14} />,
  'import-export': <Upload size={14} />,
  'agent-center': <Bot size={14} />
}

const Workspace: React.FC = () => {
  const { tabs, activeTabId, setActiveTab, closeTab } = useWorkspaceStore()
  const tabBarRef = useRef<HTMLDivElement>(null)
  const [canScrollLeft, setCanScrollLeft] = useState(false)
  const [canScrollRight, setCanScrollRight] = useState(false)

  const updateScrollState = useCallback(() => {
    const el = tabBarRef.current
    if (!el) return
    setCanScrollLeft(el.scrollLeft > 0)
    setCanScrollRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 1)
  }, [])

  useEffect(() => {
    updateScrollState()
    const el = tabBarRef.current
    if (el) {
      el.addEventListener('scroll', updateScrollState)
      window.addEventListener('resize', updateScrollState)
      return () => {
        el.removeEventListener('scroll', updateScrollState)
        window.removeEventListener('resize', updateScrollState)
      }
    }
  }, [tabs.length, updateScrollState])

  // 活跃标签切换时自动滚动到可见区域
  useEffect(() => {
    const el = tabBarRef.current
    if (!el) return
    const activeTab = el.querySelector('.tab-item-active')
    if (activeTab) {
      activeTab.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'nearest' })
    }
  }, [activeTabId])

  const scrollTabs = (direction: 'left' | 'right') => {
    const el = tabBarRef.current
    if (!el) return
    const amount = el.clientWidth * 0.6
    el.scrollBy({ left: direction === 'left' ? -amount : amount, behavior: 'smooth' })
  }

  if (tabs.length === 0) {
    return <WelcomeScreen />
  }

  return (
    <div
      style={{
        flex: 1,
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        overflow: 'hidden'
      }}
    >
      {/* Tab bar — 带滚动按钮 */}
      <div
        style={{
          display: 'flex',
          background: 'var(--tab-bg)',
          borderBottom: '1px solid var(--border-primary)',
          minHeight: 36,
          flexShrink: 0,
          position: 'relative'
        }}
      >
        {/* 左滚动按钮 */}
        {canScrollLeft && (
          <button className="tab-scroll-btn" onClick={() => scrollTabs('left')}>
            <ChevronLeft size={14} />
          </button>
        )}

        {/* 标签列表 */}
        <div
          ref={tabBarRef}
          style={{
            display: 'flex',
            overflowX: 'auto',
            overflowY: 'hidden',
            flex: 1,
            scrollbarWidth: 'none'
          }}
        >
          <style>{`.tab-scroll-container::-webkit-scrollbar { display: none; }`}</style>
          {tabs.map((tab) => (
            <div
              key={tab.id}
              className={`tab-item ${tab.id === activeTabId ? 'tab-item-active' : ''}`}
              onClick={() => setActiveTab(tab.id)}
            >
              <span style={{ display: 'flex', alignItems: 'center', opacity: 0.7 }}>
                {TAB_ICONS[tab.type]}
              </span>
              <span>{tab.title}</span>
              <button
                className="tab-close"
                onClick={(e) => {
                  e.stopPropagation()
                  closeTab(tab.id)
                }}
              >
                <X size={12} />
              </button>
            </div>
          ))}
        </div>

        {/* 右滚动按钮 */}
        {canScrollRight && (
          <button className="tab-scroll-btn" onClick={() => scrollTabs('right')}>
            <ChevronRight size={14} />
          </button>
        )}
      </div>

      {/* Tab content */}
      <div
        style={{
          flex: 1,
          overflow: 'hidden',
          background: 'var(--bg-primary)',
          display: 'flex',
          flexDirection: 'column'
        }}
      >
        {tabs.map((tab) => (
          <div
            key={tab.id}
            style={{
              display: tab.id === activeTabId ? 'flex' : 'none',
              flexDirection: 'column',
              height: '100%',
              overflow: 'hidden'
            }}
          >
            <TabContent tab={tab} />
          </div>
        ))}
      </div>
    </div>
  )
}

/**
 * 欢迎屏幕 — 优化后的空状态
 */
const WelcomeScreen: React.FC = () => (
  <div className="empty-state">
    <div className="empty-state-inner animate-slideUp">
      <div className="animate-float" style={{ marginBottom: 4 }}>
        <div
          style={{
            fontSize: 64,
            lineHeight: 1,
            filter: 'drop-shadow(0 2px 8px rgba(22, 93, 255, 0.15))'
          }}
        >
          🐬
        </div>
      </div>
      <div className="empty-state-title">欢迎使用 MySQL Manager</div>
      <div className="empty-state-desc">
        轻量、高效的 MySQL 数据库管理工具。
        <br />
        连接到数据库即可开始工作。
      </div>
      <div className="empty-state-hints">
        <div className="empty-state-hint">
          <Server size={14} style={{ opacity: 0.6 }} />
          在左侧面板创建或选择连接
        </div>
        <div className="empty-state-hint">
          <Play size={14} style={{ opacity: 0.6 }} />
          双击连接名称快速连接
        </div>
        <div className="empty-state-hint">
          <Keyboard size={14} style={{ opacity: 0.6 }} />
          <kbd>Ctrl+N</kbd> 新建查询 &nbsp; <kbd>Ctrl+Enter</kbd> 执行
        </div>
      </div>
    </div>
  </div>
)

// Tab content router
const TabContent: React.FC<{ tab: Tab }> = ({ tab }) => {
  if (tab.type === 'sql-editor') {
    return <SqlEditorTab tab={tab} />
  }

  if (tab.type === 'data-browser') {
    if (!tab.connectionId || !tab.schema || !tab.table) {
      return <Placeholder text="缺少连接信息" />
    }
    return (
      <DataBrowser
        tabId={tab.id}
        connectionId={tab.connectionId}
        schema={tab.schema}
        table={tab.table}
      />
    )
  }

  if (tab.type === 'table-designer') {
    if (!tab.connectionId || !tab.schema) {
      return <Placeholder text="缺少连接信息" />
    }
    return (
      <TableDesigner
        tabId={tab.id}
        connectionId={tab.connectionId}
        schema={tab.schema}
        table={tab.table}
      />
    )
  }

  if (tab.type === 'monitor') {
    if (!tab.connectionId) {
      return <Placeholder text="缺少连接信息" />
    }
    return <Dashboard tabId={tab.id} connectionId={tab.connectionId} />
  }

  if (tab.type === 'er-diagram') {
    if (!tab.connectionId || !tab.schema) {
      return <Placeholder text="缺少连接信息" />
    }
    return <ErDiagramView tabId={tab.id} connectionId={tab.connectionId} schema={tab.schema} />
  }

  if (tab.type === 'user-manager') {
    if (!tab.connectionId) {
      return <Placeholder text="缺少连接信息" />
    }
    return <UserManager connectionId={tab.connectionId} />
  }

  if (tab.type === 'agent-center') {
    return <AgentCenter />
  }

  return <Placeholder text={`${tab.title} — 功能开发中`} />
}

// SQL Editor + Result split layout using allotment
const SqlEditorTab: React.FC<{ tab: Tab }> = ({ tab }) => {
  const { getQueryResult, getExplainResult, isExplainingQuery } = useQueryStore()
  const result = getQueryResult(tab.id)
  const explainResult = getExplainResult(tab.id)
  const isExplaining = isExplainingQuery(tab.id)
  const hasPanel = result !== undefined || explainResult !== undefined || isExplaining

  if (!tab.connectionId) {
    return <Placeholder text="缺少连接信息" />
  }

  if (!hasPanel) {
    return <SqlEditor tabId={tab.id} connectionId={tab.connectionId} schema={tab.schema} />
  }

  return (
    <Allotment vertical defaultSizes={[1, 220]}>
      <Allotment.Pane minSize={100}>
        <SqlEditor tabId={tab.id} connectionId={tab.connectionId} schema={tab.schema} />
      </Allotment.Pane>
      <Allotment.Pane preferredSize={220} minSize={60} maxSize={600}>
        <ResultPanel tabId={tab.id} />
      </Allotment.Pane>
    </Allotment>
  )
}

// Placeholder component for unimplemented features
const Placeholder: React.FC<{ text: string }> = ({ text }) => (
  <div className="empty-state">
    <span style={{ fontSize: 13, opacity: 0.6 }}>{text}</span>
  </div>
)

export default Workspace

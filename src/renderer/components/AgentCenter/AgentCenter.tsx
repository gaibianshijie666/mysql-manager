import React, { useState } from 'react'
import {
  LayoutDashboard,
  ClipboardCheck,
  BarChart3,
  Settings,
  Bot
} from 'lucide-react'
import OverviewPanel from './OverviewPanel'
import InspectionPanel from './InspectionPanel'
import InsightPanel from './InsightPanel'
import AgentSettingsPanel from './AgentSettings'

type TabKey = 'overview' | 'inspection' | 'insight' | 'settings'

const navItems: { key: TabKey; label: string; icon: React.ReactNode }[] = [
  { key: 'overview', label: '总览', icon: <LayoutDashboard size={16} /> },
  { key: 'inspection', label: '巡检', icon: <ClipboardCheck size={16} /> },
  { key: 'insight', label: '洞察', icon: <BarChart3 size={16} /> },
  { key: 'settings', label: '设置', icon: <Settings size={16} /> }
]

const AgentCenter: React.FC = () => {
  const [activeKey, setActiveKey] = useState<TabKey>('overview')

  const renderContent = () => {
    switch (activeKey) {
      case 'overview':
        return <OverviewPanel />
      case 'inspection':
        return <InspectionPanel />
      case 'insight':
        return <InsightPanel />
      case 'settings':
        return <AgentSettingsPanel />
      default:
        return <OverviewPanel />
    }
  }

  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        background: 'var(--color-bg-1)'
      }}
    >
      {/* 侧边导航 */}
      <div
        style={{
          width: 200,
          minWidth: 200,
          borderRight: '1px solid var(--color-border-1)',
          display: 'flex',
          flexDirection: 'column',
          background: 'var(--color-bg-2)'
        }}
      >
        <div
          style={{
            padding: '16px 20px',
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            borderBottom: '1px solid var(--color-border-1)'
          }}
        >
          <Bot size={20} style={{ color: 'var(--color-primary-6)' }} />
          <span style={{ fontWeight: 600, fontSize: 15 }}>DB Agent</span>
        </div>

        <div style={{ padding: '8px 0', flex: 1 }}>
          {navItems.map((item) => (
            <div
              key={item.key}
              onClick={() => setActiveKey(item.key)}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 10,
                padding: '10px 20px',
                cursor: 'pointer',
                fontSize: 13,
                color:
                  activeKey === item.key
                    ? 'var(--color-primary-6, #165DFF)'
                    : 'var(--color-text-2)',
                background:
                  activeKey === item.key
                    ? 'var(--color-primary-light-1, rgba(22,93,255,0.08))'
                    : 'transparent',
                borderRight:
                  activeKey === item.key
                    ? '2px solid var(--color-primary-6)'
                    : '2px solid transparent',
                fontWeight: activeKey === item.key ? 600 : 400
              }}
            >
              {item.icon}
              {item.label}
            </div>
          ))}
        </div>
      </div>

      {/* 内容区 */}
      <div style={{ flex: 1, overflow: 'auto' }}>{renderContent()}</div>
    </div>
  )
}

export default AgentCenter

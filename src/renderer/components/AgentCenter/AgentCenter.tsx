import React, { useState } from 'react'
import { LayoutDashboard, ClipboardCheck, BarChart3, Settings, Bot } from 'lucide-react'
import OverviewPanel from './OverviewPanel'
import InspectionPanel from './InspectionPanel'
import InsightPanel from './InsightPanel'
import AgentSettingsPanel from './AgentSettings'

type TabKey = 'overview' | 'inspection' | 'insight' | 'settings'

const navItems: { key: TabKey; label: string; icon: React.ReactNode; group: string }[] = [
  { key: 'overview', label: '总览', icon: <LayoutDashboard size={16} />, group: '功能' },
  { key: 'inspection', label: '巡检', icon: <ClipboardCheck size={16} />, group: '功能' },
  { key: 'insight', label: '洞察', icon: <BarChart3 size={16} />, group: '功能' },
  { key: 'settings', label: '设置', icon: <Settings size={16} />, group: '配置' }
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

  const groups = ['功能', '配置'] as const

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
        className="agent-center-sidebar"
        style={{
          width: 200,
          minWidth: 200,
          borderRight: '1px solid var(--color-border-1)',
          display: 'flex',
          flexDirection: 'column',
          background: 'var(--color-bg-2)'
        }}
      >
        {/* Logo 区 */}
        <div
          style={{
            padding: '18px 16px',
            display: 'flex',
            alignItems: 'center',
            gap: 12,
            borderBottom: '1px solid var(--color-border-1)'
          }}
        >
          <div
            style={{
              width: 36,
              height: 36,
              borderRadius: 10,
              background:
                'linear-gradient(135deg, var(--color-primary-6, #165DFF), var(--color-primary-5, #4080FF))',
              color: '#fff',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              boxShadow: '0 2px 8px rgba(22,93,255,0.3)'
            }}
          >
            <Bot size={19} />
          </div>
          <div>
            <div style={{ fontWeight: 700, fontSize: 15, color: 'var(--color-text-1)' }}>
              DB Agent
            </div>
            <div style={{ fontSize: 11, color: 'var(--color-text-3)', marginTop: 2 }}>
              智能数据库助手
            </div>
          </div>
        </div>

        {/* 导航列表 */}
        <div style={{ padding: '12px 10px', flex: 1 }}>
          {groups.map((groupName) => (
            <div key={groupName}>
              <div
                className="agent-nav-group-label"
                style={{
                  fontSize: 11,
                  fontWeight: 600,
                  color: 'var(--color-text-3)',
                  textTransform: 'uppercase',
                  letterSpacing: 0.8,
                  padding: groupName === '配置' ? '20px 14px 8px' : '8px 14px 8px'
                }}
              >
                {groupName}
              </div>
              {navItems
                .filter((item) => item.group === groupName)
                .map((item) => {
                  const isActive = activeKey === item.key
                  return (
                    <div
                      key={item.key}
                      onClick={() => setActiveKey(item.key)}
                      className={
                        isActive ? 'agent-nav-item agent-nav-item-active' : 'agent-nav-item'
                      }
                    >
                      <span style={{ display: 'flex', alignItems: 'center' }}>{item.icon}</span>
                      <span>{item.label}</span>
                    </div>
                  )
                })}
            </div>
          ))}
        </div>

        {/* 底部版本信息 */}
        <div
          style={{
            padding: '12px 16px',
            borderTop: '1px solid var(--color-border-1)',
            fontSize: 11,
            color: 'var(--color-text-3)'
          }}
        >
          v1.0.0 · DeepSeek
        </div>
      </div>

      {/* 内容区 */}
      <div className="agent-center-content" style={{ flex: 1, overflow: 'auto' }}>
        {renderContent()}
      </div>
    </div>
  )
}

export default AgentCenter

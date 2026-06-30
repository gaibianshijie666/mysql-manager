import React, { useMemo, useState } from 'react'
import { Activity, RefreshCw } from 'lucide-react'
import { useMonitorData } from './hooks/useMonitorData'
import { OverviewTab } from './tabs/OverviewTab'
import { ProcessTab } from './tabs/ProcessTab'
import { SlowQueryTab } from './tabs/SlowQueryTab'
import { InnodbTab } from './tabs/InnodbTab'

interface DashboardProps { tabId: string; connectionId: string }

const REFRESH_INTERVALS = [
  { label: '5秒', value: 5000 },
  { label: '10秒', value: 10000 },
  { label: '30秒', value: 30000 },
  { label: '手动', value: 0 }
]
type TabKey = 'overview' | 'slow' | 'process' | 'innodb'
const TABS: { key: TabKey; label: string }[] = [
  { key: 'overview', label: '总览' },
  { key: 'process', label: '进程' },
  { key: 'slow', label: '慢查询' },
  { key: 'innodb', label: 'InnoDB' }
]

const Dashboard: React.FC<DashboardProps> = ({ connectionId }) => {
  const data = useMonitorData(connectionId)
  const [tab, setTab] = useState<TabKey>('overview')

  const isDark = useMemo(() => {
    if (typeof document === 'undefined') return true
    const bg = getComputedStyle(document.documentElement).getPropertyValue('--bg-primary').trim()
    return !!(bg && bg !== '#FFFFFF' && bg !== '#ffffff')
  }, [])

  const btn: React.CSSProperties = { height: 24, padding: '0 8px', border: '1px solid var(--border-primary)', borderRadius: 4, background: 'transparent', color: 'var(--text-secondary)', cursor: 'pointer', fontSize: 11, display: 'flex', alignItems: 'center', gap: 3 }
  const sel: React.CSSProperties = { height: 24, padding: '0 4px', border: '1px solid var(--border-primary)', borderRadius: 4, background: 'var(--bg-input)', color: 'var(--text-primary)', fontSize: 11, outline: 'none' }
  const tabBtn = (active: boolean): React.CSSProperties => ({
    padding: '4px 12px', fontSize: 12, fontWeight: active ? 600 : 400, border: 'none', cursor: 'pointer',
    color: active ? 'var(--accent)' : 'var(--text-secondary)', background: 'transparent',
    borderBottom: active ? '2px solid var(--accent)' : '2px solid transparent'
  })

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%', overflow: 'hidden' }}>
      {/* 工具栏 */}
      <div style={{ height: 36, display: 'flex', alignItems: 'center', padding: '0 10px', gap: 6, background: 'var(--bg-secondary)', borderBottom: '1px solid var(--border-primary)', flexShrink: 0 }}>
        <Activity size={14} style={{ color: 'var(--accent)' }} />
        <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-primary)' }}>性能监控</span>
        <div style={{ flex: 1 }} />
        <select value={data.interval} onChange={e => data.setIntervalMs(Number(e.target.value))} style={sel}>
          {REFRESH_INTERVALS.map(i => <option key={i.value} value={i.value}>{i.label}</option>)}
        </select>
        <button onClick={() => data.setPaused(!data.paused)} style={btn}>{data.paused ? '▶ 继续' : '⏸ 暂停'}</button>
        <button onClick={() => data.refresh()} disabled={data.loading} style={btn}>
          <RefreshCw size={13} className={data.loading ? 'animate-spin' : ''} /> 刷新
        </button>
      </div>
      {/* Tab 切换 */}
      <div style={{ display: 'flex', gap: 4, padding: '0 10px', background: 'var(--bg-secondary)', borderBottom: '1px solid var(--border-primary)' }}>
        {TABS.map(t => <button key={t.key} style={tabBtn(tab === t.key)} onClick={() => setTab(t.key)}>{t.label}</button>)}
      </div>
      {/* 内容 */}
      <div style={{ flex: 1, overflow: 'hidden', background: 'var(--bg-primary)' }}>
        {tab === 'overview' && <OverviewTab data={data} isDark={isDark} />}
        {tab === 'process' && <ProcessTab data={data} connectionId={connectionId} onKilled={() => {}} />}
        {tab === 'slow' && <SlowQueryTab data={data} connectionId={connectionId} />}
        {tab === 'innodb' && <InnodbTab data={data} />}
      </div>
    </div>
  )
}

export default Dashboard

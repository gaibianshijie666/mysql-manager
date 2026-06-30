import React from 'react'
import { Cpu, Zap, AlertTriangle, Clock, ArrowDown, ArrowUp, Activity } from 'lucide-react'
import type { MonitorData } from '../hooks/useMonitorData'
import { KpiCard } from '../components/KpiCard'
import { Gauge } from '../components/Gauge'
import { RateChart } from '../components/RateChart'
import { HealthTips } from '../components/HealthTips'
import { level } from '../thresholds'

const cardStyle: React.CSSProperties = { background: 'var(--bg-secondary)', borderRadius: 8, border: '1px solid var(--border-primary)', overflow: 'hidden' }
const titleStyle: React.CSSProperties = { padding: '8px 12px', borderBottom: '1px solid var(--border-primary)', fontSize: 12, fontWeight: 600 }

function formatUptime(s: number): string {
  const d = Math.floor(s / 86400), h = Math.floor((s % 86400) / 3600), m = Math.floor((s % 3600) / 60)
  if (d > 0) return `${d}d ${h}h ${m}m`
  if (h > 0) return `${h}h ${m}m`
  return `${m}m`
}
function formatBytes(b: number): string {
  if (!b) return '0 B'
  const k = 1024, i = Math.floor(Math.log(b) / Math.log(k))
  return parseFloat((b / Math.pow(k, i)).toFixed(1)) + ' ' + ['B', 'KB', 'MB', 'GB'][i]
}

export const OverviewTab: React.FC<{ data: MonitorData; isDark: boolean }> = ({ data, isDark }) => {
  const { status, realtime, rateHistory, innodb, slowQueries } = data
  const connPct = status && status.maxConnections > 0 ? (status.connections / status.maxConnections) * 100 : 0
  const hitRate = innodb?.bufferPoolHitRate ?? 100

  return (
    <div style={{ padding: 12, overflow: 'auto', height: '100%' }}>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5,1fr)', gap: 10, marginBottom: 14 }}>
        <KpiCard icon={<Cpu size={16} />} label="连接" value={status ? `${status.connections}/${status.maxConnections}` : '—'} level={level('connection', connPct)} />
        <KpiCard icon={<Zap size={16} />} label="实时 QPS" value={realtime.qps.toLocaleString()} accent="var(--success)" />
        <KpiCard icon={<Activity size={16} />} label="实时 TPS" value={realtime.tps.toLocaleString()} accent="var(--success)" />
        <KpiCard icon={<AlertTriangle size={16} />} label="慢查询" value={status ? status.slowQueries.toLocaleString() : '—'} accent={status && status.slowQueries > 0 ? 'var(--warning)' : 'var(--text-secondary)'} />
        <KpiCard icon={<Clock size={16} />} label="运行时间" value={status ? formatUptime(status.uptime) : '—'} accent="var(--text-secondary)" />
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1.7fr 1fr', gap: 10, marginBottom: 14 }}>
        <div style={{ ...cardStyle }}>
          <div style={titleStyle}>QPS / TPS 实时趋势</div>
          <div style={{ height: 200, padding: '4px 0' }}><RateChart history={rateHistory} isDark={isDark} /></div>
        </div>
        <div style={{ ...cardStyle, display: 'flex', flexDirection: 'column' }}>
          <div style={titleStyle}>资源使用</div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', flex: 1 }}>
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', borderRight: '1px solid var(--border-primary)' }}>
              <Gauge value={status?.connections ?? 0} max={status?.maxConnections ?? 1} level={level('connection', connPct)} label="连接使用率" />
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
              <Gauge value={hitRate} max={100} level={level('bufferPoolHitRate', hitRate)} label="缓冲池命中" />
            </div>
          </div>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
        <div style={{ ...cardStyle }}>
          <div style={titleStyle}>流量 · 线程</div>
          <div style={{ padding: '8px 12px', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '5px 10px', fontFamily: "'JetBrains Mono', monospace", fontSize: 11 }}>
            <span style={{ color: 'var(--text-tertiary)' }}><ArrowDown size={11} style={{ verticalAlign: 'middle' }} /> 接收</span><span>{status ? formatBytes(status.bytesReceived) : '—'}</span>
            <span style={{ color: 'var(--text-tertiary)' }}><ArrowUp size={11} style={{ verticalAlign: 'middle' }} /> 发送</span><span>{status ? formatBytes(status.bytesSent) : '—'}</span>
            <span style={{ color: 'var(--text-tertiary)' }}>活动线程</span><span>{status ? `${status.threadsRunning}/${status.threadsConnected}` : '—'}</span>
            <span style={{ color: 'var(--text-tertiary)' }}>缓冲池读</span><span>{status ? status.bufferPoolReads.toLocaleString() : '—'}</span>
          </div>
        </div>
        <div style={{ ...cardStyle }}>
          <div style={titleStyle}>健康提示</div>
          <div style={{ padding: '8px 12px' }}><HealthTips status={status} innodb={innodb} slowQueryCount={slowQueries.length} /></div>
        </div>
      </div>
    </div>
  )
}

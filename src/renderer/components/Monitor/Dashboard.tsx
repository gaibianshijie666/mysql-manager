import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react'
import ReactEChartsCore from 'echarts-for-react/lib/core'
import * as echarts from 'echarts/core'
import { LineChart } from 'echarts/charts'
import {
  GridComponent,
  TooltipComponent,
  LegendComponent,
  DataZoomComponent,
} from 'echarts/components'
import { CanvasRenderer } from 'echarts/renderers'
import {
  Activity, Cpu, Clock, AlertTriangle, RefreshCw, X,
  ChevronDown, ChevronUp, Zap, Database, HardDrive
} from 'lucide-react'
import type { ServerStatus, ProcessInfo, SlowQueryInfo, InnodbStatus } from '../../../shared/types'

// Register ECharts components
echarts.use([
  LineChart,
  GridComponent,
  TooltipComponent,
  LegendComponent,
  DataZoomComponent,
  CanvasRenderer,
])

interface DashboardProps {
  tabId: string
  connectionId: string
}

const REFRESH_INTERVALS = [
  { label: '5秒', value: 5000 },
  { label: '10秒', value: 10000 },
  { label: '30秒', value: 30000 },
  { label: '手动', value: 0 }
]

const Dashboard: React.FC<DashboardProps> = ({ tabId, connectionId }) => {
  const api = (window as any).api
  const [status, setStatus] = useState<ServerStatus | null>(null)
  const [processList, setProcessList] = useState<ProcessInfo[]>([])
  const [slowQueries, setSlowQueries] = useState<SlowQueryInfo[]>([])
  const [innodbStatus, setInnodbStatus] = useState<InnodbStatus | null>(null)
  const [qpsHistory, setQpsHistory] = useState<{ time: number; qps: number; tps: number }[]>([])
  const [loading, setLoading] = useState(false)
  const [interval, setInterval_] = useState(5000)
  const [paused, setPaused] = useState(false)
  const [showSlowQueries, setShowSlowQueries] = useState(false)
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null)

  const refresh = useCallback(async () => {
    if (!api || loading) return
    setLoading(true)
    try {
      const [s, procs, slow, innodb] = await Promise.all([
        api.monitor.getStatus(connectionId),
        api.monitor.getProcessList(connectionId),
        api.monitor.getSlowQueries(connectionId),
        api.monitor.getInnodbStatus(connectionId)
      ])
      setStatus(s)
      setProcessList(procs || [])
      setSlowQueries(slow || [])
      setInnodbStatus(innodb)

      setQpsHistory(prev => {
        const next = [...prev, { time: Date.now(), qps: s.qps, tps: s.tps }]
        return next.slice(-30)
      })
    } catch (err) {
      console.error('Monitor refresh failed:', err)
    } finally {
      setLoading(false)
    }
  }, [api, connectionId])

  // Auto-refresh
  useEffect(() => {
    refresh()
    if (timerRef.current) clearInterval(timerRef.current)
    if (interval > 0 && !paused) {
      timerRef.current = setInterval(refresh, interval)
    }
    return () => { if (timerRef.current) clearInterval(timerRef.current) }
  }, [interval, paused, refresh])

  const handleKillProcess = useCallback(async (processId: number) => {
    if (!api) return
    if (!confirm(`确定要终止进程 ${processId} 吗？`)) return
    try {
      await api.monitor.killProcess(connectionId, processId)
      refresh()
    } catch (err: any) {
      alert('终止失败: ' + err.message)
    }
  }, [api, connectionId, refresh])

  // Detect dark/light theme from CSS variable
  const isDark = useMemo(() => {
    if (typeof document === 'undefined') return true
    const bg = getComputedStyle(document.documentElement).getPropertyValue('--bg-primary').trim()
    return bg && bg !== '#FFFFFF' && bg !== '#ffffff'
  }, [])

  // ECharts QPS/TPS trend option
  const chartOption = useMemo(() => {
    const textColor = isDark ? '#86909C' : '#86909C'
    const axisLineColor = isDark ? '#3D3D3F' : '#E5E6EB'

    const times = qpsHistory.map(d => {
      const date = new Date(d.time)
      return `${date.getHours().toString().padStart(2, '0')}:${date.getMinutes().toString().padStart(2, '0')}:${date.getSeconds().toString().padStart(2, '0')}`
    })

    return {
      tooltip: {
        trigger: 'axis' as const,
        backgroundColor: isDark ? '#232326' : '#fff',
        borderColor: isDark ? '#3D3D3F' : '#E5E6EB',
        textStyle: { color: isDark ? '#F5F5F5' : '#1D2129', fontSize: 11 },
      },
      legend: {
        data: ['QPS', 'TPS'],
        textStyle: { color: textColor, fontSize: 11 },
        top: 0,
        right: 10,
      },
      grid: {
        top: 30,
        left: 45,
        right: 15,
        bottom: 25,
      },
      xAxis: {
        type: 'category' as const,
        data: times,
        axisLine: { lineStyle: { color: axisLineColor } },
        axisLabel: { color: textColor, fontSize: 9, interval: 'auto' as const },
        splitLine: { show: false },
      },
      yAxis: {
        type: 'value' as const,
        axisLine: { show: false },
        axisLabel: { color: textColor, fontSize: 9 },
        splitLine: { lineStyle: { color: axisLineColor, type: 'dashed' as const } },
      },
      series: [
        {
          name: 'QPS',
          type: 'line' as const,
          data: qpsHistory.map(d => d.qps),
          smooth: true,
          symbol: 'none',
          lineStyle: { width: 2, color: '#165DFF' },
          areaStyle: {
            color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
              { offset: 0, color: 'rgba(22, 93, 255, 0.25)' },
              { offset: 1, color: 'rgba(22, 93, 255, 0.02)' },
            ]),
          },
          itemStyle: { color: '#165DFF' },
        },
        {
          name: 'TPS',
          type: 'line' as const,
          data: qpsHistory.map(d => d.tps),
          smooth: true,
          symbol: 'none',
          lineStyle: { width: 2, color: '#00B42A', type: 'dashed' as const },
          areaStyle: {
            color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
              { offset: 0, color: 'rgba(0, 180, 42, 0.15)' },
              { offset: 1, color: 'rgba(0, 180, 42, 0.02)' },
            ]),
          },
          itemStyle: { color: '#00B42A' },
        },
      ],
      animation: true,
      animationDuration: 300,
    }
  }, [qpsHistory, isDark])

  // Connection usage gauge option
  const connectionGaugeOption = useMemo(() => {
    if (!status) return null
    const pct = status.maxConnections > 0 ? Math.round((status.connections / status.maxConnections) * 100) : 0

    return {
      series: [{
        type: 'gauge' as const,
        startAngle: 200,
        endAngle: -20,
        min: 0,
        max: status.maxConnections,
        progress: {
          show: true,
          width: 8,
          roundCap: true,
          itemStyle: {
            color: pct > 80 ? '#F53F3F' : pct > 60 ? '#FF7D00' : '#165DFF',
          },
        },
        axisLine: {
          lineStyle: { width: 8, color: [[1, isDark ? '#3D3D3F' : '#E5E6EB']] },
        },
        axisTick: { show: false },
        splitLine: { show: false },
        axisLabel: { show: false },
        pointer: { show: false },
        anchor: { show: false },
        title: { show: false },
        detail: {
          valueAnimation: true,
          fontSize: 18,
          fontWeight: 700,
          color: isDark ? '#F5F5F5' : '#1D2129',
          offsetCenter: [0, 0],
          formatter: `{value}`,
        },
        data: [{ value: status.connections }],
      }],
    }
  }, [status, isDark])

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%', overflow: 'hidden' }}>
      {/* Toolbar */}
      <div style={{
        height: 36, display: 'flex', alignItems: 'center', padding: '0 10px', gap: 6,
        background: 'var(--bg-secondary)', borderBottom: '1px solid var(--border-primary)', flexShrink: 0
      }}>
        <Activity size={14} style={{ color: 'var(--accent)' }} />
        <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-primary)' }}>性能监控</span>
        <div style={{ flex: 1 }} />
        <select value={interval} onChange={e => setInterval_(Number(e.target.value))} style={toolbarSelectStyle}>
          {REFRESH_INTERVALS.map(i => <option key={i.value} value={i.value}>{i.label}</option>)}
        </select>
        <button onClick={() => setPaused(!paused)} style={toolbarBtnStyle}>
          {paused ? '▶ 继续' : '⏸ 暂停'}
        </button>
        <button onClick={refresh} disabled={loading} style={toolbarBtnStyle}>
          <RefreshCw size={13} className={loading ? 'animate-spin' : ''} /> 刷新
        </button>
      </div>

      <div style={{ flex: 1, overflow: 'auto', padding: 12 }}>
        {/* Status Cards Row */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 10, marginBottom: 14 }}>
          <StatusCard
            icon={<Cpu size={16} />} label="连接数"
            value={status ? `${status.connections} / ${status.maxConnections}` : '—'}
            color="var(--accent)"
          />
          <StatusCard
            icon={<Zap size={16} />} label="QPS"
            value={status ? status.qps.toLocaleString() : '—'}
            color="var(--success)"
          />
          <StatusCard
            icon={<AlertTriangle size={16} />} label="慢查询"
            value={status ? status.slowQueries.toLocaleString() : '—'}
            color={status && status.slowQueries > 0 ? 'var(--warning)' : 'var(--text-secondary)'}
          />
          <StatusCard
            icon={<Clock size={16} />} label="运行时间"
            value={status ? formatUptime(status.uptime) : '—'}
            color="var(--text-secondary)"
          />
        </div>

        {/* ECharts QPS/TPS Trend */}
        <div style={{
          background: 'var(--bg-secondary)', borderRadius: 8,
          border: '1px solid var(--border-primary)', marginBottom: 14, overflow: 'hidden'
        }}>
          <div style={{ padding: '8px 12px', borderBottom: '1px solid var(--border-primary)', fontSize: 12, fontWeight: 600 }}>
            QPS / TPS 趋势
          </div>
          <div style={{ height: 200, padding: '4px 0' }}>
            {qpsHistory.length < 2 ? (
              <div style={{
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                height: '100%', color: 'var(--text-tertiary)', fontSize: 12
              }}>
                等待数据采集中...
              </div>
            ) : (
              <ReactEChartsCore
                echarts={echarts}
                option={chartOption}
                style={{ height: '100%', width: '100%' }}
                notMerge={true}
                lazyUpdate={true}
              />
            )}
          </div>
        </div>

        {/* Additional info row */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginBottom: 14 }}>
          <InfoCard
            title="Innodb 缓冲池"
            items={innodbStatus ? [
              { label: '总页数', value: innodbStatus.bufferPoolPages.toLocaleString() },
              { label: '空闲页', value: innodbStatus.bufferPoolFreePages.toLocaleString() },
              { label: '命中率', value: `${innodbStatus.bufferPoolHitRate}%` },
            ] : []}
          />
          <InfoCard
            title="服务器指标"
            items={status ? [
              { label: '线程运行', value: status.threadsRunning.toString() },
              { label: '线程连接', value: status.threadsConnected.toString() },
              { label: 'TPS', value: status.tps.toString() },
              { label: '接收', value: formatBytes(status.bytesReceived) },
              { label: '发送', value: formatBytes(status.bytesSent) },
            ] : []}
          />
        </div>

        {/* Process List */}
        <div style={{
          background: 'var(--bg-secondary)', borderRadius: 8,
          border: '1px solid var(--border-primary)', marginBottom: 14
        }}>
          <div style={{ padding: '8px 12px', borderBottom: '1px solid var(--border-primary)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: 12, fontWeight: 600 }}>进程列表 ({processList.length})</span>
          </div>
          <div style={{ maxHeight: 200, overflow: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 11 }}>
              <thead>
                <tr>
                  {['ID', '用户', '主机', '数据库', '命令', '时间', '状态', 'SQL', ''].map(h => (
                    <th key={h} style={procThStyle}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {processList.map(p => (
                  <tr key={p.id} style={{ borderBottom: '1px solid var(--border-secondary)' }}>
                    <td style={procTdStyle}>{p.id}</td>
                    <td style={procTdStyle}>{p.user}</td>
                    <td style={procTdStyle}>{p.host}</td>
                    <td style={procTdStyle}>{p.database || '—'}</td>
                    <td style={procTdStyle}><span style={{
                      padding: '1px 6px', borderRadius: 3, fontSize: 10,
                      background: p.command === 'Query' ? 'rgba(22,93,255,0.1)' : 'rgba(0,180,42,0.1)',
                      color: p.command === 'Query' ? 'var(--accent)' : 'var(--success)'
                    }}>{p.command}</span></td>
                    <td style={procTdStyle}>{p.time}s</td>
                    <td style={{ ...procTdStyle, maxWidth: 120, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{p.state || '—'}</td>
                    <td style={{ ...procTdStyle, maxWidth: 200, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontFamily: "'JetBrains Mono', monospace" }} title={p.sql}>
                      {p.sql || '—'}
                    </td>
                    <td style={procTdStyle}>
                      <button onClick={() => handleKillProcess(p.id)} title="终止进程" style={{
                        border: 'none', background: 'transparent', color: 'var(--error)',
                        cursor: 'pointer', padding: 2, borderRadius: 3
                      }}>
                        <X size={12} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Slow Queries */}
        <div style={{
          background: 'var(--bg-secondary)', borderRadius: 8,
          border: '1px solid var(--border-primary)'
        }}>
          <div style={{ padding: '8px 12px', borderBottom: '1px solid var(--border-primary)', display: 'flex', justifyContent: 'space-between', cursor: 'pointer' }}
            onClick={() => setShowSlowQueries(!showSlowQueries)}>
            <span style={{ fontSize: 12, fontWeight: 600 }}>
              <AlertTriangle size={12} style={{ marginRight: 4 }} />慢查询 ({slowQueries.length})
            </span>
            {showSlowQueries ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
          </div>
          {showSlowQueries && (
            <div style={{ maxHeight: 180, overflow: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 11 }}>
                <thead>
                  <tr>
                    {['数据库', '耗时(s)', '扫描行', '返回行', 'SQL'].map(h => (
                      <th key={h} style={procThStyle}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {slowQueries.map((q, i) => (
                    <tr key={i} style={{ borderBottom: '1px solid var(--border-secondary)' }}>
                      <td style={procTdStyle}>{q.database}</td>
                      <td style={{ ...procTdStyle, color: 'var(--warning)', fontWeight: 600 }}>{q.queryTime}</td>
                      <td style={procTdStyle}>{q.rowsExamined.toLocaleString()}</td>
                      <td style={procTdStyle}>{q.rowsSent.toLocaleString()}</td>
                      <td style={{ ...procTdStyle, fontFamily: "'JetBrains Mono', monospace", maxWidth: 300, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={q.sql}>
                        {q.sql}
                      </td>
                    </tr>
                  ))}
                  {slowQueries.length === 0 && (
                    <tr><td colSpan={5} style={{ ...procTdStyle, textAlign: 'center', color: 'var(--text-tertiary)' }}>无慢查询记录</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

// ===== Status Card =====
const StatusCard: React.FC<{
  icon: React.ReactNode; label: string; value: string; color: string
}> = ({ icon, label, value, color }) => (
  <div style={{
    background: 'var(--bg-secondary)', borderRadius: 8,
    border: '1px solid var(--border-primary)', padding: '12px 14px',
    display: 'flex', alignItems: 'center', gap: 12
  }}>
    <div style={{
      width: 36, height: 36, borderRadius: 8, display: 'flex', alignItems: 'center', justifyContent: 'center',
      background: `color-mix(in srgb, ${color} 12%, transparent)`, color
    }}>
      {icon}
    </div>
    <div>
      <div style={{ fontSize: 10, color: 'var(--text-tertiary)', marginBottom: 2 }}>{label}</div>
      <div style={{ fontSize: 16, fontWeight: 700, color: 'var(--text-primary)' }}>{value}</div>
    </div>
  </div>
)

// ===== Info Card =====
const InfoCard: React.FC<{ title: string; items: { label: string; value: string }[] }> = ({ title, items }) => (
  <div style={{
    background: 'var(--bg-secondary)', borderRadius: 8,
    border: '1px solid var(--border-primary)', overflow: 'hidden'
  }}>
    <div style={{ padding: '8px 12px', borderBottom: '1px solid var(--border-primary)', fontSize: 12, fontWeight: 600 }}>{title}</div>
    <div style={{ padding: '8px 12px' }}>
      {items.map((item, i) => (
        <div key={i} style={{ display: 'flex', justifyContent: 'space-between', padding: '3px 0', fontSize: 11 }}>
          <span style={{ color: 'var(--text-tertiary)' }}>{item.label}</span>
          <span style={{ color: 'var(--text-primary)', fontFamily: "'JetBrains Mono', monospace", fontWeight: 500 }}>{item.value}</span>
        </div>
      ))}
    </div>
  </div>
)

// ===== Styles =====
const toolbarSelectStyle: React.CSSProperties = {
  height: 24, padding: '0 4px', border: '1px solid var(--border-primary)', borderRadius: 4,
  background: 'var(--bg-input)', color: 'var(--text-primary)', fontSize: 11, outline: 'none'
}

const toolbarBtnStyle: React.CSSProperties = {
  height: 24, padding: '0 8px', border: '1px solid var(--border-primary)', borderRadius: 4,
  background: 'transparent', color: 'var(--text-secondary)', cursor: 'pointer', fontSize: 11,
  display: 'flex', alignItems: 'center', gap: 3
}

const procThStyle: React.CSSProperties = {
  padding: '6px 8px', textAlign: 'left', fontSize: 10, fontWeight: 600,
  color: 'var(--text-tertiary)', borderBottom: '1px solid var(--border-primary)',
  background: 'var(--bg-secondary)', whiteSpace: 'nowrap', position: 'sticky', top: 0
}

const procTdStyle: React.CSSProperties = {
  padding: '4px 8px', borderBottom: '1px solid var(--border-secondary)',
  whiteSpace: 'nowrap', fontSize: 11, color: 'var(--text-primary)'
}

// ===== Helpers =====
function formatUptime(seconds: number): string {
  const d = Math.floor(seconds / 86400)
  const h = Math.floor((seconds % 86400) / 3600)
  const m = Math.floor((seconds % 3600) / 60)
  if (d > 0) return `${d}d ${h}h ${m}m`
  if (h > 0) return `${h}h ${m}m`
  return `${m}m`
}

function formatBytes(bytes: number): string {
  if (!bytes) return '0 B'
  const k = 1024
  const sizes = ['B', 'KB', 'MB', 'GB']
  const i = Math.floor(Math.log(bytes) / Math.log(k))
  return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i]
}

export default Dashboard

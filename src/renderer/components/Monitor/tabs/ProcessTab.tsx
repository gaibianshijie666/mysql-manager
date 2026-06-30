import React, { useState, useMemo } from 'react'
import { Modal, Message } from '@arco-design/web-react'
import { X } from 'lucide-react'
import type { MonitorData } from '../hooks/useMonitorData'
import { level, levelColor } from '../thresholds'

const th: React.CSSProperties = { padding: '6px 8px', textAlign: 'left', fontSize: 10, fontWeight: 600, color: 'var(--text-tertiary)', borderBottom: '1px solid var(--border-primary)', background: 'var(--bg-secondary)', whiteSpace: 'nowrap', position: 'sticky', top: 0 }
const td: React.CSSProperties = { padding: '4px 8px', borderBottom: '1px solid var(--border-secondary)', whiteSpace: 'nowrap', fontSize: 11, color: 'var(--text-primary)' }

export const ProcessTab: React.FC<{ data: MonitorData; connectionId: string; onKilled: () => void }> = ({ data, connectionId, onKilled }) => {
  const api = (window as any).api
  const { processes, refresh } = data
  const [filter, setFilter] = useState('全部')
  const [kw, setKw] = useState('')

  const rows = useMemo(() => {
    let list = [...processes].sort((a, b) => b.time - a.time)
    if (filter !== '全部') list = list.filter(p => p.command === filter)
    if (kw.trim()) {
      const k = kw.trim().toLowerCase()
      list = list.filter(p => (p.sql + p.user + p.database).toLowerCase().includes(k))
    }
    return list
  }, [processes, filter, kw])

  const commands = useMemo(() => ['全部', ...Array.from(new Set(processes.map(p => p.command)))], [processes])

  const handleKill = (p: { id: number; sql: string }) => {
    Modal.confirm({
      title: `终止进程 ${p.id}`,
      content: <div style={{ fontSize: 12 }}>将执行 KILL，该连接立即断开。<br /><code style={{ fontFamily: "'JetBrains Mono', monospace" }}>{p.sql.slice(0, 80) || '(无 SQL)'}</code></div>,
      okButtonProps: { status: 'danger' },
      onOk: async () => {
        try {
          await api.monitor.killProcess(connectionId, p.id)
          Message.success(`已终止进程 ${p.id}`)
          await refresh()
          onKilled()
        } catch (e: any) {
          Message.error('终止失败: ' + (e?.message || e))
        }
      }
    })
  }

  return (
    <div style={{ padding: 12, height: '100%', display: 'flex', flexDirection: 'column' }}>
      <div style={{ display: 'flex', gap: 8, marginBottom: 10 }}>
        <select value={filter} onChange={e => setFilter(e.target.value)} style={{ height: 26, padding: '0 6px', border: '1px solid var(--border-primary)', borderRadius: 4, background: 'var(--bg-input)', color: 'var(--text-primary)', fontSize: 11 }}>
          {commands.map(c => <option key={c} value={c}>{c}</option>)}
        </select>
        <input value={kw} onChange={e => setKw(e.target.value)} placeholder="搜索 SQL/用户/库" style={{ height: 26, padding: '0 8px', border: '1px solid var(--border-primary)', borderRadius: 4, background: 'var(--bg-input)', color: 'var(--text-primary)', fontSize: 11, flex: 1 }} />
        <span style={{ fontSize: 11, color: 'var(--text-tertiary)', alignSelf: 'center' }}>{rows.length} 条</span>
      </div>
      <div style={{ flex: 1, overflow: 'auto', border: '1px solid var(--border-primary)', borderRadius: 8 }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 11 }}>
          <thead>
            <tr>{['ID', '用户', '主机', '库', '命令', '时间', '状态', 'SQL', ''].map(h => <th key={h} style={th}>{h}</th>)}</tr>
          </thead>
          <tbody>
            {rows.map(p => {
              const lv = level('processTime', p.time)
              return (
                <tr key={p.id} style={{ borderBottom: '1px solid var(--border-secondary)', background: lv !== 'ok' ? `color-mix(in srgb, ${levelColor(lv)} 8%, transparent)` : undefined }}>
                  <td style={td}>{p.id}</td>
                  <td style={td}>{p.user}</td>
                  <td style={td}>{p.host}</td>
                  <td style={td}>{p.database || '—'}</td>
                  <td style={td}><span style={{ padding: '1px 6px', borderRadius: 3, fontSize: 10, background: p.command === 'Query' ? 'rgba(22,93,255,0.1)' : 'rgba(0,180,42,0.1)', color: p.command === 'Query' ? 'var(--accent)' : 'var(--success)' }}>{p.command}</span></td>
                  <td style={{ ...td, color: lv !== 'ok' ? levelColor(lv) : undefined, fontWeight: lv !== 'ok' ? 600 : 400 }}>{p.time}s</td>
                  <td style={{ ...td, maxWidth: 120, overflow: 'hidden', textOverflow: 'ellipsis' }}>{p.state || '—'}</td>
                  <td style={{ ...td, maxWidth: 200, overflow: 'hidden', textOverflow: 'ellipsis', fontFamily: "'JetBrains Mono', monospace" }} title={p.sql}>{p.sql || '—'}</td>
                  <td style={td}>
                    <button onClick={() => handleKill(p)} title="终止进程" style={{ border: 'none', background: 'transparent', color: 'var(--error)', cursor: 'pointer', padding: 2 }}><X size={12} /></button>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </div>
  )
}

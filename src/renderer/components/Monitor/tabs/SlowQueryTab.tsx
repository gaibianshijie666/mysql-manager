import React, { useState } from 'react'
import { ChevronDown, ChevronUp, Play } from 'lucide-react'
import type { MonitorData } from '../hooks/useMonitorData'
import type { ExplainResult as ExplainResultData } from '../../../../shared/types'
import { ExplainResult } from '../components/ExplainResult'
import { level, levelColor } from '../thresholds'

const th: React.CSSProperties = { padding: '6px 8px', textAlign: 'left', fontSize: 10, fontWeight: 600, color: 'var(--text-tertiary)', borderBottom: '1px solid var(--border-primary)', background: 'var(--bg-secondary)', whiteSpace: 'nowrap', position: 'sticky', top: 0 }
const td: React.CSSProperties = { padding: '4px 8px', borderBottom: '1px solid var(--border-secondary)', whiteSpace: 'nowrap', fontSize: 11, color: 'var(--text-primary)' }

export const SlowQueryTab: React.FC<{ data: MonitorData; connectionId: string }> = ({ data, connectionId }) => {
  const api = (window as any).api
  const { slowQueries } = data
  const [expanded, setExpanded] = useState<Set<number>>(new Set())
  const [analyze, setAnalyze] = useState(false)
  const [explainState, setExplainState] = useState<Record<number, { loading: boolean; result: ExplainResultData | null }>>({})

  const toggle = (i: number) => setExpanded(prev => {
    const next = new Set(prev)
    next.has(i) ? next.delete(i) : next.add(i)
    return next
  })

  const runExplain = async (i: number, sql: string) => {
    setExplainState(s => ({ ...s, [i]: { loading: true, result: null } }))
    try {
      const result = await api.monitor.explain(connectionId, sql, analyze)
      setExplainState(s => ({ ...s, [i]: { loading: false, result } }))
    } catch (e: any) {
      setExplainState(s => ({ ...s, [i]: { loading: false, result: { ok: false, rows: [], error: e?.message || String(e), analyzed: analyze, sql } } }))
    }
  }

  const copy = (sql: string) => navigator.clipboard?.writeText(sql)

  return (
    <div style={{ padding: 12, height: '100%', overflow: 'auto' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10 }}>
        <label style={{ fontSize: 11, color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', gap: 4 }}>
          <input type="checkbox" checked={analyze} onChange={e => setAnalyze(e.target.checked)} /> ANALYZE 实测耗时（8.0+）
        </label>
      </div>
      <div style={{ border: '1px solid var(--border-primary)', borderRadius: 8, overflow: 'hidden' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 11 }}>
          <thead>
            <tr>{['数据库', '耗时', '扫描行', '返回行', '执行次数', 'SQL', ''].map(h => <th key={h} style={th}>{h}</th>)}</tr>
          </thead>
          <tbody>
            {slowQueries.map((q, i) => {
              const lv = level('slowQuery', q.queryTime)
              const ex = explainState[i]
              return (
                <React.Fragment key={i}>
                  <tr style={{ borderBottom: '1px solid var(--border-secondary)', cursor: 'pointer' }} onClick={() => toggle(i)}>
                    <td style={td}>{q.database || '—'}</td>
                    <td style={{ ...td, color: lv !== 'ok' ? levelColor(lv) : undefined, fontWeight: 600 }}>{q.queryTime}s</td>
                    <td style={td}>{q.rowsExamined.toLocaleString()}</td>
                    <td style={td}>{q.rowsSent.toLocaleString()}</td>
                    <td style={td}>{q.execCount ?? '—'}</td>
                    <td style={{ ...td, maxWidth: 300, overflow: 'hidden', textOverflow: 'ellipsis', fontFamily: "'JetBrains Mono', monospace" }} title={q.sql}>{q.sql}</td>
                    <td style={td}>{expanded.has(i) ? <ChevronUp size={12} /> : <ChevronDown size={12} />}</td>
                  </tr>
                  {expanded.has(i) && (
                    <tr>
                      <td colSpan={7} style={{ padding: 10, background: 'var(--bg-primary)', borderBottom: '1px solid var(--border-primary)' }}>
                        <div style={{ display: 'flex', gap: 6, marginBottom: 8 }}>
                          <span style={{ fontSize: 9, padding: '1px 6px', borderRadius: 3, background: `color-mix(in srgb, ${levelColor(lv)} 18%, transparent)`, color: levelColor(lv) }}>{q.queryTime}s</span>
                          <span style={{ fontSize: 9, padding: '1px 6px', borderRadius: 3, background: 'rgba(134,144,156,0.15)', color: 'var(--text-secondary)' }}>扫描 {q.rowsExamined.toLocaleString()}</span>
                          {q.execCount != null && <span style={{ fontSize: 9, padding: '1px 6px', borderRadius: 3, background: 'rgba(134,144,156,0.15)', color: 'var(--text-secondary)' }}>执行 ×{q.execCount}</span>}
                        </div>
                        <pre style={{ margin: '0 0 8px', padding: 8, background: 'var(--bg-secondary)', borderRadius: 4, fontSize: 11, fontFamily: "'JetBrains Mono', monospace", maxHeight: 120, overflow: 'auto', whiteSpace: 'pre-wrap', color: 'var(--text-primary)' }}>{q.sql}</pre>
                        <div style={{ display: 'flex', gap: 8 }}>
                          <button onClick={() => runExplain(i, q.sql)} style={{ fontSize: 11, background: 'var(--accent)', color: '#fff', border: 'none', borderRadius: 4, padding: '3px 10px', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 3 }}><Play size={11} /> EXPLAIN</button>
                          <button onClick={() => copy(q.sql)} style={{ fontSize: 11, border: '1px solid var(--border-primary)', color: 'var(--text-secondary)', borderRadius: 4, padding: '3px 10px', cursor: 'pointer' }}>复制</button>
                        </div>
                        <div style={{ marginTop: 8 }}><ExplainResult result={ex?.result ?? null} loading={!!ex?.loading} /></div>
                      </td>
                    </tr>
                  )}
                </React.Fragment>
              )
            })}
            {slowQueries.length === 0 && (
              <tr><td colSpan={7} style={{ ...td, textAlign: 'center', color: 'var(--text-tertiary)' }}>无慢查询记录</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
}

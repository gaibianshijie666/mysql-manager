import React from 'react'
import type { ExplainResult as ExplainResultData } from '../../../../shared/types'

const td: React.CSSProperties = { padding: '4px 8px', borderBottom: '1px solid var(--border-secondary)', whiteSpace: 'nowrap', fontSize: 11, color: 'var(--text-primary)' }
const th: React.CSSProperties = { padding: '6px 8px', textAlign: 'left', fontSize: 10, fontWeight: 600, color: 'var(--text-tertiary)', borderBottom: '1px solid var(--border-primary)', whiteSpace: 'nowrap' }

export const ExplainResult: React.FC<{ result: ExplainResultData | null; loading: boolean }> = ({ result, loading }) => {
  if (loading) return <div style={{ fontSize: 11, color: 'var(--text-tertiary)', padding: 4 }}>EXPLAIN 执行中…</div>
  if (!result) return null
  if (!result.ok) {
    return <div style={{ fontSize: 11, color: 'var(--warning)', padding: 4 }}>EXPLAIN 失败：{result.error}（digest 可能已规整化，建议在 SQL 编辑器对真实查询执行）</div>
  }
  const cols = result.rows.length > 0 ? Object.keys(result.rows[0]).filter(k => !['_',''].includes(k)) : ['id', 'selectType', 'table', 'type', 'key', 'rows', 'extra']
  return (
    <div style={{ overflow: 'auto', maxHeight: 200 }}>
      <table style={{ width: '100%', borderCollapse: 'collapse', fontFamily: "'JetBrains Mono', monospace" }}>
        <thead><tr>{cols.map(c => <th key={c} style={th}>{c}</th>)}</tr></thead>
        <tbody>
          {result.rows.map((r, i) => (
            <tr key={i}>{cols.map(c => <td key={c} style={td}>{String(r[c] ?? '')}</td>)}</tr>
          ))}
        </tbody>
      </table>
      {result.analyzed && <div style={{ fontSize: 10, color: 'var(--text-tertiary)', padding: '4px 0' }}>ANALYZE 实测模式</div>}
    </div>
  )
}

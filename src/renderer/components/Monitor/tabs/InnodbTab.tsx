import React, { useState } from 'react'
import { ChevronDown, ChevronUp } from 'lucide-react'
import type { MonitorData } from '../hooks/useMonitorData'
import { level, levelColor } from '../thresholds'

const card: React.CSSProperties = { background: 'var(--bg-secondary)', borderRadius: 8, border: '1px solid var(--border-primary)', overflow: 'hidden' }
const title: React.CSSProperties = { padding: '8px 12px', borderBottom: '1px solid var(--border-primary)', fontSize: 12, fontWeight: 600 }
const item: React.CSSProperties = { display: 'flex', justifyContent: 'space-between', padding: '4px 12px', fontSize: 11 }

function Stat({ label, value, lv }: { label: string; value: string; lv?: 'ok' | 'warn' | 'danger' }) {
  return (
    <div style={item}>
      <span style={{ color: 'var(--text-tertiary)' }}>{label}</span>
      <span style={{ color: lv && lv !== 'ok' ? levelColor(lv) : 'var(--text-primary)', fontFamily: "'JetBrains Mono', monospace", fontWeight: 500 }}>{value}</span>
    </div>
  )
}

export const InnodbTab: React.FC<{ data: MonitorData }> = ({ data }) => {
  const { innodb, rowRates, status } = data
  const [showRaw, setShowRaw] = useState(false)
  const hitLv = innodb ? level('bufferPoolHitRate', innodb.bufferPoolHitRate) : 'ok'

  return (
    <div style={{ padding: 12, height: '100%', overflow: 'auto' }}>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginBottom: 10 }}>
        <div style={card}>
          <div style={title}>缓冲池</div>
          <Stat label="总页数" value={innodb ? innodb.bufferPoolPages.toLocaleString() : '—'} />
          <Stat label="空闲页" value={innodb ? innodb.bufferPoolFreePages.toLocaleString() : '—'} />
          <Stat label="命中率" value={innodb ? `${innodb.bufferPoolHitRate}%` : '—'} lv={hitLv} />
          <Stat label="读" value={status ? status.bufferPoolReads?.toLocaleString() ?? '—' : '—'} />
        </div>
        <div style={card}>
          <div style={title}>行操作（累计 / 实时每秒）</div>
          <Stat label="插入" value={`${innodb?.rowInserts?.toLocaleString() ?? '—'} / ${rowRates.inserts}`} />
          <Stat label="更新" value={`${innodb?.rowUpdates?.toLocaleString() ?? '—'} / ${rowRates.updates}`} />
          <Stat label="删除" value={`${innodb?.rowDeletes?.toLocaleString() ?? '—'} / ${rowRates.deletes}`} />
          <Stat label="读取" value={`${innodb?.rowReads?.toLocaleString() ?? '—'} / ${rowRates.reads}`} />
        </div>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginBottom: 10 }}>
        <div style={card}>
          <div style={title}>挂起 I/O</div>
          <Stat label="pending reads" value={innodb ? String(innodb.pendingReads) : '—'} />
          <Stat label="pending writes" value={innodb ? String(innodb.pendingWrites) : '—'} />
        </div>
        <div style={card}>
          <div style={title}>最近死锁</div>
          <div style={{ padding: '8px 12px', fontSize: 11 }}>
            {innodb?.lastDeadlock ? (
              <pre style={{ margin: 0, whiteSpace: 'pre-wrap', background: 'color-mix(in srgb, var(--error) 8%, transparent)', padding: 8, borderRadius: 4, fontFamily: "'JetBrains Mono', monospace", color: 'var(--text-primary)' }}>{innodb.lastDeadlock}</pre>
            ) : <span style={{ color: 'var(--text-tertiary)' }}>暂无死锁</span>}
          </div>
        </div>
      </div>
      <div style={card}>
        <div style={{ ...title, cursor: 'pointer', display: 'flex', justifyContent: 'space-between' }} onClick={() => setShowRaw(!showRaw)}>
          <span>原始 INNODB STATUS</span>{showRaw ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
        </div>
        {showRaw && (
          <pre style={{ margin: 0, padding: 10, maxHeight: 320, overflow: 'auto', fontSize: 10, fontFamily: "'JetBrains Mono', monospace", color: 'var(--text-secondary)', whiteSpace: 'pre-wrap' }}>{innodb?.status || '（无数据）'}</pre>
        )}
      </div>
    </div>
  )
}

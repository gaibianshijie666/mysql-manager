import React from 'react'
import type { Level } from '../thresholds'

const STROKE: Record<Level, string> = {
  ok: 'var(--accent)', warn: 'var(--warning)', danger: 'var(--error)'
}

/** 占比 = value/max（max<=0 时记 0），文本恒显示百分比 */
export const Gauge: React.FC<{ value: number; max?: number; level: Level; label: string }> = ({
  value, max = 100, level, label
}) => {
  const ratio = max > 0 ? Math.min(1, Math.max(0, value / max)) : 0
  const r = 34, circ = 2 * Math.PI * r
  const text = `${Math.round(ratio * 100)}%`
  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: 6 }}>
      <svg width="86" height="86" viewBox="0 0 86 86">
        <circle cx="43" cy="43" r={r} fill="none" stroke="var(--border-primary)" strokeWidth="8" />
        <circle cx="43" cy="43" r={r} fill="none" stroke={STROKE[level]} strokeWidth="8" strokeLinecap="round"
          strokeDasharray={`${circ * ratio} ${circ}`} transform="rotate(-90 43 43)"
          style={{ transition: 'stroke-dasharray .4s ease' }} />
        <text x="43" y="48" textAnchor="middle" fontSize="15" fontWeight="700" fill="var(--text-primary)">{text}</text>
      </svg>
      <div style={{ fontSize: 10, color: 'var(--text-tertiary)', marginTop: 2 }}>{label}</div>
    </div>
  )
}

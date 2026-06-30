import React from 'react'
import type { Level } from '../thresholds'

const TEXT: Record<Level, string> = { ok: '', warn: '警告', danger: '危险' }

export const ThresholdBadge: React.FC<{ level: Level }> = ({ level }) => {
  if (level === 'ok') return null
  const color = level === 'danger' ? 'var(--error)' : 'var(--warning)'
  return (
    <span style={{
      fontSize: 9, padding: '1px 5px', borderRadius: 3, marginLeft: 4,
      background: `color-mix(in srgb, ${color} 18%, transparent)`, color
    }}>{TEXT[level]}</span>
  )
}

import React from 'react'
import { ThresholdBadge } from './ThresholdBadge'
import type { Level } from '../thresholds'

export const KpiCard: React.FC<{
  icon: React.ReactNode; label: string; value: string; accent?: string; level?: Level
}> = ({ icon, label, value, accent = 'var(--accent)', level = 'ok' }) => (
  <div style={{
    background: 'var(--bg-secondary)', borderRadius: 8, border: '1px solid var(--border-primary)',
    padding: '12px 14px', display: 'flex', alignItems: 'center', gap: 12
  }}>
    <div style={{
      width: 36, height: 36, borderRadius: 8, display: 'flex', alignItems: 'center', justifyContent: 'center',
      background: `color-mix(in srgb, ${accent} 12%, transparent)`, color: accent
    }}>{icon}</div>
    <div>
      <div style={{ fontSize: 10, color: 'var(--text-tertiary)', marginBottom: 2 }}>{label}</div>
      <div style={{ display: 'flex', alignItems: 'center' }}>
        <span style={{ fontSize: 16, fontWeight: 700, color: 'var(--text-primary)' }}>{value}</span>
        <ThresholdBadge level={level} />
      </div>
    </div>
  </div>
)

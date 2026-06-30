import React from 'react'
import type { ServerStatus, InnodbStatus } from '../../../../shared/types'
import { level, MONITOR_THRESHOLDS } from '../thresholds'

export const HealthTips: React.FC<{ status: ServerStatus | null; innodb: InnodbStatus | null; slowQueryCount: number }> = ({ status, innodb, slowQueryCount }) => {
  const tips: { text: string; tone: 'warn' | 'info' }[] = []
  if (status) {
    const connPct = status.maxConnections > 0 ? (status.connections / status.maxConnections) * 100 : 0
    if (level('connection', connPct) !== 'ok') {
      tips.push({ text: `连接使用率 ${Math.round(connPct)}%，接近上限，建议排查长连接`, tone: 'warn' })
    }
  }
  if (innodb && innodb.bufferPoolHitRate > 0 && level('bufferPoolHitRate', innodb.bufferPoolHitRate) !== 'ok') {
    tips.push({ text: `缓冲池命中率 ${innodb.bufferPoolHitRate}%（<${MONITOR_THRESHOLDS.bufferPoolHitRate.warn}），建议调大 innodb_buffer_pool_size`, tone: 'warn' })
  }
  if (slowQueryCount > 0) {
    tips.push({ text: `累计慢查询 ${slowQueryCount} 条，见「慢查询」Tab`, tone: 'info' })
  }
  if (tips.length === 0) {
    tips.push({ text: '各项指标正常', tone: 'info' })
  }
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
      {tips.map((t, i) => (
        <div key={i} style={{ fontSize: 10, color: t.tone === 'warn' ? 'var(--warning)' : 'var(--text-tertiary)' }}>
          {t.tone === 'warn' ? '⚠ ' : 'ℹ '}{t.text}
        </div>
      ))}
    </div>
  )
}

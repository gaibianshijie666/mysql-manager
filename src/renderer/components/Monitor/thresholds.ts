export type Level = 'ok' | 'warn' | 'danger'

export interface ThresholdDef {
  warn: number
  danger: number
  /** true: 值「低于」阈值才告警（如命中率） */
  invert?: boolean
}

export const MONITOR_THRESHOLDS = {
  /** 连接使用率 % */
  connection: { warn: 60, danger: 80 },
  /** 缓冲池命中率 %（低于告警） */
  bufferPoolHitRate: { warn: 97, danger: 90, invert: true },
  /** 慢查询耗时 s */
  slowQuery: { warn: 1, danger: 5 },
  /** 进程运行时间 s */
  processTime: { warn: 10, danger: 60 }
} satisfies Record<string, ThresholdDef>

export type ThresholdMetric = keyof typeof MONITOR_THRESHOLDS

export function level(metric: ThresholdMetric, value: number): Level {
  const d: ThresholdDef = MONITOR_THRESHOLDS[metric]
  if (d.invert) {
    if (value <= d.danger) return 'danger'
    if (value <= d.warn) return 'warn'
    return 'ok'
  }
  if (value >= d.danger) return 'danger'
  if (value >= d.warn) return 'warn'
  return 'ok'
}

export function levelColor(l: Level): string {
  return l === 'danger' ? 'var(--error)' : l === 'warn' ? 'var(--warning)' : 'var(--success)'
}

import { useState, useEffect, useRef, useCallback } from 'react'
import type { ServerStatus, ProcessInfo, SlowQueryInfo, InnodbStatus } from '../../../../shared/types'

export interface RatePoint { time: number; qps: number; tps: number }
export interface RowRates { inserts: number; updates: number; deletes: number; reads: number }

export interface MonitorData {
  status: ServerStatus | null
  processes: ProcessInfo[]
  slowQueries: SlowQueryInfo[]
  innodb: InnodbStatus | null
  rateHistory: RatePoint[]
  realtime: { qps: number; tps: number }
  rowRates: RowRates
  loading: boolean
  interval: number
  setIntervalMs: (ms: number) => void
  paused: boolean
  setPaused: (b: boolean) => void
  refresh: () => Promise<void>
}

const HISTORY_MAX = 60

export function useMonitorData(connectionId: string): MonitorData {
  const api = (window as any).api
  const [status, setStatus] = useState<ServerStatus | null>(null)
  const [processes, setProcesses] = useState<ProcessInfo[]>([])
  const [slowQueries, setSlowQueries] = useState<SlowQueryInfo[]>([])
  const [innodb, setInnodb] = useState<InnodbStatus | null>(null)
  const [rateHistory, setRateHistory] = useState<RatePoint[]>([])
  const [realtime, setRealtime] = useState({ qps: 0, tps: 0 })
  const [rowRates, setRowRates] = useState<RowRates>({ inserts: 0, updates: 0, deletes: 0, reads: 0 })
  const [loading, setLoading] = useState(false)
  const [interval, setIntervalMs] = useState(5000)
  const [paused, setPaused] = useState(false)

  const ratePrev = useRef<{ ts: number; q: number; w: number } | null>(null)
  const rowPrev = useRef<{ ts: number; ins: number; upd: number; del: number; rd: number } | null>(null)
  const loadingRef = useRef(false)
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null)

  const refresh = useCallback(async () => {
    if (!api || loadingRef.current) return
    loadingRef.current = true
    setLoading(true)
    try {
      const [s, procs, slow, inb] = await Promise.all([
        api.monitor.getStatus(connectionId),
        api.monitor.getProcessList(connectionId),
        api.monitor.getSlowQueries(connectionId),
        api.monitor.getInnodbStatus(connectionId)
      ])
      const now = Date.now()

      // 实时 QPS/TPS = Δ累计计数/Δ时间；首帧回退后端平均值
      const rp = ratePrev.current
      let qps = s?.qps ?? 0
      let tps = s?.tps ?? 0
      if (rp && now - rp.ts > 500 && s) {
        const dt = (now - rp.ts) / 1000
        qps = Math.max(0, Math.round((s.totalQueries - rp.q) / dt))
        tps = Math.max(0, Math.round((s.totalWrites - rp.w) / dt))
      }
      ratePrev.current = s ? { ts: now, q: s.totalQueries, w: s.totalWrites } : null
      setRealtime({ qps, tps })
      setRateHistory(h => [...h, { time: now, qps, tps }].slice(-HISTORY_MAX))

      // 行操作速率 /s
      const row = rowPrev.current
      let rr: RowRates = { inserts: 0, updates: 0, deletes: 0, reads: 0 }
      if (row && now - row.ts > 500 && inb) {
        const dt = (now - row.ts) / 1000
        rr = {
          inserts: Math.max(0, Math.round((inb.rowInserts - row.ins) / dt)),
          updates: Math.max(0, Math.round((inb.rowUpdates - row.upd) / dt)),
          deletes: Math.max(0, Math.round((inb.rowDeletes - row.del) / dt)),
          reads: Math.max(0, Math.round((inb.rowReads - row.rd) / dt))
        }
      }
      rowPrev.current = inb
        ? { ts: now, ins: inb.rowInserts, upd: inb.rowUpdates, del: inb.rowDeletes, rd: inb.rowReads }
        : null
      setRowRates(rr)

      setStatus(s ?? null)
      setProcesses(procs ?? [])
      setSlowQueries(slow ?? [])
      setInnodb(inb ?? null)
    } catch (err) {
      console.error('Monitor refresh failed:', err)
    } finally {
      loadingRef.current = false
      setLoading(false)
    }
  }, [api, connectionId])

  // 切间隔 / 暂停→恢复：重置 prev，避免大 Δ 尖刺
  useEffect(() => {
    ratePrev.current = null
    rowPrev.current = null
  }, [interval, paused])

  useEffect(() => {
    refresh()
    if (timerRef.current) clearInterval(timerRef.current)
    if (interval > 0 && !paused) {
      timerRef.current = setInterval(refresh, interval)
    }
    return () => { if (timerRef.current) clearInterval(timerRef.current) }
  }, [interval, paused, refresh])

  return {
    status, processes, slowQueries, innodb, rateHistory, realtime, rowRates,
    loading, interval, setIntervalMs, paused, setPaused, refresh
  }
}

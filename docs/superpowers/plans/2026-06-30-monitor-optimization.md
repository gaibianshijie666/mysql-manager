# 性能监控优化 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 把「性能监控」从单页 Dashboard 重构为 4-Tab 分类仪表盘（总览/进程/慢查询/InnoDB），修复 QPS/TPS 平均值 bug，并增强慢查询 EXPLAIN、进程 KILL 弹窗、InnoDB 数据解析与预设阈值告警。

**Architecture:** 前端把 501 行单文件 `Dashboard.tsx` 拆为「外壳 + 4 Tab + 共享组件」，数据由单一 hook `useMonitorData` 轮询并做实时增量计算后下发给各 Tab。后端 `monitor.service.ts` 抽出 `parseInnodbStatus()` 纯解析器，补全 reads/行操作/死锁字段，新增 `explain()` 只读 EXPLAIN。

**Tech Stack:** Electron 30 / React 18 / TypeScript 5 / electron-vite / Arco Design 2.x / ECharts / Zustand / lucide-react

## Global Constraints

- **无单元测试框架**：每个任务的「测试」= 类型检查 + 构建通过；命令固定为 `npx tsc -p tsconfig.node.json`（main+shared）与 `npx tsc -p tsconfig.web.json`（renderer+shared），关键里程碑另跑 `npm run build`（electron-vite 三端）。
- **纯逻辑自测**：`parseInnodbStatus` 用 `scripts/test-innodb-parse.mjs`（纯 node + `assert`）自测。
- **类型 strict**：两个 tsconfig 均 `strict: true`，禁止 `any` 漏标（必要时显式标注）。
- **入口不变**：`Workspace.tsx` 仍 `<Dashboard tabId={...} connectionId={...} />`，Dashboard 对外 props 接口保持 `{ tabId: string; connectionId: string }`。
- **API**：渲染进程经 `window.api.monitor.*` 调用；新增 `explain(connId, sql, analyze)`。
- **样式**：复用 CSS 变量 `--bg-primary/secondary`、`--border-primary/secondary`、`--text-primary/secondary/tertiary`、`--accent`、`--success/warning/error`、`--bg-input`；等宽字体 `'JetBrains Mono', monospace`。
- **提交**：Conventional Commits + 中文描述，每任务结束即提交。
- **路径别名**：`@shared/*`、`@main/*`（node）、`@renderer/*`（web）可用；本计划统一用相对路径以与现有 `Monitor/` 一致。
- **EXPLAIN 安全**：`explain` 仅允许单条只读 `EXPLAIN`，拒绝含 `;` 的多语句。

---

## File Structure

```
src/shared/types.ts                       # 改：扩展 ServerStatus/InnodbStatus/SlowQueryInfo，加 ExplainRow/ExplainResult
src/shared/constants.ts                   # 改：加 MONITOR_EXPLAIN 通道
src/main/services/monitor.service.ts      # 改：parseInnodbStatus + explain + 字段补全
src/main/ipc/monitor.ipc.ts               # 改：注册 MONITOR_EXPLAIN handler
src/main/preload.ts                       # 改：monitor.explain 桥接
scripts/test-innodb-parse.mjs             # 新：解析器自测

src/renderer/components/Monitor/
  Dashboard.tsx                           # 重写：外壳（工具栏 + Tab 切换），瘦身
  hooks/useMonitorData.ts                 # 新：轮询 + 实时增量
  thresholds.ts                           # 新：预设阈值 + level()
  tabs/OverviewTab.tsx                    # 新
  tabs/ProcessTab.tsx                     # 新
  tabs/SlowQueryTab.tsx                   # 新
  tabs/InnodbTab.tsx                      # 新
  components/KpiCard.tsx                  # 新
  components/ThresholdBadge.tsx           # 新
  components/Gauge.tsx                    # 新（纯 SVG）
  components/RateChart.tsx                # 新（ECharts 封装）
  components/HealthTips.tsx               # 新
  components/ExplainResult.tsx            # 新
```

---

## Task 1: 扩展共享类型与 IPC 通道常量

**Files:**
- Modify: `src/shared/types.ts:302-352`（ServerStatus / InnodbStatus / SlowQueryInfo）+ 末尾新增 ExplainRow/ExplainResult
- Modify: `src/shared/constants.ts:74-79`（IPC_CHANNELS）

**Interfaces:**
- Produces: `ServerStatus.totalQueries/totalWrites`、`InnodbStatus.rowInserts/rowUpdates/rowDeletes/rowReads/lastDeadlock`、`SlowQueryInfo.execCount/avgQueryTime`、`ExplainRow`、`ExplainResult`、`IPC_CHANNELS.MONITOR_EXPLAIN`

- [ ] **Step 1: 扩展 ServerStatus**

`src/shared/types.ts` 中 `ServerStatus` 末尾（`bufferPoolReadAhead` 后）加两行：

```ts
  totalQueries: number
  totalWrites: number
```

- [ ] **Step 2: 扩展 InnodbStatus**

`InnodbStatus` 中 `pendingWrites: number` 后加：

```ts
  rowInserts: number
  rowUpdates: number
  rowDeletes: number
  rowReads: number
  lastDeadlock: string | null
```

- [ ] **Step 3: 扩展 SlowQueryInfo**

`SlowQueryInfo` 中 `database: string` 后加（可选字段）：

```ts
  execCount?: number
  avgQueryTime?: number
```

- [ ] **Step 4: 新增 EXPLAIN 类型**

`src/shared/types.ts` 文件末尾（`StatusSnapshot` 之后）加：

```ts
// ===== EXPLAIN 结果 =====
export interface ExplainRow {
  id: number | null
  selectType: string | null
  table: string | null
  type: string | null
  key: string | null
  rows: number | null
  extra: string | null
  [k: string]: string | number | null
}

export interface ExplainResult {
  ok: boolean
  rows: ExplainRow[]
  error?: string
  analyzed: boolean
  sql: string
}
```

- [ ] **Step 5: 新增 IPC 通道常量**

`src/shared/constants.ts` 的 `IPC_CHANNELS` 中 `MONITOR_KILL_PROCESS` 后加：

```ts
  MONITOR_EXPLAIN: 'monitor:explain',
```

- [ ] **Step 6: 类型检查**

Run: `npx tsc -p tsconfig.node.json`
Expected: 0 错误（main 侧引用类型处会因缺字段报错——`monitor.service.ts` 此时还没填 `totalQueries` 等，因此本步**预期会有错误**，记下数量，下一任务消除。若仅类型定义本身无误即可推进。）

> 说明：类型扩展后，`monitor.service.ts` 返回的对象缺新字段会报错，这在 Task 3 修复。本任务只需确保**类型定义本身语法正确**（无重复键、无语法错）。

- [ ] **Step 7: Commit**

```bash
git add src/shared/types.ts src/shared/constants.ts
git commit -m "refactor(monitor): 扩展监控共享类型与 EXPLAIN IPC 通道"
```

---

## Task 2: INNODB STATUS 解析器 + 自测脚本

**Files:**
- Modify: `src/main/services/monitor.service.ts`（文件底部加 `parseInnodbStatus` 函数，先不接线）
- Create: `scripts/test-innodb-parse.mjs`

**Interfaces:**
- Produces: `parseInnodbStatus(statusText: string): ParsedInnodb`，其中
  ```ts
  type ParsedInnodb = {
    bufferPoolPages: number; bufferPoolFreePages: number; bufferPoolHitRate: number
    bufferPoolReads: number; bufferPoolReadAhead: number
    pendingReads: number; pendingWrites: number
    rowInserts: number; rowUpdates: number; rowDeletes: number; rowReads: number
    lastDeadlock: string | null
  }
  ```

- [ ] **Step 1: 写解析器函数**

在 `src/main/services/monitor.service.ts` 文件末尾（`export const monitorService` 之前，`parseTimeToSeconds` 旁）加纯函数：

```ts
export interface ParsedInnodb {
  bufferPoolPages: number
  bufferPoolFreePages: number
  bufferPoolHitRate: number
  bufferPoolReads: number
  bufferPoolReadAhead: number
  pendingReads: number
  pendingWrites: number
  rowInserts: number
  rowUpdates: number
  rowDeletes: number
  rowReads: number
  lastDeadlock: string | null
}

/** 解析 SHOW ENGINE INNODB STATUS 文本；字段解析失败回退 0 / null，绝不抛错 */
export function parseInnodbStatus(text: string): ParsedInnodb {
  const m = (re: RegExp): number => {
    const hit = text.match(re)
    return hit ? Number(hit[1]) || 0 : 0
  }
  const hitRateMatch = text.match(/Buffer pool hit rate\s+(\d+)\s*\/\s*1000/)
  const deadlockMatch = text.match(/LATEST DETECTED DEADLOCK\s*\n([\s\S]*?)(?:\n\*\*\*|\nTRANSACTIONS|\n$)/)
  return {
    bufferPoolPages: m(/Buffer pool size\s+(\d+)/),
    bufferPoolFreePages: m(/Free buffers\s+(\d+)/),
    bufferPoolHitRate: hitRateMatch ? Math.round((Number(hitRateMatch[1]) / 1000) * 100) : 0,
    bufferPoolReads: m(/Pages read\s+(\d+)/),
    bufferPoolReadAhead: m(/read ahead\s+(\d+)/),
    pendingReads: m(/pending reads\s+(\d+)/),
    pendingWrites: m(/pending writes(?:\s+\w+)?\s+(\d+)/),
    rowInserts: m(/(\d+)\s+rows? inserted/),
    rowUpdates: m(/inserted, (\d+)\s+updated/),
    rowDeletes: m(/updated, (\d+)\s+deleted/),
    rowReads: m(/deleted, (\d+)\s+read/),
    lastDeadlock: deadlockMatch ? deadlockMatch[1].trim() : null
  }
}
```

- [ ] **Step 2: 写自测脚本**

Create `scripts/test-innodb-parse.mjs`:

```js
import assert from 'node:assert'
import { parseInnodbStatus } from '../src/main/services/monitor.service.ts'
```

> 注意：`.ts` 不能被 node 直接 import。本脚本改用**内联样本 + 复制函数**策略以保持零依赖可跑——将解析器逻辑以内联副本测试。实现时把上方 `parseInnodbStatus` 主体复制进脚本并导出测试。完整脚本：

```js
import assert from 'node:assert'

// 与 src/main/services/monitor.service.ts 中 parseInnodbStatus 保持一致的副本
function parseInnodbStatus(text) {
  const m = (re) => { const hit = text.match(re); return hit ? Number(hit[1]) || 0 : 0 }
  const hitRateMatch = text.match(/Buffer pool hit rate\s+(\d+)\s*\/\s*1000/)
  const deadlockMatch = text.match(/LATEST DETECTED DEADLOCK\s*\n([\s\S]*?)(?:\n\*\*\*|\nTRANSACTIONS|\n$)/)
  return {
    bufferPoolPages: m(/Buffer pool size\s+(\d+)/),
    bufferPoolFreePages: m(/Free buffers\s+(\d+)/),
    bufferPoolHitRate: hitRateMatch ? Math.round((Number(hitRateMatch[1]) / 1000) * 100) : 0,
    bufferPoolReads: m(/Pages read\s+(\d+)/),
    bufferPoolReadAhead: m(/read ahead\s+(\d+)/),
    pendingReads: m(/pending reads\s+(\d+)/),
    pendingWrites: m(/pending writes(?:\s+\w+)?\s+(\d+)/),
    rowInserts: m(/(\d+)\s+rows? inserted/),
    rowUpdates: m(/inserted, (\d+)\s+updated/),
    rowDeletes: m(/updated, (\d+)\s+deleted/),
    rowReads: m(/deleted, (\d+)\s+read/),
    lastDeadlock: deadlockMatch ? deadlockMatch[1].trim() : null
  }
}

const SAMPLE = `
=====================================
BUFFER POOL AND LRU MEMORY
=====================================
Total memory allocated 1234567890
Buffer pool size   8191
Free buffers       1024
Database pages     7167
Pending reads      5
Pending writes LRU 2, flush list 1, single page 0
Pages read 9876, created 321, written 6543
Pages read ahead 42
Buffer pool hit rate 985 / 1000
-------------------------------------
ROW OPERATIONS
0 queries inside InnoDB, 0 queries in queue
3 read views open inside InnoDB
100 rows inserted, 200 updated, 50 deleted, 9999 read
=====================================
LATEST DETECTED DEADLOCK
-------------------------------------
*** (1) TRANSACTION: UPDATE accounts SET balance = balance - 10 WHERE id = 1
*** (2) TRANSACTION: UPDATE accounts SET balance = balance + 10 WHERE id = 2
*** WE ROLL BACK TRANSACTION (2)
TRANSACTIONS
`

const r = parseInnodbStatus(SAMPLE)
assert.strictEqual(r.bufferPoolPages, 8191)
assert.strictEqual(r.bufferPoolFreePages, 1024)
assert.strictEqual(r.bufferPoolHitRate, 99) // round(985/1000*100)=99
assert.strictEqual(r.bufferPoolReads, 9876)
assert.strictEqual(r.bufferPoolReadAhead, 42)
assert.strictEqual(r.pendingReads, 5)
assert.strictEqual(r.pendingWrites, 2)
assert.strictEqual(r.rowInserts, 100)
assert.strictEqual(r.rowUpdates, 200)
assert.strictEqual(r.rowDeletes, 50)
assert.strictEqual(r.rowReads, 9999)
assert.ok(r.lastDeadlock && r.lastDeadlock.includes('TRANSACTION'), 'deadlock text captured')
assert.ok(!r.lastDeadlock.includes('TRANSACTIONS'), 'deadlock block stops before next section')

// 无死锁样本
const noDeadlock = parseInnodbStatus('Buffer pool size 100\n')
assert.strictEqual(noDeadlock.lastDeadlock, null)

console.log('✓ parseInnodbStatus 全部断言通过')
```

- [ ] **Step 3: 运行自测**

Run: `node scripts/test-innodb-parse.mjs`
Expected: `✓ parseInnodbStatus 全部断言通过`，退出码 0。

- [ ] **Step 4: 类型检查**

Run: `npx tsc -p tsconfig.node.json`
Expected: 不应**新增**错误（解析器是纯函数，新增导出类型 `ParsedInnodb` 合法；既有的因 Task 1 字段缺失报错维持原样）。

- [ ] **Step 5: Commit**

```bash
git add src/main/services/monitor.service.ts scripts/test-innodb-parse.mjs
git commit -m "feat(monitor): 新增 INNODB STATUS 解析器与自测脚本"
```

---

## Task 3: 后端服务字段补全 + explain + IPC/preload 桥接

**Files:**
- Modify: `src/main/services/monitor.service.ts`（`getServerStatus` / `getInnodbStatus` / `getSlowQueries` + 新增 `explain`）
- Modify: `src/main/ipc/monitor.ipc.ts`
- Modify: `src/main/preload.ts:148-`（monitor 段）

**Interfaces:**
- Consumes: Task 1 类型、Task 2 `parseInnodbStatus`
- Produces: `monitorService.explain(connId, sql, analyze): Promise<ExplainResult>`；`window.api.monitor.explain(connId, sql, analyze)`

- [ ] **Step 1: 改 `getServerStatus` 填充新字段**

`monitor.service.ts` 中 `getServerStatus` 的 `return { ... }` 里，在 `bufferPoolReadAhead: 0,` 处改为真实解析，并在末尾加 total 字段。把整个 return 替换为：

```ts
    const innodbText = await this.safeInnodbStatusText(connId)
    const parsed = parseInnodbStatus(innodbText)

    return {
      uptime,
      connections: Number(statusMap['Threads_connected'] || 0),
      maxConnections,
      qps,
      tps,
      slowQueries: Number(statusMap['Slow_queries'] || 0),
      bytesReceived: Number(statusMap['Bytes_received'] || 0),
      bytesSent: Number(statusMap['Bytes_sent'] || 0),
      threadsRunning: Number(statusMap['Threads_running'] || 0),
      threadsConnected: Number(statusMap['Threads_connected'] || 0),
      bufferPoolReads: parsed.bufferPoolReads,
      bufferPoolReadAhead: parsed.bufferPoolReadAhead,
      totalQueries: queries,
      totalWrites:
        Number(statusMap['Com_insert'] || 0) +
        Number(statusMap['Com_update'] || 0) +
        Number(statusMap['Com_delete'] || 0)
    }
```

并在类内加私有辅助（读取原文，失败返回空串）：

```ts
  private async safeInnodbStatusText(connId: string): Promise<string> {
    try {
      const rows = await connectionService.query<any>(connId, 'SHOW ENGINE INNODB STATUS')
      return rows[0]?.Status || ''
    } catch {
      return ''
    }
  }
```

> **性能注记**：因 `bufferPoolReads` 类型归属在 `ServerStatus`，`getServerStatus` 需查一次 `SHOW ENGINE INNODB STATUS`；而 hook 每轮也会调 `getInnodbStatus` 再查一次，故每轮轮询约 **2 次** 该查询。`SHOW ENGINE INNODB STATUS` 开销极低（5s 轮询可忽略），本计划接受此开销；如后续 profiling 显示压力，可加「按 connId + 1s TTL 缓存 INNODB 原文」优化，两方法共用缓存即可，无需改前端。

- [ ] **Step 2: 改 `getInnodbStatus` 用解析器**

替换 `getInnodbStatus` 整个方法为：

```ts
  async getInnodbStatus(connId: string): Promise<InnodbStatus> {
    const text = await this.safeInnodbStatusText(connId)
    const p = parseInnodbStatus(text)
    return {
      status: text,
      bufferPoolPages: p.bufferPoolPages,
      bufferPoolFreePages: p.bufferPoolFreePages,
      bufferPoolHitRate: p.bufferPoolHitRate,
      pendingReads: p.pendingReads,
      pendingWrites: p.pendingWrites,
      rowInserts: p.rowInserts,
      rowUpdates: p.rowUpdates,
      rowDeletes: p.rowDeletes,
      rowReads: p.rowReads,
      lastDeadlock: p.lastDeadlock
    }
  }
```

更新文件顶部 import，加入 `InnodbStatus`（若未引入）与确保 `parseInnodbStatus` 可见（同文件内定义，无需 import）。

- [ ] **Step 3: 改 `getSlowQueries` 补 execCount/avgQueryTime**

`getSlowQueries` 的 performance_schema 分支，`return rows.map(...)` 替换为：

```ts
      return rows.map((r: any) => {
        const execCount = Number(r.exec_count) || 0
        return {
          startTime: r.last_seen || '',
          user: '',
          host: '',
          queryTime: Math.round((r.query_time_sec || 0) * 100) / 100,
          lockTime: 0,
          rowsSent: r.rows_sent || 0,
          rowsExamined: r.rows_examined || 0,
          sql: (r.sql_text || '').substring(0, 500),
          database: r.db || '',
          execCount,
          avgQueryTime: execCount > 0 ? Math.round(((r.query_time_sec || 0) / execCount) * 100) / 100 : undefined
        }
      })
```

（slow_log fallback 分支保持原样，可选字段不填即可。）

- [ ] **Step 4: 新增 `explain` 方法**

在 `MonitorService` 类内 `killProcess` 之后加：

```ts
  /**
   * 执行只读 EXPLAIN（可选 ANALYZE）。仅允许单条、无分号语句。
   */
  async explain(connId: string, sql: string, analyze: boolean): Promise<ExplainResult> {
    const cleaned = sql.trim().replace(/;+$/, '')
    if (!cleaned || cleaned.includes(';')) {
      return { ok: false, rows: [], error: '仅支持单条 SQL 的 EXPLAIN', analyzed: analyze, sql }
    }
    try {
      const prefix = analyze ? 'EXPLAIN ANALYZE ' : 'EXPLAIN '
      const rows = await connectionService.query<any>(connId, prefix + cleaned)
      const mapped: ExplainRow[] = rows.map((r: any) => ({
        id: r.id ?? null,
        selectType: r.select_type ?? null,
        table: r.table ?? null,
        type: r.type ?? null,
        key: r.key ?? null,
        rows: r.rows ?? null,
        extra: r.Extra ?? r.extra ?? null,
        ...r
      }))
      return { ok: true, rows: mapped, analyzed: analyze, sql: cleaned }
    } catch (err: any) {
      return { ok: false, rows: [], error: err?.message || String(err), analyzed: analyze, sql: cleaned }
    }
  }
```

文件顶部 import 补 `ExplainRow, ExplainResult`（来自 `../../shared/types`）。

- [ ] **Step 5: 注册 IPC handler**

`src/main/ipc/monitor.ipc.ts` 在 `killProcess` handler 之后、`logger.info('Monitor IPC handlers registered')` 之前加：

```ts
  ipcMain.handle(
    IPC_CHANNELS.MONITOR_EXPLAIN,
    async (_event, connId: string, sql: string, analyze: boolean) => {
      return monitorService.explain(connId, sql, analyze)
    }
  )
```

- [ ] **Step 6: preload 桥接**

`src/main/preload.ts` 的 `monitor` 对象里 `killProcess` 之后加：

```ts
    explain: (connId: string, sql: string, analyze: boolean) =>
      ipcRenderer.invoke(IPC_CHANNELS.MONITOR_EXPLAIN, connId, sql, analyze)
```

- [ ] **Step 7: 类型检查**

Run: `npx tsc -p tsconfig.node.json`
Expected: 0 错误（Task 1 留下的字段缺失错误应全部消除）。

- [ ] **Step 8: Commit**

```bash
git add src/main/services/monitor.service.ts src/main/ipc/monitor.ipc.ts src/main/preload.ts
git commit -m "feat(monitor): 补全状态字段、Innodb 解析与 EXPLAIN 接口"
```

---

## Task 4: 前端预设阈值模块

**Files:**
- Create: `src/renderer/components/Monitor/thresholds.ts`

**Interfaces:**
- Produces: `Level = 'ok' | 'warn' | 'danger'`、`MONITOR_THRESHOLDS`、`level(metric, value): Level`、`levelColor(level): string`

- [ ] **Step 1: 写阈值模块**

```ts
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
  const d = MONITOR_THRESHOLDS[metric]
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
```

- [ ] **Step 2: 类型检查**

Run: `npx tsc -p tsconfig.web.json`
Expected: 0 错误。

- [ ] **Step 3: Commit**

```bash
git add src/renderer/components/Monitor/thresholds.ts
git commit -m "feat(monitor): 新增预设阈值判定模块"
```

---

## Task 5: 数据 hook useMonitorData（轮询 + 实时增量）

**Files:**
- Create: `src/renderer/components/Monitor/hooks/useMonitorData.ts`

**Interfaces:**
- Consumes: `window.api.monitor.*`（含 Task 3 的 explain 外的四个查询）、shared 类型
- Produces: `useMonitorData(connectionId): MonitorData`，`MonitorData` 见下

- [ ] **Step 1: 写 hook**

```ts
import { useState, useEffect, useRef, useCallback } from 'react'
import type { ServerStatus, ProcessInfo, SlowQueryInfo, InnodbStatus } from '../../../shared/types'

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
```

- [ ] **Step 2: 类型检查**

Run: `npx tsc -p tsconfig.web.json`
Expected: 0 错误。

- [ ] **Step 3: Commit**

```bash
git add src/renderer/components/Monitor/hooks/useMonitorData.ts
git commit -m "feat(monitor): 新增 useMonitorData 轮询与实时增量 hook"
```

---

## Task 6: 共享展示组件

**Files:**
- Create: `src/renderer/components/Monitor/components/KpiCard.tsx`
- Create: `src/renderer/components/Monitor/components/ThresholdBadge.tsx`
- Create: `src/renderer/components/Monitor/components/Gauge.tsx`
- Create: `src/renderer/components/Monitor/components/RateChart.tsx`
- Create: `src/renderer/components/Monitor/components/HealthTips.tsx`
- Create: `src/renderer/components/Monitor/components/ExplainResult.tsx`

**Interfaces:**
- Consumes: Task 4 `level/levelColor/Level`、Task 5 `RatePoint`、shared `ExplainResult/ServerStatus`
- Produces: `KpiCard`、`ThresholdBadge`、`Gauge`、`RateChart`、`HealthTips`、`ExplainResult`

- [ ] **Step 1: ThresholdBadge.tsx**

```tsx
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
```

- [ ] **Step 2: KpiCard.tsx**

```tsx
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
```

- [ ] **Step 3: Gauge.tsx（纯 SVG 环形）**

```tsx
import React from 'react'
import type { Level } from '../thresholds'

const STROKE: Record<Level, string> = {
  ok: 'var(--accent)', warn: 'var(--warning)', danger: 'var(--error)'
}

/** max<=1 时 value 视为 0~1 占比；max>1 时按 value/max 计占比，文本恒显示百分比 */
export const Gauge: React.FC<{ value: number; max?: number; level: Level; label: string }> = ({
  value, max = 100, level, label
}) => {
  const ratio = max > 0 ? Math.min(1, Math.max(0, value / max)) : 0
  const r = 34, circ = 2 * Math.PI * r
  const text = max <= 1 ? `${Math.round(ratio * 100)}%` : `${Math.round(ratio * 100)}%`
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
```

- [ ] **Step 4: RateChart.tsx（ECharts 封装）**

```tsx
import React, { useMemo } from 'react'
import ReactEChartsCore from 'echarts-for-react/lib/core'
import * as echarts from 'echarts/core'
import { LineChart } from 'echarts/charts'
import { GridComponent, TooltipComponent, LegendComponent } from 'echarts/components'
import { CanvasRenderer } from 'echarts/renderers'
import type { RatePoint } from '../hooks/useMonitorData'

echarts.use([LineChart, GridComponent, TooltipComponent, LegendComponent, CanvasRenderer])

export const RateChart: React.FC<{ history: RatePoint[]; isDark: boolean }> = ({ history, isDark }) => {
  const option = useMemo(() => {
    const axisLine = isDark ? '#3D3D3F' : '#E5E6EB'
    const textColor = '#86909C'
    const times = history.map(d => {
      const t = new Date(d.time)
      return `${String(t.getHours()).padStart(2, '0')}:${String(t.getMinutes()).padStart(2, '0')}:${String(t.getSeconds()).padStart(2, '0')}`
    })
    return {
      tooltip: { trigger: 'axis', backgroundColor: isDark ? '#232326' : '#fff', borderColor: axisLine, textStyle: { color: isDark ? '#F5F5F5' : '#1D2129', fontSize: 11 } },
      legend: { data: ['QPS', 'TPS'], textStyle: { color: textColor, fontSize: 11 }, top: 0, right: 10 },
      grid: { top: 30, left: 45, right: 15, bottom: 25 },
      xAxis: { type: 'category', data: times, axisLine: { lineStyle: { color: axisLine } }, axisLabel: { color: textColor, fontSize: 9 }, splitLine: { show: false } },
      yAxis: { type: 'value', axisLine: { show: false }, axisLabel: { color: textColor, fontSize: 9 }, splitLine: { lineStyle: { color: axisLine, type: 'dashed' } } },
      series: [
        { name: 'QPS', type: 'line', data: history.map(d => d.qps), smooth: true, symbol: 'none', lineStyle: { width: 2, color: '#165DFF' }, areaStyle: { color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [{ offset: 0, color: 'rgba(22,93,255,0.25)' }, { offset: 1, color: 'rgba(22,93,255,0.02)' }]) }, itemStyle: { color: '#165DFF' } },
        { name: 'TPS', type: 'line', data: history.map(d => d.tps), smooth: true, symbol: 'none', lineStyle: { width: 2, color: '#00B42A', type: 'dashed' }, areaStyle: { color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [{ offset: 0, color: 'rgba(0,180,42,0.15)' }, { offset: 1, color: 'rgba(0,180,42,0.02)' }]) }, itemStyle: { color: '#00B42A' } }
      ],
      animation: true, animationDuration: 300
    }
  }, [history, isDark])

  if (history.length < 2) {
    return <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%', color: 'var(--text-tertiary)', fontSize: 12 }}>等待数据采集中...</div>
  }
  return <ReactEChartsCore echarts={echarts} option={option} style={{ height: '100%', width: '100%' }} notMerge lazyUpdate />
}
```

- [ ] **Step 5: HealthTips.tsx**

```tsx
import React from 'react'
import type { ServerStatus } from '../../../shared/types'
import { level } from '../thresholds'

export const HealthTips: React.FC<{ status: ServerStatus | null; slowQueryCount: number }> = ({ status, slowQueryCount }) => {
  const tips: { text: string; tone: 'warn' | 'info' }[] = []
  if (status) {
    const connPct = status.maxConnections > 0 ? (status.connections / status.maxConnections) * 100 : 0
    if (level('connection', connPct) !== 'ok') {
      tips.push({ text: `连接使用率 ${Math.round(connPct)}%，接近上限，建议排查长连接`, tone: 'warn' })
    }
    // bufferPoolHitRate 需来自 innodb；此处用 status 占位（InnodbTab 内单独展示精确值）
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
```

- [ ] **Step 6: ExplainResult.tsx**

```tsx
import React from 'react'
import type { ExplainResult as ExplainResultData } from '../../../shared/types'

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
```

- [ ] **Step 7: 类型检查**

Run: `npx tsc -p tsconfig.web.json`
Expected: 0 错误。

- [ ] **Step 8: Commit**

```bash
git add src/renderer/components/Monitor/components/
git commit -m "feat(monitor): 新增监控共享展示组件"
```

---

## Task 7: 总览 Tab

**Files:**
- Create: `src/renderer/components/Monitor/tabs/OverviewTab.tsx`

**Interfaces:**
- Consumes: Task 5 `MonitorData`、Task 6 `KpiCard/Gauge/RateChart/HealthTips`、Task 4 `level`

- [ ] **Step 1: 写 OverviewTab**

```tsx
import React, { useMemo } from 'react'
import { Cpu, Zap, AlertTriangle, Clock, ArrowDown, ArrowUp, Activity } from 'lucide-react'
import type { MonitorData } from '../hooks/useMonitorData'
import { KpiCard } from '../components/KpiCard'
import { Gauge } from '../components/Gauge'
import { RateChart } from '../components/RateChart'
import { HealthTips } from '../components/HealthTips'
import { level } from '../thresholds'

const cardStyle: React.CSSProperties = { background: 'var(--bg-secondary)', borderRadius: 8, border: '1px solid var(--border-primary)', overflow: 'hidden' }
const titleStyle: React.CSSProperties = { padding: '8px 12px', borderBottom: '1px solid var(--border-primary)', fontSize: 12, fontWeight: 600 }

function formatUptime(s: number): string {
  const d = Math.floor(s / 86400), h = Math.floor((s % 86400) / 3600), m = Math.floor((s % 3600) / 60)
  if (d > 0) return `${d}d ${h}h ${m}m`
  if (h > 0) return `${h}h ${m}m`
  return `${m}m`
}
function formatBytes(b: number): string {
  if (!b) return '0 B'
  const k = 1024, i = Math.floor(Math.log(b) / Math.log(k))
  return parseFloat((b / Math.pow(k, i)).toFixed(1)) + ' ' + ['B', 'KB', 'MB', 'GB'][i]
}

export const OverviewTab: React.FC<{ data: MonitorData; isDark: boolean }> = ({ data, isDark }) => {
  const { status, realtime, rateHistory, innodb, slowQueries } = data
  const connPct = status && status.maxConnections > 0 ? (status.connections / status.maxConnections) * 100 : 0
  const hitRate = innodb?.bufferPoolHitRate ?? 100

  return (
    <div style={{ padding: 12, overflow: 'auto', height: '100%' }}>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5,1fr)', gap: 10, marginBottom: 14 }}>
        <KpiCard icon={<Cpu size={16} />} label="连接" value={status ? `${status.connections}/${status.maxConnections}` : '—'} level={level('connection', connPct)} />
        <KpiCard icon={<Zap size={16} />} label="实时 QPS" value={realtime.qps.toLocaleString()} accent="var(--success)" />
        <KpiCard icon={<Activity size={16} />} label="实时 TPS" value={realtime.tps.toLocaleString()} accent="var(--success)" />
        <KpiCard icon={<AlertTriangle size={16} />} label="慢查询" value={status ? status.slowQueries.toLocaleString() : '—'} accent={status && status.slowQueries > 0 ? 'var(--warning)' : 'var(--text-secondary)'} />
        <KpiCard icon={<Clock size={16} />} label="运行时间" value={status ? formatUptime(status.uptime) : '—'} accent="var(--text-secondary)" />
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1.7fr 1fr', gap: 10, marginBottom: 14 }}>
        <div style={{ ...cardStyle }}>
          <div style={titleStyle}>QPS / TPS 实时趋势</div>
          <div style={{ height: 200, padding: '4px 0' }}><RateChart history={rateHistory} isDark={isDark} /></div>
        </div>
        <div style={{ ...cardStyle, display: 'flex', flexDirection: 'column' }}>
          <div style={titleStyle}>资源使用</div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', flex: 1 }}>
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', borderRight: '1px solid var(--border-primary)' }}>
              <Gauge value={status?.connections ?? 0} max={status?.maxConnections ?? 1} level={level('connection', connPct)} label="连接使用率" />
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
              <Gauge value={hitRate} max={100} level={level('bufferPoolHitRate', hitRate)} label="缓冲池命中" />
            </div>
          </div>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
        <div style={{ ...cardStyle }}>
          <div style={titleStyle}>流量 · 线程</div>
          <div style={{ padding: '8px 12px', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '5px 10px', fontFamily: "'JetBrains Mono', monospace", fontSize: 11 }}>
            <span style={{ color: 'var(--text-tertiary)' }}><ArrowDown size={11} style={{ verticalAlign: 'middle' }} /> 接收</span><span>{status ? formatBytes(status.bytesReceived) : '—'}</span>
            <span style={{ color: 'var(--text-tertiary)' }}><ArrowUp size={11} style={{ verticalAlign: 'middle' }} /> 发送</span><span>{status ? formatBytes(status.bytesSent) : '—'}</span>
            <span style={{ color: 'var(--text-tertiary)' }}>活动线程</span><span>{status ? `${status.threadsRunning}/${status.threadsConnected}` : '—'}</span>
            <span style={{ color: 'var(--text-tertiary)' }}>缓冲池读</span><span>{status ? status.bufferPoolReads.toLocaleString() : '—'}</span>
          </div>
        </div>
        <div style={{ ...cardStyle }}>
          <div style={titleStyle}>健康提示</div>
          <div style={{ padding: '8px 12px' }}><HealthTips status={status} slowQueryCount={slowQueries.length} /></div>
        </div>
      </div>
    </div>
  )
}
```

- [ ] **Step 2: 类型检查**

Run: `npx tsc -p tsconfig.web.json`
Expected: 0 错误。

- [ ] **Step 3: Commit**

```bash
git add src/renderer/components/Monitor/tabs/OverviewTab.tsx
git commit -m "feat(monitor): 新增总览 Tab"
```

---

## Task 8: 进程 Tab（Arco Modal KILL + 高亮 + 筛选）

**Files:**
- Create: `src/renderer/components/Monitor/tabs/ProcessTab.tsx`

**Interfaces:**
- Consumes: Task 5 `MonitorData`、Task 4 `level`、`window.api.monitor.killProcess`、Arco `Modal`/`Message`

- [ ] **Step 1: 写 ProcessTab**

```tsx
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
```

- [ ] **Step 2: 类型检查**

Run: `npx tsc -p tsconfig.web.json`
Expected: 0 错误。

- [ ] **Step 3: Commit**

```bash
git add src/renderer/components/Monitor/tabs/ProcessTab.tsx
git commit -m "feat(monitor): 新增进程 Tab（Arco Modal KILL + 高亮 + 筛选）"
```

---

## Task 9: 慢查询 Tab（行内展开 + EXPLAIN）

**Files:**
- Create: `src/renderer/components/Monitor/tabs/SlowQueryTab.tsx`

**Interfaces:**
- Consumes: Task 5 `MonitorData`、Task 6 `ExplainResult`、Task 4 `level/levelColor`、`window.api.monitor.explain`、shared `ExplainResult`

- [ ] **Step 1: 写 SlowQueryTab**

```tsx
import React, { useState } from 'react'
import { ChevronDown, ChevronUp, Play } from 'lucide-react'
import type { MonitorData } from '../hooks/useMonitorData'
import type { ExplainResult as ExplainResultData } from '../../../shared/types'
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
```

- [ ] **Step 2: 类型检查**

Run: `npx tsc -p tsconfig.web.json`
Expected: 0 错误。

- [ ] **Step 3: Commit**

```bash
git add src/renderer/components/Monitor/tabs/SlowQueryTab.tsx
git commit -m "feat(monitor): 新增慢查询 Tab（行内展开 + EXPLAIN）"
```

---

## Task 10: InnoDB Tab

**Files:**
- Create: `src/renderer/components/Monitor/tabs/InnodbTab.tsx`

**Interfaces:**
- Consumes: Task 5 `MonitorData`、Task 4 `level/levelColor`

- [ ] **Step 1: 写 InnodbTab**

```tsx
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
  const { innodb, rowRates } = data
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
          <Stat label="读" value={innodb ? innodb.bufferPoolReads?.toLocaleString() ?? '—' : '—'} />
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
```

- [ ] **Step 2: 类型检查**

Run: `npx tsc -p tsconfig.web.json`
Expected: 0 错误。

- [ ] **Step 3: Commit**

```bash
git add src/renderer/components/Monitor/tabs/InnodbTab.tsx
git commit -m "feat(monitor): 新增 InnoDB Tab"
```

---

## Task 11: Dashboard 外壳重写（工具栏 + Tab 切换 + 接线）

**Files:**
- Modify: `src/renderer/components/Monitor/Dashboard.tsx`（整体重写）

**Interfaces:**
- Consumes: Task 5 `useMonitorData`、Tasks 7-10 四个 Tab、`{ tabId, connectionId }` props（对外不变）

- [ ] **Step 1: 重写 Dashboard.tsx**

整体替换 `src/renderer/components/Monitor/Dashboard.tsx`：

```tsx
import React, { useMemo, useState } from 'react'
import { Activity, RefreshCw } from 'lucide-react'
import { useMonitorData } from './hooks/useMonitorData'
import { OverviewTab } from './tabs/OverviewTab'
import { ProcessTab } from './tabs/ProcessTab'
import { SlowQueryTab } from './tabs/SlowQueryTab'
import { InnodbTab } from './tabs/InnodbTab'

interface DashboardProps { tabId: string; connectionId: string }

const REFRESH_INTERVALS = [
  { label: '5秒', value: 5000 },
  { label: '10秒', value: 10000 },
  { label: '30秒', value: 30000 },
  { label: '手动', value: 0 }
]
type TabKey = 'overview' | 'slow' | 'process' | 'innodb'
const TABS: { key: TabKey; label: string }[] = [
  { key: 'overview', label: '总览' },
  { key: 'process', label: '进程' },
  { key: 'slow', label: '慢查询' },
  { key: 'innodb', label: 'InnoDB' }
]

const Dashboard: React.FC<DashboardProps> = ({ connectionId }) => {
  const data = useMonitorData(connectionId)
  const [tab, setTab] = useState<TabKey>('overview')

  const isDark = useMemo(() => {
    if (typeof document === 'undefined') return true
    const bg = getComputedStyle(document.documentElement).getPropertyValue('--bg-primary').trim()
    return bg && bg !== '#FFFFFF' && bg !== '#ffffff'
  }, [])

  const btn: React.CSSProperties = { height: 24, padding: '0 8px', border: '1px solid var(--border-primary)', borderRadius: 4, background: 'transparent', color: 'var(--text-secondary)', cursor: 'pointer', fontSize: 11, display: 'flex', alignItems: 'center', gap: 3 }
  const sel: React.CSSProperties = { height: 24, padding: '0 4px', border: '1px solid var(--border-primary)', borderRadius: 4, background: 'var(--bg-input)', color: 'var(--text-primary)', fontSize: 11, outline: 'none' }
  const tabBtn = (active: boolean): React.CSSProperties => ({
    padding: '4px 12px', fontSize: 12, fontWeight: active ? 600 : 400, border: 'none', cursor: 'pointer',
    color: active ? 'var(--accent)' : 'var(--text-secondary)', background: 'transparent',
    borderBottom: active ? '2px solid var(--accent)' : '2px solid transparent'
  })

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%', overflow: 'hidden' }}>
      {/* 工具栏 */}
      <div style={{ height: 36, display: 'flex', alignItems: 'center', padding: '0 10px', gap: 6, background: 'var(--bg-secondary)', borderBottom: '1px solid var(--border-primary)', flexShrink: 0 }}>
        <Activity size={14} style={{ color: 'var(--accent)' }} />
        <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-primary)' }}>性能监控</span>
        <div style={{ flex: 1 }} />
        <select value={data.interval} onChange={e => data.setIntervalMs(Number(e.target.value))} style={sel}>
          {REFRESH_INTERVALS.map(i => <option key={i.value} value={i.value}>{i.label}</option>)}
        </select>
        <button onClick={() => data.setPaused(!data.paused)} style={btn}>{data.paused ? '▶ 继续' : '⏸ 暂停'}</button>
        <button onClick={() => data.refresh()} disabled={data.loading} style={btn}>
          <RefreshCw size={13} className={data.loading ? 'animate-spin' : ''} /> 刷新
        </button>
      </div>
      {/* Tab 切换 */}
      <div style={{ display: 'flex', gap: 4, padding: '0 10px', background: 'var(--bg-secondary)', borderBottom: '1px solid var(--border-primary)' }}>
        {TABS.map(t => <button key={t.key} style={tabBtn(tab === t.key)} onClick={() => setTab(t.key)}>{t.label}</button>)}
      </div>
      {/* 内容 */}
      <div style={{ flex: 1, overflow: 'hidden', background: 'var(--bg-primary)' }}>
        {tab === 'overview' && <OverviewTab data={data} isDark={isDark} />}
        {tab === 'process' && <ProcessTab data={data} connectionId={connectionId} onKilled={() => {}} />}
        {tab === 'slow' && <SlowQueryTab data={data} connectionId={connectionId} />}
        {tab === 'innodb' && <InnodbTab data={data} />}
      </div>
    </div>
  )
}

export default Dashboard
```

- [ ] **Step 2: 类型检查（双端）**

Run: `npx tsc -p tsconfig.node.json`
Run: `npx tsc -p tsconfig.web.json`
Expected: 均 0 错误。

- [ ] **Step 3: 构建校验**

Run: `npm run build`
Expected: `✓ 构建完成`（main / preload / renderer 三端均成功）。

- [ ] **Step 4: Commit**

```bash
git add src/renderer/components/Monitor/Dashboard.tsx
git commit -m "feat(monitor): Dashboard 重写为 4-Tab 外壳"
```

---

## Task 12: 最终验证与手动核对清单

**Files:** 无新文件（验证为主）

- [ ] **Step 1: 全量类型检查 + 构建**

Run: `npx tsc -p tsconfig.node.json && npx tsc -p tsconfig.web.json && npm run build`
Expected: 两端 0 错误 + `✓ 构建完成`。

- [ ] **Step 2: 解析器自测**

Run: `node scripts/test-innodb-parse.mjs`
Expected: `✓ parseInnodbStatus 全部断言通过`。

- [ ] **Step 3: 手动核对（在 dev 中开监控 Tab）**

启动 `npm run dev`，连一个真实 MySQL，开「性能监控」Tab，逐项确认：

1. **总览**：KPI 卡有值；QPS/TPS 折线随负载起伏（非平线）；连接/命中双仪表显示百分比；切换 5s↔10s 或暂停→恢复无尖刺。
2. **进程**：表格按时间降序；>10s 行橙底；筛选下拉 + 搜索框生效；KILL 弹 Arco Modal，确认后该进程消失 + Message 提示。
3. **慢查询**：点行行内展开；徽章/完整 SQL/复制/EXPLAIN 齐全；EXPLAIN 出表（slow_log 真实语句成功；digest 失败给可读错误）；ANALYZE 勾选后列变化。
4. **InnoDB**：缓冲池/行操作/挂起 I/O 字段有值；行操作「实时每秒」随负载变；死锁块展示或「暂无」；原文折叠可展开。
5. **健康提示**：连接率高时出现警告项。

- [ ] **Step 4: 最终提交（如有微调）**

```bash
git add -A
git commit -m "chore(monitor): 验证通过后的微调"
```

---

## Self-Review 已记录

- **Spec 覆盖**：4-Tab（T7-T11）、实时 QPS/TPS（T5）、EXPLAIN（T3+T9）、进程 Modal KILL（T8）、InnoDB 解析（T2+T3+T10）、阈值（T4）、类型/IPC（T1+T3）——spec 各节均有对应任务。
- **占位符扫描**：无 TBD/TODO；每步均含可执行命令与完整代码。
- **类型一致性**：`useMonitorData` 返回的 `MonitorData` 字段名（`rateHistory`/`realtime`/`rowRates`/`interval`/`setIntervalMs`/`paused`/`setPaused`）在 T7-T11 消费处一致；`level`/`levelColor` 跨 T4/T7/T8/T9/T10 一致；`ExplainResult` 组件与 shared 类型同名但分属不同空间（组件 vs 类型），T9 中类型用 `ExplainResult as ExplainResultData` 别名避免冲突。

# 性能监控优化 · 设计文档

- **日期**: 2026-06-30
- **分支**: `feat/monitor-optimization`（基于 `main`）
- **范围**: 重做「性能监控」交互与 UI（方向 C 交互体验 + D UI 重做）
- **状态**: 待评审

## 1. 目标

把现有「性能监控」从单页堆叠升级为 **4-Tab 分类仪表盘**，修复关键正确性 bug，并增强慢查询/进程/InnoDB 的交互与数据深度。

## 2. 背景与现状

**入口**: 工具栏「性能监控」按钮 → `openTab('monitor', ...)`。

**当前实现**:
- 后端 `src/main/services/monitor.service.ts` + `src/main/ipc/monitor.ipc.ts`：`getServerStatus` / `getProcessList` / `getSlowQueries` / `getInnodbStatus` / `getStatusVariables` / `killProcess`。
- 前端 `src/renderer/components/Monitor/Dashboard.tsx`（501 行单文件）：4 张 KPI 卡 + QPS/TPS 折线 + Innodb/服务器指标卡 + 进程表 + 慢查询折叠表，5s 轮询。

**主要问题**:
1. **QPS/TPS 是「启动以来平均值」**：`qps = Queries / Uptime`，导致趋势折线几乎是一条平线，失去实时监控意义。
2. `ServerStatus.bufferPoolReads` / `bufferPoolReadAhead` 与 `InnodbStatus.pendingReads` / `pendingWrites` **被硬编码为 0**，类型在但没填值。
3. 慢查询/进程无 EXPLAIN、无筛选、KILL 用原生 `confirm()`。
4. `getStatusVariables` 后端有但前端从未暴露。
5. 单文件 501 行、职责过多，难维护。

## 3. 范围

**In scope**
- 4-Tab 重构（总览 / 进程 / 慢查询 / InnoDB）。
- 慢查询行内展开 + 一键 EXPLAIN。
- 进程表筛选 + Arco Modal KILL 确认 + 长时间运行高亮。
- InnoDB 数据补全（缓冲池 reads/read-ahead、行操作速率、pending I/O、最近死锁）+ 原文折叠。
- QPS/TPS 实时增量计算。
- 预设阈值告警系统。

**Out of scope**（明确不做）
- 复制延迟监控（`SHOW REPLICA STATUS`）——主从场景才用得上，暂不加。
- 阈值进「设置页」可调——本版用预设常量。
- 性能监控指标的告警通知（桌面通知/声音）。
- 历史快照持久化（关闭 Tab 即丢）。

## 4. 架构：文件结构

`Dashboard.tsx` 拆为外壳 + 4 Tab + 共享组件：

```
src/renderer/components/Monitor/
  Dashboard.tsx                 # 外壳：工具栏 + Tab 切换 + 轮询调度（useMonitorData）
  hooks/
    useMonitorData.ts           # 轮询 + 实时增量计算，返回 status/processes/slowQueries/innodb/realtime
  tabs/
    OverviewTab.tsx             # KPI 行 + 实时折线 + 双仪表 + 流量 + 健康提示
    ProcessTab.tsx              # 进程表 + 筛选 + KILL 弹窗
    SlowQueryTab.tsx            # 慢查询表 + 行内展开 + EXPLAIN
    InnodbTab.tsx               # 缓冲池 / 行操作 / pending I/O / 死锁 / 原文
  components/
    KpiCard.tsx                 # KPI 卡（含阈值配色）
    Gauge.tsx                   # SVG 环形仪表（复用 ECharts gauge 或纯 SVG，见 §10）
    RateChart.tsx               # ECharts 实时 QPS/TPS 折线封装
    HealthTips.tsx              # 阈值规则汇总的健康提示卡
    ExplainResult.tsx           # EXPLAIN 结果表（含 ANALYZE 切换、错误态）
    ThresholdBadge.tsx          # ok/warn/danger 徽章
  thresholds.ts                 # 预设阈值常量 + level() 判定函数
```

**共享原则**: 每个单元单一职责，通过 props 通信，可独立理解。`useMonitorData` 是唯一的数据源，各 Tab 只消费。

## 5. 类型变更（`src/shared/types.ts`）

```ts
// 扩展：增原始累计计数（供前端算实时增量）
export interface ServerStatus {
  uptime: number
  connections: number
  maxConnections: number
  qps: number              // 后端仍返回（lifetime 平均，作首帧回退）
  tps: number              // 同上
  slowQueries: number
  bytesReceived: number
  bytesSent: number
  threadsRunning: number
  threadsConnected: number
  bufferPoolReads: number       // 由 getServerStatus 从 Innodb 解析填入（不再恒 0）
  bufferPoolReadAhead: number
  totalQueries: number          // 新增：SHOW GLOBAL STATUS 的 Queries 原值
  totalWrites: number           // 新增：Com_insert+Com_update+Com_delete 原值
}

export interface ProcessInfo { /* 不变 */ }

// 扩展：补行操作与死锁
export interface SlowQueryInfo {
  // 现有字段...
  execCount?: number   // 新增（可选）：performance_schema digest 的 COUNT_STAR
  avgQueryTime?: number // 新增（可选）：SUM_TIMER_WAIT/COUNT_STAR 平均耗时
}

export interface InnodbStatus {
  status: string                 // 原始全文（折叠展示）
  bufferPoolPages: number
  bufferPoolFreePages: number
  bufferPoolHitRate: number      // 百分比 0~100
  pendingReads: number           // 已存在字段，补真实解析（不再恒 0）
  pendingWrites: number          // 同上
  rowInserts: number             // 新增：累计行插入（ROW OPERATIONS）
  rowUpdates: number
  rowDeletes: number
  rowReads: number
  lastDeadlock: string | null    // 新增：LATEST DETECTED DEADLOCK 文本块，无则 null
}

// 新增：EXPLAIN 结果
export interface ExplainRow {
  id: number | null
  selectType: string | null
  table: string | null
  type: string | null
  key: string | null
  rows: number | null
  extra: string | null
  [k: string]: string | number | null   // ANALYZE 额外列（actual_rows / loops / timing...）
}
export interface ExplainResult {
  ok: boolean
  rows: ExplainRow[]
  error?: string            // EXPLAIN 失败时的可读错误
  analyzed: boolean         // 是否 ANALYZE
  sql: string
}
```

> 注：`bufferPoolReads`/`bufferPoolReadAhead` **保留在 `ServerStatus`**（前端总览卡引用），不复制进 `InnodbStatus`。两者由同一个 `parseInnodbStatus()` 从一次 `SHOW ENGINE INNODB STATUS` 解析填入——`getServerStatus` 复用该解析器的 reads/read-ahead，`getInnodbStatus` 取其余字段，避免重复查询。

## 6. IPC 与 preload 变更

**`src/shared/constants.ts`** 新增通道：
```ts
MONITOR_EXPLAIN: 'monitor:explain',
```

**`src/main/ipc/monitor.ipc.ts`** 新增 handler：
```ts
ipcMain.handle(IPC_CHANNELS.MONITOR_EXPLAIN,
  async (_e, connId: string, sql: string, analyze: boolean) =>
    monitorService.explain(connId, sql, analyze))
```

**`src/main/preload.ts`** `monitor` 暴露：
```ts
explain: (connId: string, sql: string, analyze: boolean) =>
  ipcRenderer.invoke(IPC_CHANNELS.MONITOR_EXPLAIN, connId, sql, analyze),
```
其余 `getStatus` / `getProcessList` / `getSlowQueries` / `getInnodbStatus` / `killProcess` 不变（`getStatusVariables` 暂不接线前端，留后端备用）。

## 7. 后端服务变更（`monitor.service.ts`）

### 7.1 `getServerStatus`
- 在现有 `SHOW GLOBAL STATUS` 基础上，`statusMap` 已有 `Queries`/`Com_insert`/`Com_update`/`Com_delete` → 填入新的 `totalQueries` / `totalWrites`。
- `bufferPoolReads` / `bufferPoolReadAhead`：复用下方 `parseInnodbStatus()` 的解析结果（调用一次 `SHOW ENGINE INNODB STATUS`，与 `getInnodbStatus` 共享解析器），不再返回 0。

### 7.2 新增 `explain(connId, sql, analyze)`
```ts
async explain(connId, sql, analyze): Promise<ExplainResult> {
  // 仅允许 EXPLAIN（防注入）：拼前缀校验 sql 不含分号多语句
  const realSql = `EXPLAIN ${analyze ? 'ANALYZE ' : ''}${sql}`
  const rows = await connectionService.query(connId, realSql)
  return { ok: true, rows: mapRows(rows), analyzed: analyze, sql }
  // 捕获异常 → { ok:false, error: msg, rows:[], analyzed, sql }
}
```
- **安全**: `sql` 来自慢查询记录，拼 `EXPLAIN` 前做轻量校验——拒绝含 `;` 的多语句、拒绝非 SELECT 开头以外的危险前缀（实际 EXPLAIN 对 DDL 也可，但多语句需拦）。详细规则在实现时确定，原则是**只允许单条只读 EXPLAIN**。

### 7.3 抽出 `parseInnodbStatus(statusText)` 解析器
集中解析 `SHOW ENGINE INNODB STATUS` 文本，供 `getInnodbStatus` 与 `getServerStatus` 复用：
- **缓冲池**: `Buffer pool size (\d+)` / `Free buffers (\d+)` / `Buffer pool hit rate (\d+)/1000`（`hitRate = N/1000*100`，四舍五入）。
- **缓冲池读**: buffer pool 段 `(\d+) reads, (\d+) creates, (\d+) written` 中 reads 与 read-ahead（如该行有 `read ahead` 则取对应数）。
- **pending I/O**: `PENDING BUFFER POOL READS` 与 pending writes 段落数值。
- **行操作**: `ROW OPERATIONS` 段 `(\d+) inserts, (\d+) updates, (\d+) deletes, (\d+) reads`（累计值）。
- **死锁**: 截取 `LATEST DETECTED DEADLOCK` 到下一空行之间的文本块，无则 `null`。

> INNODB STATUS 文本格式因 MySQL 版本略有差异，解析器用宽松正则 + 解析失败字段回退 0，绝不抛错。

### 7.4 `getSlowQueries`
- performance_schema 分支补 `execCount`（`COUNT_STAR`）/ `avgQueryTime`（`SUM_TIMER_WAIT/COUNT_STAR`）→ 填入 `SlowQueryInfo`。
- 其余不变。

## 8. 实时 QPS/TPS 计算方案（关键修复）

**位置**: 前端 `useMonitorData`（每个 Tab 实例各自维护 prev，多 Tab 不互相污染）。

```ts
const prevRef = useRef<{ ts: number; q: number; w: number } | null>(null)

// 每次 refresh 后：
if (prevRef.current && now - prevRef.current.ts > 0) {
  const dt = (now - prevRef.current.ts) / 1000
  realtimeQps = Math.max(0, Math.round((status.totalQueries - prevRef.current.q) / dt))
  realtimeTps = Math.max(0, Math.round((status.totalWrites - prevRef.current.w) / dt))
} else {
  realtimeQps = status.qps   // 首帧回退后端平均值
  realtimeTps = status.tps
}
prevRef.current = { ts: now, q: status.totalQueries, w: status.totalWrites }
// 折线历史 push {time: now, qps: realtimeQps, tps: realtimeTps}，保留 60 点
```

**边界**:
- 切换刷新间隔 / 暂停→恢复时：重置 `prevRef = null`，下一帧用回退值，避免大 Δ 导致尖刺。
- `totalQueries` 回绕或重启（uptime 变小）→ 当次跳过 push。
- 折线需 ≥2 点才绘制（沿用现状）。

## 9. 前端各 Tab 设计

### 9.1 总览 Tab（`OverviewTab.tsx`）
- **KPI 行（5 卡）**：连接 `x/max`、实时 QPS、实时 TPS、慢查询数、运行时间；配色随阈值。
- **图表行**：左 `RateChart`（QPS/TPS 实时折线，60 采样，沿用现有渐变/暗色样式）；右 `Gauge` ×2（连接使用率、缓冲池命中率）。
- **底部**：流量/线程卡（接收、发送、活动线程、历史峰值 `Max_used_connections`）+ `HealthTips` 健康提示卡。
- 数据来自 `useMonitorData` 的 `status` / `realtime`。

### 9.2 进程 Tab（`ProcessTab.tsx`）
- 表格列沿用（ID/用户/主机/库/命令/时间/状态/SQL/操作），默认按 `time` 降序。
- **顶部筛选**: 命令类型下拉（全部/Query/Sleep/Kill/…）+ 关键字搜索（匹配 SQL/用户/库）。
- **长时间运行高亮**: `time > 10s` 整行浅橙底（阈值见 §10）。
- **KILL**: 点击 → Arco `Modal.confirm`（标题 + 进程 ID + SQL 预览），确认后 `api.monitor.killProcess`，成功后刷新并 Message 提示。替换原生 `confirm()`/`alert()`。
- 进程多时用 `react-virtuoso` 虚拟化（项目已装）。

### 9.3 慢查询 Tab（`SlowQueryTab.tsx`）
- 表格列：数据库 / 耗时(阈值配色) / 扫描行 / 返回行 / 执行次数（digest 有则显示） / SQL。
- **行内展开**: 点行 → 该行下方展开详情区：徽章（耗时/扫描行/执行次数）+ 完整 SQL（`JetBrains Mono`，可滚动）+ 复制按钮 + `▶ EXPLAIN` + `ExplainResult`。
- `▶ EXPLAIN` → 调 `api.monitor.explain`，结果渲染 `ExplainResult`；加载/错误态自处理。
- 同一时刻可展开多条（每行独立 `expanded` state）。
- **复制**: `navigator.clipboard.writeText(sql)`。

### 9.4 InnoDB Tab（`InnodbTab.tsx`）
- **缓冲池卡**: 总页 / 空闲页 / 命中率（阈值配色）/ reads / read-ahead。
- **行操作卡**: 插入/更新/删除/读取（显示「累计 + 实时/s」——实时/s 由前端对累计值做增量，同 §8 思路，但本 Tab 自维护 prev，不与总览耦合）。
- **pending I/O 卡**: pending reads / writes。
- **最近死锁**: `lastDeadlock` 非空则展示文本块（等宽，浅红底），否则显示「暂无死锁」。
- **原始状态**: 底部折叠 `SHOW ENGINE INNODB STATUS` 全文。

## 10. EXPLAIN 设计与限制

- 默认 `EXPLAIN`；提供「ANALYZE 实测耗时」开关（MySQL 8.0+），ANALYZE 行展示 `actual_rows/loops/timing`。
- `ExplainResult` 失败态：在详情区内显示错误（如「digest 已规整化（含 `?`），EXPLAIN 失败：{msg}，建议在 SQL 编辑器对真实查询执行」），不阻塞其它行。
- **已知限制**: `performance_schema` digest 的 `DIGEST_TEXT` 已规整化（字面量替换为 `?`、可能缺库名前缀），直接 `EXPLAIN` 常失败；`mysql.slow_log` 的 `sql_text` 是真实语句，EXPLAIN 成功率高。优先用 slow_log 文本，digest 失败时给可读提示。

## 11. 阈值系统（`thresholds.ts`）

预设常量 + 判定函数，**不进设置页**：
```ts
export const MONITOR_THRESHOLDS = {
  connection: { warn: 60, danger: 80, unit: '%' },          // 使用率
  bufferPoolHitRate: { warn: 97, danger: 90, unit: '%', invert: true }, // 低于 warn 提示
  slowQuery: { warn: 1, danger: 5, unit: 's' },
  processTime: { warn: 10, danger: 60, unit: 's' },
}
export type Level = 'ok' | 'warn' | 'danger'
export function level(metric: keyof typeof MONITOR_THRESHOLDS, value: number): Level
```
- `HealthTips` 汇总：连接率、缓冲池命中率、累计慢查询生成提示项。
- 颜色映射：ok=默认/绿、warn=橙、danger=红，走 CSS 变量 `--success/--warning/--error`。

## 12. 验证计划

- **类型/构建**: `tsc` 双 tsconfig（node + web）0 错误 + `npm run build`（electron-vite 三端）成功。项目无单元测试框架，构建为唯一自动化校验。
- **解析自测（可选）**: `scripts/test-innodb-parse.mjs`，内置一份 `SHOW ENGINE INNODB STATUS` 样本文本，断言 `parseInnodbStatus` 各字段非 0、死锁块截取正确。
- **手动**: 开监控 Tab 验——
  1. QPS/TPS 折线随负载起伏（非平线）。
  2. 切刷新间隔/暂停恢复无尖刺。
  3. 慢查询 EXPLAIN（slow_log 真实语句）出表；digest 失败给可读错误。
  4. 进程 KILL 走 Arco Modal；>10s 行高亮。
  5. InnoDB 各字段有值、死锁块展示/原文折叠。
  6. 健康提示卡随阈值变。

## 13. 假设与未决

- **假设**: 用户回答的「可以」= 不加复制延迟、阈值用预设值（不进设置页）。若要复制延迟或可调阈值，作为后续迭代。
- **未决**: `Gauge` 用 ECharts gauge 还是纯 SVG——实现时定，倾向复用现有 ECharts 依赖（减少新组件）。
- **未决**: EXPLAIN 的多语句/危险前缀校验具体规则在实现 §7.2 时细化，原则是「只允许单条只读 EXPLAIN」。

## 14. 变更文件清单（预估）

- 类型: `src/shared/types.ts`
- 常量/IPC/preload: `src/shared/constants.ts`、`src/main/ipc/monitor.ipc.ts`、`src/main/preload.ts`
- 后端: `src/main/services/monitor.service.ts`
- 前端（新增）: `Monitor/hooks/useMonitorData.ts`、`tabs/*.tsx`×4、`components/*.tsx`×6、`thresholds.ts`
- 前端（重写）: `Monitor/Dashboard.tsx`（瘦身成外壳）
- 可选脚本: `scripts/test-innodb-parse.mjs`

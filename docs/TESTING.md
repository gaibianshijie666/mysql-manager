# 系统测试说明

> 测试框架：Vitest 1.6.1 ｜ 运行命令：`npm test`（`npx vitest run`）｜ 全量结果：**16 文件 / 180 用例 全部通过** ｜ 覆盖率：`npm run test:coverage`

本文件梳理各测试文件的覆盖范围，可直接作为毕业设计「系统测试」章节的依据。

## 一、测试总览

| # | 测试文件 | 用例数 | 被测模块 | 策略 |
|---|---------|--------|---------|------|
| 1 | `src/main/utils/crypto.test.ts` | 9 | 密码 AES-256-GCM 加解密 | 纯逻辑，零 mock |
| 2 | `src/main/services/table.test.ts` | 14 | 表设计 DDL 生成器 `generateDdl` | 纯逻辑，零 mock |
| 3 | `src/main/services/monitor/innodb-parser.test.ts` | 4 | InnoDB 状态文本解析 | 纯逻辑，零 mock（既有） |
| 4 | `src/renderer/components/Monitor/thresholds.test.ts` | 2 | 监控阈值分级 | 纯逻辑，零 mock（既有） |
| 5 | `src/main/services/agent/tools/sql-generator.test.ts` | 13 | AI Agent：SQL 执行/生成/取结构 | mock connectionService + metadataService |
| 6 | `src/main/services/agent/tools/sql-optimizer.test.ts` | 7 | AI Agent：执行计划分析 | mock connectionService |
| 7 | `src/main/services/agent/tools/inspector.test.ts` | 19 | AI Agent：数据库健康巡检 | mock connectionService |
| 8 | `src/main/services/agent/tools/data-insight.test.ts` | 7 | AI Agent：表数据洞察 | mock connectionService + metadataService |
| 9 | `src/main/services/agent/prompts/system.test.ts` | 4 | AI Agent：系统提示词构建 | 纯逻辑 |
| 10 | `src/main/services/agent/agent.service.test.ts` | 19 | AI Agent：编排循环/审批/设置/对话/Key 加密 | mock local-db + llmService + electron |
| 11 | `src/main/services/monitor.service.test.ts` | 20 | 性能监控：qps/tps 派生 + EXPLAIN 安全校验 | mock connectionService |
| 12 | `src/main/services/er-diagram.service.test.ts` | 9 | ER 图：外键/命名约定关系推断 | mock connectionService |
| 13 | `src/main/services/backup.service.test.ts` | 5 | 备份恢复：mysqldump/mysql 路径探测与兜底 | mock child_process + fs + mysql-bin |
| 14 | `src/main/services/user.service.test.ts` | 17 | 用户管理：SQL 拼接防注入 + GRANT 解析 | mock connectionService |
| 15 | `src/main/utils/mysql-bin.test.ts` | 12 | 工具二进制路径解析（PATH/自定义路径） | 纯逻辑（依赖真实 fs） |
| 16 | `src/main/utils/mysql-escape.test.ts` | 19 | SQL 标识符/账号转义 + 权限白名单 | 纯逻辑，零 mock |
| | **合计** | **180** | | |

## 二、分模块覆盖说明

### 1. 密码加密（`crypto.ts`）— 9 用例
覆盖连接密码的 AES-256-GCM 加解密，重点验证安全性：
- 加解密往返一致（含中文、emoji、空串、超长文本）
- 每次加密因 IV 随机产生不同密文
- 密文格式校验（`iv:tag:cipher` 三段、IV/TAG 各 32 位 hex）
- **完整性保护**：篡改 IV / TAG / 密文内容 / 截断，解密均抛错（GCM 认证标签）
- 格式错误抛 `Invalid encrypted format`

### 2. 表设计 DDL 生成（`table.service.generateDdl`）— 14 用例
覆盖可视化建表生成的 CREATE TABLE 语句：
- 列定义：类型/NOT NULL/NULL/AUTO_INCREMENT/DEFAULT/COMMENT/ON UPDATE
- 类型渲染：VARCHAR(n)/DECIMAL(p,s)/ENUM/SET、无长度类型
- DEFAULT 处理：CURRENT_TIMESTAMP / NULL / 字符串（**单引号转义，防 SQL 注入**）
- 约束：主键（含多列）、普通索引、唯一索引、外键（ON DELETE/ON UPDATE）
- 表后缀：ENGINE/CHARSET/COLLATE/COMMENT（comment 内单引号转义）
- 表名 `` `schema`.`name` `` 引用格式

### 3. AI Agent — SQL 生成与执行（`sql-generator.ts`）— 13 用例
**论文创新点核心模块**，覆盖 LLM Function Calling 的安全闸门：
- `detectRiskLevel` 风险分级（6 类）：SELECT/SHOW/EXPLAIN→read；INSERT/UPDATE/DELETE→write；TRUNCATE/DROP DATABASE→dangerous；CREATE/ALTER/DROP→ddl；未知→write；大小写/前导空格不敏感
- `execute_sql`：只读放行执行并格式化结果；**写操作被拒绝并提示改用 generate_write_sql**；执行异常返回错误文本
- `generate_write_sql`：返回带代码块/说明/预估行数/风险等级的待确认结果
- `get_schema`：单表渲染字段+索引、全库渲染表列表、异常分支

### 4. AI Agent — 执行计划分析（`sql-optimizer.ts`）— 7 用例
覆盖 `analyze_query_plan` 的优化建议规则：
- type=ALL 全表扫描 → 警告
- Using filesort / Using temporary → 警告
- 扫描行数 > 100000 → 警告
- 正常计划无警告、显示 ✅
- 多行计划逐行渲染、EXPLAIN 抛错容错

### 5. AI Agent — 数据库健康巡检（`inspector.ts`）— 19 用例
覆盖 7 类自动化巡检 + 健康评分 + 容错：
- 连接数（ratio 分级：>0.8 error / >0.5 warning / ok）
- 慢查询数量（>1000 / >100 / ok）
- 缓存命中率（<90% / <95% / ok / **0 请求兜底不崩溃**）
- 未使用索引、冗余索引（存在即 warning）
- 死锁检测（正则匹配 INNODB STATUS 文本）
- 磁盘使用（空数据兜底、总量阈值）
- 健康评分公式 `max(0, 100 - error×15 - warning×5)`
- `categories` 过滤、不传则执行全部 7 类
- **容错：单个检查抛错记 warning、不中断其余检查**

### 6. AI Agent — 表数据洞察（`data-insight.ts`）— 7 用例
覆盖自动化数据质量分析：
- 0 行 → 直接返回「无数据」
- 正常数据：总行数/列 NULL 率统计/满分质量
- NULL 率 > 50% → 质量分 -10 并记录异常
- 检测到重复 → 质量分 -15 并记录异常
- 多异常叠加累减、**质量分下限保护 ≥ 0**
- 分析过程抛错 → 返回错误文本

### 7. 系统提示词构建（`prompts/system.ts`）— 4 用例
覆盖 DB Agent 的系统提示词：
- 包含核心能力（NL→SQL、SQL 优化、健康巡检）与安全规则（写操作需确认、中文交互、危险操作警告）
- 未提供 schema 时提示用 get_schema 获取
- 提供 schema 时拼入「当前数据库结构」段
- 不同入参产出不同 prompt

### 8. AI Agent 编排（`agent.service.ts`）— 19 用例 【论文创新点核心】
覆盖 LLM Agent 的编排循环与人在回路审批机制：
- **设置管理**：无配置→默认值、JSON 损坏→默认值（容错）、正常解析、写入后可读回
- **Key 加密**：apiKey 经 AES-256-GCM 加密落盘（不存明文）、读取时解密、空 Key 不加密、兼容旧版明文
- **对话管理**：无数据→空数组、JSON 损坏→空数组（容错）、增删查
- **审批机制**：`approveSql`/`rejectApproval` 配对消费 pending；无 pending 时幂等不抛错
- **主入口编排**：未配 apiKey→提示并退出、已配→进入 agent 循环、对话标题取消息前 30 字、chatStream 抛错→推送 error 且对话仍保存

### 9. 性能监控（`monitor.service.ts`）— 20 用例
覆盖监控派生计算与安全校验（答辩亮点：EXPLAIN 安全拦截）：
- **qps/tps 派生**：`queries/uptime`、`(insert+update+delete)/uptime`、uptime=0 不除零、max_connections 默认 151
- 进程列表字段映射与空值兜底
- 慢查询：performance_schema 主路径 + avgQueryTime 计算、`exec_count=0` 不除零、主路径失败→fallback slow_log、两条都失败→空数组
- InnoDB 状态透传、状态变量聚合、KILL 生成
- **`explain` 安全校验（重点）**：空/多语句分号→拒绝；ANALYZE 非 SELECT/WITH→**拦截写操作**；尾部分号清理放行；ANALYZE+SELECT→拼 `EXPLAIN ANALYZE`；字段映射（`select_type`→`selectType`、`Extra`→`extra`）；执行抛错容错

### 10. ER 图推断（`er-diagram.service.ts`）— 9 用例
覆盖 ER 图自动生成与关系推断算法（答辩亮点）：
- 外键路径：节点生成、字段映射（PRI/auto_increment）、网格布局坐标、外键边生成与去重
- **命名约定推断算法（重点）**：`xxx_id` 列 + 存在对应表→推断 inferred 边；目标表不存在→不生成；自引用→不生成；多 `xxx_id`→多边；重复列去重；无 `_id` 后缀不参与推断

## 二·补：测试覆盖率报告

> 工具：`@vitest/coverage-v8@1.6.1` ｜ 命令：`npm run test:coverage` ｜ 统计范围：`src/main/**`（排除渲染层组件）

### 整体覆盖率（基线 → 终态）

| 指标 | 基线（75 测试） | 终态（180 测试） | 提升 |
|------|----------------|-----------------|------|
| 语句覆盖率 % Stmts | 19.61% | **43.48%** | +23.87 |
| 分支覆盖率 % Branch | 79.51% | **79.23%** | -0.28（新增 IO 层文件稀释分母，核心模块分支覆盖仍高） |
| 函数覆盖率 % Funcs | 29.52% | **53.95%** | +24.43 |

### 核心业务模块覆盖率（终态，按重要性）

| 模块 | % Stmts | % Branch | % Funcs | 说明 |
|------|---------|----------|---------|------|
| `agent/prompts/system.ts` | **100%** | 100% | 100% | 系统提示词，全覆盖 |
| `agent/prompts/tools.ts` | **100%** | 100% | 100% | 工具定义数据 |
| `agent/tools/inspector.ts` | **100%** | 92.31% | 100% | 健康巡检 |
| `agent/tools/sql-optimizer.ts` | **100%** | 82.35% | 100% | 执行计划分析 |
| `agent/tools/data-insight.ts` | **100%** | 90.48% | 100% | 数据洞察 |
| `agent/tools/sql-generator.ts` | **98.68%** | 78.57% | 100% | SQL 执行闸门 |
| `services/er-diagram.service.ts` | **100%** | 95% | 100% | ER 图推断 |
| `services/agent.service.ts` | **86.32%** | 80% | 93.75% | Agent 编排（论文核心） |
| `services/monitor.service.ts` | **98.50%** | 75.95% | 100% | 监控派生+安全校验 |
| `services/user.service.ts` | **98.92%** | 86.67% | 100% | 用户管理 SQL 转义 |
| `utils/mysql-escape.ts` | **100%** | 92.31% | 100% | 标识符/账号转义与权限白名单 |
| `utils/mysql-bin.ts` | **89.32%** | 71.43% | 85.71% | 二进制路径解析 |
| `services/backup.service.ts` | **65.24%** | 44% | 100% | 备份恢复（IO 层，覆盖路径探测与进度事件） |
| `utils/crypto.ts` | **100%** | 71.43% | 100% | 密码/API Key 加密 |
| `services/monitor/innodb-parser.ts` | **100%** | 88.89% | 100% | InnoDB 解析 |

### 测试充分性说明
- **AI Agent 创新点全链路覆盖**：从系统提示词 → 工具定义 → 6 个工具执行 → 编排循环 → 人在回路审批，覆盖率达 85%–100%。
- **答辩亮点逻辑 100% 覆盖**：EXPLAIN 写操作安全拦截、ER 命名约定推断、SQL 风险分级、健康评分公式均有针对性用例。
- **未覆盖部分**（属集成/IO 层，不在单测范围）：`connection.service`（真实连接池）、`*.ipc.ts`（Electron IPC）、`llm.service`（依赖外部 API）、`main/index.ts`/`preload.ts`（Electron 启动）。这些可通过端到端测试（Playwright）补充。

## 三、测试策略说明

### Mock 范式
对依赖数据库的 AI Agent 工具，采用 Vitest 的 `vi.mock()` 工厂模式隔离 `connectionService` / `metadataService`：
```ts
vi.mock('../../connection.service', () => ({
  connectionService: { query: vi.fn() }
}))
```
再用 `vi.mocked(connectionService.query).mockResolvedValue(...)` 或 `mockImplementation` 按 SQL 内容分流注入测试数据，实现**无需真实 MySQL 即可验证全部业务分支**。

### 分层原则
- **纯逻辑优先**：crypto / DDL 生成 / 文本解析 / 阈值分级 等无副作用模块零 mock，测试稳定且快。
- **有依赖模块精准 mock**：仅 mock最外层 IO 单例（connectionService），保留被测业务逻辑真实运行。
- **不 mock logger**：经实测 electron-log 在 Node 测试环境可正常加载，降低 mock 面。

## 四、运行方式

```bash
# 全量运行
npx vitest run

# 单文件运行
npx vitest run src/main/services/agent/tools/inspector.test.ts

# watch 模式（开发时）
npx vitest
```

## 五、后续可扩展（未纳入本次范围）
- Electron IPC handler 集成测试（需 IPC mock）
- React 组件渲染测试（需 jsdom + @testing-library）
- 端到端测试（Playwright，已有 `.playwright-mcp` 基础设施）

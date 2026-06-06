# 数据库 Agent 设计文档

> 日期：2026-06-06
> 状态：已批准
> 范围：MySQL Manager V1 Agent 功能

## 1. 概述

在现有 MySQL Manager 工具中集成一个 AI Agent，定位为「AI DBA」，具备对话式交互 + 主动运维两种能力。用户可以通过自然语言与数据库交互，同时 Agent 能主动发现问题并给出建议。

### 核心决策

| 决策项 | 选择 |
|--------|------|
| AI 后端 | DeepSeek API（云端） |
| 交互模式 | 侧边对话面板 + 独立 AgentCenter 页面 |
| 执行策略 | 建议生成 + 用户确认后执行 |
| 架构方式 | 一体化内置，复用现有 Service 层 |

## 2. 整体架构

```
┌─────────────────────────────────────────────────────┐
│                    Renderer (React)                  │
│                                                      │
│  ┌──────────────┐  ┌──────────────────────────────┐ │
│  │  AgentChat    │  │  AgentCenter                 │ │
│  │  (侧边对话)   │  │  (独立页面)                   │ │
│  │  - 快速问答    │  │  - 巡检报告                   │ │
│  │  - 生成SQL    │  │  - 数据洞察看板                │ │
│  │  - 优化建议    │  │  - 历史记录                   │ │
│  └──────┬───────┘  └──────────┬───────────────────┘ │
│         │   IPC (electron ipc)  │                    │
├─────────┼──────────────────────┼────────────────────┤
│         ▼                      ▼                    │
│              Main Process (Node.js)                  │
│                                                      │
│  ┌─────────────────────────────────────────────────┐│
│  │              AgentService (核心调度)              ││
│  │  - 对话管理（上下文、多轮记忆）                     ││
│  │  - Tool 调度（决定调哪个工具）                      ││
│  │  - 执行审批（高风险操作需确认）                     ││
│  └──────────┬────────────────────┬──────────────────┘│
│             │                     │                   │
│  ┌──────────▼──────┐  ┌─────────▼─────────────────┐ │
│  │  LlmService      │  │  Agent Tools (6个)         │ │
│  │  - DeepSeek API  │  │  ① SqlGenerator           │ │
│  │  - 流式响应      │  │  ② SqlOptimizer           │ │
│  │  - Token 管理    │  │  ③ DbQa                   │ │
│  │  - 错误重试      │  │  ④ SchemaAnalyzer         │ │
│  │                  │  │  ⑤ Inspector              │ │
│  │                  │  │  ⑥ DataInsight            │ │
│  └─────────────────┘  └──────────┬──────────────────┘ │
│                                  │                    │
│         ┌────────────────────────┘                    │
│         ▼ 复用现有服务                                │
│  ┌─────────────────────────────────────┐             │
│  │  现有 Services                       │             │
│  │  query / metadata / monitor / etc.  │             │
│  └─────────────────────────────────────┘             │
└─────────────────────────────────────────────────────┘
```

## 3. Agent Tool 统一接口

```typescript
interface AgentTool {
  name: string;           // 工具名称
  description: string;    // 给 LLM 的描述（用于 function calling）
  parameters: JSONSchema; // 输入参数定义

  execute(params: any, context: AgentContext): Promise<ToolResult>;
}

interface AgentContext {
  connectionId: string;
  database: string;
  conversationHistory: Message[];
}

interface ToolResult {
  content: string;           // 文本回复
  sql?: string;              // 待执行 SQL（可选）
  riskLevel?: RiskLevel;     // 风险等级（可选）
  data?: any;                // 结构化数据（可选，用于图表等）
}
```

## 4. 六个 Agent Tool 详细设计

### 4.1 SqlGenerator — 自然语言转 SQL

**输入**：用户自然语言描述（如「查一下每个部门工资最高的3个人」）

**流程**：
1. 获取当前数据库的表结构（复用 `metadata.service`）
2. 将表结构 + 用户意图组装 Prompt 发给 DeepSeek
3. DeepSeek 返回 SQL + 解释
4. 用户确认 → 执行（复用 `query.service`）
5. 结果返回渲染层展示

**Prompt 策略**：注入 `SHOW TABLES` + `DESC table` 结果作为 schema context。

### 4.2 SqlOptimizer — SQL 优化建议

**输入**：一段 SQL 或来自慢查询日志的 SQL

**流程**：
1. 获取 SQL 的 `EXPLAIN` 执行计划
2. 获取相关表的索引信息、表大小、行数
3. 组装 Prompt：SQL + EXPLAIN + 索引 + 表统计 → DeepSeek
4. 返回优化建议（改写 SQL、建议加索引等）
5. 生成优化后的 SQL，用户确认后可执行

### 4.3 DbQa — 智能问答

**输入**：用户提问（如「这张 orders 表有多少数据」「当前有哪些活跃连接」）

**流程**：
1. Agent 分析问题意图，决定需要查询什么
2. 自动生成并执行查询 SQL（如 `SELECT COUNT(*)`、`SHOW PROCESSLIST`）
3. 将查询结果 + 原始问题发给 DeepSeek 组织自然语言回答
4. 返回给用户

**特点**：无需用户写任何 SQL，Agent 自己查自己答。

### 4.4 SchemaAnalyzer — 表结构分析

**输入**：用户指定某张表，或 Agent 主动分析

**流程**：
1. 获取表的完整 DDL（字段、类型、索引、外键）
2. 获取数据采样（前几行）和统计信息
3. DeepSeek 分析：字段类型是否合理、缺失索引、范式问题、命名规范
4. 生成分析报告 + 改进建议
5. 建议的 ALTER SQL 可确认执行

### 4.5 Inspector — 主动巡检

**触发方式**：用户手动触发 / 定时自动巡检

**检查项**：

| 检查项 | 数据来源 |
|--------|----------|
| 连接数是否接近上限 | `SHOW VARIABLES` + `SHOW STATUS` |
| 慢查询数量和 TOP SQL | `slow_log` / `sys.statements` |
| 磁盘使用率 | `information_schema.TABLES` |
| 缓存命中率 | `SHOW STATUS LIKE 'Key%'` |
| 未使用索引 | `sys.schema_unused_indexes` |
| 冗余索引 | `sys.schema_redundant_indexes` |
| 死锁检测 | `SHOW ENGINE INNODB STATUS` |

**输出**：巡检报告（健康评分 + 各项结果 + 建议），在 AgentCenter 页面展示。

### 4.6 DataInsight — 数据洞察

**输入**：用户指定表或 Agent 自动发现

**流程**：
1. 获取表的数据分布（NULL 率、唯一值数、值域范围）
2. 检测数据异常（重复数据、孤立的关联数据、类型不一致）
3. 发现趋势（时间序列字段的变化趋势）
4. 数据质量评分
5. DeepSeek 生成洞察报告

## 5. LlmService + DeepSeek 集成

### API 配置

- 接口：`https://api.deepseek.com/v1/chat/completions`
- 模型：`deepseek-chat`（通用）/ `deepseek-coder`（SQL/代码更强）
- 协议：与 OpenAI API 兼容

### 核心能力

| 模块 | 职责 |
|------|------|
| 流式响应 | SSE 逐 token 返回，渲染层实时打字效果 |
| Function Calling | 用 DeepSeek 的 tool_choice 让 Agent 自动选择调用哪个 Tool |
| 上下文管理 | 维护对话历史，超出 Token 限制时自动截断早期消息 |
| Schema 注入 | 每次调用自动带上当前数据库的表结构作为 System Prompt |
| 重试机制 | API 限流/超时自动重试 3 次，指数退避 |
| 费用追踪 | 记录每次调用的 Token 用量，展示消耗统计 |

### Function Calling 循环

```
用户提问
   │
   ▼
DeepSeek API（带上 tools 定义 + schema + 对话历史）
   │
   ├── 返回文本 → 直接展示给用户
   │
   └── 返回 tool_calls → 执行对应 Tool
                            │
                            ▼
                     Tool 返回结果
                            │
                            ▼
                   再次调用 DeepSeek（带上 Tool 结果）
                            │
                            ▼
                   DeepSeek 生成最终回答 → 展示
```

## 6. 执行审批机制

### 风险分级

```typescript
type RiskLevel = 'read' | 'write' | 'ddl' | 'dangerous';

const RISK_CONFIG = {
  read:      { auto: true,  label: '查询' },     // SELECT, SHOW, EXPLAIN
  write:     { auto: false, label: '数据变更' },  // INSERT, UPDATE, DELETE
  ddl:       { auto: false, label: '结构变更' },  // CREATE, ALTER, DROP
  dangerous: { auto: false, label: '高危操作' },  // TRUNCATE, DROP TABLE, DROP DATABASE
};
```

### 审批流程

1. Agent 生成 SQL → 通过 `node-sql-parser`（项目已有依赖）解析判断风险等级
2. `read` → 直接执行，结果展示
3. `write/ddl/dangerous` → 前端弹出确认对话框，展示 SQL + 影响分析
4. 用户点确认 → 执行；点取消 → 丢弃

## 7. 渲染层 UI 设计

### 7.1 侧边 AgentChat（快速对话）

- 可折叠/展开的面板，固定在主界面右侧
- 支持多轮对话，流式打字效果
- 内联展示审批确认（SQL + 预估影响行数）
- 底部输入框 + 发送按钮

### 7.2 独立 AgentCenter 页面

侧边栏导航包含：
- **总览**：健康评分卡片 + 关键指标
- **巡检**：巡检报告列表 + 详情
- **洞察**：数据洞察看板 + 趋势图
- **对话**：完整对话历史（与侧边 Chat 共享）
- **设置**：Agent 配置

## 8. 用户配置

在设置页面新增 Agent 配置项：

| 配置项 | 说明 |
|--------|------|
| DeepSeek API Key | 用户自己的 Key，本地 AES-256 加密存储（复用现有 `crypto.ts`） |
| 模型选择 | deepseek-chat / deepseek-coder |
| 自动巡检 | 开/关 + 巡检间隔（每天/每周） |
| 风险确认等级 | 可自定义哪些风险等级需要确认 |

## 9. 文件结构

```
src/
├── main/
│   ├── services/
│   │   ├── agent/
│   │   │   ├── agent.service.ts       # Agent 核心调度
│   │   │   ├── llm.service.ts         # DeepSeek API 封装
│   │   │   ├── tools/
│   │   │   │   ├── index.ts           # Tool 注册表
│   │   │   │   ├── sql-generator.ts   # ① 自然语言转SQL
│   │   │   │   ├── sql-optimizer.ts   # ② SQL优化建议
│   │   │   │   ├── db-qa.ts           # ③ 智能问答
│   │   │   │   ├── schema-analyzer.ts # ④ 表结构分析
│   │   │   │   ├── inspector.ts       # ⑤ 主动巡检
│   │   │   │   └── data-insight.ts    # ⑥ 数据洞察
│   │   │   └── prompts/
│   │   │       ├── system.ts          # 系统 Prompt 模板
│   │   │       └── tools.ts           # Tool 描述 Prompt
│   │   └── ...（现有 services 不变）
│   ├── ipc/
│   │   ├── agent.ipc.ts               # 新增：Agent IPC Handler
│   │   └── ...（现有 IPC 不变）
│   └── ...（现有文件不变）
│
├── renderer/
│   ├── components/
│   │   ├── AgentChat/                 # 侧边对话面板
│   │   │   ├── AgentChat.tsx
│   │   │   ├── MessageBubble.tsx
│   │   │   ├── ApprovalCard.tsx       # 执行审批卡片
│   │   │   └── ChatInput.tsx
│   │   ├── AgentCenter/               # 独立 Agent 页面
│   │   │   ├── AgentCenter.tsx        # 主页面
│   │   │   ├── OverviewPanel.tsx      # 总览
│   │   │   ├── InspectionPanel.tsx    # 巡检报告
│   │   │   ├── InsightPanel.tsx       # 数据洞察
│   │   │   ├── ChatHistory.tsx        # 完整对话
│   │   │   └── AgentSettings.tsx      # Agent 设置
│   │   └── ...（现有组件不变）
│   ├── hooks/
│   │   ├── use-agent.ts               # 新增：Agent 状态 Hook
│   │   └── ...（现有 hooks 不变）
│   └── stores/
│       ├── agent-store.ts             # 新增：Agent Zustand Store
│       └── ...（现有 stores 不变）
│
└── shared/
    ├── types.ts                       # 新增 Agent 相关类型
    └── constants.ts                   # 新增 Agent 相关常量
```

## 10. 非目标（V1 不做）

- 多 LLM 后端支持（V2 考虑）
- Agent 插件系统
- MCP 协议支持
- 多数据库支持（当前仅 MySQL）
- Agent 训练/微调

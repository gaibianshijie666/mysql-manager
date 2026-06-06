# MySQL 数据库管理工具 — 系统设计文档

> 版本: v2.0  
> 日期: 2026-06-05  
> 技术栈: Electron 30+ / React 18 / TypeScript 5 / Vite

---

## 一、项目概述

### 1.1 项目目标

设计并实现一个功能完善、界面精美的 MySQL 数据库图形化管理工具。对标 Navicat / DBeaver 的功能覆盖，追求现代化的 UI 体验。

### 1.2 目标用户

| 用户类型 | 典型场景 |
|---------|---------|
| 数据库管理员 (DBA) | 日常运维、性能监控、备份恢复、权限管理 |
| 后端开发工程师 | 数据库设计、SQL 开发调试、数据浏览 |
| 数据分析师 | 查询数据、导出报表 |
| 数据库学习者 | 学习 SQL、理解数据库结构 |

### 1.3 核心价值

- **零成本**：完全免费开源
- **高颜值**：基于 Web 技术，UI 美观程度接近 Web 产品
- **易用**：学习成本低，操作直观
- **跨平台**：Windows / macOS / Linux 全平台支持

---

## 二、需求分析

### 2.1 功能需求

#### P0 — 必须实现（核心功能）

| 编号 | 功能 | 描述 |
|------|------|------|
| F01 | 连接管理 | 创建/编辑/删除 MySQL 连接，支持分组管理，连接测试，密码加密存储 |
| F02 | 数据库浏览 | 树形结构浏览服务器→数据库→表→字段→索引，支持视图、存储过程、触发器 |
| F03 | SQL 编辑器 | Monaco Editor 内嵌，语法高亮、自动补全、多标签页、SQL 格式化、执行计划 |
| F04 | 表管理 | 可视化创建/修改/删除表，字段编辑，主键/索引/外键管理，DDL 预览 |
| F05 | 数据管理 | 可视化 CRUD，分页浏览，条件筛选，行内编辑，批量操作 |

#### P1 — 重要功能

| 编号 | 功能 | 描述 |
|------|------|------|
| F06 | 数据导入导出 | SQL / CSV / JSON / Excel 格式，支持结构和数据 |
| F07 | 用户权限管理 | 可视化管理 MySQL 用户，GRANT/REVOKE 操作，权限矩阵 |
| F08 | 备份恢复 | mysqldump 集成，可视化备份恢复向导，进度显示 |

#### P2 — 增强功能

| 编号 | 功能 | 描述 |
|------|------|------|
| F09 | 性能监控 | 服务器状态总览、进程列表、慢查询日志、实时图表 |
| F10 | ER 图生成 | 自动分析外键关系，交互式实体关系图，支持导出 |
| F11 | 查询历史 | 记录所有执行过的 SQL，支持搜索回溯，收藏常用查询 |

### 2.2 非功能需求

| 编号 | 需求 | 指标 |
|------|------|------|
| NF01 | 响应时间 | UI 操作 < 100ms，常规查询 < 2s，大数据量分页展示 |
| NF02 | 并发连接 | 同时管理 10+ 个 MySQL 实例，每个实例独立连接池 |
| NF03 | 数据安全 | 密码 AES-256 加密存储，SQL 参数化查询防注入 |
| NF04 | 跨平台 | Windows / macOS / Linux 均可运行 |
| NF05 | 稳定性 | 长时间运行无内存泄漏，Renderer 异常不影响 Main Process |
| NF06 | 可扩展性 | 插件化架构，预留 PostgreSQL/SQLite 等数据库扩展接口 |

---

## 三、技术选型

### 3.1 最终方案：Electron + React + TypeScript

选择此方案的核心原因：

1. **UI 美观度最高**：React + Ant Design / Arco Design 能做出接近 Web 产品的精美界面
2. **前端生态丰富**：Monaco Editor、ECharts、React Flow 等成熟组件直接可用
3. **开发效率高**：TypeScript 类型安全，Vite 热更新快，React 组件化开发
4. **桌面能力**：Electron Main Process 可直接调用 Node.js 生态，文件系统、子进程、网络全支持
5. **用户明确不介意内存占用**，消除了 Electron 最大的劣势

### 3.2 技术栈明细

| 层级 | 组件 | 技术 | 版本 | 用途 |
|------|------|------|------|------|
| **桌面框架** | Electron | electron | 30+ | 桌面应用容器，Node.js 后端能力 |
| **前端框架** | UI 库 | React | 18.x | 组件化 UI 开发 |
| **语言** | TypeScript | typescript | 5.x | 类型安全 |
| **构建** | Bundler | Vite + electron-vite | 最新 | 快速 HMR，双进程打包 |
| **UI 组件库** | 设计系统 | Arco Design | 2.x | 精美的企业级 UI 组件（比 Ant Design 更现代） |
| **图标** | 图标库 | Lucide React | 最新 | 轻量美观的 SVG 图标 |
| **状态管理** | Store | Zustand | 4.x | 轻量、简洁的状态管理 |
| **样式方案** | CSS-in-JS | Tailwind CSS + CSS Modules | 3.x / - | 原子化 CSS + 组件级样式隔离 |
| **路由** | Tab 管理 | 自实现 | - | 多标签页工作区（非 URL 路由） |
| **SQL 编辑器** | 代码编辑 | Monaco Editor | 0.47+ | VS Code 同款编辑器内核 |
| **SQL 解析** | 解析器 | node-sql-parser | 4.x | SQL 语法解析与格式化 |
| **图表** | 可视化 | ECharts | 5.x | 性能监控图表 |
| **ER 图** | 关系图 | React Flow | 11.x | 交互式 ER 图渲染 |
| **MySQL** | 数据库驱动 | mysql2 | 3.x | Promise 化 MySQL 连接，支持连接池 |
| **SSH 隧道** | SSH | ssh2 | 1.x | SSH 隧道连接远程 MySQL |
| **本地存储** | 配置库 | electron-store | 8.x | JSON 文件持久化应用配置 |
| **本地数据库** | 关系库 | better-sqlite3 | 11.x | 高性能 SQLite，存储连接配置和查询历史 |
| **文件操作** | 文件选择 | electron dialog API | - | 原生文件选择对话框 |
| **子进程** | 备份恢复 | child_process | Node 内置 | 调用 mysqldump/mysql CLI |
| **Excel** | 电子表格 | ExcelJS | 4.x | Excel 导入导出 |
| **CSV** | CSV | PapaParse | 5.x | CSV 解析和生成 |
| **加密** | 密码加密 | crypto (Node 内置) | - | AES-256-GCM 加密 |
| **日志** | 日志 | electron-log | 5.x | 双进程日志记录 |
| **测试** | 单元测试 | Vitest + React Testing Library | 最新 | 快速测试框架 |
| **打包** | 安装包 | electron-builder | 24+ | 跨平台安装包生成 |

### 3.3 Arco Design vs Ant Design 选择理由

| 维度 | Arco Design | Ant Design |
|------|------------|------------|
| 视觉风格 | 更现代、简洁、年轻化 | 偏企业/后台风格 |
| 定制能力 | CSS 变量 + Token 系统 | ConfigProvider + Token |
| 组件质量 | 数据表格、Tree 性能好 | 组件数量更多 |
| 体积 | 按需加载更轻 | 略重 |
| **选择** | ✅ Arco Design | — |

选择 Arco Design 是因为它视觉效果更现代，与"追求 UI 美观"的目标更匹配。

---

## 四、系统架构设计

### 4.1 Electron 双进程架构

Electron 应用天然分为两个进程，我们按职责严格划分：

```
┌─────────────────────────────────────────────────────────────────┐
│                    Main Process (Node.js)                        │
│                    系统层 · 后端能力 · 数据库操作                    │
│                                                                  │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────────┐      │
│  │ IPC Handlers  │  │ MySQL Engine │  │ Local SQLite     │      │
│  │               │  │              │  │                   │      │
│  │ ipcMain.handle│  │ mysql2 pool  │  │ better-sqlite3   │      │
│  │ 路由分发      │  │ 连接池管理    │  │ 连接配置存储      │      │
│  └──────┬───────┘  │ 查询执行      │  │ 查询历史          │      │
│         │          │ 元数据获取    │  │ 应用设置          │      │
│         │          └──────────────┘  └──────────────────┘      │
│         │          ┌──────────────┐  ┌──────────────────┐      │
│         │          │ Import/Export│  │ Backup Service    │      │
│         │          │ SQL/CSV/JSON │  │ mysqldump wrapper │      │
│         │          │ Excel 处理   │  │ 进度回调          │      │
│         │          └──────────────┘  └──────────────────┘      │
│         │          ┌──────────────┐                             │
│         │          │ SSH Tunnel   │  electron-log               │
│         │          │ ssh2 隧道    │  crypto (AES-256)           │
│         │          └──────────────┘                             │
├─────────┼────────────────────────────────────────────────────────┤
│         │  IPC Bridge (ipcRenderer ↔ ipcMain)                    │
│         │  preload.js 暴露安全 API                                │
├─────────┼────────────────────────────────────────────────────────┤
│         ▼                                                        │
│                    Renderer Process (Chromium)                    │
│                    UI 展示 · 用户交互 · 状态管理                     │
│                                                                  │
│  ┌──────────────────────────────────────────────────────┐       │
│  │                   React App                           │       │
│  │  ┌──────────┐  ┌──────────┐  ┌──────────┐           │       │
│  │  │ 主布局    │  │ 连接面板  │  │ 工作区    │           │       │
│  │  │ MainLayout│  │ Sidebar  │  │ Workspace│           │       │
│  │  └──────────┘  └──────────┘  └──────────┘           │       │
│  │                                                      │       │
│  │  ┌─────────────────────────────────────────────┐     │       │
│  │  │              Tab Pages                       │     │       │
│  │  │ SQL编辑器 | 数据浏览 | 表设计 | 监控 | ...   │     │       │
│  │  └─────────────────────────────────────────────┘     │       │
│  │                                                      │       │
│  │  ┌─────────────────────────────────────────────┐     │       │
│  │  │            Zustand Stores                    │     │       │
│  │  │ connectionStore | queryStore | uiStore       │     │       │
│  │  └─────────────────────────────────────────────┘     │       │
│  └──────────────────────────────────────────────────────┘       │
│                                                                  │
│  Monaco Editor │ Arco Design │ ECharts │ React Flow             │
└─────────────────────────────────────────────────────────────────┘
```

### 4.2 IPC 通信设计

Main Process 和 Renderer Process 通过 IPC Bridge 通信。使用 `contextBridge` 安全暴露 API。

#### Preload 脚本 (暴露给渲染进程的 API)

```typescript
// preload.ts
const api = {
  // 连接管理
  connection: {
    test: (config: ConnectionConfig) => ipcRenderer.invoke('connection:test', config),
    save: (config: ConnectionConfig) => ipcRenderer.invoke('connection:save', config),
    delete: (id: string) => ipcRenderer.invoke('connection:delete', id),
    list: () => ipcRenderer.invoke('connection:list'),
    connect: (id: string) => ipcRenderer.invoke('connection:connect', id),
    disconnect: (id: string) => ipcRenderer.invoke('connection:disconnect', id),
  },

  // 元数据
  metadata: {
    listDatabases: (connId: string) => ipcRenderer.invoke('metadata:listDatabases', connId),
    listTables: (connId: string, schema: string) => ipcRenderer.invoke('metadata:listTables', connId, schema),
    listColumns: (connId: string, schema: string, table: string) => ipcRenderer.invoke('metadata:listColumns', connId, schema, table),
    getTableDdl: (connId: string, schema: string, table: string) => ipcRenderer.invoke('metadata:getTableDdl', connId, schema, table),
  },

  // 查询
  query: {
    execute: (connId: string, sql: string, options?: QueryOptions) =>
      ipcRenderer.invoke('query:execute', connId, sql, options),
    cancel: (queryId: string) => ipcRenderer.invoke('query:cancel', queryId),
    explain: (connId: string, sql: string) =>
      ipcRenderer.invoke('query:explain', connId, sql),
  },

  // 表管理
  table: {
    create: (connId: string, definition: TableDefinition) =>
      ipcRenderer.invoke('table:create', connId, definition),
    alter: (connId: string, alteration: TableAlteration) =>
      ipcRenderer.invoke('table:alter', connId, alteration),
    drop: (connId: string, schema: string, table: string) =>
      ipcRenderer.invoke('table:drop', connId, schema, table),
  },

  // 数据管理
  data: {
    getPage: (connId: string, schema: string, table: string, options: DataPageOptions) =>
      ipcRenderer.invoke('data:getPage', connId, schema, table, options),
    insertRow: (connId: string, schema: string, table: string, values: Record<string, unknown>) =>
      ipcRenderer.invoke('data:insertRow', connId, schema, table, values),
    updateRow: (connId: string, schema: string, table: string, pk: PrimaryKeyValues, values: Record<string, unknown>) =>
      ipcRenderer.invoke('data:updateRow', connId, schema, table, pk, values),
    deleteRows: (connId: string, schema: string, table: string, pks: PrimaryKeyValues[]) =>
      ipcRenderer.invoke('data:deleteRows', connId, schema, table, pks),
  },

  // 导入导出
  importExport: {
    exportSql: (connId: string, options: ExportOptions) =>
      ipcRenderer.invoke('importExport:exportSql', connId, options),
    exportCsv: (connId: string, options: ExportOptions) =>
      ipcRenderer.invoke('importExport:exportCsv', connId, options),
    importFile: (connId: string, options: ImportOptions) =>
      ipcRenderer.invoke('importExport:importFile', connId, options),
    // 进度回调
    onProgress: (callback: (progress: ImportExportProgress) => void) =>
      ipcRenderer.on('importExport:progress', (_e, progress) => callback(progress)),
  },

  // 用户权限
  user: {
    list: (connId: string) => ipcRenderer.invoke('user:list', connId),
    create: (connId: string, user: CreateUserInput) =>
      ipcRenderer.invoke('user:create', connId, user),
    drop: (connId: string, username: string, host: string) =>
      ipcRenderer.invoke('user:drop', connId, username, host),
    grant: (connId: string, grant: GrantInput) =>
      ipcRenderer.invoke('user:grant', connId, grant),
    revoke: (connId: string, grant: GrantInput) =>
      ipcRenderer.invoke('user:revoke', connId, grant),
  },

  // 备份恢复
  backup: {
    start: (config: BackupConfig) => ipcRenderer.invoke('backup:start', config),
    restore: (config: RestoreConfig) => ipcRenderer.invoke('backup:restore', config),
    onProgress: (callback: (progress: BackupProgress) => void) =>
      ipcRenderer.on('backup:progress', (_e, progress) => callback(progress)),
  },

  // 监控
  monitor: {
    getStatus: (connId: string) => ipcRenderer.invoke('monitor:getStatus', connId),
    getProcessList: (connId: string) => ipcRenderer.invoke('monitor:getProcessList', connId),
    getSlowQueries: (connId: string) => ipcRenderer.invoke('monitor:getSlowQueries', connId),
  },

  // 查询历史
  history: {
    record: (record: QueryHistoryInput) => ipcRenderer.invoke('history:record', record),
    search: (keyword: string, filters?: HistoryFilters) =>
      ipcRenderer.invoke('history:search', keyword, filters),
    listFavorites: () => ipcRenderer.invoke('history:listFavorites'),
    toggleFavorite: (id: number) => ipcRenderer.invoke('history:toggleFavorite', id),
  },

  // 文件对话框
  dialog: {
    openFile: (filters?: FileFilter[]) => ipcRenderer.invoke('dialog:openFile', filters),
    saveFile: (defaultPath?: string) => ipcRenderer.invoke('dialog:saveFile', defaultPath),
  },

  // 应用设置
  settings: {
    get: (key: string) => ipcRenderer.invoke('settings:get', key),
    set: (key: string, value: unknown) => ipcRenderer.invoke('settings:set', key, value),
    getAll: () => ipcRenderer.invoke('settings:getAll'),
  },
};

contextBridge.exposeInMainWorld('api', api);
```

### 4.3 数据流

```
用户操作 (React Event)
    │
    ▼
Zustand Store (状态更新)
    │
    ▼
window.api.xxx (IPC 调用)
    │
    ▼ (IPC Bridge)
    │
ipcMain.handle (Main Process)
    │
    ▼
Service 层 (业务逻辑)
    │
    ▼
mysql2 / better-sqlite3 / child_process
    │
    ▼
MySQL / 本地 SQLite
    │
    ▼
返回结果
    │
    ▼ (IPC 回调)
    │
Renderer Process 接收结果
    │
    ▼
Zustand Store 更新
    │
    ▼
React 重新渲染
```

### 4.4 核心设计原则

1. **进程职责分离**：Main Process 只负责数据操作，Renderer Process 只负责 UI
2. **IPC 最小化**：批量传递数据，减少 IPC 调用次数
3. **异步优先**：所有 IPC 调用都是 `invoke` (Promise 化)，不阻塞渲染
4. **连接池化**：每个 MySQL 实例维护独立的 mysql2 连接池
5. **类型安全**：Main / Renderer / Preload 共享 TypeScript 类型定义
6. **安全第一**：`contextIsolation: true`，`nodeIntegration: false`，通过 preload 安全暴露 API

---

## 五、功能模块详细设计

### 5.1 连接管理模块 (F01)

**Main Process 实现：**

```typescript
// main/services/connection-service.ts

interface ConnectionConfig {
  id: string;               // UUID
  name: string;             // 显示名称
  groupName: string;        // 分组
  host: string;
  port: number;             // 默认 3306
  username: string;
  password: string;         // AES-256 加密存储
  defaultSchema?: string;
  charset: string;          // utf8mb4
  useSsl: boolean;
  autoReconnect: boolean;
  ssh?: SshTunnelConfig;
  connectionTimeout: number; // ms
}

class ConnectionService {
  private pools: Map<string, mysql.Pool>;  // 连接池映射

  // 创建连接池
  async connect(config: ConnectionConfig): Promise<void>;

  // 断开连接，销毁连接池
  async disconnect(connectionId: string): Promise<void>;

  // 测试连接（不保存）
  async testConnection(config: ConnectionConfig): Promise<{ success: boolean; version: string; message: string }>;

  // 从连接池获取连接并执行查询
  async query<T>(connectionId: string, sql: string, params?: unknown[]): Promise<T[]>;

  // 保存连接配置到本地 SQLite
  async saveConfig(config: ConnectionConfig): Promise<void>;

  // 列出所有保存的连接
  async listConfigs(): Promise<ConnectionConfig[]>;

  // 删除连接配置
  async deleteConfig(id: string): Promise<void>;

  // 建立 SSH 隧道
  private async createSshTunnel(sshConfig: SshTunnelConfig, targetHost: string, targetPort: number): Promise<number>;
}
```

**Renderer Process 组件：**

```typescript
// renderer/components/ConnectionPanel.tsx
// 左侧面板 — 连接列表 + 连接对话框

// 使用 Arco Design 组件
import { Tree, Modal, Form, Input, Select, Switch, Button, Message } from '@arco-design/web-react';

interface ConnectionPanelProps {
  onConnect: (id: string) => void;
  onDisconnect: (id: string) => void;
}
```

**连接配置存储**：本地 SQLite（better-sqlite3）

### 5.2 数据库浏览器模块 (F02)

**Main Process 实现：**

```typescript
// main/services/metadata-service.ts

interface DatabaseInfo {
  name: string;
  charset: string;
  tableCount: number;
  isSystem: boolean;
}

interface TableInfo {
  name: string;
  engine: string;
  rowCount: number;
  dataSize: string;
  comment: string;
  columns: ColumnInfo[];
}

interface ColumnInfo {
  name: string;
  type: string;
  length?: number;
  nullable: boolean;
  defaultValue?: string;
  isPrimaryKey: boolean;
  isAutoIncrement: boolean;
  comment: string;
}

class MetadataService {
  async listDatabases(connId: string): Promise<DatabaseInfo[]>;
  async listTables(connId: string, schema: string): Promise<TableInfo[]>;
  async listColumns(connId: string, schema: string, table: string): Promise<ColumnInfo[]>;
  async listIndexes(connId: string, schema: string, table: string): Promise<IndexInfo[]>;
  async listViews(connId: string, schema: string): Promise<ViewInfo[]>;
  async listProcedures(connId: string, schema: string): Promise<ProcedureInfo[]>;
  async listTriggers(connId: string, schema: string): Promise<TriggerInfo[]>;
  async getTableDdl(connId: string, schema: string, table: string): Promise<string>;
}
```

**Renderer Process 组件：**

```typescript
// renderer/components/DatabaseTree.tsx
// Arco Design Tree 组件，懒加载展开

// 树节点点击 → 右侧工作区打开对应标签页
// 支持拖拽、右键菜单（新建表、刷新、删除等）
```

**懒加载**：树节点按需展开，展开时通过 IPC 请求子节点数据。

### 5.3 SQL 编辑器模块 (F03)

**核心亮点：使用 Monaco Editor（VS Code 同款）**

```typescript
// renderer/components/SqlEditor/index.tsx

import Editor from '@monaco-editor/react';

interface SqlEditorProps {
  connectionId: string;
  schema: string;
}

const SqlEditor: React.FC<SqlEditorProps> = ({ connectionId, schema }) => {
  // Monaco Editor 实例
  const editorRef = useRef<monaco.editor.IStandaloneCodeEditor>();

  // 注册 MySQL 语言、自动补全
  useEffect(() => {
    registerMySqlLanguage();       // MySQL 语法高亮
    registerAutoCompletion(connId, schema); // 自动补全
    registerSqlFormatter();        // 快捷键格式化
  }, [connectionId, schema]);

  return (
    <div className="sql-editor-wrapper">
      {/* 工具栏 */}
      <SqlToolbar onExecute={handleExecute} onFormat={handleFormat} />

      {/* Monaco 编辑器 */}
      <Editor
        height="100%"
        language="mysql"
        theme="vs-dark"
        onMount={(editor) => { editorRef.current = editor; }}
        options={{
          fontSize: 14,
          minimap: { enabled: false },
          wordWrap: 'on',
          automaticLayout: true,
          suggestOnTriggerCharacters: true,
          quickSuggestions: true,
        }}
      />

      {/* 结果面板 */}
      <ResultPanel result={queryResult} />

      {/* 消息面板 */}
      <MessagePanel messages={messages} />
    </div>
  );
};
```

**Main Process 查询服务：**

```typescript
// main/services/query-service.ts

interface QueryResult {
  columns: string[];
  rows: Record<string, unknown>[];
  executionTimeMs: number;
  affectedRows: number;
  message: string;
  isError: boolean;
  isResultSet: boolean;  // SELECT=true, INSERT/UPDATE/DELETE=false
}

interface QueryOptions {
  limit?: number;         // 结果集行数限制
  timeout?: number;       // 查询超时 ms
}

class QueryService {
  // 执行查询
  async execute(connId: string, sql: string, options?: QueryOptions): Promise<QueryResult>;

  // 取消执行中的查询
  async cancel(queryId: string): Promise<void>;

  // EXPLAIN 执行计划
  async explain(connId: string, sql: string): Promise<ExplainResult>;
}
```

**自动补全提供者：**

```typescript
// renderer/utils/completion-provider.ts

// 补全来源：
// 1. MySQL 关键字 (SELECT, INSERT, WHERE, ...)
// 2. MySQL 函数 (COUNT, SUM, NOW, ...)
// 3. 当前 schema 的表名
// 4. 已识别表的字段名
// 5. 上下文感知（FROM 后补全表名，WHERE 后补全字段名）

function registerAutoCompletion(connId: string, schema: string) {
  monaco.languages.registerCompletionItemProvider('mysql', {
    triggerCharacters: ['.', ' ', '`'],
    provideCompletionItems: async (model, position) => {
      // 解析上下文，返回补全项
    },
  });
}
```

### 5.4 表管理模块 (F04)

**Main Process 实现：**

```typescript
// main/services/table-service.ts

interface TableDefinition {
  schema: string;
  name: string;
  charset: string;
  collation: string;
  comment: string;
  columns: ColumnDefinition[];
  primaryKey?: PrimaryKeyDefinition;
  indexes: IndexDefinition[];
  foreignKeys: ForeignKeyDefinition[];
}

interface ColumnDefinition {
  name: string;
  type: string;           // INT, VARCHAR, TEXT, DATETIME, ...
  length?: number;
  decimals?: number;
  nullable: boolean;
  defaultValue?: string;
  isAutoIncrement: boolean;
  comment: string;
  charset?: string;
  onUpdate?: string;      // ON UPDATE CURRENT_TIMESTAMP
}

class TableService {
  async createTable(connId: string, def: TableDefinition): Promise<void>;
  async alterTable(connId: string, alteration: TableAlteration): Promise<void>;
  async dropTable(connId: string, schema: string, table: string, cascade?: boolean): Promise<void>;
  async getDefinition(connId: string, schema: string, table: string): Promise<TableDefinition>;
  async generateDdl(def: TableDefinition): string;  // 前端预览 DDL
  async copyTable(connId: string, schema: string, src: string, dest: string, withData: boolean): Promise<void>;
  async renameTable(connId: string, schema: string, oldName: string, newName: string): Promise<void>;
}
```

**Renderer Process 组件 — 表设计器：**

```typescript
// renderer/components/TableDesigner/index.tsx
// 可视化表结构编辑器
// 使用 Arco Design Form + Table 组件

// 布局：Tab 切换 [字段] [索引] [外键] [高级选项]
// 字段列表：可编辑表格，支持拖拽排序
// 实时预览生成的 DDL
```

### 5.5 数据管理模块 (F05)

**Main Process 实现：**

```typescript
// main/services/data-service.ts

interface DataPageOptions {
  whereClause?: string;
  orderBy?: string;
  pageNum: number;
  pageSize: number;
}

interface DataPageResult {
  columns: ColumnInfo[];
  rows: Record<string, unknown>[];
  totalRows: number;
  pageNum: number;
  pageSize: number;
}

class DataService {
  async getPage(connId: string, schema: string, table: string, options: DataPageOptions): Promise<DataPageResult>;
  async getRowCount(connId: string, schema: string, table: string, where?: string): Promise<number>;
  async insertRow(connId: string, schema: string, table: string, values: Record<string, unknown>): Promise<void>;
  async updateRow(connId: string, schema: string, table: string, pk: Record<string, unknown>, values: Record<string, unknown>): Promise<void>;
  async deleteRows(connId: string, schema: string, table: string, pks: Record<string, unknown>[]): Promise<void>;
  async getPrimaryKeys(connId: string, schema: string, table: string): Promise<string[]>;
}
```

**Renderer Process — 高性能虚拟表格：**

```typescript
// renderer/components/DataBrowser/index.tsx
// 大数据量表格使用 react-window / react-virtuoso 虚拟滚动
// 行内编辑使用 Arco Design 可编辑单元格
```

### 5.6 数据导入导出模块 (F06)

**支持格式：**

| 格式 | 导入 | 导出 |
|------|------|------|
| SQL (.sql) | ✅ 分批执行 SQL 脚本 | ✅ 表结构 + INSERT 语句 |
| CSV (.csv) | ✅ PapaParse 解析 → 批量 INSERT | ✅ 查询结果导出 |
| JSON (.json) | ✅ JSON 数组 → 批量 INSERT | ✅ 查询结果导出 |
| Excel (.xlsx) | ✅ ExcelJS 读取 → 批量 INSERT | ✅ ExcelJS 导出 |

**Main Process 服务：**

```typescript
// main/services/import-export-service.ts

class ImportExportService {
  // 导出
  async exportToSql(connId: string, options: SqlExportOptions): Promise<string>;
  async exportToCsv(connId: string, sql: string, outputPath: string, delimiter?: string): Promise<void>;
  async exportToJson(connId: string, sql: string, outputPath: string): Promise<void>;
  async exportToExcel(connId: string, sql: string, outputPath: string): Promise<void>;

  // 导入
  async importFromSql(connId: string, filePath: string): Promise<ImportResult>;
  async importFromCsv(connId: string, schema: string, table: string, filePath: string): Promise<ImportResult>;
  async importFromJson(connId: string, schema: string, table: string, filePath: string): Promise<ImportResult>;
  async importFromExcel(connId: string, schema: string, table: string, filePath: string): Promise<ImportResult>;
}

// 进度通过 ipcMain → ipcRenderer 实时推送到渲染进程
// ipcMain.emit('importExport:progress', { percent: 67, currentTable: 'users', ... })
```

### 5.7 用户权限管理模块 (F07)

```typescript
// main/services/user-service.ts

interface UserInfo {
  username: string;
  host: string;
  grants: GrantInfo[];
}

interface GrantInfo {
  privilege: string;     // SELECT, INSERT, UPDATE, DELETE, CREATE, ...
  schema: string;        // *.* 或 mydb.*
  table: string;         // * 或 table_name
  grantOption: boolean;
}

class UserService {
  async listUsers(connId: string): Promise<UserInfo[]>;
  async createUser(connId: string, username: string, host: string, password: string): Promise<void>;
  async dropUser(connId: string, username: string, host: string): Promise<void>;
  async setPassword(connId: string, username: string, host: string, password: string): Promise<void>;
  async showGrants(connId: string, username: string, host: string): Promise<GrantInfo[]>;
  async grantPrivileges(connId: string, grant: GrantInfo): Promise<void>;
  async revokePrivileges(connId: string, grant: GrantInfo): Promise<void>;
}
```

**Renderer Process — 权限矩阵：**

```typescript
// renderer/components/UserManager/PrivilegeMatrix.tsx
// 权限矩阵可视化：行=用户，列=权限，复选框打勾
// Arco Design Table + Checkbox 组合
```

### 5.8 备份恢复模块 (F08)

```typescript
// main/services/backup-service.ts

interface BackupConfig {
  connectionId: string;
  connectionConfig: ConnectionConfig;  // 用于构造 mysqldump 命令
  databases: string[];
  tables?: string[];           // 指定表
  includeSchema: boolean;
  includeData: boolean;
  includeRoutines: boolean;
  includeTriggers: boolean;
  compress: boolean;           // gzip
  singleTransaction: boolean;
  outputPath: string;
}

class BackupService {
  async backup(config: BackupConfig): Promise<void> {
    // 1. 构造 mysqldump 命令
    // 2. child_process.spawn 执行
    // 3. 监听 stdout/stderr，计算进度
    // 4. 通过 ipcRenderer 推送进度
  }

  async restore(config: RestoreConfig): Promise<void> {
    // 1. 构造 mysql 命令
    // 2. child_process.spawn 执行
    // 3. 推送进度
  }
}
```

### 5.9 性能监控模块 (F09)

```typescript
// main/services/monitor-service.ts

interface ServerStatus {
  uptime: number;
  connections: number;
  maxConnections: number;
  qps: number;
  tps: number;
  slowQueries: number;
  bytesReceived: number;
  bytesSent: number;
}

interface ProcessInfo {
  id: number;
  user: string;
  host: string;
  database: string;
  command: string;
  time: number;
  state: string;
  sql: string;
}

class MonitorService {
  async getServerStatus(connId: string): Promise<ServerStatus>;
  async getProcessList(connId: string): Promise<ProcessInfo[]>;
  async getSlowQueries(connId: string): Promise<SlowQueryInfo[]>;
  async getInnodbStatus(connId: string): Promise<InnodbStatus>;
  async getStatusVariables(connId: string): Promise<Record<string, string>>;
  async killProcess(connId: string, processId: number): Promise<void>;
}
```

**Renderer Process — 实时图表：**

```typescript
// renderer/components/Monitor/Dashboard.tsx
// 使用 ECharts 渲染实时性能图表
// 支持自动刷新（5s / 10s / 30s / 手动）

// 状态卡片：连接数、QPS、慢查询数
// 折线图：QPS / TPS 趋势
// 表格：进程列表、慢查询日志
```

### 5.10 ER 图生成模块 (F10)

```typescript
// main/services/er-diagram-service.ts

interface ErDiagram {
  nodes: ErNode[];      // 表节点
  edges: ErEdge[];      // 关系连线
}

interface ErNode {
  id: string;
  tableName: string;
  columns: ColumnInfo[];
  position: { x: number; y: number };
}

interface ErEdge {
  id: string;
  source: string;
  target: string;
  sourceColumn: string;
  targetColumn: string;
  type: 'foreign_key' | 'inferred';  // 外键 / 命名推断
}

class ErDiagramService {
  // 从外键关系生成
  async generateFromForeignKeys(connId: string, schema: string): Promise<ErDiagram>;
  // 从命名约定推断（user_id → users.id）
  async generateFromNamingConvention(connId: string, schema: string): Promise<ErDiagram>;
}
```

**Renderer Process — React Flow 交互式渲染：**

```typescript
// renderer/components/ErDiagram/ErDiagramView.tsx

import ReactFlow, { Background, Controls, MiniMap } from 'reactflow';

// 交互能力：拖拽节点、缩放、平移、点击节点查看详情
// 自动布局：dagre 算法自动排列
// 导出：支持导出为 PNG / SVG
```

### 5.11 查询历史模块 (F11)

```typescript
// main/services/history-service.ts

interface QueryHistoryRecord {
  id: number;
  connectionId: string;
  schemaName: string;
  sqlText: string;
  executionTimeMs: number;
  rowCount: number;
  isSuccess: boolean;
  isFavorite: boolean;
  createdAt: string;
}

class HistoryService {
  async record(record: Omit<QueryHistoryRecord, 'id'>): Promise<void>;
  async search(keyword: string, filters?: { connectionId?: string; dateRange?: [string, string] }): Promise<QueryHistoryRecord[]>;
  async toggleFavorite(id: number): Promise<void>;
  async listFavorites(): Promise<QueryHistoryRecord[]>;
  async clearBefore(date: string): Promise<void>;
}
```

**存储**：本地 SQLite `query_history` 表。

---

## 六、UI 界面设计

### 6.1 主窗口布局

```
┌─ MySQL Manager ──────────────────────────────────────────────────────┐
│ ┌─ 标题栏 (自定义 TitleBar, frameless window) ────────────────────┐  │
│ │  🐬 MySQL Manager                    _ □ ✕  │  │
│ └──────────────────────────────────────────────────────────────────┘  │
│ ┌─ 工具栏 ────────────────────────────────────────────────────────┐  │
│ │ [+ 新建连接] [📄 新建查询] [💾 保存] [↩ 撤销] [↪ 重做] [⟳ 刷新]│  │
│ └──────────────────────────────────────────────────────────────────┘  │
│ ┌─── 侧边栏 ───┬──────────── 工作区 ──────────────────────────────┐ │
│ │               │ [查询1.sql] [查询2.sql] [数据: users] [+]        │ │
│ │  🔌 连接      │ ┌────────────────────────────────────────────┐  │ │
│ │  ┌──────────┐ │ │                                            │  │ │
│ │  │📁 生产    │ │ │              Monaco Editor                 │  │ │
│ │  │ 🖥 主库   │ │ │                                            │  │ │
│ │  │ 🖥 从库   │ │ │  🎨 语法高亮  🔮 自动补全  📐 格式化       │  │ │
│ │  │📁 测试    │ │ │                                            │  │ │
│ │  │ 🖥 测试库 │ │ └────────────────────────────────────────────┘  │ │
│ │  └──────────┘ │ ┌─ 结果面板 ─────────────────────────────────┐  │ │
│ │               │ │  📊 表格 / 📋 消息 / ⏱ 执行计划             │  │ │
│ │  📂 数据库    │ │                                            │  │ │
│ │  ┌──────────┐ │ │  (可拖拽调整高度)                           │  │ │
│ │  │📂 my_db  │ │ │                                            │  │ │
│ │  │ 📋 users │ │ └────────────────────────────────────────────┘  │ │
│ │  │ 📋 orders│ │ ┌─ 状态栏 ──────────────────────────────────┐  │ │
│ │  │ 👁 视图  │ │ │ ✅ 就绪 │ 🔌 localhost:3306 │ ⏱ 0.023s   │  │ │
│ │  │ ⚙ 过程  │ │ └────────────────────────────────────────────┘  │ │
│ │  └──────────┘ │                                                 │ │
│ └───────────────┴─────────────────────────────────────────────────┘ │
│ ┌─ 底部面板 (可折叠) ─────────────────────────────────────────────┐ │
│ │ [消息] [历史] [输出]                                            │ │
│ │ 10:23:45 ✅ 查询成功, 50 行 (0.023s)                            │ │
│ │ 10:22:10 🔗 已连接 localhost:3306@my_database                   │ │
│ └──────────────────────────────────────────────────────────────────┘ │
└──────────────────────────────────────────────────────────────────────┘
```

### 6.2 视觉风格

- **自定义 TitleBar**：`frame: false`，自定义拖拽区域和窗口按钮
- **布局方案**：左侧 Sidebar（可折叠）+ 顶部 Toolbar + 中央 Tab Workspace + 底部 Output Panel
- **面板分割**：`allotment` (React 分割面板库)，支持拖拽调整大小
- **图标**：Lucide React — 线条简洁，视觉统一
- **字体**：Inter (UI) + JetBrains Mono (代码)
- **圆角**：8px 主容器，4px 小元素
- **阴影**：轻柔投影，层次分明

### 6.3 主题系统

通过 CSS 变量 + Arco Design Token 实现：

**亮色主题 (Default)：**
```
背景: #FFFFFF / #F7F8FA
侧边栏: #F2F3F5
文字: #1D2129
强调色: #165DFF (Arco Blue)
成功: #00B42A
警告: #FF7D00
错误: #F53F3F
边框: #E5E6EB
```

**暗色主题 (Dark)：**
```
背景: #17171A / #232326
侧边栏: #1D1D20
文字: #F5F5F5
强调色: #3C7EFF
成功: #23C343
警告: #FF9A2E
错误: #F76560
边框: #3D3D3F
```

### 6.4 动效设计

| 场景 | 动效 |
|------|------|
| 标签页切换 | 150ms 淡入 |
| 侧边栏折叠/展开 | 200ms 滑动 |
| 查询执行中 | 脉冲动画（状态栏） |
| 连接状态变化 | 颜色渐变过渡 |
| 错误提示 | 从顶部滑入通知 |
| 进度条 | 平滑流动 |

---

## 七、状态管理设计 (Zustand)

```typescript
// renderer/stores/connection-store.ts
interface ConnectionStore {
  connections: ConnectionConfig[];
  activeConnectionId: string | null;
  connectedIds: string[];

  loadConnections: () => Promise<void>;
  addConnection: (config: ConnectionConfig) => Promise<void>;
  removeConnection: (id: string) => Promise<void>;
  connect: (id: string) => Promise<void>;
  disconnect: (id: string) => Promise<void>;
}

// renderer/stores/workspace-store.ts
interface WorkspaceStore {
  tabs: Tab[];
  activeTabId: string | null;

  openTab: (tab: Tab) => void;
  closeTab: (tabId: string) => void;
  setActiveTab: (tabId: string) => void;
}

type Tab = {
  id: string;
  type: 'sql-editor' | 'data-browser' | 'table-designer' | 'monitor' | 'er-diagram';
  title: string;
  icon: string;
  props: Record<string, unknown>;
};

// renderer/stores/query-store.ts
interface QueryStore {
  queryResults: Map<string, QueryResult>;
  isExecuting: Map<string, boolean>;

  executeQuery: (tabId: string, connId: string, sql: string) => Promise<void>;
  cancelQuery: (tabId: string) => Promise<void>;
}

// renderer/stores/ui-store.ts
interface UIStore {
  theme: 'light' | 'dark';
  sidebarCollapsed: boolean;
  outputPanelHeight: number;

  toggleTheme: () => void;
  toggleSidebar: () => void;
}
```

---

## 八、数据模型设计

### 8.1 本地存储 (better-sqlite3)

```sql
-- 连接配置
CREATE TABLE connections (
    id          TEXT PRIMARY KEY,
    name        TEXT NOT NULL,
    group_name  TEXT DEFAULT '默认分组',
    host        TEXT NOT NULL,
    port        INTEGER DEFAULT 3306,
    username    TEXT NOT NULL,
    password    TEXT NOT NULL,              -- AES-256-GCM 加密
    schema      TEXT,
    charset     TEXT DEFAULT 'utf8mb4',
    use_ssl     INTEGER DEFAULT 0,
    auto_reconnect INTEGER DEFAULT 1,
    ssh_host    TEXT,
    ssh_port    INTEGER DEFAULT 22,
    ssh_user    TEXT,
    ssh_password TEXT,                      -- AES-256-GCM 加密
    timeout     INTEGER DEFAULT 30000,
    sort_order  INTEGER DEFAULT 0,
    created_at  TEXT DEFAULT (datetime('now')),
    updated_at  TEXT DEFAULT (datetime('now'))
);

-- 查询历史
CREATE TABLE query_history (
    id            INTEGER PRIMARY KEY AUTOINCREMENT,
    connection_id TEXT NOT NULL,
    schema_name   TEXT,
    sql_text      TEXT NOT NULL,
    execution_ms  INTEGER,
    row_count     INTEGER,
    is_success    INTEGER DEFAULT 1,
    is_favorite   INTEGER DEFAULT 0,
    created_at    TEXT DEFAULT (datetime('now'))
);
CREATE INDEX idx_history_sql ON query_history(sql_text);
CREATE INDEX idx_history_time ON query_history(created_at);

-- 应用设置
CREATE TABLE app_settings (
    key   TEXT PRIMARY KEY,
    value TEXT NOT NULL
);

-- 默认设置
INSERT INTO app_settings VALUES ('theme', 'light');
INSERT INTO app_settings VALUES ('page_size', '50');
INSERT INTO app_settings VALUES ('font_size', '14');
INSERT INTO app_settings VALUES ('auto_save_history', '1');
INSERT INTO app_settings VALUES ('confirm_before_delete', '1');
INSERT INTO app_settings VALUES ('sidebar_width', '260');
INSERT INTO app_settings VALUES ('output_panel_height', '200');
```

---

## 九、项目目录结构

```
mysql-manager/
├── package.json                          # 项目配置 & scripts
├── electron.vite.config.ts               # electron-vite 构建配置
├── tsconfig.json                         # TypeScript 配置
├── tsconfig.node.json                    # Node (Main Process) TS 配置
├── tsconfig.web.json                     # Web (Renderer) TS 配置
├── tailwind.config.js                    # Tailwind CSS 配置
├── .eslintrc.cjs                         # ESLint
├── .prettierrc                           # Prettier
├── README.md
│
├── resources/                            # 打包资源 (图标、安装画面等)
│   ├── icon.ico                          # Windows 图标
│   ├── icon.icns                         # macOS 图标
│   └── icon.png                          # Linux 图标
│
├── src/
│   ├── main/                             # Electron Main Process
│   │   ├── index.ts                      # 入口：BrowserWindow 创建
│   │   ├── preload.ts                    # Preload 脚本
│   │   │
│   │   ├── ipc/                          # IPC Handlers
│   │   │   ├── connection.ipc.ts         # 连接相关 IPC
│   │   │   ├── metadata.ipc.ts           # 元数据 IPC
│   │   │   ├── query.ipc.ts              # 查询 IPC
│   │   │   ├── table.ipc.ts              # 表管理 IPC
│   │   │   ├── data.ipc.ts               # 数据管理 IPC
│   │   │   ├── import-export.ipc.ts      # 导入导出 IPC
│   │   │   ├── user.ipc.ts               # 用户管理 IPC
│   │   │   ├── backup.ipc.ts             # 备份恢复 IPC
│   │   │   ├── monitor.ipc.ts            # 监控 IPC
│   │   │   ├── history.ipc.ts            # 历史记录 IPC
│   │   │   └── settings.ipc.ts           # 设置 IPC
│   │   │
│   │   ├── services/                     # 业务服务
│   │   │   ├── connection.service.ts     # 连接管理 + 连接池
│   │   │   ├── metadata.service.ts       # 元数据查询
│   │   │   ├── query.service.ts          # SQL 执行
│   │   │   ├── table.service.ts          # 表管理
│   │   │   ├── data.service.ts           # 数据 CRUD
│   │   │   ├── import-export.service.ts  # 导入导出
│   │   │   ├── user.service.ts           # 用户权限
│   │   │   ├── backup.service.ts         # 备份恢复
│   │   │   ├── monitor.service.ts        # 性能监控
│   │   │   ├── er-diagram.service.ts     # ER 图
│   │   │   └── history.service.ts        # 查询历史
│   │   │
│   │   ├── db/                           # 本地数据库
│   │   │   ├── local-db.ts               # better-sqlite3 初始化
│   │   │   └── migrations/               # 数据库迁移
│   │   │       └── 001-init.ts
│   │   │
│   │   └── utils/                        # 工具
│   │       ├── crypto.ts                 # AES-256 加密
│   │       ├── logger.ts                 # 日志封装
│   │       └── ssh-tunnel.ts             # SSH 隧道
│   │
│   ├── renderer/                         # Electron Renderer Process (React)
│   │   ├── index.html                    # HTML 入口
│   │   ├── main.tsx                      # React 入口
│   │   ├── App.tsx                       # 根组件
│   │   │
│   │   ├── layouts/                      # 布局组件
│   │   │   ├── MainLayout.tsx            # 主布局
│   │   │   ├── TitleBar.tsx              # 自定义标题栏
│   │   │   ├── Toolbar.tsx               # 工具栏
│   │   │   ├── Sidebar.tsx               # 侧边栏
│   │   │   ├── Workspace.tsx             # 工作区 (Tab 容器)
│   │   │   └── OutputPanel.tsx           # 底部输出面板
│   │   │
│   │   ├── components/                   # 功能组件
│   │   │   ├── ConnectionPanel/          # 连接管理面板
│   │   │   │   ├── ConnectionList.tsx
│   │   │   │   └── ConnectionDialog.tsx
│   │   │   ├── DatabaseTree/             # 数据库浏览器
│   │   │   │   └── DatabaseTree.tsx
│   │   │   ├── SqlEditor/               # SQL 编辑器
│   │   │   │   ├── SqlEditor.tsx
│   │   │   │   ├── SqlToolbar.tsx
│   │   │   │   ├── ResultPanel.tsx
│   │   │   │   ├── MessagePanel.tsx
│   │   │   │   └── completion-provider.ts
│   │   │   ├── DataBrowser/             # 数据浏览
│   │   │   │   ├── DataBrowser.tsx
│   │   │   │   ├── FilterBar.tsx
│   │   │   │   └── VirtualTable.tsx
│   │   │   ├── TableDesigner/           # 表设计器
│   │   │   │   ├── TableDesigner.tsx
│   │   │   │   ├── ColumnEditor.tsx
│   │   │   │   ├── IndexEditor.tsx
│   │   │   │   ├── ForeignKeyEditor.tsx
│   │   │   │   └── DdlPreview.tsx
│   │   │   ├── ImportExport/            # 导入导出
│   │   │   │   ├── ExportWizard.tsx
│   │   │   │   └── ImportWizard.tsx
│   │   │   ├── UserManager/             # 用户管理
│   │   │   │   ├── UserList.tsx
│   │   │   │   └── PrivilegeMatrix.tsx
│   │   │   ├── BackupRestore/           # 备份恢复
│   │   │   │   ├── BackupWizard.tsx
│   │   │   │   └── RestoreWizard.tsx
│   │   │   ├── Monitor/                 # 性能监控
│   │   │   │   ├── Dashboard.tsx
│   │   │   │   ├── StatusCards.tsx
│   │   │   │   ├── ProcessList.tsx
│   │   │   │   └── ChartPanel.tsx
│   │   │   ├── ErDiagram/               # ER 图
│   │   │   │   ├── ErDiagramView.tsx
│   │   │   │   └── TableNode.tsx
│   │   │   ├── QueryHistory/            # 查询历史
│   │   │   │   └── HistoryList.tsx
│   │   │   └── common/                  # 通用组件
│   │   │       ├── ContextMenu.tsx       # 右键菜单
│   │   │       ├── ConfirmDialog.tsx     # 确认对话框
│   │   │       └── LoadingOverlay.tsx    # 加载遮罩
│   │   │
│   │   ├── stores/                       # Zustand 状态
│   │   │   ├── connection-store.ts
│   │   │   ├── workspace-store.ts
│   │   │   ├── query-store.ts
│   │   │   └── ui-store.ts
│   │   │
│   │   ├── hooks/                        # 自定义 Hooks
│   │   │   ├── use-ipc.ts               # IPC 调用封装
│   │   │   ├── use-connection.ts         # 连接相关 Hook
│   │   │   └── use-query.ts              # 查询相关 Hook
│   │   │
│   │   ├── styles/                       # 全局样式
│   │   │   ├── global.css                # Tailwind 入口
│   │   │   ├── theme-light.css           # 亮色主题变量
│   │   │   ├── theme-dark.css            # 暗色主题变量
│   │   │   └── monaco-overrides.css      # Monaco 编辑器样式覆盖
│   │   │
│   │   └── types/                        # 类型定义
│   │       ├── connection.ts
│   │       ├── query.ts
│   │       ├── table.ts
│   │       └── ipc.d.ts                  # window.api 类型声明
│   │
│   └── shared/                           # Main / Renderer 共享类型
│       ├── types.ts                      # 共享接口 & 类型
│       └── constants.ts                  # 共享常量
│
├── docs/                                 # 文档
│   └── design/
│       └── MySQL数据库管理工具-设计文档.md
│
└── scripts/                              # 脚本
    └── postinstall.js                    # electron-builder 打包配置
```

---

## 十、安全性设计

### 10.1 Electron 安全

| 措施 | 配置 |
|------|------|
| 上下文隔离 | `contextIsolation: true` |
| 禁用 Node 集成 | `nodeIntegration: false` |
| 安全 Preload | `sandbox: true` + `contextBridge` |
| 导航限制 | `webPreferences.allowRunningInsecureContent: false` |
| 远程模块 | 不使用 `@electron/remote` |

### 10.2 数据安全

1. **密码加密**：使用 Node.js `crypto` 模块 AES-256-GCM 加密，密钥由机器唯一标识派生
2. **SQL 注入防护**：所有用户输入通过 mysql2 参数化查询
3. **日志脱敏**：日志中不记录密码，SQL 中的敏感字段打码
4. **SSH 隧道**：通过 ssh2 建立加密隧道连接远程 MySQL

---

## 十一、性能优化策略

| 策略 | 实现 |
|------|------|
| 连接池 | mysql2 内置连接池，每个 MySQL 实例独立池 |
| 懒加载 | 数据库树节点按需加载 |
| 分页查询 | LIMIT/OFFSET 分页，默认 50 行 |
| 虚拟滚动 | react-virtuoso 处理大数据量表格 |
| IPC 批量 | 一次 IPC 调用传递批量数据，减少往返 |
| 流式导出 | 大数据量导出使用 Node.js Stream，不一次性加载到内存 |
| 元数据缓存 | Zustand 内存缓存已加载的元数据 |
| Monaco 按需加载 | `@monaco-editor/react` 动态加载编辑器 |

---

## 十二、错误处理策略

### 12.1 异常分类

```typescript
// shared/types.ts
class AppError extends Error {
  constructor(public code: string, public message: string, public details?: unknown) {
    super(message);
  }
}

class ConnectionError extends AppError { code = 'CONNECTION_ERROR'; }
class QueryError extends AppError { code = 'QUERY_ERROR'; }
class ImportError extends AppError { code = 'IMPORT_ERROR'; }
class BackupError extends AppError { code = 'BACKUP_ERROR'; }
```

### 12.2 全局处理

- **Main Process**：`process.on('uncaughtException')` 捕获未处理异常，记录日志
- **Renderer Process**：React ErrorBoundary 包裹关键组件，友好展示错误
- **IPC 错误**：Main Process handler 中的异常自动传递到 Renderer，展示为 Arco Design Message 通知
- **连接异常**：自动检测连接断开，显示重连提示

---

## 十三、开发计划

### Phase 1: 项目骨架 (1 周)

- [ ] `electron-vite` 项目初始化
- [ ] Main Process 窗口创建 + 自定义 TitleBar
- [ ] 主布局框架 (Sidebar + Toolbar + Workspace + OutputPanel)
- [ ] Arco Design 集成 + 亮色/暗色主题
- [ ] IPC 通信框架 + Preload 脚本
- [ ] Zustand Store 基础

### Phase 2: 连接与浏览 (1.5 周)

- [ ] 连接管理 (新建/编辑/删除/测试)
- [ ] 本地 SQLite 配置存储
- [ ] 数据库浏览器 (Tree 懒加载)
- [ ] 连接状态管理

### Phase 3: 核心编辑器 (2 周)

- [ ] Monaco Editor 集成 + MySQL 语法高亮
- [ ] SQL 执行 + 结果面板
- [ ] 多标签页工作区
- [ ] 自动补全
- [ ] SQL 格式化 (node-sql-parser)
- [ ] 数据浏览 + 分页

### Phase 4: 表管理 (1.5 周)

- [ ] 表设计器 (字段/索引/外键 Tab)
- [ ] DDL 预览
- [ ] 数据行内编辑
- [ ] 批量操作

### Phase 5: 增强功能 (2 周)

- [ ] 数据导入导出 (SQL/CSV/JSON)
- [ ] Excel 导入导出
- [ ] 用户权限管理
- [ ] 备份恢复 (mysqldump 集成)
- [ ] 查询历史

### Phase 6: 高级功能 (1.5 周)

- [ ] 性能监控 + ECharts 图表
- [ ] ER 图 (React Flow)
- [ ] 虚拟滚动优化

### Phase 7: 打包发布 (1 周)

- [ ] electron-builder 跨平台打包
- [ ] 自动更新 (electron-updater)
- [ ] 用户手册
- [ ] Bug 修复和优化

**总预估：约 10.5 周**

---

## 附录 A：package.json 依赖清单

```json
{
  "dependencies": {
    "mysql2": "^3.9.0",
    "better-sqlite3": "^11.0.0",
    "ssh2": "^1.15.0",
    "node-sql-parser": "^4.18.0",
    "exceljs": "^4.4.0",
    "papaparse": "^5.4.1",
    "electron-store": "^8.2.0",
    "electron-log": "^5.1.0",
    "ssh2": "^1.15.0"
  },
  "devDependencies": {
    "electron": "^30.0.0",
    "electron-vite": "^2.1.0",
    "electron-builder": "^24.13.0",
    "react": "^18.3.0",
    "react-dom": "^18.3.0",
    "typescript": "^5.4.0",
    "vite": "^5.2.0",
    "@arco-design/web-react": "^2.64.0",
    "@monaco-editor/react": "^4.6.0",
    "monaco-editor": "^0.47.0",
    "reactflow": "^11.11.0",
    "echarts": "^5.5.0",
    "echarts-for-react": "^3.0.2",
    "zustand": "^4.5.0",
    "allotment": "^1.20.0",
    "lucide-react": "^0.370.0",
    "react-virtuoso": "^4.7.0",
    "tailwindcss": "^3.4.0",
    "vitest": "^1.5.0",
    "@testing-library/react": "^15.0.0",
    "eslint": "^8.57.0",
    "prettier": "^3.2.0"
  }
}
```

## 附录 B：electron-vite 配置概要

```typescript
// electron.vite.config.ts
import { resolve } from 'path';
import { defineConfig, externalizeDepsPlugin } from 'electron-vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  main: {
    plugins: [externalizeDepsPlugin()],
    build: {
      rollupOptions: {
        input: { index: resolve('src/main/index.ts') },
      },
    },
  },
  preload: {
    plugins: [externalizeDepsPlugin()],
    build: {
      rollupOptions: {
        input: { index: resolve('src/main/preload.ts') },
      },
    },
  },
  renderer: {
    plugins: [react()],
    root: resolve('src/renderer'),
    build: {
      rollupOptions: {
        input: { index: resolve('src/renderer/index.html') },
      },
    },
  },
});
```

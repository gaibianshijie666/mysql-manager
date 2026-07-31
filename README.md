# 🐬 MySQL Manager

> 一个功能完善、界面精美的 MySQL 数据库图形化管理工具。对标 Navicat / DBeaver 的功能覆盖，追求现代化的 UI 体验。

![Electron](https://img.shields.io/badge/Electron-30+-blue)
![React](https://img.shields.io/badge/React-18-61dafb)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178c6)
![License](https://img.shields.io/badge/License-MIT-green)

## ✨ 功能特性

### P0 核心功能
- **🔌 连接管理** — 创建/编辑/删除 MySQL 连接，分组管理，连接测试，密码 AES-256 加密
- **📂 数据库浏览** — 树形结构浏览，懒加载，支持表/视图/存储过程/触发器
- **📝 SQL 编辑器** — Monaco Editor，语法高亮，自动补全，多标签页，SQL 格式化，查询取消（KILL QUERY）与 EXPLAIN 执行计划
- **🔧 表管理** — 可视化建表/改表，字段/索引/外键编辑，DDL 实时预览
- **📊 数据管理** — 可视化 CRUD，分页浏览，条件筛选

### P1 重要功能
- **📦 数据导入导出** — SQL / CSV / JSON / Excel 格式，支持结构和数据
- **👤 用户权限管理** — 可视化管理 MySQL 用户，GRANT/REVOKE，权限矩阵
- **💾 备份恢复** — mysqldump 集成，向导式操作，进度显示，支持自定义 mysqldump/mysql 路径（密码经环境变量传递，不出现在命令行）

### P2 增强功能
- **📈 性能监控** — 总览 / 进程 / 慢查询 / InnoDB 四页签，QPS/TPS 实时图表，阈值分级健康提示，EXPLAIN / EXPLAIN ANALYZE（写操作自动拦截）
- **🔗 ER 图生成** — 自动分析外键/命名约定关系，交互式 ER 图（缩放/平移）
- **🕐 查询历史** — 记录所有 SQL，搜索回溯，收藏常用查询
- **🤖 AI 智能助手** — DeepSeek 驱动的对话式 DBA：自然语言转 SQL、执行计划分析、健康巡检、数据洞察；写/DDL/危险操作需人工审批（人在回路），API Key AES-256 加密存储

## 🛠 技术栈

| 层级 | 技术 |
|------|------|
| 桌面框架 | Electron 30+ |
| UI 框架 | React 18 + TypeScript 5 |
| 构建 | Vite (electron-vite) |
| UI 组件 | Arco Design 2.x |
| 图标 | Lucide React |
| SQL 编辑器 | Monaco Editor |
| 状态管理 | Zustand 4.x |
| 样式 | Tailwind CSS + CSS Variables |
| MySQL | mysql2 (连接池) |
| 本地存储 | JSON 文件（密码/AI Key AES-256-GCM 加密） |
| 导入导出 | PapaParse / ExcelJS |
| 图表 | SVG (内置) |
| ER 图 | Canvas (内置) |
| AI 集成 | DeepSeek API（流式 + Function Calling） |
| 测试 | Vitest（16 文件 / 178 用例，含覆盖率报告） |

## 📦 开发

### 环境要求
- Node.js 18+
- npm 或 yarn

### 安装依赖

```bash
npm install
```

### 启动开发模式

```bash
npm run dev
```

### 构建打包

```bash
# Windows
npm run package:win

# macOS
npm run package:mac

# Linux
npm run package:linux

# 当前平台
npm run package
```

### 运行测试

```bash
npm test              # 全量单测
npm run test:coverage # 覆盖率报告
```

## 🏗 项目结构

```
src/
├── main/                    # Electron Main Process
│   ├── index.ts             # 入口 + 自动更新
│   ├── preload.ts           # 安全 IPC Bridge
│   ├── services/            # 业务服务层
│   │   ├── connection.service.ts
│   │   ├── query.service.ts
│   │   ├── metadata.service.ts
│   │   ├── table.service.ts
│   │   ├── data.service.ts
│   │   ├── import-export.service.ts
│   │   ├── user.service.ts
│   │   ├── backup.service.ts
│   │   ├── monitor.service.ts
│   │   ├── er-diagram.service.ts
│   │   └── agent/           # AI 智能助手（编排/LLM/工具链）
│   ├── ipc/                 # IPC Handlers
│   └── utils/               # 工具 (crypto, mysql-escape, mysql-bin, ssh-tunnel)
│
├── renderer/                # Electron Renderer (React)
│   ├── App.tsx
│   ├── layouts/             # 布局组件
│   │   ├── MainLayout.tsx
│   │   ├── TitleBar.tsx
│   │   ├── Toolbar.tsx
│   │   ├── Sidebar.tsx
│   │   ├── Workspace.tsx
│   │   └── OutputPanel.tsx
│   ├── components/          # 功能组件
│   │   ├── ConnectionPanel/
│   │   ├── DatabaseTree/
│   │   ├── SqlEditor/
│   │   ├── ResultPanel/
│   │   ├── DataBrowser/
│   │   ├── TableDesigner/
│   │   ├── ExportWizard/
│   │   ├── ImportWizard/
│   │   ├── UserManager/
│   │   ├── BackupRestore/
│   │   ├── Monitor/
│   │   └── ErDiagram/
│   ├── stores/              # Zustand 状态
│   └── styles/              # 全局样式 + 主题
│
└── shared/                  # 共享类型和常量
    ├── types.ts
    └── constants.ts
```

## 🎨 双主题

支持亮色/暗色双主题，通过 CSS 变量 + Arco Design Token 实现无缝切换。

## 📄 License

MIT License

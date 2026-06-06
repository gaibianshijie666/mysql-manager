import { app } from 'electron'
import { join } from 'path'
import { existsSync, readFileSync, writeFileSync, mkdirSync } from 'fs'
import logger from '../utils/logger'

// ===== JSON 文件存储方案（替代 better-sqlite3，无需编译原生模块）=====

interface StoreData {
  connections: ConnectionRecord[]
  queryHistory: QueryHistoryRecord[]
  settings: Record<string, string>
}

interface ConnectionRecord {
  id: string
  name: string
  group_name: string
  host: string
  port: number
  username: string
  password: string
  schema?: string
  charset: string
  use_ssl: number
  auto_reconnect: number
  ssh_host?: string
  ssh_port: number
  ssh_user?: string
  ssh_password?: string
  timeout: number
  color?: string
  sort_order: number
  created_at: string
  updated_at: string
}

interface QueryHistoryRecord {
  id: number
  connection_id: string
  schema_name?: string
  sql_text: string
  execution_ms?: number
  row_count?: number
  is_success: number
  is_favorite: number
  created_at: string
}

const DEFAULT_SETTINGS: Record<string, string> = {
  theme: 'dark',
  page_size: '50',
  font_size: '14',
  auto_save_history: '1',
  confirm_before_delete: '1',
  sidebar_width: '260',
  output_panel_height: '200'
}

let data: StoreData | null = null
let filePath: string = ''
let historyIdCounter = 0

function getStorePath(): string {
  return join(app.getPath('userData'), 'mysql-manager-store.json')
}

function getDefaultData(): StoreData {
  return {
    connections: [],
    queryHistory: [],
    settings: { ...DEFAULT_SETTINGS }
  }
}

function loadData(): StoreData {
  if (data) return data

  filePath = getStorePath()
  logger.info('Loading local store from:', filePath)

  if (existsSync(filePath)) {
    try {
      const raw = readFileSync(filePath, 'utf-8')
      const parsed: StoreData = JSON.parse(raw)
      // 补全缺失的默认设置
      for (const [k, v] of Object.entries(DEFAULT_SETTINGS)) {
        if (parsed.settings[k] === undefined) {
          parsed.settings[k] = v
        }
      }
      data = parsed
    } catch (err) {
      logger.error('Failed to parse store file, creating new one:', err)
      data = getDefaultData()
    }
  } else {
    data = getDefaultData()
  }

  // 计算 history ID 计数器
  if (data.queryHistory.length > 0) {
    historyIdCounter = Math.max(...data.queryHistory.map((r) => r.id))
  }

  return data
}

function saveData(): void {
  if (!data) return
  const dir = app.getPath('userData')
  if (!existsSync(dir)) {
    mkdirSync(dir, { recursive: true })
  }
  writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf-8')
}

// ===== 对外 API（与原 better-sqlite3 接口兼容）=====

export function initDb(): void {
  loadData()
  logger.info('Local store initialized successfully')
}

export function closeDb(): void {
  if (data) {
    saveData()
    data = null
    logger.info('Local store saved and closed')
  }
}

// ===== 连接配置 CRUD =====

export function dbListConnections(): ConnectionRecord[] {
  const store = loadData()
  return store.connections.sort((a, b) => {
    if (a.group_name !== b.group_name) return a.group_name.localeCompare(b.group_name)
    return a.sort_order - b.sort_order || a.name.localeCompare(b.name)
  })
}

export function dbGetConnection(id: string): ConnectionRecord | undefined {
  return loadData().connections.find((c) => c.id === id)
}

export function dbSaveConnection(record: ConnectionRecord): void {
  const store = loadData()
  const idx = store.connections.findIndex((c) => c.id === record.id)
  if (idx >= 0) {
    store.connections[idx] = record
  } else {
    store.connections.push(record)
  }
  saveData()
}

export function dbDeleteConnection(id: string): void {
  const store = loadData()
  store.connections = store.connections.filter((c) => c.id !== id)
  saveData()
}

// ===== 查询历史 CRUD =====

export function dbAddHistory(record: Omit<QueryHistoryRecord, 'id'>): void {
  const store = loadData()
  historyIdCounter++
  store.queryHistory.push({ ...record, id: historyIdCounter })
  saveData()
}

export function dbSearchHistory(keyword: string, filters?: { connectionId?: string }): QueryHistoryRecord[] {
  const store = loadData()
  let results = store.queryHistory
  if (keyword) {
    const kw = keyword.toLowerCase()
    results = results.filter((r) => r.sql_text.toLowerCase().includes(kw))
  }
  if (filters?.connectionId) {
    results = results.filter((r) => r.connection_id === filters.connectionId)
  }
  return results.sort((a, b) => b.created_at.localeCompare(a.created_at))
}

export function dbToggleFavorite(id: number): void {
  const store = loadData()
  const record = store.queryHistory.find((r) => r.id === id)
  if (record) {
    record.is_favorite = record.is_favorite ? 0 : 1
    saveData()
  }
}

export function dbListFavorites(): QueryHistoryRecord[] {
  return loadData()
    .queryHistory.filter((r) => r.is_favorite)
    .sort((a, b) => b.created_at.localeCompare(a.created_at))
}

// ===== 应用设置 CRUD =====

export function dbGetSetting(key: string): string | null {
  return loadData().settings[key] ?? null
}

export function dbSetSetting(key: string, value: string): void {
  const store = loadData()
  store.settings[key] = value
  saveData()
}

export function dbGetAllSettings(): Record<string, string> {
  return { ...loadData().settings }
}

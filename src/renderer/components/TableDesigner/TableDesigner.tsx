import React, { useState, useEffect, useCallback } from 'react'
import {
  Plus,
  Trash2,
  Save,
  X,
  ChevronUp,
  ChevronDown,
  Eye,
  EyeOff,
  Wrench,
  Database
} from 'lucide-react'
import type {
  ColumnDefinition,
  IndexDefinition,
  ForeignKeyDefinition,
  TableDefinition
} from '../../../shared/types'
import { MYSQL_COLUMN_TYPES } from '../../../shared/constants'
import { useWorkspaceStore } from '../../stores/workspace-store'

interface TableDesignerProps {
  tabId: string
  connectionId: string
  schema: string
  table?: string
}

type EditorTab = 'columns' | 'indexes' | 'foreignKeys' | 'options'

// Extended column type for the visual editor (adds isPrimaryKey which is separate in TableDefinition)
interface EditorColumn extends ColumnDefinition {
  isPrimaryKey: boolean
}

const TableDesigner: React.FC<TableDesignerProps> = ({ tabId, connectionId, schema, table }) => {
  const [activeTab, setActiveTab] = useState<EditorTab>('columns')
  const [columns, setColumns] = useState<EditorColumn[]>([createEmptyColumn()])
  const [indexes, setIndexes] = useState<IndexDefinition[]>([])
  const [foreignKeys, setForeignKeys] = useState<ForeignKeyDefinition[]>([])
  const [tableName, setTableName] = useState(table || '')
  const [engine, setEngine] = useState('InnoDB')
  const [charset, setCharset] = useState('utf8mb4')
  const [collation, setCollation] = useState('')
  const [engines, setEngines] = useState<string[]>([])
  const { closeTab } = useWorkspaceStore()
  const [charsets, setCharsets] = useState<string[]>([])
  const [collations, setCollationsList] = useState<string[]>([])
  const [comment, setComment] = useState('')
  const [ddlPreview, setDdlPreview] = useState('')
  const [showDdl, setShowDdl] = useState(false)
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null)

  const api = (window as any).api
  const isEditMode = !!table

  // Load existing table definition
  useEffect(() => {
    if (isEditMode && api) {
      api.table
        .getDefinition(connectionId, schema, table)
        .then((def: TableDefinition) => {
          if (def) {
            const pkColumns = new Set(def.primaryKey?.columns || [])
            setTableName(def.name)
            setColumns(
              def.columns.length > 0
                ? def.columns.map((c) => ({ ...c, isPrimaryKey: pkColumns.has(c.name) }))
                : [createEmptyColumn()]
            )
            setIndexes(def.indexes)
            setForeignKeys(def.foreignKeys)
            setEngine(def.engine || 'InnoDB')
            setCharset(def.charset || 'utf8mb4')
            setCollation(def.collation || '')
            setComment(def.comment || '')
          }
        })
        .catch(console.error)
    }
  }, [connectionId, schema, table, isEditMode])

  // Load engines and charsets
  useEffect(() => {
    if (!api) return
    api.table
      .getEngines(connectionId)
      .then(setEngines)
      .catch(() => setEngines(['InnoDB']))
    api.table
      .getCharsets(connectionId)
      .then(setCharsets)
      .catch(() => setCharsets(['utf8mb4']))
    api.table
      .getCollations(connectionId, charset || 'utf8mb4')
      .then(setCollationsList)
      .catch(() => {})
  }, [connectionId])

  // Generate DDL preview
  useEffect(() => {
    if (!api || !tableName) {
      setDdlPreview('')
      return
    }
    const def: TableDefinition = {
      schema,
      name: tableName,
      engine,
      charset,
      collation,
      comment,
      columns: columns.filter((c) => c.name),
      primaryKey: { columns: columns.filter((c) => c.name && c.isPrimaryKey).map((c) => c.name) },
      indexes,
      foreignKeys
    }
    api.table
      .generateDdl(def)
      .then((ddl: string) => setDdlPreview(ddl))
      .catch(() => {})
  }, [tableName, columns, indexes, foreignKeys, engine, charset, collation, comment])

  // Save table
  const handleSave = useCallback(async () => {
    if (!api || !tableName) return
    setSaving(true)
    setMessage(null)
    try {
      const def: TableDefinition = {
        schema,
        name: tableName,
        engine,
        charset,
        collation,
        comment,
        columns: columns.filter((c) => c.name),
        primaryKey: { columns: columns.filter((c) => c.isPrimaryKey).map((c) => c.name) },
        indexes,
        foreignKeys
      }
      if (isEditMode) {
        await api.table.alter(connectionId, {
          schema,
          tableName: table,
          newTableName: tableName !== table ? tableName : undefined,
          changeEngine: engine,
          changeCharset: charset,
          changeCollation: collation,
          changeComment: comment,
          addColumns: def.columns
        })
      } else {
        await api.table.create(connectionId, def)
      }
      setMessage({ type: 'success', text: isEditMode ? '表已更新' : '表已创建' })
    } catch (err: any) {
      setMessage({ type: 'error', text: err.message || '保存失败' })
    } finally {
      setSaving(false)
    }
  }, [
    api,
    tableName,
    schema,
    connectionId,
    columns,
    indexes,
    foreignKeys,
    engine,
    charset,
    collation,
    comment,
    isEditMode,
    table
  ])

  const tabs: { key: EditorTab; label: string; icon: React.ReactNode }[] = [
    { key: 'columns', label: '字段', icon: <Database size={13} /> },
    { key: 'indexes', label: '索引', icon: <Wrench size={13} /> },
    { key: 'foreignKeys', label: '外键', icon: <Eye size={13} /> },
    { key: 'options', label: '选项', icon: <Wrench size={13} /> }
  ]

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%', overflow: 'hidden' }}>
      {/* Tab bar */}
      <div
        style={{
          display: 'flex',
          borderBottom: '1px solid var(--border-primary)',
          background: 'var(--bg-secondary)',
          padding: '0 8px',
          flexShrink: 0
        }}
      >
        {tabs.map((t) => (
          <button
            key={t.key}
            onClick={() => setActiveTab(t.key)}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 5,
              padding: '8px 14px',
              border: 'none',
              background: 'transparent',
              color: activeTab === t.key ? 'var(--accent)' : 'var(--text-secondary)',
              borderBottom:
                activeTab === t.key ? '2px solid var(--accent)' : '2px solid transparent',
              cursor: 'pointer',
              fontSize: 12,
              fontWeight: activeTab === t.key ? 600 : 400
            }}
          >
            {t.icon} {t.label}
          </button>
        ))}
      </div>

      {/* Message */}
      {message && (
        <div
          style={{
            padding: '8px 12px',
            fontSize: 12,
            background: message.type === 'success' ? 'rgba(0,180,42,0.1)' : 'rgba(245,63,63,0.1)',
            color: message.type === 'success' ? 'var(--success)' : 'var(--error)',
            borderBottom: `1px solid ${message.type === 'success' ? 'var(--success)' : 'var(--error)'}`
          }}
        >
          {message.text}
        </div>
      )}

      {/* Content */}
      <div style={{ flex: 1, overflow: 'auto', padding: 12 }}>
        {activeTab === 'columns' && <ColumnEditor columns={columns} setColumns={setColumns} />}
        {activeTab === 'indexes' && <IndexEditor indexes={indexes} setIndexes={setIndexes} />}
        {activeTab === 'foreignKeys' && (
          <ForeignKeyEditor foreignKeys={foreignKeys} setForeignKeys={setForeignKeys} />
        )}
        {activeTab === 'options' && (
          <OptionsEditor
            tableName={tableName}
            setTableName={setTableName}
            engine={engine}
            setEngine={setEngine}
            charset={charset}
            setCharset={setCharset}
            collation={collation}
            setCollation={setCollation}
            comment={comment}
            setComment={setComment}
            engines={engines}
            charsets={charsets}
            collations={collations}
          />
        )}
      </div>

      {/* DDL Preview */}
      {showDdl && ddlPreview && (
        <div
          style={{
            height: 180,
            flexShrink: 0,
            borderTop: '1px solid var(--border-primary)',
            background: 'var(--bg-secondary)',
            overflow: 'auto',
            padding: 8
          }}
        >
          <pre
            style={{
              fontFamily: "'JetBrains Mono', 'Consolas', monospace",
              fontSize: 11,
              color: 'var(--text-primary)',
              margin: 0,
              whiteSpace: 'pre-wrap'
            }}
          >
            {ddlPreview}
          </pre>
        </div>
      )}

      {/* Footer */}
      <div
        style={{
          height: 44,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '0 12px',
          borderTop: '1px solid var(--border-primary)',
          background: 'var(--bg-secondary)',
          flexShrink: 0
        }}
      >
        <button onClick={() => setShowDdl(!showDdl)} style={footerBtnStyle}>
          {showDdl ? <EyeOff size={14} /> : <Eye size={14} />}
          {showDdl ? '隐藏 DDL' : '预览 DDL'}
        </button>
        <div style={{ display: 'flex', gap: 8 }}>
          <button
            onClick={() => closeTab(tabId)}
            style={{ ...footerBtnStyle, color: 'var(--text-tertiary)' }}
          >
            <X size={14} /> 取消
          </button>
          <button
            onClick={handleSave}
            disabled={saving || !tableName}
            style={{
              ...footerBtnStyle,
              background: 'var(--accent)',
              color: '#fff',
              borderRadius: 6,
              opacity: saving || !tableName ? 0.5 : 1
            }}
          >
            <Save size={14} /> {saving ? '保存中...' : '保存'}
          </button>
        </div>
      </div>
    </div>
  )
}

// ===== Column Editor =====
const ColumnEditor: React.FC<{
  columns: EditorColumn[]
  setColumns: React.Dispatch<React.SetStateAction<EditorColumn[]>>
}> = ({ columns, setColumns }) => {
  const update = (idx: number, field: keyof EditorColumn, value: any) => {
    setColumns((prev) => prev.map((c, i) => (i === idx ? { ...c, [field]: value } : c)))
  }

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
        <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-primary)' }}>
          字段定义
        </span>
        <button
          onClick={() => setColumns((prev) => [...prev, createEmptyColumn()])}
          style={addBtnStyle}
        >
          <Plus size={13} /> 添加字段
        </button>
      </div>
      <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12 }}>
        <thead>
          <tr>
            {['字段名', '类型', '长度', '可空', '默认值', '自增', '主键', '注释', ''].map((h) => (
              <th key={h} style={colThStyle}>
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {columns.map((col, idx) => (
            <tr key={idx} style={{ borderBottom: '1px solid var(--border-secondary)' }}>
              <td style={colTdStyle}>
                <input
                  value={col.name}
                  onChange={(e) => update(idx, 'name', e.target.value)}
                  placeholder="column_name"
                  style={cellInputStyle}
                />
              </td>
              <td style={colTdStyle}>
                <select
                  value={col.type}
                  onChange={(e) => update(idx, 'type', e.target.value)}
                  style={cellSelectStyle}
                >
                  {MYSQL_COLUMN_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </td>
              <td style={colTdStyle}>
                <input
                  value={col.length || ''}
                  onChange={(e) =>
                    update(idx, 'length', e.target.value ? Number(e.target.value) : undefined)
                  }
                  type="number"
                  style={{ ...cellInputStyle, width: 60 }}
                />
              </td>
              <td style={colTdStyle}>
                <input
                  type="checkbox"
                  checked={col.nullable}
                  onChange={(e) => update(idx, 'nullable', e.target.checked)}
                />
              </td>
              <td style={colTdStyle}>
                <input
                  value={col.defaultValue || ''}
                  onChange={(e) => update(idx, 'defaultValue', e.target.value)}
                  placeholder="NULL"
                  style={cellInputStyle}
                />
              </td>
              <td style={colTdStyle}>
                <input
                  type="checkbox"
                  checked={col.isAutoIncrement}
                  onChange={(e) => update(idx, 'isAutoIncrement', e.target.checked)}
                />
              </td>
              <td style={colTdStyle}>
                <input
                  type="checkbox"
                  checked={col.isPrimaryKey}
                  onChange={(e) => update(idx, 'isPrimaryKey', e.target.checked)}
                />
              </td>
              <td style={colTdStyle}>
                <input
                  value={col.comment}
                  onChange={(e) => update(idx, 'comment', e.target.value)}
                  style={cellInputStyle}
                />
              </td>
              <td style={colTdStyle}>
                <div style={{ display: 'flex', gap: 2 }}>
                  <button
                    disabled={idx === 0}
                    onClick={() => moveItem(columns, setColumns, idx, -1)}
                    style={iconBtnStyle}
                  >
                    <ChevronUp size={12} />
                  </button>
                  <button
                    disabled={idx === columns.length - 1}
                    onClick={() => moveItem(columns, setColumns, idx, 1)}
                    style={iconBtnStyle}
                  >
                    <ChevronDown size={12} />
                  </button>
                  <button
                    onClick={() => setColumns((prev) => prev.filter((_, i) => i !== idx))}
                    style={iconBtnStyle}
                  >
                    <Trash2 size={12} />
                  </button>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

// ===== Index Editor =====
const IndexEditor: React.FC<{
  indexes: IndexDefinition[]
  setIndexes: React.Dispatch<React.SetStateAction<IndexDefinition[]>>
}> = ({ indexes, setIndexes }) => {
  const add = () =>
    setIndexes((prev) => [...prev, { name: '', columns: [], isUnique: false, type: 'BTREE' }])
  const update = (idx: number, field: keyof IndexDefinition, value: any) => {
    setIndexes((prev) => prev.map((item, i) => (i === idx ? { ...item, [field]: value } : item)))
  }

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
        <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-primary)' }}>
          索引定义
        </span>
        <button onClick={add} style={addBtnStyle}>
          <Plus size={13} /> 添加索引
        </button>
      </div>
      <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12 }}>
        <thead>
          <tr>
            {['索引名', '列 (逗号分隔)', '唯一', '类型', ''].map((h) => (
              <th key={h} style={colThStyle}>
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {indexes.map((idx, i) => (
            <tr key={i} style={{ borderBottom: '1px solid var(--border-secondary)' }}>
              <td style={colTdStyle}>
                <input
                  value={idx.name}
                  onChange={(e) => update(i, 'name', e.target.value)}
                  style={cellInputStyle}
                />
              </td>
              <td style={colTdStyle}>
                <input
                  value={idx.columns.join(', ')}
                  onChange={(e) =>
                    update(
                      i,
                      'columns',
                      e.target.value
                        .split(',')
                        .map((s) => s.trim())
                        .filter(Boolean)
                    )
                  }
                  placeholder="col1, col2"
                  style={cellInputStyle}
                />
              </td>
              <td style={colTdStyle}>
                <input
                  type="checkbox"
                  checked={idx.isUnique}
                  onChange={(e) => update(i, 'isUnique', e.target.checked)}
                />
              </td>
              <td style={colTdStyle}>
                <select
                  value={idx.type}
                  onChange={(e) => update(i, 'type', e.target.value)}
                  style={cellSelectStyle}
                >
                  <option value="BTREE">BTREE</option>
                  <option value="HASH">HASH</option>
                  <option value="FULLTEXT">FULLTEXT</option>
                  <option value="SPATIAL">SPATIAL</option>
                </select>
              </td>
              <td style={colTdStyle}>
                <button
                  onClick={() => setIndexes((prev) => prev.filter((_, j) => j !== i))}
                  style={iconBtnStyle}
                >
                  <Trash2 size={12} />
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

// ===== Foreign Key Editor =====
const ForeignKeyEditor: React.FC<{
  foreignKeys: ForeignKeyDefinition[]
  setForeignKeys: React.Dispatch<React.SetStateAction<ForeignKeyDefinition[]>>
}> = ({ foreignKeys, setForeignKeys }) => {
  const add = () =>
    setForeignKeys((prev) => [
      ...prev,
      {
        name: '',
        columns: [],
        refTable: '',
        refColumns: [],
        onDelete: 'NO ACTION',
        onUpdate: 'NO ACTION'
      }
    ])
  const update = (idx: number, field: keyof ForeignKeyDefinition, value: any) => {
    setForeignKeys((prev) =>
      prev.map((item, i) => (i === idx ? { ...item, [field]: value } : item))
    )
  }

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
        <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-primary)' }}>
          外键定义
        </span>
        <button onClick={add} style={addBtnStyle}>
          <Plus size={13} /> 添加外键
        </button>
      </div>
      <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12 }}>
        <thead>
          <tr>
            {['约束名', '列', '引用表', '引用列', 'ON DELETE', 'ON UPDATE', ''].map((h) => (
              <th key={h} style={colThStyle}>
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {foreignKeys.map((fk, i) => (
            <tr key={i} style={{ borderBottom: '1px solid var(--border-secondary)' }}>
              <td style={colTdStyle}>
                <input
                  value={fk.name}
                  onChange={(e) => update(i, 'name', e.target.value)}
                  style={cellInputStyle}
                />
              </td>
              <td style={colTdStyle}>
                <input
                  value={fk.columns.join(', ')}
                  onChange={(e) =>
                    update(
                      i,
                      'columns',
                      e.target.value
                        .split(',')
                        .map((s) => s.trim())
                        .filter(Boolean)
                    )
                  }
                  style={cellInputStyle}
                />
              </td>
              <td style={colTdStyle}>
                <input
                  value={fk.refTable}
                  onChange={(e) => update(i, 'refTable', e.target.value)}
                  style={cellInputStyle}
                />
              </td>
              <td style={colTdStyle}>
                <input
                  value={fk.refColumns.join(', ')}
                  onChange={(e) =>
                    update(
                      i,
                      'refColumns',
                      e.target.value
                        .split(',')
                        .map((s) => s.trim())
                        .filter(Boolean)
                    )
                  }
                  style={cellInputStyle}
                />
              </td>
              <td style={colTdStyle}>
                <select
                  value={fk.onDelete}
                  onChange={(e) => update(i, 'onDelete', e.target.value)}
                  style={cellSelectStyle}
                >
                  {['NO ACTION', 'CASCADE', 'SET NULL', 'RESTRICT'].map((v) => (
                    <option key={v}>{v}</option>
                  ))}
                </select>
              </td>
              <td style={colTdStyle}>
                <select
                  value={fk.onUpdate}
                  onChange={(e) => update(i, 'onUpdate', e.target.value)}
                  style={cellSelectStyle}
                >
                  {['NO ACTION', 'CASCADE', 'SET NULL', 'RESTRICT'].map((v) => (
                    <option key={v}>{v}</option>
                  ))}
                </select>
              </td>
              <td style={colTdStyle}>
                <button
                  onClick={() => setForeignKeys((prev) => prev.filter((_, j) => j !== i))}
                  style={iconBtnStyle}
                >
                  <Trash2 size={12} />
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

// ===== Options Editor =====
const OptionsEditor: React.FC<{
  tableName: string
  setTableName: (v: string) => void
  engine: string
  setEngine: (v: string) => void
  charset: string
  setCharset: (v: string) => void
  collation: string
  setCollation: (v: string) => void
  comment: string
  setComment: (v: string) => void
  engines: string[]
  charsets: string[]
  collations: string[]
}> = ({
  tableName,
  setTableName,
  engine,
  setEngine,
  charset,
  setCharset,
  collation,
  setCollation,
  comment,
  setComment,
  engines,
  charsets,
  collations
}) => (
  <div style={{ maxWidth: 600, display: 'flex', flexDirection: 'column', gap: 16 }}>
    <div>
      <label style={labelStyle}>表名</label>
      <input value={tableName} onChange={(e) => setTableName(e.target.value)} style={inputStyle} />
    </div>
    <div>
      <label style={labelStyle}>存储引擎</label>
      <select value={engine} onChange={(e) => setEngine(e.target.value)} style={inputStyle}>
        {engines.map((e) => (
          <option key={e} value={e}>
            {e}
          </option>
        ))}
      </select>
    </div>
    <div>
      <label style={labelStyle}>字符集</label>
      <select
        value={charset}
        onChange={(e) => {
          setCharset(e.target.value)
          setCollation('')
        }}
        style={inputStyle}
      >
        {charsets.map((c) => (
          <option key={c} value={c}>
            {c}
          </option>
        ))}
      </select>
    </div>
    <div>
      <label style={labelStyle}>排序规则</label>
      <select value={collation} onChange={(e) => setCollation(e.target.value)} style={inputStyle}>
        <option value="">默认</option>
        {collations.map((c) => (
          <option key={c} value={c}>
            {c}
          </option>
        ))}
      </select>
    </div>
    <div>
      <label style={labelStyle}>注释</label>
      <textarea
        value={comment}
        onChange={(e) => setComment(e.target.value)}
        rows={3}
        style={{ ...inputStyle, resize: 'vertical' }}
      />
    </div>
  </div>
)

// ===== Helpers =====
function createEmptyColumn(): EditorColumn {
  return {
    name: '',
    type: 'VARCHAR',
    length: 255,
    nullable: false,
    defaultValue: undefined,
    isAutoIncrement: false,
    comment: '',
    isPrimaryKey: false
  }
}

function moveItem<T>(
  items: T[],
  setter: React.Dispatch<React.SetStateAction<T[]>>,
  idx: number,
  dir: number
) {
  const newIdx = idx + dir
  if (newIdx < 0 || newIdx >= items.length) return
  const newItems = [...items]
  ;[newItems[idx], newItems[newIdx]] = [newItems[newIdx], newItems[idx]]
  setter(newItems)
}

const colThStyle: React.CSSProperties = {
  padding: '8px 8px',
  textAlign: 'left',
  fontSize: 11,
  fontWeight: 600,
  color: 'var(--text-secondary)',
  borderBottom: '2px solid var(--border-primary)',
  background: 'var(--bg-secondary)',
  whiteSpace: 'nowrap'
}

const colTdStyle: React.CSSProperties = {
  padding: '4px 6px',
  borderBottom: '1px solid var(--border-secondary)'
}

const cellInputStyle: React.CSSProperties = {
  width: '100%',
  height: 28,
  padding: '0 6px',
  border: '1px solid var(--border-primary)',
  borderRadius: 4,
  background: 'var(--bg-input)',
  color: 'var(--text-primary)',
  fontSize: 12,
  outline: 'none',
  fontFamily: "'JetBrains Mono', monospace"
}

const cellSelectStyle: React.CSSProperties = {
  ...cellInputStyle,
  fontFamily: "'Inter', sans-serif",
  paddingRight: 4
}

const addBtnStyle: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  gap: 4,
  height: 28,
  padding: '0 10px',
  border: '1px solid var(--border-primary)',
  borderRadius: 4,
  background: 'transparent',
  color: 'var(--accent)',
  cursor: 'pointer',
  fontSize: 12
}

const iconBtnStyle: React.CSSProperties = {
  border: 'none',
  background: 'transparent',
  color: 'var(--text-tertiary)',
  cursor: 'pointer',
  padding: 2,
  display: 'flex',
  borderRadius: 3
}

const footerBtnStyle: React.CSSProperties = {
  display: 'flex',
  alignItems: 'center',
  gap: 5,
  height: 30,
  padding: '0 10px',
  border: '1px solid var(--border-primary)',
  borderRadius: 4,
  background: 'transparent',
  color: 'var(--text-secondary)',
  cursor: 'pointer',
  fontSize: 12
}

const labelStyle: React.CSSProperties = {
  display: 'block',
  fontSize: 12,
  fontWeight: 500,
  color: 'var(--text-secondary)',
  marginBottom: 4
}

const inputStyle: React.CSSProperties = {
  width: '100%',
  height: 32,
  padding: '0 8px',
  border: '1px solid var(--border-primary)',
  borderRadius: 4,
  background: 'var(--bg-input)',
  color: 'var(--text-primary)',
  fontSize: 12,
  outline: 'none'
}

export default TableDesigner

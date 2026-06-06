import React, { useState, useEffect, useCallback, useRef } from 'react'
import { useUIStore } from '../../stores/ui-store'
import type { ColumnInfo } from '../../../shared/types'
import {
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  RefreshCw,
  Filter,
  ArrowUpDown
} from 'lucide-react'

interface DataBrowserProps {
  tabId: string
  connectionId: string
  schema: string
  table: string
}

const PAGE_SIZES = [50, 100, 200, 500]

const DataBrowser: React.FC<DataBrowserProps> = ({ tabId, connectionId, schema, table }) => {
  const { theme } = useUIStore()
  const [columns, setColumns] = useState<ColumnInfo[]>([])
  const [rows, setRows] = useState<Record<string, unknown>[]>([])
  const [totalRows, setTotalRows] = useState(0)
  const [pageNum, setPageNum] = useState(1)
  const [pageSize, setPageSize] = useState(50)
  const [sortColumn, setSortColumn] = useState<string | null>(null)
  const [sortDirection, setSortDirection] = useState<'ASC' | 'DESC'>('ASC')
  const [whereClause, setWhereClause] = useState('')
  const [showFilter, setShowFilter] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [debugInfo, setDebugInfo] = useState<string>('')
  const mountedRef = useRef(true)

  const totalPages = Math.ceil(totalRows / pageSize)

  // 使用 api.data.getPage 一次性获取列信息 + 数据
  const loadData = useCallback(async () => {
    const api = (window as any).api
    if (!api) {
      setError('API 不可用')
      setDebugInfo('window.api is undefined')
      return
    }

    setLoading(true)
    setError(null)
    setDebugInfo(`加载中: ${schema}.${table} ...`)

    try {
      const orderBy = sortColumn ? `\`${sortColumn}\` ${sortDirection}` : undefined
      const result = await api.data.getPage(connectionId, schema, table, {
        pageNum,
        pageSize,
        whereClause: whereClause.trim() || undefined,
        orderBy
      })

      if (!mountedRef.current) return

      setDebugInfo(`已加载: ${result.rows?.length || 0} 行, ${result.columns?.length || 0} 列`)

      if (result.columns) {
        setColumns(result.columns)
      }
      if (result.rows) {
        setRows(result.rows)
      }
      setTotalRows(result.totalRows || 0)
    } catch (err: any) {
      if (!mountedRef.current) return
      setError(err.message || '加载失败')
      setDebugInfo(`错误: ${err.message}`)
    } finally {
      if (mountedRef.current) {
        setLoading(false)
      }
    }
  }, [connectionId, schema, table, pageNum, pageSize, sortColumn, sortDirection, whereClause])

  useEffect(() => {
    mountedRef.current = true
    loadData()
    return () => {
      mountedRef.current = false
    }
  }, [loadData])

  const handleSort = useCallback(
    (col: string) => {
      if (sortColumn === col) {
        setSortDirection((prev) => (prev === 'ASC' ? 'DESC' : 'ASC'))
      } else {
        setSortColumn(col)
        setSortDirection('ASC')
      }
      setPageNum(1)
    },
    [sortColumn]
  )

  const handleRefresh = useCallback(() => {
    loadData()
  }, [loadData])

  const handleApplyFilter = useCallback(() => {
    setPageNum(1)
    loadData()
  }, [loadData])

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%', overflow: 'hidden' }}>
      {/* Toolbar */}
      <div
        style={{
          height: 36,
          display: 'flex',
          alignItems: 'center',
          padding: '0 8px',
          gap: 4,
          background: 'var(--bg-secondary)',
          borderBottom: '1px solid var(--border-primary)',
          flexShrink: 0
        }}
      >
        <ToolbarBtn
          icon={<RefreshCw size={14} className={loading ? 'animate-spin' : ''} />}
          label="刷新"
          title="刷新数据"
          onClick={handleRefresh}
          disabled={loading}
        />
        <ToolbarBtn
          icon={<Filter size={14} />}
          label="筛选"
          title="筛选条件"
          onClick={() => setShowFilter(!showFilter)}
          active={showFilter}
        />
        <div style={{ flex: 1 }} />
        <span style={{ fontSize: 11, color: 'var(--text-tertiary)' }}>
          共 {totalRows.toLocaleString()} 行
        </span>
        <select
          value={pageSize}
          onChange={(e) => {
            setPageSize(Number(e.target.value))
            setPageNum(1)
          }}
          style={{
            height: 24,
            padding: '0 4px',
            border: '1px solid var(--border-primary)',
            borderRadius: 4,
            background: 'var(--bg-input)',
            color: 'var(--text-primary)',
            fontSize: 11,
            outline: 'none'
          }}
        >
          {PAGE_SIZES.map((size) => (
            <option key={size} value={size}>
              {size} 行/页
            </option>
          ))}
        </select>
      </div>

      {/* Filter bar */}
      {showFilter && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 8,
            padding: '6px 12px',
            borderBottom: '1px solid var(--border-primary)',
            background: 'var(--bg-secondary)'
          }}
        >
          <span style={{ fontSize: 11, color: 'var(--text-tertiary)', flexShrink: 0 }}>WHERE</span>
          <input
            value={whereClause}
            onChange={(e) => setWhereClause(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') handleApplyFilter()
            }}
            placeholder="id > 100 AND name LIKE '%test%'"
            style={{
              flex: 1,
              height: 26,
              padding: '0 8px',
              border: '1px solid var(--border-primary)',
              borderRadius: 4,
              background: 'var(--bg-input)',
              color: 'var(--text-primary)',
              fontSize: 12,
              fontFamily: "'JetBrains Mono', monospace",
              outline: 'none'
            }}
          />
          <button
            onClick={handleApplyFilter}
            style={{
              height: 26,
              padding: '0 12px',
              border: 'none',
              background: 'var(--accent)',
              color: '#fff',
              borderRadius: 4,
              cursor: 'pointer',
              fontSize: 12
            }}
          >
            应用
          </button>
        </div>
      )}

      {/* Error display */}
      {error && (
        <div
          style={{
            padding: '8px 12px',
            background: 'var(--error-light)',
            color: 'var(--error)',
            fontSize: 12,
            borderBottom: '1px solid var(--error)'
          }}
        >
          {error}
        </div>
      )}

      {/* Data area */}
      <div style={{ flex: 1, overflow: 'auto', minHeight: 0 }}>
        {loading ? (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              height: 200,
              color: 'var(--text-tertiary)',
              fontSize: 13
            }}
          >
            <RefreshCw size={16} className="animate-spin" style={{ marginRight: 8 }} />
            加载中...
          </div>
        ) : rows.length === 0 ? (
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              height: 200,
              color: 'var(--text-tertiary)',
              fontSize: 13,
              gap: 8
            }}
          >
            <span>无数据</span>
            <span style={{ fontSize: 11, opacity: 0.6 }}>{debugInfo}</span>
          </div>
        ) : (
          <table className="result-table">
            <thead>
              <tr>
                <th
                  style={{
                    width: 50,
                    textAlign: 'center',
                    color: 'var(--text-tertiary)',
                    fontWeight: 400
                  }}
                >
                  #
                </th>
                {columns.map((col) => (
                  <th
                    key={col.name}
                    onClick={() => handleSort(col.name)}
                    style={{ cursor: 'pointer' }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                      <span>{col.name}</span>
                      {sortColumn === col.name && (
                        <ArrowUpDown
                          size={11}
                          style={{
                            transform: sortDirection === 'DESC' ? 'scaleY(-1)' : 'none',
                            color: 'var(--accent)'
                          }}
                        />
                      )}
                    </div>
                    <div
                      style={{
                        fontSize: 10,
                        color: 'var(--text-tertiary)',
                        fontWeight: 400,
                        marginTop: 1
                      }}
                    >
                      {col.type}
                      {col.nullable ? '' : ' NOT NULL'}
                      {col.isPrimaryKey && ' 🔑'}
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row, rowIdx) => (
                <tr key={rowIdx}>
                  <td
                    style={{
                      color: 'var(--text-tertiary)',
                      textAlign: 'center',
                      fontSize: 11
                    }}
                  >
                    {(pageNum - 1) * pageSize + rowIdx + 1}
                  </td>
                  {columns.map((col) => {
                    const value = row[col.name]
                    return (
                      <td
                        key={col.name}
                        title={String(value ?? 'NULL')}
                        style={{
                          color:
                            value === null
                              ? 'var(--text-placeholder)'
                              : typeof value === 'number'
                                ? 'var(--success)'
                                : undefined,
                          fontStyle: value === null ? 'italic' : undefined
                        }}
                      >
                        {value === null ? 'NULL' : String(value)}
                      </td>
                    )
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Pagination */}
      {totalPages > 1 && (
        <div
          style={{
            height: 32,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 8,
            borderTop: '1px solid var(--border-primary)',
            background: 'var(--bg-secondary)',
            flexShrink: 0
          }}
        >
          <PageBtn
            icon={<ChevronsLeft size={14} />}
            disabled={pageNum <= 1}
            onClick={() => setPageNum(1)}
          />
          <PageBtn
            icon={<ChevronLeft size={14} />}
            disabled={pageNum <= 1}
            onClick={() => setPageNum(pageNum - 1)}
          />
          <span
            style={{
              fontSize: 11,
              color: 'var(--text-secondary)',
              minWidth: 80,
              textAlign: 'center'
            }}
          >
            {pageNum} / {totalPages}
          </span>
          <PageBtn
            icon={<ChevronRight size={14} />}
            disabled={pageNum >= totalPages}
            onClick={() => setPageNum(pageNum + 1)}
          />
          <PageBtn
            icon={<ChevronsRight size={14} />}
            disabled={pageNum >= totalPages}
            onClick={() => setPageNum(totalPages)}
          />
        </div>
      )}
    </div>
  )
}

const ToolbarBtn: React.FC<{
  icon: React.ReactNode
  label?: string
  title: string
  onClick: () => void
  disabled?: boolean
  active?: boolean
}> = ({ icon, label, title, onClick, disabled, active }) => (
  <button
    onClick={onClick}
    title={title}
    disabled={disabled}
    className="ed-btn"
    style={{ background: active ? 'var(--bg-active)' : undefined }}
  >
    {icon}
    {label}
  </button>
)

const PageBtn: React.FC<{ icon: React.ReactNode; disabled: boolean; onClick: () => void }> = ({
  icon,
  disabled,
  onClick
}) => (
  <button className="page-btn" onClick={onClick} disabled={disabled}>
    {icon}
  </button>
)

export default DataBrowser

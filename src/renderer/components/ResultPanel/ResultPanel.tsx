import React, { useMemo, useRef, useCallback, useEffect, useState } from 'react'
import { useQueryStore } from '../../stores/query-store'
import {
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  Download,
  Copy,
  Maximize2,
  Minimize2,
  ArrowUpDown,
  Check,
  X
} from 'lucide-react'
import type { ExplainResult as ExplainResultData, ExplainRow } from '../../../shared/types'

interface ResultPanelProps {
  tabId: string
}

const PAGE_SIZE = 100

const ResultPanel: React.FC<ResultPanelProps> = ({ tabId }) => {
  const { getQueryResult, getExplainResult, isExplainingQuery } = useQueryStore()
  const result = getQueryResult(tabId)
  const explainResult = getExplainResult(tabId)
  const isExplaining = isExplainingQuery(tabId)

  // 是否存在「执行计划」面板数据（结果或 loading）
  const hasExplainPanel = explainResult !== undefined || isExplaining
  // 当前激活的子页签
  const [resultTab, setResultTab] = useState<'result' | 'explain'>('result')

  // 执行计划触发后（loading 或有结果）自动切到 explain Tab
  useEffect(() => {
    if (hasExplainPanel) setResultTab('explain')
  }, [hasExplainPanel, explainResult])

  const [currentPage, setCurrentPage] = useState(0)
  const [sortColumn, setSortColumn] = useState<string | null>(null)
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>('asc')
  const [isFullscreen, setIsFullscreen] = useState(false)
  const [copiedCell, setCopiedCell] = useState<string | null>(null)
  const [selectedCell, setSelectedCell] = useState<{ row: number; col: string } | null>(null)

  const processedRows = useMemo(() => {
    if (!result?.isResultSet || !result.rows.length) return []
    let rows = [...result.rows]
    if (sortColumn) {
      rows.sort((a, b) => {
        const aVal = a[sortColumn]
        const bVal = b[sortColumn]
        if (aVal === null || aVal === undefined) return 1
        if (bVal === null || bVal === undefined) return -1
        const aNum = Number(aVal)
        const bNum = Number(bVal)
        if (!isNaN(aNum) && !isNaN(bNum)) return sortDirection === 'asc' ? aNum - bNum : bNum - aNum
        return sortDirection === 'asc'
          ? String(aVal).localeCompare(String(bVal))
          : String(bVal).localeCompare(String(aVal))
      })
    }
    return rows
  }, [result, sortColumn, sortDirection])

  const totalPages = Math.ceil(processedRows.length / PAGE_SIZE)
  const pageRows = processedRows.slice(currentPage * PAGE_SIZE, (currentPage + 1) * PAGE_SIZE)

  useEffect(() => {
    setCurrentPage(0)
    setSortColumn(null)
    setSortDirection('asc')
  }, [result])

  const handleSort = useCallback(
    (col: string) => {
      if (sortColumn === col) {
        if (sortDirection === 'asc') setSortDirection('desc')
        else {
          setSortColumn(null)
          setSortDirection('asc')
        }
      } else {
        setSortColumn(col)
        setSortDirection('asc')
      }
    },
    [sortColumn, sortDirection]
  )

  const handleCopyCell = useCallback((value: unknown, rowIdx: number, col: string) => {
    navigator.clipboard.writeText(value === null ? 'NULL' : String(value))
    setCopiedCell(`${rowIdx}-${col}`)
    setTimeout(() => setCopiedCell(null), 1500)
  }, [])

  const handleExportCSV = useCallback(() => {
    if (!result?.isResultSet || !result.columns.length) return
    const header = result.columns.join(',')
    const csvRows = processedRows.map((row) =>
      result.columns
        .map((col) => {
          const val = row[col]
          if (val === null || val === undefined) return 'NULL'
          const str = String(val)
          return str.includes(',') || str.includes('"') || str.includes('\n')
            ? `"${str.replace(/"/g, '""')}"`
            : str
        })
        .join(',')
    )
    const csv = [header, ...csvRows].join('\n')
    const blob = new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `query-result-${Date.now()}.csv`
    a.click()
    URL.revokeObjectURL(url)
  }, [result, processedRows])

  // 执行计划 Tab 内容（loading / 结果 / 错误）
  const explainContent = (
    <div style={{ padding: 12, overflow: 'auto', flex: 1 }}>
      <ExplainPanel result={explainResult ?? null} loading={isExplaining} />
    </div>
  )

  // 顶部 Tab 栏（仅当存在执行计划数据时显示）
  const tabBar = hasExplainPanel ? (
    <div
      style={{
        display: 'flex',
        height: 30,
        borderBottom: '1px solid var(--border-primary)',
        background: 'var(--bg-secondary)',
        flexShrink: 0
      }}
    >
      {result && (
        <button
          className={`result-tab-btn ${resultTab === 'result' ? 'active' : ''}`}
          onClick={() => setResultTab('result')}
        >
          结果
        </button>
      )}
      <button
        className={`result-tab-btn ${resultTab === 'explain' ? 'active' : ''}`}
        onClick={() => setResultTab('explain')}
      >
        执行计划
      </button>
    </div>
  ) : null

  // 无查询结果且不在 explain Tab → 空状态
  if (!result && resultTab !== 'explain') {
    return (
      <div className="empty-state">
        <span style={{ fontSize: 13, opacity: 0.6 }}>执行查询以查看结果</span>
      </div>
    )
  }

  // 无查询结果但要看 explain → 只渲染 Tab + explain
  if (!result) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', height: '100%', overflow: 'hidden' }}>
        {tabBar}
        {explainContent}
      </div>
    )
  }

  // 以下为「有查询结果」分支：错误 / 成功卡片 / 结果集
  // 若当前在 explain Tab，包裹 Tab 栏 + explain；否则走原有结果展示
  if (resultTab === 'explain' && hasExplainPanel) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', height: '100%', overflow: 'hidden' }}>
        {tabBar}
        {explainContent}
      </div>
    )
  }

  // resultTab === 'result'：渲染原有结果（含 Tab 栏前置）

  if (result.isError) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', height: '100%', overflow: 'hidden' }}>
        {tabBar}
        <div style={{ padding: '12px 16px', overflow: 'auto', flex: 1 }}>
          <div
            style={{
              display: 'flex',
              alignItems: 'flex-start',
              gap: 8,
              padding: '10px 14px',
              background: 'var(--error-light)',
              borderRadius: 6,
              border: '1px solid var(--error)',
              borderLeft: '3px solid var(--error)'
            }}
          >
            <X size={16} style={{ color: 'var(--error)', flexShrink: 0, marginTop: 1 }} />
            <div>
              <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--error)', marginBottom: 4 }}>
                查询执行错误
              </div>
              <div
                style={{
                  fontSize: 12,
                  color: 'var(--error)',
                  fontFamily: "'JetBrains Mono', 'Consolas', monospace",
                  whiteSpace: 'pre-wrap',
                  wordBreak: 'break-all'
                }}
              >
                {result.message}
              </div>
              <div style={{ fontSize: 11, color: 'var(--text-tertiary)', marginTop: 6 }}>
                耗时: {result.executionTimeMs}ms
              </div>
            </div>
          </div>
        </div>
      </div>
    )
  }

  if (!result.isResultSet) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', height: '100%', overflow: 'hidden' }}>
        {tabBar}
        <div style={{ padding: '12px 16px', overflow: 'auto', flex: 1 }}>
          <div
            style={{
              display: 'flex',
              alignItems: 'flex-start',
              gap: 8,
              padding: '10px 14px',
              background: 'var(--success-light)',
              borderRadius: 6,
              border: '1px solid var(--success)',
              borderLeft: '3px solid var(--success)'
            }}
          >
            <Check size={16} style={{ color: 'var(--success)', flexShrink: 0, marginTop: 1 }} />
            <div>
              <div
                style={{ fontSize: 12, fontWeight: 600, color: 'var(--success)', marginBottom: 4 }}
              >
                查询执行成功
              </div>
              <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>{result.message}</div>
              <div style={{ fontSize: 11, color: 'var(--text-tertiary)', marginTop: 6 }}>
                影响行数: {result.affectedRows} · 耗时: {result.executionTimeMs}ms
              </div>
            </div>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        height: isFullscreen ? '100vh' : '100%',
        width: isFullscreen ? '100vw' : '100%',
        overflow: 'hidden',
        background: 'var(--bg-primary)',
        ...(isFullscreen
          ? { position: 'fixed' as const, top: 0, left: 0, right: 0, bottom: 0, zIndex: 9999 }
          : {})
      }}
    >
      {tabBar}
      {/* 工具栏 */}
      <div
        style={{
          height: 32,
          display: 'flex',
          alignItems: 'center',
          padding: '0 8px',
          gap: 8,
          borderBottom: '1px solid var(--border-primary)',
          background: 'var(--bg-secondary)',
          flexShrink: 0
        }}
      >
        <button className="result-btn" title="导出 CSV" onClick={handleExportCSV}>
          <Download size={13} /> 导出 CSV
        </button>
        <button
          className="result-btn"
          title="复制选中"
          onClick={() => {
            if (selectedCell) {
              const row = pageRows[selectedCell.row]
              if (row) handleCopyCell(row[selectedCell.col], selectedCell.row, selectedCell.col)
            }
          }}
        >
          <Copy size={13} /> 复制
        </button>
        <div className="spacer" />
        <span style={{ fontSize: 11, color: 'var(--text-tertiary)' }}>
          {result.rows.length} 行 · {result.executionTimeMs}ms
        </span>
        <button
          className="result-btn"
          title={isFullscreen ? '退出全屏' : '全屏'}
          onClick={() => setIsFullscreen(!isFullscreen)}
        >
          {isFullscreen ? <Minimize2 size={13} /> : <Maximize2 size={13} />}
        </button>
      </div>

      {/* 表格 */}
      <div style={{ overflow: 'auto', flex: 1 }}>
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
              {result.columns.map((col) => (
                <th key={col} onClick={() => handleSort(col)} style={{ cursor: 'pointer' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                    <span>{col}</span>
                    {sortColumn === col && (
                      <ArrowUpDown
                        size={11}
                        style={{
                          transform: sortDirection === 'desc' ? 'scaleY(-1)' : 'none',
                          color: 'var(--accent)'
                        }}
                      />
                    )}
                  </div>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {pageRows.map((row, rowIdx) => (
              <tr key={rowIdx}>
                <td style={{ color: 'var(--text-tertiary)', textAlign: 'center', fontSize: 11 }}>
                  {currentPage * PAGE_SIZE + rowIdx + 1}
                </td>
                {result.columns.map((col) => {
                  const cellKey = `${rowIdx}-${col}`
                  const value = row[col]
                  const isCopied = copiedCell === cellKey
                  const isSelected = selectedCell?.row === rowIdx && selectedCell?.col === col
                  return (
                    <td
                      key={col}
                      onClick={() => setSelectedCell({ row: rowIdx, col })}
                      onDoubleClick={() => handleCopyCell(value, rowIdx, col)}
                      style={{
                        background: isSelected ? 'var(--accent-light)' : undefined,
                        borderLeft: isSelected ? '2px solid var(--accent)' : undefined,
                        color:
                          value === null
                            ? 'var(--text-placeholder)'
                            : typeof value === 'number'
                              ? 'var(--success)'
                              : typeof value === 'object'
                                ? 'var(--warning)'
                                : undefined,
                        fontStyle: value === null ? 'italic' : undefined,
                        position: 'relative'
                      }}
                      title={String(value ?? 'NULL')}
                    >
                      {isCopied && (
                        <span
                          style={{
                            position: 'absolute',
                            top: -2,
                            right: 2,
                            fontSize: 9,
                            color: 'var(--success)',
                            fontWeight: 600
                          }}
                        >
                          ✓
                        </span>
                      )}
                      {value === null ? 'NULL' : String(value)}
                    </td>
                  )
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* 翻页 */}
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
          <button
            className="page-btn"
            disabled={currentPage === 0}
            onClick={() => setCurrentPage(0)}
          >
            <ChevronsLeft size={14} />
          </button>
          <button
            className="page-btn"
            disabled={currentPage === 0}
            onClick={() => setCurrentPage(currentPage - 1)}
          >
            <ChevronLeft size={14} />
          </button>
          <span
            style={{
              fontSize: 11,
              color: 'var(--text-secondary)',
              minWidth: 80,
              textAlign: 'center'
            }}
          >
            {currentPage + 1} / {totalPages}
          </span>
          <button
            className="page-btn"
            disabled={currentPage >= totalPages - 1}
            onClick={() => setCurrentPage(currentPage + 1)}
          >
            <ChevronRight size={14} />
          </button>
          <button
            className="page-btn"
            disabled={currentPage >= totalPages - 1}
            onClick={() => setCurrentPage(totalPages - 1)}
          >
            <ChevronsRight size={14} />
          </button>
        </div>
      )}
    </div>
  )
}

/** 执行计划展示（参考 Monitor/components/ExplainResult，适配编辑器场景的文案） */
const tdStyle: React.CSSProperties = {
  padding: '4px 8px',
  borderBottom: '1px solid var(--border-secondary)',
  whiteSpace: 'nowrap',
  fontSize: 11,
  color: 'var(--text-primary)'
}
const thStyle: React.CSSProperties = {
  padding: '6px 8px',
  textAlign: 'left',
  fontSize: 10,
  fontWeight: 600,
  color: 'var(--text-tertiary)',
  borderBottom: '1px solid var(--border-primary)',
  whiteSpace: 'nowrap',
  background: 'var(--bg-secondary)',
  position: 'sticky' as const,
  top: 0
}

const ExplainPanel: React.FC<{ result: ExplainResultData | null; loading: boolean }> = ({
  result,
  loading
}) => {
  if (loading) {
    return (
      <div style={{ fontSize: 12, color: 'var(--text-tertiary)', padding: 4 }}>
        执行计划生成中…
      </div>
    )
  }
  if (!result) return null
  if (!result.ok) {
    return (
      <div style={{ fontSize: 12, color: 'var(--warning)', padding: 4 }}>
        EXPLAIN 失败：{result.error}（请确认是单条 SELECT/UPDATE/DELETE 语句）
      </div>
    )
  }
  const cols =
    result.rows.length > 0
      ? Object.keys(result.rows[0]).filter((k) => k && k !== '_')
      : ['id', 'selectType', 'table', 'type', 'key', 'rows', 'extra']
  return (
    <div style={{ overflow: 'auto' }}>
      <table
        style={{
          width: '100%',
          borderCollapse: 'collapse',
          fontFamily: "'JetBrains Mono', 'Consolas', monospace"
        }}
      >
        <thead>
          <tr>
            {cols.map((c) => (
              <th key={c} style={thStyle}>
                {c}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {result.rows.map((r: ExplainRow, i: number) => (
            <tr key={i}>
              {cols.map((c) => (
                <td key={c} style={tdStyle}>
                  {String(r[c] ?? '')}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export default ResultPanel

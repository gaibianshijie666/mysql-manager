import React, { useEffect, useState, useCallback } from 'react'
import { Button, Select, Input, Message } from '@arco-design/web-react'
import {
  BarChart3,
  ChevronLeft,
  Search,
  CheckCircle,
  AlertTriangle,
  Clock,
  Database,
  Table2,
  ArrowRight
} from 'lucide-react'
import { useAgent } from '../../hooks/use-agent'
import { useUIStore } from '../../stores/ui-store'
import { useWorkspaceStore } from '../../stores/workspace-store'
import type { DataInsightReport, DataAnomaly } from '../../../shared/types'

/* ---------- 质量评分颜色 ---------- */
function scoreColor(score: number): string {
  if (score >= 80) return 'var(--success, #00b42a)'
  if (score >= 60) return 'var(--warning, #ff7d00)'
  return 'var(--danger, #f53f3f)'
}

/* ---------- 格式化时间 ---------- */
function formatTime(ts: number): string {
  const d = new Date(ts)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`
}

/* ---------- 异常类型 ---------- */
const anomalyIcon = (type: string) => {
  switch (type) {
    case 'duplicate':
      return '📋'
    case 'null_excess':
      return '🕳️'
    case 'orphan':
      return '🔗'
    case 'type_mismatch':
      return '⚠️'
    default:
      return '🔍'
  }
}

const anomalyLabel: Record<string, string> = {
  duplicate: '重复数据',
  null_excess: 'NULL 过多',
  orphan: '孤立数据',
  type_mismatch: '类型不匹配'
}

/* ---------- 报告卡片 ---------- */
interface ReportCardProps {
  report: DataInsightReport
  onClick: () => void
}

const ReportCard: React.FC<ReportCardProps> = ({ report, onClick }) => {
  const anomalyCount = report.anomalies?.length || 0

  return (
    <div
      onClick={onClick}
      style={{
        padding: '16px 20px',
        borderRadius: 10,
        background: 'var(--color-bg-2)',
        border: '1px solid var(--color-border-1)',
        cursor: 'pointer',
        transition: 'all 0.2s ease',
        marginBottom: 10
      }}
      onMouseEnter={(e) => {
        e.currentTarget.style.borderColor = 'var(--color-primary-6, #165DFF)'
        e.currentTarget.style.boxShadow = '0 2px 8px rgba(22,93,255,0.1)'
      }}
      onMouseLeave={(e) => {
        e.currentTarget.style.borderColor = 'var(--color-border-1)'
        e.currentTarget.style.boxShadow = 'none'
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div
            style={{
              width: 44,
              height: 44,
              borderRadius: '50%',
              border: `3px solid ${scoreColor(report.qualityScore)}`,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: 14,
              fontWeight: 700,
              color: scoreColor(report.qualityScore),
              flexShrink: 0
            }}
          >
            {report.qualityScore}
          </div>
          <div>
            <div
              style={{
                fontSize: 13,
                fontWeight: 600,
                color: 'var(--color-text-1)',
                display: 'flex',
                alignItems: 'center',
                gap: 6
              }}
            >
              <Table2 size={13} style={{ opacity: 0.6 }} />
              {report.database}.{report.table}
            </div>
            <div
              style={{
                fontSize: 11,
                color: 'var(--color-text-3)',
                marginTop: 3,
                display: 'flex',
                alignItems: 'center',
                gap: 4
              }}
            >
              <Clock size={11} />
              {formatTime(report.createdAt)}
            </div>
          </div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          {anomalyCount > 0 ? (
            <span
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 3,
                fontSize: 12,
                color: 'var(--warning, #ff7d00)',
                background: 'rgba(255,125,0,0.08)',
                padding: '2px 8px',
                borderRadius: 6
              }}
            >
              <AlertTriangle size={12} />
              {anomalyCount} 异常
            </span>
          ) : (
            <span
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 3,
                fontSize: 12,
                color: 'var(--success, #00b42a)',
                background: 'rgba(0,180,42,0.08)',
                padding: '2px 8px',
                borderRadius: 6
              }}
            >
              <CheckCircle size={12} />
              正常
            </span>
          )}
          <ArrowRight size={14} style={{ color: 'var(--color-text-3)', marginLeft: 4 }} />
        </div>
      </div>
    </div>
  )
}

/* ---------- 报告详情视图 ---------- */
interface ReportDetailProps {
  report: DataInsightReport
  onBack: () => void
}

const ReportDetail: React.FC<ReportDetailProps> = ({ report, onBack }) => (
  <div style={{ padding: '28px 32px', overflowY: 'auto', height: '100%' }}>
    <button
      onClick={onBack}
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 6,
        background: 'none',
        border: 'none',
        cursor: 'pointer',
        color: 'var(--color-text-2)',
        fontSize: 13,
        padding: '4px 0',
        marginBottom: 18,
        transition: 'color 0.15s'
      }}
      onMouseEnter={(e) => (e.currentTarget.style.color = 'var(--color-primary-6)')}
      onMouseLeave={(e) => (e.currentTarget.style.color = 'var(--color-text-2)')}
    >
      <ChevronLeft size={16} />
      返回报告列表
    </button>

    {/* 概要 */}
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 20,
        marginBottom: 24,
        padding: '20px 24px',
        borderRadius: 12,
        background: 'var(--color-bg-2)',
        border: '1px solid var(--color-border-1)'
      }}
    >
      <div
        style={{
          width: 64,
          height: 64,
          borderRadius: '50%',
          border: `4px solid ${scoreColor(report.qualityScore)}`,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          fontSize: 22,
          fontWeight: 700,
          color: scoreColor(report.qualityScore),
          flexShrink: 0
        }}
      >
        {report.qualityScore}
      </div>
      <div>
        <div style={{ fontSize: 16, fontWeight: 600, color: 'var(--color-text-1)' }}>
          数据洞察报告
        </div>
        <div
          style={{
            fontSize: 13,
            color: 'var(--color-text-3)',
            marginTop: 4,
            display: 'flex',
            alignItems: 'center',
            gap: 12
          }}
        >
          <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
            <Database size={13} /> {report.database}
          </span>
          <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
            <Table2 size={13} /> {report.table}
          </span>
          <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
            <Clock size={13} /> {formatTime(report.createdAt)}
          </span>
        </div>
      </div>
    </div>

    {/* 异常列表 */}
    {report.anomalies && report.anomalies.length > 0 && (
      <div style={{ marginBottom: 24 }}>
        <div
          style={{
            fontSize: 14,
            fontWeight: 600,
            color: 'var(--color-text-1)',
            marginBottom: 10
          }}
        >
          ⚠️ 发现问题 ({report.anomalies.length})
        </div>
        <div
          style={{
            borderRadius: 10,
            border: '1px solid var(--color-border-1)',
            overflow: 'hidden'
          }}
        >
          {report.anomalies.map((anomaly: DataAnomaly, idx: number) => (
            <div
              key={idx}
              style={{
                display: 'flex',
                alignItems: 'flex-start',
                gap: 12,
                padding: '14px 18px',
                background: idx % 2 === 0 ? 'var(--color-bg-2)' : 'var(--color-bg-1)',
                borderBottom:
                  idx < report.anomalies.length - 1 ? '1px solid var(--color-border-1)' : 'none'
              }}
            >
              <span style={{ fontSize: 18, lineHeight: 1, flexShrink: 0, marginTop: 1 }}>
                {anomalyIcon(anomaly.type)}
              </span>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div
                  style={{
                    fontSize: 13,
                    fontWeight: 500,
                    color: 'var(--color-text-1)',
                    marginBottom: 2,
                    display: 'flex',
                    alignItems: 'center',
                    gap: 6
                  }}
                >
                  {anomalyLabel[anomaly.type] || anomaly.type}
                  {anomaly.column && (
                    <span
                      style={{
                        fontSize: 11,
                        color: 'var(--color-primary-6)',
                        background: 'rgba(22,93,255,0.08)',
                        padding: '1px 6px',
                        borderRadius: 4
                      }}
                    >
                      {anomaly.column}
                    </span>
                  )}
                  {anomaly.count != null && (
                    <span style={{ fontSize: 11, color: 'var(--color-text-3)' }}>
                      ({anomaly.count} 条)
                    </span>
                  )}
                </div>
                <div style={{ fontSize: 12, color: 'var(--color-text-3)', lineHeight: 1.5 }}>
                  {anomaly.description}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    )}

    {/* 趋势 */}
    {report.trends && report.trends.length > 0 && (
      <div>
        <div
          style={{
            fontSize: 14,
            fontWeight: 600,
            color: 'var(--color-text-1)',
            marginBottom: 10
          }}
        >
          📈 数据趋势
        </div>
        <div
          style={{
            borderRadius: 10,
            border: '1px solid var(--color-border-1)',
            overflow: 'hidden'
          }}
        >
          {report.trends.map((trend, idx) => {
            const dirIcon = trend.direction === 'up' ? '↑' : trend.direction === 'down' ? '↓' : '→'
            const dirColor =
              trend.direction === 'up'
                ? 'var(--success, #00b42a)'
                : trend.direction === 'down'
                  ? 'var(--danger, #f53f3f)'
                  : 'var(--color-text-3)'
            return (
              <div
                key={idx}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 12,
                  padding: '12px 18px',
                  background: idx % 2 === 0 ? 'var(--color-bg-2)' : 'var(--color-bg-1)',
                  borderBottom:
                    idx < report.trends.length - 1 ? '1px solid var(--color-border-1)' : 'none'
                }}
              >
                <span style={{ fontSize: 16, color: dirColor, fontWeight: 700 }}>{dirIcon}</span>
                <div style={{ flex: 1 }}>
                  <span
                    style={{
                      fontSize: 13,
                      fontWeight: 500,
                      color: 'var(--color-text-1)',
                      marginRight: 8
                    }}
                  >
                    {trend.column}
                  </span>
                  <span style={{ fontSize: 12, color: 'var(--color-text-3)' }}>
                    {trend.description}
                  </span>
                </div>
              </div>
            )
          })}
        </div>
      </div>
    )}

    {/* 无异常无趋势 */}
    {(!report.anomalies || report.anomalies.length === 0) &&
      (!report.trends || report.trends.length === 0) && (
        <div
          style={{
            textAlign: 'center',
            padding: '48px 24px',
            borderRadius: 12,
            background: 'var(--color-bg-2)',
            border: '1px solid var(--color-border-1)'
          }}
        >
          <CheckCircle size={36} style={{ color: 'var(--success, #00b42a)', marginBottom: 12 }} />
          <div style={{ fontSize: 14, fontWeight: 500, color: 'var(--color-text-2)' }}>
            数据质量良好，未发现异常
          </div>
        </div>
      )}
  </div>
)

/* ========== 主组件 ========== */
const InsightPanel: React.FC = () => {
  const { insightReports, insightLoading, loadInsightReports, runInsight } = useAgent()

  const activeConnectionId = useUIStore((s) => s.activeConnectionId)
  const activeTabId = useWorkspaceStore((s) => s.activeTabId)
  const tabs = useWorkspaceStore((s) => s.tabs)
  const currentTab = tabs.find((t) => t.id === activeTabId)
  const connectionId = activeConnectionId || currentTab?.connectionId || ''

  const [selectedReport, setSelectedReport] = useState<DataInsightReport | null>(null)
  const [selectedDatabase, setSelectedDatabase] = useState<string>('')
  const [tableName, setTableName] = useState('')

  const defaultDb = currentTab?.schema || ''

  useEffect(() => {
    if (connectionId) {
      loadInsightReports(connectionId)
    }
  }, [connectionId])

  const handleAnalyze = useCallback(async () => {
    if (!connectionId) return
    const db = selectedDatabase || defaultDb
    if (!db) {
      Message.warning('请选择数据库')
      return
    }
    if (!tableName.trim()) {
      Message.warning('请输入表名')
      return
    }
    try {
      await runInsight(connectionId, db, tableName.trim())
      Message.success('分析完成')
    } catch (err: any) {
      Message.error(`分析失败: ${err.message}`)
    }
  }, [connectionId, selectedDatabase, defaultDb, tableName, runInsight])

  if (selectedReport) {
    return <ReportDetail report={selectedReport} onBack={() => setSelectedReport(null)} />
  }

  return (
    <div style={{ padding: '28px 32px', maxWidth: 760, overflowY: 'auto', height: '100%' }}>
      {/* 页面标题 */}
      <div style={{ marginBottom: 24 }}>
        <h2
          style={{
            margin: 0,
            fontSize: 20,
            fontWeight: 700,
            color: 'var(--color-text-1)',
            display: 'flex',
            alignItems: 'center',
            gap: 10,
            letterSpacing: '-0.01em'
          }}
        >
          <div
            style={{
              width: 28,
              height: 28,
              borderRadius: 7,
              background: 'var(--color-primary-light-1, rgba(22,93,255,0.08))',
              color: 'var(--color-primary-6, #165DFF)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center'
            }}
          >
            <BarChart3 size={16} />
          </div>
          数据洞察
        </h2>
        <p
          style={{
            margin: '8px 0 0 38px',
            fontSize: 13,
            color: 'var(--color-text-3)',
            lineHeight: 1.6
          }}
        >
          AI 驱动的数据分析和趋势洞察
        </p>
      </div>

      {/* 操作区 */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 10,
          marginBottom: 20,
          padding: '14px 18px',
          borderRadius: 10,
          background: 'var(--color-bg-2)',
          border: '1px solid var(--color-border-1)'
        }}
      >
        <span style={{ fontSize: 13, color: 'var(--color-text-2)', flexShrink: 0 }}>分析表</span>
        <Select
          placeholder="选择数据库"
          value={selectedDatabase || defaultDb || undefined}
          onChange={setSelectedDatabase}
          style={{ minWidth: 140 }}
          showSearch
          allowClear
          disabled={!connectionId}
        >
          {defaultDb && <Select.Option value={defaultDb}>{defaultDb}</Select.Option>}
        </Select>
        <Input
          placeholder="输入表名"
          value={tableName}
          onChange={setTableName}
          style={{ flex: 1 }}
          disabled={!connectionId}
          allowClear
        />
        <Button
          type="primary"
          size="small"
          loading={insightLoading}
          disabled={!connectionId || !tableName.trim()}
          onClick={handleAnalyze}
          icon={!insightLoading && <Search size={14} />}
          style={{ borderRadius: 8, height: 32, paddingInline: 16 }}
        >
          {insightLoading ? '分析中...' : '分析'}
        </Button>
      </div>

      {/* 报告列表 */}
      {insightReports.length > 0 ? (
        <div>
          {insightReports.map((report) => (
            <ReportCard key={report.id} report={report} onClick={() => setSelectedReport(report)} />
          ))}
        </div>
      ) : (
        <div
          className="agent-empty-state"
          style={{
            textAlign: 'center',
            padding: '72px 24px',
            borderRadius: 12,
            background: 'var(--color-bg-2)',
            border: '1px dashed var(--color-border-2, #f2f3f5)'
          }}
        >
          <div
            style={{
              width: 64,
              height: 64,
              borderRadius: 16,
              background: 'var(--color-fill-2)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              margin: '0 auto 20px',
              color: 'var(--color-text-3)'
            }}
          >
            <BarChart3 size={30} style={{ opacity: 0.35 }} />
          </div>
          <div
            style={{ fontSize: 15, fontWeight: 600, color: 'var(--color-text-2)', marginBottom: 6 }}
          >
            暂无数据洞察报告
          </div>
          <div
            style={{
              fontSize: 13,
              color: 'var(--color-text-3)',
              lineHeight: 1.6,
              maxWidth: 280,
              margin: '0 auto'
            }}
          >
            选择数据库并输入表名，开始分析数据质量
          </div>
        </div>
      )}
    </div>
  )
}

export default InsightPanel

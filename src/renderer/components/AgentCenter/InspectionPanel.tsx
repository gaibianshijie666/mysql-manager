import React, { useEffect, useState, useCallback } from 'react'
import { Button, Select, Message } from '@arco-design/web-react'
import {
  ClipboardCheck,
  ChevronLeft,
  RefreshCw,
  CheckCircle,
  AlertTriangle,
  XCircle,
  Clock,
  Database,
  ArrowRight
} from 'lucide-react'
import { useAgent } from '../../hooks/use-agent'
import { useUIStore } from '../../stores/ui-store'
import { useWorkspaceStore } from '../../stores/workspace-store'
import type { InspectionReport, InspectionItem } from '../../../shared/types'

/* ---------- 状态图标 ---------- */
const StatusIcon: React.FC<{ status: string; size?: number }> = ({ status, size = 16 }) => {
  switch (status) {
    case 'ok':
      return <CheckCircle size={size} style={{ color: 'var(--success, #00b42a)' }} />
    case 'warning':
      return <AlertTriangle size={size} style={{ color: 'var(--warning, #ff7d00)' }} />
    case 'error':
      return <XCircle size={size} style={{ color: 'var(--danger, #f53f3f)' }} />
    default:
      return null
  }
}

/* ---------- 健康评分颜色 ---------- */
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

/* ---------- 报告卡片 ---------- */
interface ReportCardProps {
  report: InspectionReport
  onClick: () => void
}

const ReportCard: React.FC<ReportCardProps> = ({ report, onClick }) => {
  const errors = report.items.filter((i) => i.status === 'error').length
  const warnings = report.items.filter((i) => i.status === 'warning').length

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
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          {/* 健康评分圆环 */}
          <div
            style={{
              width: 44,
              height: 44,
              borderRadius: '50%',
              border: `3px solid ${scoreColor(report.healthScore)}`,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: 14,
              fontWeight: 700,
              color: scoreColor(report.healthScore),
              flexShrink: 0
            }}
          >
            {report.healthScore}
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
              <Database size={13} style={{ opacity: 0.6 }} />
              {report.database || '未指定数据库'}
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
          {errors > 0 && (
            <span
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 3,
                fontSize: 12,
                color: 'var(--danger, #f53f3f)',
                background: 'rgba(245,63,63,0.08)',
                padding: '2px 8px',
                borderRadius: 6
              }}
            >
              <XCircle size={12} />
              {errors}
            </span>
          )}
          {warnings > 0 && (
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
              {warnings}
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
  report: InspectionReport
  onBack: () => void
}

const ReportDetail: React.FC<ReportDetailProps> = ({ report, onBack }) => {
  const grouped = report.items.reduce<Record<string, InspectionItem[]>>((acc, item) => {
    const cat = item.category || 'other'
    if (!acc[cat]) acc[cat] = []
    acc[cat].push(item)
    return acc
  }, {})

  const categoryLabels: Record<string, string> = {
    connections: '连接管理',
    slow_queries: '慢查询',
    disk_usage: '磁盘使用',
    cache: '缓存性能',
    unused_indexes: '未使用索引',
    redundant_indexes: '冗余索引',
    deadlocks: '死锁检测'
  }

  return (
    <div style={{ padding: '28px 32px', overflowY: 'auto', height: '100%' }}>
      {/* 返回按钮 */}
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

      {/* 报告概要 */}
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
            border: `4px solid ${scoreColor(report.healthScore)}`,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontSize: 22,
            fontWeight: 700,
            color: scoreColor(report.healthScore),
            flexShrink: 0
          }}
        >
          {report.healthScore}
        </div>
        <div>
          <div style={{ fontSize: 16, fontWeight: 600, color: 'var(--color-text-1)' }}>
            巡检报告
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
              <Database size={13} />
              {report.database}
            </span>
            <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
              <Clock size={13} />
              {formatTime(report.createdAt)}
            </span>
          </div>
        </div>
      </div>

      {/* 检查项分组 */}
      {Object.entries(grouped).map(([category, items]) => (
        <div key={category} style={{ marginBottom: 20 }}>
          <div
            style={{
              fontSize: 14,
              fontWeight: 600,
              color: 'var(--color-text-1)',
              marginBottom: 10,
              display: 'flex',
              alignItems: 'center',
              gap: 8
            }}
          >
            {categoryLabels[category] || category}
          </div>
          <div
            style={{
              borderRadius: 10,
              border: '1px solid var(--color-border-1)',
              overflow: 'hidden'
            }}
          >
            {items.map((item, idx) => (
              <div
                key={idx}
                style={{
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: 12,
                  padding: '14px 18px',
                  background: idx % 2 === 0 ? 'var(--color-bg-2)' : 'var(--color-bg-1)',
                  borderBottom: idx < items.length - 1 ? '1px solid var(--color-border-1)' : 'none'
                }}
              >
                <StatusIcon status={item.status} size={18} />
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div
                    style={{
                      fontSize: 13,
                      fontWeight: 500,
                      color: 'var(--color-text-1)',
                      marginBottom: 2
                    }}
                  >
                    {item.name}
                  </div>
                  <div style={{ fontSize: 12, color: 'var(--color-text-3)' }}>{item.value}</div>
                  {item.suggestion && (
                    <div
                      style={{
                        fontSize: 12,
                        color: 'var(--color-text-2)',
                        marginTop: 6,
                        padding: '6px 10px',
                        borderRadius: 6,
                        background: 'var(--color-fill-1, #f7f8fa)',
                        lineHeight: 1.5
                      }}
                    >
                      💡 {item.suggestion}
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  )
}

/* ========== 主组件 ========== */
const InspectionPanel: React.FC = () => {
  const { inspectionReports, inspectionLoading, loadInspectionReports, runInspection } = useAgent()

  const activeConnectionId = useUIStore((s) => s.activeConnectionId)
  const activeTabId = useWorkspaceStore((s) => s.activeTabId)
  const tabs = useWorkspaceStore((s) => s.tabs)

  const currentTab = tabs.find((t) => t.id === activeTabId)
  const connectionId = activeConnectionId || currentTab?.connectionId || ''

  const [selectedReport, setSelectedReport] = useState<InspectionReport | null>(null)
  const [selectedDatabase, setSelectedDatabase] = useState<string>('')

  useEffect(() => {
    if (connectionId) {
      loadInspectionReports(connectionId)
    }
  }, [connectionId])

  const defaultDb = currentTab?.schema || ''

  const handleRunInspection = useCallback(async () => {
    if (!connectionId) return
    const db = selectedDatabase || defaultDb
    if (!db) {
      Message.warning('请选择要巡检的数据库')
      return
    }
    try {
      await runInspection(connectionId, db)
      Message.success('巡检完成')
    } catch (err: any) {
      Message.error(`巡检失败: ${err.message}`)
    }
  }, [connectionId, selectedDatabase, defaultDb, runInspection])

  // 详情视图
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
            <ClipboardCheck size={16} />
          </div>
          巡检报告
        </h2>
        <p
          style={{
            margin: '8px 0 0 38px',
            fontSize: 13,
            color: 'var(--color-text-3)',
            lineHeight: 1.6
          }}
        >
          数据库自动巡检和历史报告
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
        <span style={{ fontSize: 13, color: 'var(--color-text-2)', flexShrink: 0 }}>新建巡检</span>
        <Select
          placeholder="选择数据库"
          value={selectedDatabase || defaultDb || undefined}
          onChange={setSelectedDatabase}
          style={{ flex: 1, minWidth: 160 }}
          showSearch
          allowClear
          disabled={!connectionId}
        >
          {defaultDb && <Select.Option value={defaultDb}>{defaultDb}</Select.Option>}
        </Select>
        <Button
          type="primary"
          size="small"
          loading={inspectionLoading}
          disabled={!connectionId}
          onClick={handleRunInspection}
          icon={!inspectionLoading && <RefreshCw size={14} />}
          style={{ borderRadius: 8, height: 32, paddingInline: 16 }}
        >
          {inspectionLoading ? '巡检中...' : '立即巡检'}
        </Button>
      </div>

      {/* 报告列表 */}
      {inspectionReports.length > 0 ? (
        <div>
          {inspectionReports.map((report) => (
            <ReportCard key={report.id} report={report} onClick={() => setSelectedReport(report)} />
          ))}
        </div>
      ) : (
        /* 空状态 */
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
            <ClipboardCheck size={30} style={{ opacity: 0.35 }} />
          </div>
          <div
            style={{
              fontSize: 15,
              fontWeight: 600,
              color: 'var(--color-text-2)',
              marginBottom: 6
            }}
          >
            暂无巡检报告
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
            选择数据库后点击「立即巡检」开始首次巡检
          </div>
        </div>
      )}
    </div>
  )
}

export default InspectionPanel

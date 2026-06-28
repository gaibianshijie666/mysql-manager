import React, { useEffect, useState, useCallback } from 'react'
import { Button, Message } from '@arco-design/web-react'
import { Activity, Shield, Database, Zap, ArrowRight, TrendingUp } from 'lucide-react'
import { useAgent } from '../../hooks/use-agent'
import { useUIStore } from '../../stores/ui-store'
import { useWorkspaceStore } from '../../stores/workspace-store'
import type { InspectionItem } from '../../../shared/types'

interface StatCardProps {
  icon: React.ReactNode
  label: string
  value: string | number
  color: string
  trend?: string
  delay?: number
}

const StatCard: React.FC<StatCardProps> = ({ icon, label, value, color, trend, delay = 0 }) => (
  <div
    className="agent-stat-card"
    style={{
      padding: '20px 22px',
      borderRadius: 12,
      background: 'var(--color-bg-2)',
      border: '1px solid var(--color-border-1)',
      display: 'flex',
      flexDirection: 'column',
      gap: 12,
      transition: 'all 0.25s ease',
      animationDelay: `${delay}ms`
    }}
  >
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
      <div
        style={{
          width: 40,
          height: 40,
          borderRadius: 10,
          background: `${color}10`,
          color,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          transition: 'transform 0.2s ease'
        }}
      >
        {icon}
      </div>
      {trend && (
        <div
          style={{
            fontSize: 11,
            fontWeight: 500,
            color: 'var(--success, #00b42a)',
            display: 'flex',
            alignItems: 'center',
            gap: 3,
            padding: '2px 8px',
            borderRadius: 6,
            background: 'rgba(0,180,42,0.08)'
          }}
        >
          <TrendingUp size={12} />
          {trend}
        </div>
      )}
    </div>
    <div>
      <div style={{ fontSize: 12, color: 'var(--color-text-3)', marginBottom: 4 }}>{label}</div>
      <div
        style={{
          fontSize: 26,
          fontWeight: 700,
          color: 'var(--color-text-1)',
          letterSpacing: '-0.02em',
          lineHeight: 1.1
        }}
      >
        {value}
      </div>
    </div>
  </div>
)

const OverviewPanel: React.FC = () => {
  const { inspectionReports, loadInspectionReports, loadInsightReports, runInspection } = useAgent()

  const activeConnectionId = useUIStore((s) => s.activeConnectionId)
  const activeTabId = useWorkspaceStore((s) => s.activeTabId)
  const tabs = useWorkspaceStore((s) => s.tabs)
  const currentTab = tabs.find((t) => t.id === activeTabId)
  const connectionId = activeConnectionId || currentTab?.connectionId || ''
  const database = currentTab?.schema || ''

  const [loading, setLoading] = useState(false)

  useEffect(() => {
    if (connectionId) {
      loadInspectionReports(connectionId)
      loadInsightReports(connectionId)
    }
  }, [connectionId])

  // 从报告数据计算真实统计值
  const latestReport = inspectionReports.length > 0 ? inspectionReports[0] : null
  const healthScore: string | number = latestReport?.healthScore ?? '—'
  const healthTrend =
    typeof healthScore === 'number'
      ? healthScore >= 80
        ? '正常'
        : healthScore >= 60
          ? '注意'
          : '异常'
      : undefined

  // 优化建议数：所有巡检报告中 warning + error 的检查项
  const suggestionCount = inspectionReports.reduce((count, report) => {
    return count + report.items.filter((i: InspectionItem) => i.status === 'warning' || i.status === 'error').length
  }, 0)

  const handleQuickInspection = useCallback(async () => {
    if (!connectionId || !database) {
      Message.warning('请先选择一个数据库')
      return
    }
    setLoading(true)
    try {
      await runInspection(connectionId, database)
      Message.success('巡检完成')
    } catch (err: any) {
      Message.error(`巡检失败: ${err.message}`)
    } finally {
      setLoading(false)
    }
  }, [connectionId, database, runInspection])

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
            <Activity size={16} />
          </div>
          总览
        </h2>
        <p
          style={{
            margin: '8px 0 0 38px',
            fontSize: 13,
            color: 'var(--color-text-3)',
            lineHeight: 1.6
          }}
        >
          数据库健康状态和 AI 助手工作概览
        </p>
      </div>

      {/* 统计卡片 */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
          gap: 14,
          marginBottom: 24
        }}
      >
        <StatCard
          icon={<Shield size={20} />}
          label="健康评分"
          value={healthScore}
          color="#00b42a"
          trend={healthTrend}
          delay={0}
        />
        <StatCard
          icon={<Database size={20} />}
          label="当前数据库"
          value={database || '—'}
          color="#165DFF"
          delay={60}
        />
        <StatCard
          icon={<Activity size={20} />}
          label="巡检次数"
          value={inspectionReports.length}
          color="#ff7d00"
          delay={120}
        />
        <StatCard
          icon={<Zap size={20} />}
          label="优化建议"
          value={suggestionCount}
          color="#722ed1"
          delay={180}
        />
      </div>

      {/* 快速巡检卡片 */}
      <div
        className="agent-quick-inspect-card"
        style={{
          background: 'var(--color-bg-2)',
          border: '1px solid var(--color-border-1)',
          borderRadius: 12,
          overflow: 'hidden',
          transition: 'box-shadow 0.25s ease'
        }}
      >
        <div
          style={{
            padding: '18px 22px',
            borderBottom: '1px solid var(--color-border-1)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between'
          }}
        >
          <div>
            <div
              style={{
                fontSize: 14,
                fontWeight: 600,
                color: 'var(--color-text-1)',
                lineHeight: 1.3
              }}
            >
              快速巡检
            </div>
            <div
              style={{ fontSize: 12, color: 'var(--color-text-3)', marginTop: 4, lineHeight: 1.5 }}
            >
              对当前连接的数据库执行健康检查
            </div>
          </div>
          <Button
            type="primary"
            size="small"
            loading={loading}
            disabled={!connectionId || !database}
            onClick={handleQuickInspection}
            icon={!loading && <ArrowRight size={14} />}
            style={{
              borderRadius: 8,
              height: 32,
              paddingInline: 16,
              fontSize: 13,
              fontWeight: 500
            }}
          >
            {loading ? '巡检中...' : '立即巡检'}
          </Button>
        </div>
        <div style={{ padding: '16px 22px' }}>
          <div style={{ color: 'var(--color-text-3)', fontSize: 12, lineHeight: 1.7 }}>
            检查内容包括：
            {['连接数', '慢查询', '缓存命中率', '索引使用', '死锁'].map((tag) => (
              <span
                key={tag}
                style={{
                  color: 'var(--color-text-2)',
                  background: 'var(--color-fill-1, #f7f8fa)',
                  padding: '2px 8px',
                  borderRadius: 4,
                  marginLeft: 4,
                  fontSize: 11
                }}
              >
                {tag}
              </span>
            ))}
          </div>
        </div>
      </div>

      {/* 最近巡检结果预览 */}
      {latestReport && (
        <div
          style={{
            marginTop: 20,
            background: 'var(--color-bg-2)',
            border: '1px solid var(--color-border-1)',
            borderRadius: 12,
            padding: '18px 22px'
          }}
        >
          <div
            style={{
              fontSize: 14,
              fontWeight: 600,
              color: 'var(--color-text-1)',
              marginBottom: 12
            }}
          >
            最近巡检
          </div>
          <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap' }}>
            {latestReport.items.slice(0, 6).map((item: InspectionItem, idx: number) => (
              <div
                key={idx}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                  fontSize: 12,
                  color: 'var(--color-text-2)'
                }}
              >
                {item.status === 'ok' ? '✅' : item.status === 'warning' ? '⚠️' : '❌'}
                <span>{item.name}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}

export default OverviewPanel

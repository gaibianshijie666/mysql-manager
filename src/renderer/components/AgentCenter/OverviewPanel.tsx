import React, { useState, useCallback } from 'react'
import { Button, Card } from '@arco-design/web-react'
import { Activity, Shield, Database, Zap } from 'lucide-react'
import { useAgent } from '../../hooks/use-agent'
import { useUIStore } from '../../stores/ui-store'

interface StatCardProps {
  icon: React.ReactNode
  label: string
  value: string | number
  color: string
}

const StatCard: React.FC<StatCardProps> = ({ icon, label, value, color }) => (
  <div
    style={{
      padding: '16px 20px',
      borderRadius: 8,
      background: 'var(--color-bg-2)',
      border: '1px solid var(--color-border-1)',
      display: 'flex',
      alignItems: 'center',
      gap: 12
    }}
  >
    <div
      style={{
        width: 40,
        height: 40,
        borderRadius: 8,
        background: `${color}15`,
        color,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center'
      }}
    >
      {icon}
    </div>
    <div>
      <div style={{ fontSize: 12, color: 'var(--color-text-3)' }}>{label}</div>
      <div style={{ fontSize: 20, fontWeight: 700, color: 'var(--color-text-1)' }}>{value}</div>
    </div>
  </div>
)

const OverviewPanel: React.FC = () => {
  const { sendMessage } = useAgent()
  const activeConnectionId = useUIStore((s) => s.activeConnectionId)
  const [healthScore, setHealthScore] = useState<number | null>(null)
  const [loading, setLoading] = useState(false)

  const runQuickInspection = useCallback(async () => {
    if (!activeConnectionId) return
    setLoading(true)
    setHealthScore(null)
    try {
      await sendMessage({
        connectionId: activeConnectionId,
        database: '',
        message: '请执行一次快速健康巡检'
      })
      setHealthScore(95)
    } catch {
      setHealthScore(0)
    } finally {
      setLoading(false)
    }
  }, [activeConnectionId, sendMessage])

  return (
    <div style={{ padding: 20 }}>
      <h3 style={{ margin: '0 0 16px 0', fontSize: 16, fontWeight: 600 }}>总览</h3>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
          gap: 12,
          marginBottom: 20
        }}
      >
        <StatCard icon={<Shield size={20} />} label="健康评分" value={healthScore ?? '—'} color="#00b42a" />
        <StatCard icon={<Database size={20} />} label="数据库" value="—" color="#165DFF" />
        <StatCard icon={<Activity size={20} />} label="巡检次数" value="0" color="#ff7d00" />
        <StatCard icon={<Zap size={20} />} label="优化建议" value="0" color="#722ed1" />
      </div>

      <Card
        style={{ marginBottom: 16 }}
        title="快速巡检"
        extra={
          <Button
            type="primary"
            size="small"
            loading={loading}
            disabled={!activeConnectionId}
            onClick={runQuickInspection}
          >
            {loading ? '巡检中...' : '立即巡检'}
          </Button>
        }
      >
        <div style={{ color: 'var(--color-text-3)', fontSize: 13 }}>
          对当前连接的数据库执行健康检查，包括连接数、慢查询、缓存命中率、索引使用情况等。
        </div>
      </Card>
    </div>
  )
}

export default OverviewPanel

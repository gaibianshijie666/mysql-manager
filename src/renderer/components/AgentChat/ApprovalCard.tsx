import React from 'react'
import { Button } from '@arco-design/web-react'
import { CheckCircle, XCircle, AlertTriangle, ShieldAlert, PenLine } from 'lucide-react'
import type { AgentApprovalRequest } from '../../../shared/types'

interface ApprovalCardProps {
  approval: AgentApprovalRequest
  onApprove: (id: string) => void
  onReject: (id: string) => void
}

const riskConfig: Record<
  string,
  { bg: string; border: string; text: string; label: string; icon: React.ReactNode }
> = {
  write: {
    bg: 'var(--warning-light, #fff7e8)',
    border: 'var(--warning, #ff7d00)',
    text: 'var(--warning, #ff7d00)',
    label: '数据变更',
    icon: <PenLine size={13} />
  },
  ddl: {
    bg: 'var(--error-light, #ffece8)',
    border: 'var(--error, #f53f3f)',
    text: 'var(--error, #f53f3f)',
    label: '结构变更',
    icon: <AlertTriangle size={13} />
  },
  dangerous: {
    bg: 'var(--error-light, #ffece8)',
    border: 'var(--error, #f53f3f)',
    text: 'var(--error, #f53f3f)',
    label: '⚠️ 高危操作',
    icon: <ShieldAlert size={13} />
  }
}

const ApprovalCard: React.FC<ApprovalCardProps> = ({ approval, onApprove, onReject }) => {
  const risk = riskConfig[approval.riskLevel] || riskConfig.write

  return (
    <div
      className="animate-slideUp"
      style={{
        margin: '8px 14px',
        border: `1px solid ${risk.border}`,
        borderRadius: 10,
        overflow: 'hidden',
        background: 'var(--color-bg-2)'
      }}
    >
      {/* 风险级别标签 */}
      <div
        style={{
          padding: '8px 14px',
          background: risk.bg,
          fontSize: 12,
          color: risk.text,
          fontWeight: 600,
          display: 'flex',
          alignItems: 'center',
          gap: 6
        }}
      >
        {risk.icon}
        {risk.label} — 需要确认
      </div>

      {/* SQL 预览 */}
      <div
        style={{
          padding: '10px 14px',
          fontSize: 12,
          fontFamily: "'JetBrains Mono', 'Cascadia Code', 'Consolas', monospace",
          background: 'var(--color-fill-1, #f7f8fa)',
          whiteSpace: 'pre-wrap',
          wordBreak: 'break-all',
          maxHeight: 180,
          overflow: 'auto',
          color: 'var(--color-text-1)',
          lineHeight: 1.5
        }}
      >
        {approval.sql}
      </div>

      {/* 说明 */}
      <div
        style={{
          padding: '8px 14px',
          fontSize: 12,
          color: 'var(--color-text-2)',
          borderBottom: '1px solid var(--color-border-1)'
        }}
      >
        {approval.explanation}
      </div>

      {/* 操作按钮 */}
      <div
        style={{
          display: 'flex',
          gap: 8,
          padding: '10px 14px',
          justifyContent: 'flex-end'
        }}
      >
        <Button
          size="small"
          icon={<XCircle size={14} />}
          onClick={() => onReject(approval.id)}
          style={{ borderRadius: 6 }}
        >
          拒绝
        </Button>
        <Button
          size="small"
          type="primary"
          icon={<CheckCircle size={14} />}
          onClick={() => onApprove(approval.id)}
          style={{ borderRadius: 6 }}
        >
          确认执行
        </Button>
      </div>
    </div>
  )
}

export default ApprovalCard

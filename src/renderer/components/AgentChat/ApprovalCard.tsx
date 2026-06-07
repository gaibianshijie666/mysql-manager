import React from 'react'
import { Button } from '@arco-design/web-react'
import { CheckCircle, XCircle } from 'lucide-react'
import type { AgentApprovalRequest } from '../../../shared/types'

interface ApprovalCardProps {
  approval: AgentApprovalRequest
  onApprove: (id: string) => void
  onReject: (id: string) => void
}

const riskColors: Record<string, { bg: string; text: string; label: string }> = {
  write: { bg: '#fff7e6', text: '#d46b08', label: '数据变更' },
  ddl: { bg: '#fff1f0', text: '#cf1322', label: '结构变更' },
  dangerous: { bg: '#ff4d4f22', text: '#cf1322', label: '⚠️ 高危操作' }
}

const ApprovalCard: React.FC<ApprovalCardProps> = ({ approval, onApprove, onReject }) => {
  const risk = riskColors[approval.riskLevel] || riskColors.write

  return (
    <div
      style={{
        margin: '8px 16px',
        border: '1px solid var(--color-border-2, #e5e6eb)',
        borderRadius: 8,
        overflow: 'hidden',
        background: 'var(--color-bg-2)'
      }}
    >
      <div
        style={{
          padding: '6px 12px',
          background: risk.bg,
          fontSize: 12,
          color: risk.text,
          fontWeight: 600
        }}
      >
        {risk.label} — 需要确认
      </div>
      <div
        style={{
          padding: '10px 12px',
          fontSize: 12,
          fontFamily: 'monospace',
          background: 'var(--color-fill-1, #f7f8fa)',
          whiteSpace: 'pre-wrap',
          wordBreak: 'break-all',
          maxHeight: 200,
          overflow: 'auto'
        }}
      >
        {approval.sql}
      </div>
      <div
        style={{
          padding: '8px 12px',
          fontSize: 12,
          color: 'var(--color-text-2)',
          borderBottom: '1px solid var(--color-border-1)'
        }}
      >
        {approval.explanation}
      </div>
      <div style={{ display: 'flex', gap: 8, padding: '10px 12px', justifyContent: 'flex-end' }}>
        <Button size="small" icon={<XCircle size={14} />} onClick={() => onReject(approval.id)}>
          拒绝
        </Button>
        <Button
          size="small"
          type="primary"
          icon={<CheckCircle size={14} />}
          onClick={() => onApprove(approval.id)}
        >
          确认执行
        </Button>
      </div>
    </div>
  )
}

export default ApprovalCard

import React from 'react'
import { Empty } from '@arco-design/web-react'
import { ClipboardCheck } from 'lucide-react'

/**
 * 巡检报告面板（V1 占位）
 */
const InspectionPanel: React.FC = () => {
  return (
    <div style={{ padding: 20 }}>
      <h3 style={{ margin: '0 0 16px 0', fontSize: 16, fontWeight: 600 }}>巡检报告</h3>
      <Empty
        icon={<ClipboardCheck size={48} style={{ opacity: 0.3 }} />}
        description="暂无巡检报告"
        style={{ padding: '60px 0' }}
      />
    </div>
  )
}

export default InspectionPanel

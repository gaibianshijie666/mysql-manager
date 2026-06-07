import React from 'react'
import { Empty } from '@arco-design/web-react'
import { BarChart3 } from 'lucide-react'

/**
 * 数据洞察面板（V1 占位）
 */
const InsightPanel: React.FC = () => {
  return (
    <div style={{ padding: 20 }}>
      <h3 style={{ margin: '0 0 16px 0', fontSize: 16, fontWeight: 600 }}>数据洞察</h3>
      <Empty
        icon={<BarChart3 size={48} style={{ opacity: 0.3 }} />}
        description="暂无数据洞察报告"
        style={{ padding: '60px 0' }}
      />
    </div>
  )
}

export default InsightPanel

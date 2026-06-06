import React, { useEffect } from 'react'
import { Allotment } from 'allotment'
import { useUIStore } from '../stores/ui-store'
import { useConnectionStore } from '../stores/connection-store'
import ConnectionPanel from '../components/ConnectionPanel/ConnectionPanel'
import DatabaseTree from '../components/DatabaseTree/DatabaseTree'

const Sidebar: React.FC = () => {
  const { activeConnectionId } = useUIStore()
  const { loadConnections, connectedIds } = useConnectionStore()

  useEffect(() => {
    loadConnections()
  }, [])

  const showTree = activeConnectionId && connectedIds.has(activeConnectionId)

  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        background: 'var(--bg-sidebar)',
        borderRight: '1px solid var(--border-primary)',
        display: 'flex',
        flexDirection: 'column',
        overflow: 'hidden'
      }}
    >
      {showTree ? (
        /* 连接面板 + 数据库树可拖拽分割 */
        <Allotment vertical defaultSizes={[160, 1]}>
          <Allotment.Pane preferredSize={160} minSize={120}>
            <ConnectionPanel />
          </Allotment.Pane>
          <Allotment.Pane minSize={80}>
            <DatabaseTree connectionId={activeConnectionId!} />
          </Allotment.Pane>
        </Allotment>
      ) : (
        /* 未连接时只显示连接面板 */
        <ConnectionPanel />
      )}
    </div>
  )
}

export default Sidebar

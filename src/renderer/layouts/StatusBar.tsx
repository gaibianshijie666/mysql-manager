import React from 'react'
import { Wifi, WifiOff, Clock, Table2, Server } from 'lucide-react'
import { useUIStore } from '../stores/ui-store'
import { useConnectionStore } from '../stores/connection-store'
import { useQueryStore } from '../stores/query-store'

/**
 * 底部状态栏 — 显示连接状态、当前数据库、最近查询耗时/行数
 */
const StatusBar: React.FC = () => {
  const { activeConnectionId } = useUIStore()
  const { connections, connectedIds, connectionResults } = useConnectionStore()
  const { queryHistory } = useQueryStore()

  const activeConn = connections.find((c) => c.id === activeConnectionId)
  const isConnected = activeConnectionId ? connectedIds.has(activeConnectionId) : false
  const testResult = activeConnectionId ? connectionResults.get(activeConnectionId) : undefined

  // 最近一次查询信息
  const lastQuery = queryHistory.length > 0 ? queryHistory[0] : undefined

  return (
    <div
      style={{
        height: 24,
        background: 'var(--bg-statusbar)',
        borderTop: '1px solid var(--border-primary)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: '0 12px',
        fontSize: 11,
        color: 'var(--text-tertiary)',
        userSelect: 'none',
        flexShrink: 0
      }}
    >
      {/* 左侧：连接状态 */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 4,
            color: isConnected ? 'var(--success)' : 'var(--text-tertiary)'
          }}
        >
          {isConnected ? <Wifi size={11} /> : <WifiOff size={11} />}
          <span>
            {activeConn ? `${activeConn.name} (${activeConn.host}:${activeConn.port})` : '未连接'}
          </span>
        </div>
        {isConnected && testResult?.version && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
            <Server size={11} />
            <span>MySQL {testResult.version}</span>
          </div>
        )}
      </div>

      {/* 右侧：查询统计 */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
        {lastQuery && (
          <>
            <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
              <Clock size={11} />
              <span>{lastQuery.executionTimeMs}ms</span>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
              <Table2 size={11} />
              <span>{lastQuery.rowCount} 行</span>
            </div>
          </>
        )}
      </div>
    </div>
  )
}

export default StatusBar

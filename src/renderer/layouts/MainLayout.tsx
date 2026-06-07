import React from 'react'
import { Allotment } from 'allotment'
import 'allotment/dist/style.css'
import TitleBar from './TitleBar'
import Toolbar from './Toolbar'
import Sidebar from './Sidebar'
import Workspace from './Workspace'
import OutputPanel from './OutputPanel'
import StatusBar from './StatusBar'
import AgentChat from '../components/AgentChat/AgentChat'
import { useUIStore } from '../stores/ui-store'

const MainLayout: React.FC = () => {
  const sidebarCollapsed = useUIStore((s) => s.sidebarCollapsed)

  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        overflow: 'hidden'
      }}
    >
      {/* 标题栏 */}
      <TitleBar />

      {/* 工具栏 */}
      <Toolbar />

      {/* 主内容区 */}
      <Allotment
        defaultSizes={sidebarCollapsed ? [0, 1] : [260, 1]}
        snap
        className="main-content-allotment"
      >
        {/* 侧边栏 — 折叠时 visible=false 让出空间 */}
        <Allotment.Pane
          preferredSize={260}
          minSize={sidebarCollapsed ? 0 : 180}
          maxSize={sidebarCollapsed ? 0 : 500}
          visible={!sidebarCollapsed}
        >
          <Sidebar />
        </Allotment.Pane>

        {/* 工作区 + 输出面板 */}
        <Allotment.Pane minSize={400}>
          <VerticalSplit />
        </Allotment.Pane>
      </Allotment>

      {/* 状态栏 */}
      <StatusBar />

      {/* Agent 侧边对话 */}
      <AgentChat />
    </div>
  )
}

/**
 * 垂直分割：工作区（上）+ 输出面板（下）
 */
const VerticalSplit: React.FC = () => {
  return (
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        overflow: 'hidden'
      }}
    >
      <Allotment vertical defaultSizes={[1, 200]}>
        {/* 工作区 */}
        <Allotment.Pane minSize={100}>
          <Workspace />
        </Allotment.Pane>

        {/* 输出面板 */}
        <Allotment.Pane preferredSize={200} minSize={32} maxSize={600}>
          <OutputPanel />
        </Allotment.Pane>
      </Allotment>
    </div>
  )
}

export default MainLayout

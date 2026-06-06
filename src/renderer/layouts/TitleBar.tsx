import React from 'react'
import { Minus, Square, X, Sun, Moon } from 'lucide-react'
import { useUIStore } from '../stores/ui-store'

const TitleBar: React.FC = () => {
  const { theme, toggleTheme } = useUIStore()

  const handleMinimize = () => {
    window.api?.window?.minimize()
  }

  const handleMaximize = () => {
    window.api?.window?.maximize()
  }

  const handleClose = () => {
    window.api?.window?.close()
  }

  return (
    <div
      className="titlebar-drag"
      style={
        {
          height: 36,
          background: 'var(--titlebar-bg)',
          borderBottom: '1px solid var(--border-primary)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          paddingLeft: 14,
          userSelect: 'none',
          WebkitAppRegion: 'drag'
        } as React.CSSProperties
      }
    >
      {/* 左侧 Logo + 标题 */}
      <div className="titlebar-no-drag" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <div
          style={{
            width: 20,
            height: 20,
            borderRadius: 6,
            background: 'linear-gradient(135deg, #165dff, #3c7eff)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontSize: 12,
            fontWeight: 700,
            color: '#fff',
            boxShadow: '0 1px 3px rgba(22, 93, 255, 0.3)'
          }}
        >
          M
        </div>
        <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-primary)' }}>
          MySQL Manager
        </span>
      </div>

      {/* 右侧窗口控制按钮 — 使用 CSS 类替代 JS hover */}
      <div className="titlebar-no-drag" style={{ display: 'flex', height: '100%' }}>
        {/* 主题切换 */}
        <button
          className="win-btn"
          onClick={toggleTheme}
          title={theme === 'dark' ? '切换到亮色' : '切换到暗色'}
        >
          {theme === 'dark' ? <Sun size={14} /> : <Moon size={14} />}
        </button>

        {/* 最小化 */}
        <button className="win-btn" onClick={handleMinimize}>
          <Minus size={14} />
        </button>

        {/* 最大化 */}
        <button className="win-btn" onClick={handleMaximize}>
          <Square size={12} />
        </button>

        {/* 关闭 */}
        <button className="win-btn win-btn-close" onClick={handleClose}>
          <X size={14} />
        </button>
      </div>
    </div>
  )
}

export default TitleBar

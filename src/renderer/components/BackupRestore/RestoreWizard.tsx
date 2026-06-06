import React, { useState, useCallback } from 'react'
import { Upload, ChevronRight, ChevronLeft, X, CheckCircle } from 'lucide-react'
import type { ConnectionConfig } from '../../../shared/types'

interface RestoreWizardProps {
  connectionId: string
  connectionConfig: ConnectionConfig
  onClose: () => void
}

const RestoreWizard: React.FC<RestoreWizardProps> = ({ connectionId, connectionConfig, onClose }) => {
  const api = (window as any).api
  const [step, setStep] = useState(0)
  const [filePath, setFilePath] = useState('')
  const [database, setDatabase] = useState('')
  const [running, setRunning] = useState(false)
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null)

  const handleSelectFile = useCallback(async () => {
    if (!api) return
    const path = await api.dialog.openFile([
      { name: 'SQL Backup', extensions: ['sql', 'gz'] },
      { name: 'All Files', extensions: ['*'] }
    ])
    if (path) setFilePath(path)
  }, [api])

  const handleRestore = useCallback(async () => {
    if (!api || !filePath) return
    setRunning(true)
    setMessage(null)
    try {
      await api.backup.restore({
        connectionId, connectionConfig,
        filePath, database: database || undefined
      })
      setMessage({ type: 'success', text: '恢复完成！' })
    } catch (err: any) {
      setMessage({ type: 'error', text: err.message || '恢复失败' })
    } finally {
      setRunning(false)
    }
  }, [api, connectionId, connectionConfig, filePath, database])

  return (
    <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000 }}>
      <div style={{ width: 480, background: 'var(--bg-primary)', borderRadius: 12, boxShadow: '0 20px 60px rgba(0,0,0,0.3)', display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '16px 20px', borderBottom: '1px solid var(--border-primary)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Upload size={18} style={{ color: 'var(--accent)' }} />
            <span style={{ fontSize: 15, fontWeight: 600 }}>恢复数据库</span>
          </div>
          <button onClick={onClose} style={{ border: 'none', background: 'transparent', color: 'var(--text-tertiary)', cursor: 'pointer' }}><X size={18} /></button>
        </div>

        <div style={{ flex: 1, padding: 20 }}>
          {step === 0 && (
            <div>
              <p style={{ fontSize: 13, color: 'var(--text-secondary)', marginBottom: 12 }}>选择备份文件：</p>
              <div style={{ display: 'flex', gap: 8 }}>
                <input value={filePath} readOnly placeholder="选择 .sql 或 .sql.gz 文件" style={{ flex: 1, ...inputStyle }} />
                <button onClick={handleSelectFile} style={{ height: 32, padding: '0 16px', border: 'none', borderRadius: 6, background: 'var(--accent)', color: '#fff', cursor: 'pointer', fontSize: 12 }}>浏览</button>
              </div>
            </div>
          )}
          {step === 1 && (
            <div>
              <label style={{ fontSize: 12, color: 'var(--text-secondary)', display: 'block', marginBottom: 4 }}>目标数据库 (可选)</label>
              <input value={database} onChange={e => setDatabase(e.target.value)} placeholder="留空则使用备份中的数据库" style={{ width: '100%', ...inputStyle }} />
              <p style={{ fontSize: 11, color: 'var(--text-tertiary)', marginTop: 8 }}>⚠️ 恢复操作将覆盖目标数据库中的现有数据</p>
            </div>
          )}
          {step === 2 && (
            <div>
              {message ? (
                <div style={{ padding: 12, borderRadius: 6, background: message.type === 'success' ? 'rgba(0,180,42,0.1)' : 'rgba(245,63,63,0.1)', color: message.type === 'success' ? 'var(--success)' : 'var(--error)', fontSize: 12, display: 'flex', alignItems: 'center', gap: 6 }}>
                  {message.type === 'success' && <CheckCircle size={14} />}
                  {message.text}
                </div>
              ) : running ? (
                <div style={{ textAlign: 'center', padding: 24 }}>
                  <div style={{ height: 4, borderRadius: 2, background: 'var(--border-primary)', marginBottom: 8 }}>
                    <div style={{ width: '100%', height: '100%', background: 'var(--accent)', animation: 'pulse 1.5s infinite', borderRadius: 2 }} />
                  </div>
                  <p style={{ fontSize: 12, color: 'var(--text-tertiary)' }}>正在恢复数据，请勿关闭窗口...</p>
                </div>
              ) : (
                <div style={{ textAlign: 'center', padding: 24, color: 'var(--text-secondary)', fontSize: 13 }}>
                  点击"开始恢复"执行操作
                </div>
              )}
            </div>
          )}
        </div>

        <div style={{ display: 'flex', justifyContent: 'space-between', padding: '12px 20px', borderTop: '1px solid var(--border-primary)' }}>
          <button onClick={() => setStep(Math.max(0, step - 1))} disabled={step === 0} style={{ ...btnStyle, opacity: step === 0 ? 0.4 : 1 }}>
            <ChevronLeft size={14} /> 上一步
          </button>
          {step < 2 ? (
            <button onClick={() => setStep(step + 1)} disabled={step === 0 && !filePath} style={{ ...btnStyle, background: 'var(--accent)', color: '#fff' }}>
              下一步 <ChevronRight size={14} />
            </button>
          ) : (
            <button onClick={handleRestore} disabled={running} style={{ ...btnStyle, background: 'var(--accent)', color: '#fff' }}>
              开始恢复 <Upload size={14} />
            </button>
          )}
        </div>
      </div>
    </div>
  )
}

const inputStyle: React.CSSProperties = {
  height: 32, padding: '0 8px', border: '1px solid var(--border-primary)', borderRadius: 4,
  background: 'var(--bg-input)', color: 'var(--text-primary)', fontSize: 12, outline: 'none'
}

const btnStyle: React.CSSProperties = {
  display: 'flex', alignItems: 'center', gap: 5, height: 32, padding: '0 14px',
  border: 'none', borderRadius: 6, background: 'transparent', color: 'var(--text-secondary)',
  cursor: 'pointer', fontSize: 12
}

export default RestoreWizard

import React, { useState, useEffect, useCallback } from 'react'
import { Download, ChevronRight, ChevronLeft, X, Database, HardDrive, CheckCircle } from 'lucide-react'
import type { ConnectionConfig } from '../../../shared/types'

interface BackupWizardProps {
  connectionId: string
  connectionConfig: ConnectionConfig
  onClose: () => void
}

const BackupWizard: React.FC<BackupWizardProps> = ({ connectionId, connectionConfig, onClose }) => {
  const api = (window as any).api
  const [step, setStep] = useState(0)
  const [databases, setDatabases] = useState<string[]>([])
  const [selectedDbs, setSelectedDbs] = useState<Set<string>>(new Set())
  const [includeSchema, setIncludeSchema] = useState(true)
  const [includeData, setIncludeData] = useState(true)
  const [includeRoutines, setIncludeRoutines] = useState(false)
  const [includeTriggers, setIncludeTriggers] = useState(false)
  const [compress, setCompress] = useState(false)
  const [singleTransaction, setSingleTransaction] = useState(true)
  const [outputPath, setOutputPath] = useState('')
  const [running, setRunning] = useState(false)
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null)

  useEffect(() => {
    if (api && step === 0) {
      api.metadata.listDatabases(connectionId).then((dbs: any[]) => {
        const names = dbs.filter((d: any) => !d.isSystem).map((d: any) => d.name)
        setDatabases(names)
      })
    }
  }, [step, api, connectionId])

  const handleSelectPath = useCallback(async () => {
    if (!api) return
    const path = await api.dialog.saveFile(`backup_${Date.now()}.sql${compress ? '.gz' : ''}`)
    if (path) setOutputPath(path)
  }, [api, compress])

  const handleBackup = useCallback(async () => {
    if (!api || selectedDbs.size === 0 || !outputPath) return
    setRunning(true)
    setMessage(null)
    try {
      await api.backup.start({
        connectionId, connectionConfig,
        databases: Array.from(selectedDbs),
        includeSchema, includeData, includeRoutines, includeTriggers,
        compress, singleTransaction, outputPath
      })
      setMessage({ type: 'success', text: '备份完成！' })
    } catch (err: any) {
      setMessage({ type: 'error', text: err.message || '备份失败' })
    } finally {
      setRunning(false)
    }
  }, [api, connectionId, connectionConfig, selectedDbs, outputPath, includeSchema, includeData, includeRoutines, includeTriggers, compress, singleTransaction])

  return (
    <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000 }}>
      <div style={{ width: 520, background: 'var(--bg-primary)', borderRadius: 12, boxShadow: '0 20px 60px rgba(0,0,0,0.3)', display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '16px 20px', borderBottom: '1px solid var(--border-primary)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Download size={18} style={{ color: 'var(--accent)' }} />
            <span style={{ fontSize: 15, fontWeight: 600 }}>备份数据库</span>
          </div>
          <button onClick={onClose} style={{ border: 'none', background: 'transparent', color: 'var(--text-tertiary)', cursor: 'pointer' }}><X size={18} /></button>
        </div>

        <div style={{ flex: 1, overflow: 'auto', padding: 20 }}>
          {step === 0 && (
            <div>
              <p style={{ fontSize: 13, color: 'var(--text-secondary)', marginBottom: 12 }}>选择要备份的数据库：</p>
              <div style={{ border: '1px solid var(--border-primary)', borderRadius: 6, padding: 8, maxHeight: 240, overflow: 'auto' }}>
                {databases.map(db => (
                  <label key={db} style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '4px 0', fontSize: 12 }}>
                    <input type="checkbox" checked={selectedDbs.has(db)} onChange={e => {
                      const next = new Set(selectedDbs)
                      e.target.checked ? next.add(db) : next.delete(db)
                      setSelectedDbs(next)
                    }} />
                    <Database size={12} style={{ color: 'var(--text-tertiary)' }} /> {db}
                  </label>
                ))}
                {databases.length === 0 && <p style={{ color: 'var(--text-tertiary)', fontSize: 12 }}>无可用数据库</p>}
              </div>
            </div>
          )}

          {step === 1 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <p style={{ fontSize: 13, color: 'var(--text-secondary)' }}>备份选项：</p>
              {[
                { label: '包含表结构', value: includeSchema, setter: setIncludeSchema },
                { label: '包含数据', value: includeData, setter: setIncludeData },
                { label: '包含存储过程', value: includeRoutines, setter: setIncludeRoutines },
                { label: '包含触发器', value: includeTriggers, setter: setIncludeTriggers },
                { label: 'Gzip 压缩', value: compress, setter: setCompress },
                { label: '单事务 (一致性快照)', value: singleTransaction, setter: setSingleTransaction },
              ].map(opt => (
                <label key={opt.label} style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12, padding: '4px 0' }}>
                  <input type="checkbox" checked={opt.value} onChange={e => opt.setter(e.target.checked)} />
                  {opt.label}
                </label>
              ))}
            </div>
          )}

          {step === 2 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div>
                <label style={{ fontSize: 12, color: 'var(--text-secondary)', display: 'block', marginBottom: 4 }}>输出文件</label>
                <div style={{ display: 'flex', gap: 8 }}>
                  <input value={outputPath} readOnly style={{ flex: 1, ...inputStyle }} />
                  <button onClick={handleSelectPath} style={{ height: 32, padding: '0 12px', border: '1px solid var(--border-primary)', borderRadius: 4, background: 'var(--bg-secondary)', color: 'var(--text-secondary)', cursor: 'pointer', fontSize: 12 }}>浏览</button>
                </div>
              </div>
              {message && (
                <div style={{ padding: 10, borderRadius: 6, background: message.type === 'success' ? 'rgba(0,180,42,0.1)' : 'rgba(245,63,63,0.1)', color: message.type === 'success' ? 'var(--success)' : 'var(--error)', fontSize: 12, display: 'flex', alignItems: 'center', gap: 6 }}>
                  {message.type === 'success' && <CheckCircle size={14} />}
                  {message.text}
                </div>
              )}
              {running && (
                <div style={{ padding: 12, background: 'var(--bg-secondary)', borderRadius: 6 }}>
                  <div style={{ height: 4, borderRadius: 2, background: 'var(--border-primary)', overflow: 'hidden' }}>
                    <div style={{ width: '100%', height: '100%', background: 'var(--accent)', animation: 'pulse 1.5s infinite' }} />
                  </div>
                  <p style={{ fontSize: 11, color: 'var(--text-tertiary)', marginTop: 6 }}>备份中，请勿关闭窗口...</p>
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
            <button onClick={() => setStep(step + 1)} disabled={step === 0 && selectedDbs.size === 0} style={{ ...btnStyle, background: 'var(--accent)', color: '#fff' }}>
              下一步 <ChevronRight size={14} />
            </button>
          ) : (
            <button onClick={handleBackup} disabled={running || !outputPath} style={{ ...btnStyle, background: 'var(--accent)', color: '#fff', opacity: running || !outputPath ? 0.5 : 1 }}>
              开始备份 <Download size={14} />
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

export default BackupWizard

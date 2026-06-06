import React, { useState, useCallback } from 'react'
import { Upload, FileText, ChevronRight, ChevronLeft, X } from 'lucide-react'

interface ImportWizardProps {
  connectionId: string
  schema: string
  onClose: () => void
}

type ImportFormat = 'sql' | 'csv' | 'json' | 'excel'

const ImportWizard: React.FC<ImportWizardProps> = ({ connectionId, schema, onClose }) => {
  const api = (window as any).api
  const [step, setStep] = useState(0)
  const [filePath, setFilePath] = useState('')
  const [format, setFormat] = useState<ImportFormat>('sql')
  const [table, setTable] = useState('')
  const [delimiter, setDelimiter] = useState(',')
  const [hasHeader, setHasHeader] = useState(true)
  const [importing, setImporting] = useState(false)
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null)

  const detectFormat = (path: string): ImportFormat => {
    if (path.endsWith('.sql')) return 'sql'
    if (path.endsWith('.csv') || path.endsWith('.tsv')) return 'csv'
    if (path.endsWith('.json')) return 'json'
    if (path.endsWith('.xlsx') || path.endsWith('.xls')) return 'excel'
    return 'sql'
  }

  const handleSelectFile = useCallback(async () => {
    if (!api) return
    const path = await api.dialog.openFile([
      { name: 'All Supported', extensions: ['sql', 'csv', 'tsv', 'json', 'xlsx', 'xls'] },
      { name: 'SQL', extensions: ['sql'] },
      { name: 'CSV', extensions: ['csv', 'tsv'] },
      { name: 'JSON', extensions: ['json'] },
      { name: 'Excel', extensions: ['xlsx', 'xls'] }
    ])
    if (path) {
      setFilePath(path)
      setFormat(detectFormat(path))
    }
  }, [api])

  const handleImport = useCallback(async () => {
    if (!api || !filePath) return
    setImporting(true)
    setMessage(null)
    try {
      let result: any
      if (format === 'sql') {
        result = await api.importExport.importSql(connectionId, filePath)
      } else {
        if (!table) { setMessage({ type: 'error', text: '请输入目标表名' }); setImporting(false); return }
        if (format === 'csv') result = await api.importExport.importCsv(connectionId, schema, table, filePath, delimiter, hasHeader)
        else if (format === 'json') result = await api.importExport.importJson(connectionId, schema, table, filePath)
        else result = await api.importExport.importExcel(connectionId, schema, table, filePath)
      }
      setMessage({
        type: result.success ? 'success' : 'error',
        text: result.message + (result.errors?.length ? `\n${result.errors.join('\n')}` : '')
      })
    } catch (err: any) {
      setMessage({ type: 'error', text: err.message })
    } finally {
      setImporting(false)
    }
  }, [api, filePath, format, connectionId, schema, table, delimiter, hasHeader])

  const steps = ['选择文件', '配置', '执行']

  return (
    <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000 }}>
      <div style={{ width: 500, background: 'var(--bg-primary)', borderRadius: 12, boxShadow: '0 20px 60px rgba(0,0,0,0.3)', display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
        {/* Header */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '16px 20px', borderBottom: '1px solid var(--border-primary)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Upload size={18} style={{ color: 'var(--accent)' }} />
            <span style={{ fontSize: 15, fontWeight: 600 }}>导入数据</span>
          </div>
          <button onClick={onClose} style={{ border: 'none', background: 'transparent', color: 'var(--text-tertiary)', cursor: 'pointer' }}><X size={18} /></button>
        </div>

        {/* Step indicator */}
        <div style={{ display: 'flex', padding: '12px 20px', gap: 8, borderBottom: '1px solid var(--border-primary)' }}>
          {steps.map((s, i) => (
            <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, color: i === step ? 'var(--accent)' : i < step ? 'var(--success)' : 'var(--text-tertiary)' }}>
              <span style={{ width: 20, height: 20, borderRadius: '50%', background: i === step ? 'var(--accent)' : i < step ? 'var(--success)' : 'var(--border-primary)', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 11 }}>{i + 1}</span>
              {s}
            </div>
          ))}
        </div>

        {/* Content */}
        <div style={{ flex: 1, padding: 20 }}>
          {step === 0 && (
            <div>
              <p style={{ fontSize: 13, color: 'var(--text-secondary)', marginBottom: 12 }}>选择要导入的文件：</p>
              <div style={{ display: 'flex', gap: 8 }}>
                <input value={filePath} readOnly placeholder="点击浏览选择文件..." style={{ flex: 1, height: 36, padding: '0 10px', border: '1px dashed var(--border-primary)', borderRadius: 6, background: 'var(--bg-input)', color: 'var(--text-primary)', fontSize: 12 }} />
                <button onClick={handleSelectFile} style={{ height: 36, padding: '0 16px', border: 'none', borderRadius: 6, background: 'var(--accent)', color: '#fff', cursor: 'pointer', fontSize: 12, fontWeight: 500 }}>浏览</button>
              </div>
              {filePath && <p style={{ marginTop: 8, fontSize: 11, color: 'var(--text-tertiary)' }}>检测格式: {format.toUpperCase()}</p>}
            </div>
          )}

          {step === 1 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <p style={{ fontSize: 13, color: 'var(--text-secondary)' }}>目标数据库: <b>{schema}</b></p>
              {format !== 'sql' && (
                <div>
                  <label style={{ fontSize: 12, color: 'var(--text-secondary)', display: 'block', marginBottom: 4 }}>目标表名</label>
                  <input value={table} onChange={e => setTable(e.target.value)} placeholder="输入目标表名" style={{ width: '100%', height: 32, padding: '0 8px', border: '1px solid var(--border-primary)', borderRadius: 4, background: 'var(--bg-input)', color: 'var(--text-primary)', fontSize: 12 }} />
                </div>
              )}
              {format === 'csv' && (
                <>
                  <div>
                    <label style={{ fontSize: 12, color: 'var(--text-secondary)', display: 'block', marginBottom: 4 }}>分隔符</label>
                    <select value={delimiter} onChange={e => setDelimiter(e.target.value)} style={{ width: '100%', height: 32, padding: '0 8px', border: '1px solid var(--border-primary)', borderRadius: 4, background: 'var(--bg-input)', color: 'var(--text-primary)', fontSize: 12 }}>
                      <option value=",">逗号 (,)</option>
                      <option value=";">分号 (;)</option>
                      <option value="\t">制表符 (Tab)</option>
                    </select>
                  </div>
                  <label style={{ fontSize: 12, display: 'flex', alignItems: 'center', gap: 6 }}>
                    <input type="checkbox" checked={hasHeader} onChange={e => setHasHeader(e.target.checked)} /> 首行包含列名
                  </label>
                </>
              )}
            </div>
          )}

          {step === 2 && (
            <div>
              {message ? (
                <div style={{ padding: 12, borderRadius: 6, background: message.type === 'success' ? 'rgba(0,180,42,0.1)' : 'rgba(245,63,63,0.1)', color: message.type === 'success' ? 'var(--success)' : 'var(--error)', fontSize: 12, whiteSpace: 'pre-wrap' }}>
                  {message.type === 'success' ? '✅ ' : '❌ '}{message.text}
                </div>
              ) : importing ? (
                <div style={{ textAlign: 'center', padding: 24 }}>
                  <div style={{ height: 4, borderRadius: 2, background: 'var(--border-primary)', marginBottom: 8 }}>
                    <div style={{ width: '100%', height: '100%', background: 'var(--accent)', animation: 'pulse 1.5s infinite', borderRadius: 2 }} />
                  </div>
                  <p style={{ fontSize: 12, color: 'var(--text-tertiary)' }}>正在导入数据，请稍候...</p>
                </div>
              ) : (
                <div style={{ textAlign: 'center', padding: 24, color: 'var(--text-secondary)', fontSize: 13 }}>
                  点击"开始导入"执行操作
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div style={{ display: 'flex', justifyContent: 'space-between', padding: '12px 20px', borderTop: '1px solid var(--border-primary)' }}>
          <button onClick={() => setStep(Math.max(0, step - 1))} disabled={step === 0} style={{ ...btnStyle, opacity: step === 0 ? 0.4 : 1 }}>
            <ChevronLeft size={14} /> 上一步
          </button>
          {step < 2 ? (
            <button onClick={() => setStep(step + 1)} disabled={step === 0 && !filePath} style={{ ...btnStyle, background: 'var(--accent)', color: '#fff' }}>
              下一步 <ChevronRight size={14} />
            </button>
          ) : (
            <button onClick={handleImport} disabled={importing || !!message?.type?.includes?.('success')} style={{ ...btnStyle, background: 'var(--accent)', color: '#fff' }}>
              开始导入 <Upload size={14} />
            </button>
          )}
        </div>
      </div>
    </div>
  )
}

const btnStyle: React.CSSProperties = {
  display: 'flex', alignItems: 'center', gap: 5, height: 32, padding: '0 14px',
  border: 'none', borderRadius: 6, background: 'transparent', color: 'var(--text-secondary)',
  cursor: 'pointer', fontSize: 12
}

export default ImportWizard

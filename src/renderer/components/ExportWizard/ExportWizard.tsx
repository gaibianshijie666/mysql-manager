import React, { useState, useEffect, useCallback } from 'react'
import { Download, FileText, Database, ChevronRight, ChevronLeft, X, Check } from 'lucide-react'

interface ExportWizardProps {
  connectionId: string
  schema: string
  onClose: () => void
}

type ExportFormat = 'sql' | 'csv' | 'json' | 'excel'

const ExportWizard: React.FC<ExportWizardProps> = ({ connectionId, schema, onClose }) => {
  const api = (window as any).api
  const [step, setStep] = useState(0)
  const [format, setFormat] = useState<ExportFormat>('sql')
  const [tables, setTables] = useState<string[]>([])
  const [selectedTables, setSelectedTables] = useState<Set<string>>(new Set())
  const [selectAll, setSelectAll] = useState(true)
  const [includeSchema, setIncludeSchema] = useState(true)
  const [includeData, setIncludeData] = useState(true)
  const [includeRoutines, setIncludeRoutines] = useState(false)
  const [includeTriggers, setIncludeTriggers] = useState(false)
  const [outputPath, setOutputPath] = useState('')
  const [exporting, setExporting] = useState(false)
  const [progress, setProgress] = useState(0)
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null)

  useEffect(() => {
    if (api && step === 1) {
      api.metadata.listTables(connectionId, schema).then((t: any[]) => {
        const names = t.filter((x: any) => x.type === 'table').map((x: any) => x.name)
        setTables(names)
        setSelectedTables(new Set(names))
      })
    }
  }, [step, api, connectionId, schema])

  const handleSelectFile = useCallback(async () => {
    if (!api) return
    const exts: Record<ExportFormat, string> = { sql: 'sql', csv: 'csv', json: 'json', excel: 'xlsx' }
    const path = await api.dialog.saveFile(`export.${exts[format]}`)
    if (path) setOutputPath(path)
  }, [api, format])

  const handleExport = useCallback(async () => {
    if (!api || !outputPath) return
    setExporting(true)
    setMessage(null)
    try {
      const tableList = selectAll ? undefined : Array.from(selectedTables)
      if (format === 'sql') {
        await api.importExport.exportSql(connectionId, {
          schema, tables: tableList, format, includeSchema, includeData,
          includeRoutines, includeTriggers, outputPath
        })
      } else {
        const sql = tableList
          ? `SELECT * FROM ${tableList.map(t => `\`${schema}\`.\`${t}\``).join(' UNION ALL SELECT * FROM ')}`
          : `SELECT * FROM \`${schema}\`.*`
        if (format === 'csv') await api.importExport.exportCsv(connectionId, sql, outputPath)
        else if (format === 'json') await api.importExport.exportJson(connectionId, sql, outputPath)
        else await api.importExport.exportExcel(connectionId, sql, outputPath)
      }
      setMessage({ type: 'success', text: '导出完成！' })
    } catch (err: any) {
      setMessage({ type: 'error', text: err.message || '导出失败' })
    } finally {
      setExporting(false)
    }
  }, [api, format, outputPath, schema, connectionId, selectAll, selectedTables, includeSchema, includeData, includeRoutines, includeTriggers])

  const steps = ['选择格式', '选择范围', '执行']

  return (
    <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000 }}>
      <div style={{ width: 560, maxHeight: '80vh', background: 'var(--bg-primary)', borderRadius: 12, boxShadow: '0 20px 60px rgba(0,0,0,0.3)', display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
        {/* Header */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '16px 20px', borderBottom: '1px solid var(--border-primary)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Download size={18} style={{ color: 'var(--accent)' }} />
            <span style={{ fontSize: 15, fontWeight: 600, color: 'var(--text-primary)' }}>导出数据</span>
          </div>
          <button onClick={onClose} style={{ border: 'none', background: 'transparent', color: 'var(--text-tertiary)', cursor: 'pointer' }}>
            <X size={18} />
          </button>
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
        <div style={{ flex: 1, overflow: 'auto', padding: 20 }}>
          {step === 0 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <p style={{ fontSize: 13, color: 'var(--text-secondary)', marginBottom: 8 }}>选择导出格式：</p>
              {(['sql', 'csv', 'json', 'excel'] as ExportFormat[]).map(f => (
                <label key={f} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '10px 14px', borderRadius: 8, border: `1px solid ${format === f ? 'var(--accent)' : 'var(--border-primary)'}`, cursor: 'pointer', background: format === f ? 'rgba(22,93,255,0.05)' : 'transparent' }}>
                  <input type="radio" checked={format === f} onChange={() => setFormat(f)} />
                  <FileText size={16} style={{ color: format === f ? 'var(--accent)' : 'var(--text-tertiary)' }} />
                  <span style={{ fontSize: 13, color: 'var(--text-primary)' }}>
                    {f === 'sql' ? 'SQL 脚本 (.sql)' : f === 'csv' ? 'CSV (.csv)' : f === 'json' ? 'JSON (.json)' : 'Excel (.xlsx)'}
                  </span>
                </label>
              ))}
            </div>
          )}

          {step === 1 && (
            <div>
              <p style={{ fontSize: 13, color: 'var(--text-secondary)', marginBottom: 12 }}>数据库: <b>{schema}</b></p>
              <label style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 10, fontSize: 12 }}>
                <input type="checkbox" checked={selectAll} onChange={e => {
                  setSelectAll(e.target.checked)
                  setSelectedTables(e.target.checked ? new Set(tables) : new Set())
                }} /> 全选所有表
              </label>
              <div style={{ maxHeight: 200, overflow: 'auto', border: '1px solid var(--border-primary)', borderRadius: 6, padding: 8 }}>
                {tables.map(t => (
                  <label key={t} style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '4px 0', fontSize: 12 }}>
                    <input type="checkbox" checked={selectedTables.has(t)} onChange={e => {
                      const next = new Set(selectedTables)
                      e.target.checked ? next.add(t) : next.delete(t)
                      setSelectedTables(next)
                      setSelectAll(next.size === tables.length)
                    }} />
                    <Database size={12} style={{ color: 'var(--text-tertiary)' }} /> {t}
                  </label>
                ))}
              </div>
              {format === 'sql' && (
                <div style={{ marginTop: 12, display: 'flex', flexDirection: 'column', gap: 8 }}>
                  <label style={{ fontSize: 12, display: 'flex', alignItems: 'center', gap: 6 }}>
                    <input type="checkbox" checked={includeSchema} onChange={e => setIncludeSchema(e.target.checked)} /> 包含表结构
                  </label>
                  <label style={{ fontSize: 12, display: 'flex', alignItems: 'center', gap: 6 }}>
                    <input type="checkbox" checked={includeData} onChange={e => setIncludeData(e.target.checked)} /> 包含数据
                  </label>
                  <label style={{ fontSize: 12, display: 'flex', alignItems: 'center', gap: 6 }}>
                    <input type="checkbox" checked={includeRoutines} onChange={e => setIncludeRoutines(e.target.checked)} /> 包含存储过程
                  </label>
                  <label style={{ fontSize: 12, display: 'flex', alignItems: 'center', gap: 6 }}>
                    <input type="checkbox" checked={includeTriggers} onChange={e => setIncludeTriggers(e.target.checked)} /> 包含触发器
                  </label>
                </div>
              )}
            </div>
          )}

          {step === 2 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div>
                <label style={{ fontSize: 12, color: 'var(--text-secondary)', display: 'block', marginBottom: 4 }}>输出路径</label>
                <div style={{ display: 'flex', gap: 8 }}>
                  <input value={outputPath} readOnly style={{ flex: 1, ...inputStyle }} />
                  <button onClick={handleSelectFile} style={{ ...btnStyle, background: 'var(--bg-secondary)', border: '1px solid var(--border-primary)' }}>浏览</button>
                </div>
              </div>
              {message && (
                <div style={{ padding: 10, borderRadius: 6, background: message.type === 'success' ? 'rgba(0,180,42,0.1)' : 'rgba(245,63,63,0.1)', color: message.type === 'success' ? 'var(--success)' : 'var(--error)', fontSize: 12 }}>
                  {message.type === 'success' ? '✅ ' : '❌ '}{message.text}
                </div>
              )}
              {exporting && (
                <div style={{ background: 'var(--bg-secondary)', borderRadius: 6, padding: '8px 12px' }}>
                  <div style={{ height: 4, borderRadius: 2, background: 'var(--border-primary)', overflow: 'hidden' }}>
                    <div style={{ width: '100%', height: '100%', background: 'var(--accent)', animation: 'pulse 1.5s infinite' }} />
                  </div>
                  <p style={{ fontSize: 11, color: 'var(--text-tertiary)', marginTop: 4 }}>正在导出...</p>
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
            <button onClick={() => setStep(step + 1)} style={{ ...btnStyle, background: 'var(--accent)', color: '#fff' }}>
              下一步 <ChevronRight size={14} />
            </button>
          ) : (
            <button onClick={handleExport} disabled={exporting || !outputPath} style={{ ...btnStyle, background: 'var(--accent)', color: '#fff', opacity: exporting || !outputPath ? 0.5 : 1 }}>
              {exporting ? '导出中...' : '开始导出'} <Download size={14} />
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

export default ExportWizard

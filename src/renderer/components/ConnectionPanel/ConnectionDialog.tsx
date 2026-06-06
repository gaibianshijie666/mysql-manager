import React, { useState, useEffect } from 'react'
import { Loader2, X, TestTube2, ChevronDown, ChevronRight } from 'lucide-react'
import { useConnectionStore } from '../../stores/connection-store'
import type { ConnectionConfig, SshTunnelConfig } from '../../../shared/types'
import { DEFAULTS, DEFAULT_GROUP } from '../../../shared/constants'

interface ConnectionDialogProps {
  visible: boolean
  config?: ConnectionConfig
  onClose: () => void
  onSaved: () => void
}

const ConnectionDialog: React.FC<ConnectionDialogProps> = ({ visible, config, onClose, onSaved }) => {
  const { addConnection, updateConnection } = useConnectionStore()
  const [testing, setTesting] = useState(false)
  const [saving, setSaving] = useState(false)
  const [testResult, setTestResult] = useState<{ success: boolean; message: string } | null>(null)
  const [showSsh, setShowSsh] = useState(false)

  const [form, setForm] = useState({
    name: '',
    groupName: DEFAULT_GROUP as string,
    host: 'localhost',
    port: DEFAULTS.PORT as number,
    username: 'root',
    password: '',
    defaultSchema: '',
    charset: DEFAULTS.CHARSET as string,
    useSsl: false,
    autoReconnect: true,
    connectionTimeout: DEFAULTS.CONNECTION_TIMEOUT as number,
    sshHost: '',
    sshPort: DEFAULTS.SSH_PORT as number,
    sshUsername: '',
    sshPassword: ''
  })

  useEffect(() => {
    if (config) {
      setForm({
        name: config.name,
        groupName: config.groupName || DEFAULT_GROUP,
        host: config.host,
        port: config.port,
        username: config.username,
        password: config.password,
        defaultSchema: config.defaultSchema || '',
        charset: config.charset,
        useSsl: config.useSsl,
        autoReconnect: config.autoReconnect,
        connectionTimeout: config.connectionTimeout,
        sshHost: config.ssh?.host || '',
        sshPort: config.ssh?.port || DEFAULTS.SSH_PORT,
        sshUsername: config.ssh?.username || '',
        sshPassword: config.ssh?.password || ''
      })
      setShowSsh(!!config.ssh?.host)
    } else {
      setForm({
        name: '',
        groupName: DEFAULT_GROUP,
        host: 'localhost',
        port: DEFAULTS.PORT,
        username: 'root',
        password: '',
        defaultSchema: '',
        charset: DEFAULTS.CHARSET,
        useSsl: false,
        autoReconnect: true,
        connectionTimeout: DEFAULTS.CONNECTION_TIMEOUT,
        sshHost: '',
        sshPort: DEFAULTS.SSH_PORT,
        sshUsername: '',
        sshPassword: ''
      })
      setShowSsh(false)
    }
    setTestResult(null)
  }, [config, visible])

  if (!visible) return null

  const handleTest = async () => {
    setTesting(true)
    setTestResult(null)
    try {
      const result = await window.api.connection.test(buildConfig())
      setTestResult(result)
    } catch (err: any) {
      setTestResult({ success: false, message: err.message })
    } finally {
      setTesting(false)
    }
  }

  const handleSave = async () => {
    if (!form.name.trim() || !form.host.trim()) return
    setSaving(true)
    try {
      const cfg = buildConfig()
      if (config) {
        await updateConnection(cfg)
      } else {
        await addConnection(cfg)
      }
      onSaved()
    } finally {
      setSaving(false)
    }
  }

  const buildConfig = (): ConnectionConfig => ({
    id: config?.id || '',
    name: form.name.trim(),
    groupName: form.groupName.trim() || DEFAULT_GROUP,
    host: form.host.trim(),
    port: form.port,
    username: form.username.trim(),
    password: form.password,
    defaultSchema: form.defaultSchema.trim() || undefined,
    charset: form.charset,
    useSsl: form.useSsl,
    autoReconnect: form.autoReconnect,
    connectionTimeout: form.connectionTimeout,
    ssh: showSsh && form.sshHost
      ? {
          host: form.sshHost.trim(),
          port: form.sshPort,
          username: form.sshUsername.trim(),
          password: form.sshPassword || undefined
        }
      : undefined,
    sortOrder: config?.sortOrder || 0,
    createdAt: config?.createdAt || new Date().toISOString(),
    updatedAt: new Date().toISOString()
  })

  const update = (field: string, value: any) => setForm((prev) => ({ ...prev, [field]: value }))

  return (
    <div
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        background: 'rgba(0,0,0,0.5)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 1000,
        animation: 'fadeIn 0.15s ease-out'
      }}
      onClick={onClose}
    >
      <div
        style={{
          width: 480,
          maxHeight: '80vh',
          background: 'var(--bg-modal)',
          borderRadius: 12,
          border: '1px solid var(--border-primary)',
          boxShadow: '0 20px 60px rgba(0,0,0,0.3)',
          overflow: 'hidden',
          display: 'flex',
          flexDirection: 'column'
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* 头部 */}
        <div
          style={{
            padding: '16px 20px',
            borderBottom: '1px solid var(--border-primary)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between'
          }}
        >
          <h3 style={{ fontSize: 15, fontWeight: 600, margin: 0, color: 'var(--text-primary)' }}>
            {config ? '编辑连接' : '新建连接'}
          </h3>
          <button
            onClick={onClose}
            style={{
              border: 'none',
              background: 'transparent',
              color: 'var(--text-tertiary)',
              cursor: 'pointer',
              padding: 4
            }}
          >
            <X size={18} />
          </button>
        </div>

        {/* 表单 */}
        <div style={{ padding: '16px 20px', overflowY: 'auto', flex: 1 }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <FormField label="连接名称" required>
              <input
                value={form.name}
                onChange={(e) => update('name', e.target.value)}
                placeholder="如：生产主库"
                style={inputStyle}
              />
            </FormField>

            <FormField label="分组">
              <input
                value={form.groupName}
                onChange={(e) => update('groupName', e.target.value)}
                placeholder="默认分组"
                style={inputStyle}
              />
            </FormField>

            <div style={{ display: 'flex', gap: 12 }}>
              <div style={{ flex: 3 }}>
                <FormField label="主机地址" required>
                  <input
                    value={form.host}
                    onChange={(e) => update('host', e.target.value)}
                    placeholder="localhost"
                    style={inputStyle}
                  />
                </FormField>
              </div>
              <div style={{ flex: 1 }}>
                <FormField label="端口">
                  <input
                    type="number"
                    value={form.port}
                    onChange={(e) => update('port', parseInt(e.target.value) || 3306)}
                    style={inputStyle}
                  />
                </FormField>
              </div>
            </div>

            <FormField label="用户名">
              <input
                value={form.username}
                onChange={(e) => update('username', e.target.value)}
                placeholder="root"
                style={inputStyle}
              />
            </FormField>

            <FormField label="密码">
              <input
                type="password"
                value={form.password}
                onChange={(e) => update('password', e.target.value)}
                placeholder="密码"
                style={inputStyle}
              />
            </FormField>

            <FormField label="默认数据库">
              <input
                value={form.defaultSchema}
                onChange={(e) => update('defaultSchema', e.target.value)}
                placeholder="（可选）"
                style={inputStyle}
              />
            </FormField>

            {/* SSH 隧道 */}
            <div>
              <button
                onClick={() => setShowSsh(!showSsh)}
                style={{
                  border: 'none',
                  background: 'transparent',
                  color: 'var(--accent)',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 4,
                  fontSize: 12,
                  padding: 0
                }}
              >
                {showSsh ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                SSH 隧道
              </button>
              {showSsh && (
                <div style={{ marginTop: 10, display: 'flex', flexDirection: 'column', gap: 10, paddingLeft: 4 }}>
                  <div style={{ display: 'flex', gap: 12 }}>
                    <div style={{ flex: 3 }}>
                      <FormField label="SSH 主机">
                        <input
                          value={form.sshHost}
                          onChange={(e) => update('sshHost', e.target.value)}
                          placeholder="SSH 服务器地址"
                          style={inputStyle}
                        />
                      </FormField>
                    </div>
                    <div style={{ flex: 1 }}>
                      <FormField label="端口">
                        <input
                          type="number"
                          value={form.sshPort}
                          onChange={(e) => update('sshPort', parseInt(e.target.value) || 22)}
                          style={inputStyle}
                        />
                      </FormField>
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: 12 }}>
                    <div style={{ flex: 1 }}>
                      <FormField label="SSH 用户名">
                        <input
                          value={form.sshUsername}
                          onChange={(e) => update('sshUsername', e.target.value)}
                          style={inputStyle}
                        />
                      </FormField>
                    </div>
                    <div style={{ flex: 1 }}>
                      <FormField label="SSH 密码">
                        <input
                          type="password"
                          value={form.sshPassword}
                          onChange={(e) => update('sshPassword', e.target.value)}
                          style={inputStyle}
                        />
                      </FormField>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* 测试结果 */}
          {testResult && (
            <div
              style={{
                marginTop: 14,
                padding: '8px 12px',
                borderRadius: 6,
                fontSize: 12,
                background: testResult.success ? 'var(--success-light)' : 'var(--error-light)',
                color: testResult.success ? 'var(--success)' : 'var(--error)',
                border: `1px solid ${testResult.success ? 'var(--success)' : 'var(--error)'}33`
              }}
            >
              {testResult.success ? '✅' : '❌'} {testResult.message}
            </div>
          )}
        </div>

        {/* 底部按钮 */}
        <div
          style={{
            padding: '12px 20px',
            borderTop: '1px solid var(--border-primary)',
            display: 'flex',
            justifyContent: 'space-between'
          }}
        >
          <button
            onClick={handleTest}
            disabled={testing}
            style={{
              ...buttonStyle,
              background: 'transparent',
              border: '1px solid var(--border-primary)',
              color: 'var(--text-secondary)',
              display: 'flex',
              alignItems: 'center',
              gap: 6
            }}
          >
            {testing ? <Loader2 size={14} className="animate-pulse" /> : <TestTube2 size={14} />}
            {testing ? '测试中...' : '测试连接'}
          </button>
          <div style={{ display: 'flex', gap: 8 }}>
            <button onClick={onClose} style={{ ...buttonStyle, background: 'transparent', color: 'var(--text-secondary)' }}>
              取消
            </button>
            <button
              onClick={handleSave}
              disabled={saving || !form.name.trim() || !form.host.trim()}
              style={{
                ...buttonStyle,
                background: 'var(--accent)',
                color: '#fff',
                opacity: saving || !form.name.trim() || !form.host.trim() ? 0.5 : 1
              }}
            >
              {saving ? '保存中...' : '保存'}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

const FormField: React.FC<{ label: string; required?: boolean; children: React.ReactNode }> = ({
  label,
  required,
  children
}) => (
  <div>
    <label
      style={{
        display: 'block',
        fontSize: 11,
        fontWeight: 500,
        color: 'var(--text-secondary)',
        marginBottom: 4
      }}
    >
      {label}
      {required && <span style={{ color: 'var(--error)', marginLeft: 2 }}>*</span>}
    </label>
    {children}
  </div>
)

const inputStyle: React.CSSProperties = {
  width: '100%',
  height: 32,
  padding: '0 10px',
  border: '1px solid var(--border-primary)',
  borderRadius: 6,
  background: 'var(--bg-input)',
  color: 'var(--text-primary)',
  fontSize: 13,
  outline: 'none',
  transition: 'border-color 0.15s'
}

const buttonStyle: React.CSSProperties = {
  height: 32,
  padding: '0 16px',
  border: 'none',
  borderRadius: 6,
  fontSize: 13,
  cursor: 'pointer',
  transition: 'all 0.15s'
}

export default ConnectionDialog

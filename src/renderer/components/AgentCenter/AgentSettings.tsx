import React, { useState, useEffect, useCallback } from 'react'
import { Input, Select, Switch, Button, Message, Tooltip } from '@arco-design/web-react'
import {
  Save,
  Key,
  Cpu,
  RefreshCw,
  Info,
  Shield,
  CheckCircle2,
  ExternalLink,
  Eye,
  EyeOff
} from 'lucide-react'
import { useAgent } from '../../hooks/use-agent'
import type { AgentSettings as AgentSettingsType } from '../../../shared/types'

/* ---------- 分组卡片 ---------- */
interface SectionProps {
  icon: React.ReactNode
  title: string
  description?: string
  children: React.ReactNode
  style?: React.CSSProperties
}

const SettingsSection: React.FC<SectionProps> = ({ icon, title, description, children, style }) => (
  <div
    className="agent-settings-section"
    style={{
      background: 'var(--color-bg-2, #ffffff)',
      border: '1px solid var(--color-border-1, #e5e6eb)',
      borderRadius: 12,
      overflow: 'hidden',
      transition: 'box-shadow 0.25s ease, border-color 0.25s ease',
      ...style
    }}
  >
    {/* 卡片头 */}
    <div
      className="agent-settings-section-header"
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 12,
        padding: '16px 22px',
        borderBottom: '1px solid var(--color-border-1, #e5e6eb)',
        background: 'var(--color-fill-1, #f7f8fa)'
      }}
    >
      <div
        style={{
          width: 32,
          height: 32,
          borderRadius: 8,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          background: 'var(--color-primary-light-1, rgba(22,93,255,0.08))',
          color: 'var(--color-primary-6, #165DFF)',
          flexShrink: 0
        }}
      >
        {icon}
      </div>
      <div style={{ flex: 1, minWidth: 0 }}>
        <div
          style={{
            fontSize: 14,
            fontWeight: 600,
            color: 'var(--color-text-1, #1d2129)',
            lineHeight: 1.3
          }}
        >
          {title}
        </div>
        {description && (
          <div
            style={{
              fontSize: 12,
              color: 'var(--color-text-3, #86909c)',
              marginTop: 3,
              lineHeight: 1.4
            }}
          >
            {description}
          </div>
        )}
      </div>
    </div>
    {/* 卡片内容 */}
    <div style={{ padding: '20px 22px' }}>{children}</div>
  </div>
)

/* ---------- 表单行 ---------- */
interface FieldRowProps {
  label: string
  hint?: string
  required?: boolean
  children: React.ReactNode
  style?: React.CSSProperties
}

const FieldRow: React.FC<FieldRowProps> = ({ label, hint, required, children, style }) => (
  <div style={{ marginBottom: 18, ...style }}>
    <label
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 5,
        marginBottom: 8,
        fontSize: 13,
        fontWeight: 500,
        color: 'var(--color-text-1, #1d2129)',
        lineHeight: 1
      }}
    >
      {required && <span style={{ color: 'var(--error, #f53f3f)', fontSize: 14 }}>*</span>}
      {label}
      {hint && (
        <Tooltip content={hint}>
          <Info size={13} style={{ color: 'var(--color-text-3)', cursor: 'help' }} />
        </Tooltip>
      )}
    </label>
    {children}
  </div>
)

/* ---------- 开关行 ---------- */
interface SwitchRowProps {
  title: string
  description: string
  checked: boolean
  onChange: (val: boolean) => void
}

const SwitchRow: React.FC<SwitchRowProps> = ({ title, description, checked, onChange }) => (
  <div
    className="agent-settings-switch-row"
    style={{
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'space-between',
      padding: '14px 18px',
      borderRadius: 10,
      background: checked
        ? 'var(--color-primary-light-1, rgba(22,93,255,0.06))'
        : 'var(--color-fill-1, #f7f8fa)',
      border: checked
        ? '1px solid rgba(22,93,255,0.15)'
        : '1px solid var(--color-border-2, #f2f3f5)',
      transition: 'all 0.2s ease'
    }}
  >
    <div style={{ flex: 1, marginRight: 16 }}>
      <div
        style={{
          fontSize: 13,
          fontWeight: 500,
          color: 'var(--color-text-1)',
          lineHeight: 1.4
        }}
      >
        {title}
      </div>
      <div
        style={{
          fontSize: 12,
          color: 'var(--color-text-3)',
          marginTop: 3,
          lineHeight: 1.4
        }}
      >
        {description}
      </div>
    </div>
    <Switch checked={checked} onChange={onChange} />
  </div>
)

/* ========== 主组件 ========== */
const AgentSettingsPanel: React.FC = () => {
  const { settings, loadSettings, saveSettings } = useAgent()
  const [form, setForm] = useState<AgentSettingsType>(settings)
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)
  const [showKey, setShowKey] = useState(false)

  useEffect(() => {
    loadSettings()
  }, [])

  useEffect(() => {
    setForm(settings)
  }, [settings])

  const hasChanges = JSON.stringify(form) !== JSON.stringify(settings)

  const handleSave = useCallback(async () => {
    if (!form.apiKey.trim()) {
      Message.warning('请输入 API Key')
      return
    }
    setSaving(true)
    setSaved(false)
    try {
      await saveSettings(form)
      setSaved(true)
      Message.success('设置已保存')
      setTimeout(() => setSaved(false), 3000)
    } catch {
      Message.error('保存失败')
    } finally {
      setSaving(false)
    }
  }, [form, saveSettings])

  return (
    <div
      style={{
        padding: '28px 32px',
        maxWidth: 680,
        overflowY: 'auto',
        height: '100%'
      }}
    >
      {/* 页面标题 */}
      <div style={{ marginBottom: 28 }}>
        <h2
          style={{
            margin: 0,
            fontSize: 20,
            fontWeight: 700,
            color: 'var(--color-text-1)',
            display: 'flex',
            alignItems: 'center',
            gap: 10,
            letterSpacing: '-0.01em'
          }}
        >
          <div
            style={{
              width: 28,
              height: 28,
              borderRadius: 7,
              background: 'var(--color-primary-light-1, rgba(22,93,255,0.08))',
              color: 'var(--color-primary-6, #165DFF)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center'
            }}
          >
            <Shield size={16} />
          </div>
          Agent 设置
        </h2>
        <p
          style={{
            margin: '8px 0 0 38px',
            fontSize: 13,
            color: 'var(--color-text-3)',
            lineHeight: 1.6
          }}
        >
          配置 AI 助手的 API 连接、模型选择和自动化行为
        </p>
      </div>

      {/* API 配置 */}
      <SettingsSection
        icon={<Key size={16} />}
        title="API 配置"
        description="配置 DeepSeek API 连接信息"
      >
        <FieldRow label="API Key" hint="密钥在本地加密存储，不会上传到服务器" required>
          <div
            style={{
              position: 'relative',
              display: 'flex',
              alignItems: 'center'
            }}
          >
            <Input
              type={showKey ? 'text' : 'password'}
              value={form.apiKey}
              onChange={(val) => setForm((f) => ({ ...f, apiKey: val }))}
              placeholder="sk-xxxxxxxxxxxxxxxxxxxxxxxx"
              style={{
                width: '100%',
                height: 38,
                fontSize: 13,
                fontFamily: showKey ? 'inherit' : "'JetBrains Mono', 'Cascadia Code', monospace",
                paddingRight: 40
              }}
            />
            <button
              type="button"
              onClick={() => setShowKey(!showKey)}
              style={{
                position: 'absolute',
                right: 10,
                top: '50%',
                transform: 'translateY(-50%)',
                background: 'none',
                border: 'none',
                cursor: 'pointer',
                color: 'var(--color-text-3)',
                padding: 4,
                borderRadius: 4,
                display: 'flex',
                alignItems: 'center',
                transition: 'color 0.15s'
              }}
              onMouseEnter={(e) => (e.currentTarget.style.color = 'var(--color-text-1)')}
              onMouseLeave={(e) => (e.currentTarget.style.color = 'var(--color-text-3)')}
            >
              {showKey ? <EyeOff size={15} /> : <Eye size={15} />}
            </button>
          </div>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 6,
              fontSize: 12,
              color: 'var(--color-text-3)',
              marginTop: 8,
              lineHeight: 1.5
            }}
          >
            <Info size={12} />
            <span>
              在{' '}
              <a
                href="https://platform.deepseek.com/api_keys"
                target="_blank"
                rel="noreferrer"
                style={{
                  color: 'var(--color-primary-6)',
                  textDecoration: 'none',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 3
                }}
              >
                DeepSeek 开放平台
                <ExternalLink size={11} />
              </a>{' '}
              创建 API Key
            </span>
          </div>
        </FieldRow>
      </SettingsSection>

      {/* 模型配置 */}
      <div style={{ marginTop: 16 }}>
        <SettingsSection
          icon={<Cpu size={16} />}
          title="模型设置"
          description="选择 AI 模型和调整参数"
        >
          <FieldRow label="模型" hint="不同模型擅长不同任务">
            <Select
              value={form.model}
              onChange={(val) => setForm((f) => ({ ...f, model: val }))}
              style={{ width: '100%' }}
              triggerProps={{
                contentStyle: { borderRadius: 10 }
              }}
            >
              <Select.Option value="deepseek-chat">
                <div style={{ display: 'flex', flexDirection: 'column', padding: '2px 0' }}>
                  <span style={{ fontSize: 13, fontWeight: 500 }}>deepseek-chat</span>
                  <span style={{ fontSize: 11, color: 'var(--color-text-3)', marginTop: 2 }}>
                    通用对话，适合大多数场景
                  </span>
                </div>
              </Select.Option>
              <Select.Option value="deepseek-coder">
                <div style={{ display: 'flex', flexDirection: 'column', padding: '2px 0' }}>
                  <span style={{ fontSize: 13, fontWeight: 500 }}>deepseek-coder</span>
                  <span style={{ fontSize: 11, color: 'var(--color-text-3)', marginTop: 2 }}>
                    代码/SQL 增强模型
                  </span>
                </div>
              </Select.Option>
            </Select>
          </FieldRow>
        </SettingsSection>
      </div>

      {/* 自动化 */}
      <div style={{ marginTop: 16 }}>
        <SettingsSection
          icon={<RefreshCw size={16} />}
          title="自动化"
          description="配置自动巡检和定时任务"
        >
          <SwitchRow
            title="自动巡检"
            description="定期自动执行数据库健康检查，生成巡检报告"
            checked={form.autoInspect}
            onChange={(val) => setForm((f) => ({ ...f, autoInspect: val }))}
          />

          {form.autoInspect && (
            <div
              className="animate-slideDown"
              style={{
                marginTop: 12,
                padding: '14px 18px',
                borderRadius: 10,
                background: 'var(--color-fill-1, #f7f8fa)',
                border: '1px solid var(--color-border-2, #f2f3f5)'
              }}
            >
              <FieldRow label="巡检间隔" style={{ marginBottom: 0 }}>
                <Select
                  value={form.inspectInterval}
                  onChange={(val) => setForm((f) => ({ ...f, inspectInterval: val }))}
                  style={{ width: '100%' }}
                >
                  <Select.Option value="daily">每天一次</Select.Option>
                  <Select.Option value="weekly">每周一次</Select.Option>
                </Select>
              </FieldRow>
            </div>
          )}
        </SettingsSection>
      </div>

      {/* 保存按钮区域 */}
      <div
        style={{
          marginTop: 28,
          paddingTop: 24,
          borderTop: '1px solid var(--color-border-1, #e5e6eb)',
          display: 'flex',
          alignItems: 'center',
          gap: 16
        }}
      >
        <Button
          type="primary"
          icon={<Save size={15} />}
          loading={saving}
          onClick={handleSave}
          disabled={!hasChanges && !saving}
          style={{
            height: 40,
            paddingInline: 28,
            borderRadius: 10,
            fontSize: 14,
            fontWeight: 600
          }}
        >
          {saving ? '保存中...' : '保存设置'}
        </Button>
        {saved && (
          <div
            className="animate-fadeIn"
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 5,
              fontSize: 13,
              fontWeight: 500,
              color: 'var(--success, #00b42a)'
            }}
          >
            <CheckCircle2 size={15} />
            已保存
          </div>
        )}
        {hasChanges && !saved && (
          <span
            style={{
              fontSize: 12,
              color: 'var(--color-text-3)',
              fontStyle: 'italic'
            }}
          >
            有未保存的更改
          </span>
        )}
      </div>
    </div>
  )
}

export default AgentSettingsPanel

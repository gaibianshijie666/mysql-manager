import React, { useState, useEffect, useCallback } from 'react'
import { Input, Select, Switch, Button, Message } from '@arco-design/web-react'
import { Save } from 'lucide-react'
import { useAgent } from '../../hooks/use-agent'
import type { AgentSettings as AgentSettingsType } from '../../../shared/types'

const AgentSettingsPanel: React.FC = () => {
  const { settings, loadSettings, saveSettings } = useAgent()
  const [form, setForm] = useState<AgentSettingsType>(settings)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    loadSettings()
  }, [])

  useEffect(() => {
    setForm(settings)
  }, [settings])

  const handleSave = useCallback(async () => {
    if (!form.apiKey.trim()) {
      Message.warning('请输入 API Key')
      return
    }
    setSaving(true)
    try {
      await saveSettings(form)
      Message.success('设置已保存')
    } catch {
      Message.error('保存失败')
    } finally {
      setSaving(false)
    }
  }, [form, saveSettings])

  return (
    <div style={{ padding: 20 }}>
      <h3 style={{ margin: '0 0 16px 0', fontSize: 16, fontWeight: 600 }}>Agent 设置</h3>

      <div style={{ display: 'flex', flexDirection: 'column', gap: 16, maxWidth: 480 }}>
        <div>
          <label style={{ display: 'block', marginBottom: 6, fontSize: 13, fontWeight: 500 }}>
            DeepSeek API Key
          </label>
          <Input.Password
            value={form.apiKey}
            onChange={(val) => setForm((f) => ({ ...f, apiKey: val }))}
            placeholder="sk-..."
            style={{ width: '100%' }}
          />
          <div style={{ fontSize: 12, color: 'var(--color-text-3)', marginTop: 4 }}>
            在{' '}
            <a href="https://platform.deepseek.com/api_keys" target="_blank" rel="noreferrer">
              DeepSeek 平台
            </a>{' '}
            获取 API Key，本地加密存储
          </div>
        </div>

        <div>
          <label style={{ display: 'block', marginBottom: 6, fontSize: 13, fontWeight: 500 }}>
            模型
          </label>
          <Select
            value={form.model}
            onChange={(val) => setForm((f) => ({ ...f, model: val }))}
            style={{ width: '100%' }}
          >
            <Select.Option value="deepseek-chat">deepseek-chat（通用）</Select.Option>
            <Select.Option value="deepseek-coder">deepseek-coder（SQL/代码更强）</Select.Option>
          </Select>
        </div>

        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '12px 0'
          }}
        >
          <div>
            <div style={{ fontSize: 13, fontWeight: 500 }}>自动巡检</div>
            <div style={{ fontSize: 12, color: 'var(--color-text-3)' }}>
              定期自动执行数据库健康检查
            </div>
          </div>
          <Switch
            checked={form.autoInspect}
            onChange={(val) => setForm((f) => ({ ...f, autoInspect: val }))}
          />
        </div>

        {form.autoInspect && (
          <div>
            <label style={{ display: 'block', marginBottom: 6, fontSize: 13, fontWeight: 500 }}>
              巡检间隔
            </label>
            <Select
              value={form.inspectInterval}
              onChange={(val) => setForm((f) => ({ ...f, inspectInterval: val }))}
              style={{ width: '100%' }}
            >
              <Select.Option value="daily">每天</Select.Option>
              <Select.Option value="weekly">每周</Select.Option>
            </Select>
          </div>
        )}

        <Button
          type="primary"
          icon={<Save size={14} />}
          loading={saving}
          onClick={handleSave}
          style={{ width: 'fit-content', marginTop: 8 }}
        >
          保存设置
        </Button>
      </div>
    </div>
  )
}

export default AgentSettingsPanel

import { useCallback, useEffect, useRef } from 'react'
import { Message } from '@arco-design/web-react'
import { useAgentStore } from '../stores/agent-store'
import type { AgentSettings, InspectionReport, DataInsightReport } from '../../shared/types'

/**
 * Agent Hook — 封装 Agent 的发送消息、审批、设置等操作
 */
export function useAgent() {
  const store = useAgentStore()
  const streamListenerRef = useRef(false)

  // 注册流式事件监听（只注册一次）
  useEffect(() => {
    if (streamListenerRef.current) return
    streamListenerRef.current = true

    const api = (window as any).api
    if (!api?.agent?.onStreamEvent) return

    api.agent.onStreamEvent((event: any) => {
      switch (event.type) {
        case 'start':
          store.setIsGenerating(true)
          store.resetStreamContent()
          store.setLastUsage(null)
          if (event.conversationId) {
            store.setCurrentConversation(event.conversationId)
          }
          break

        case 'content':
          store.appendStreamContent(event.content || '')
          break

        case 'tool_start':
          // 工具开始执行：展示"正在执行 X..."进度
          store.setActiveTool(event.toolName || null)
          break

        case 'tool_result':
          // 工具执行完毕：清除进度（结果在 done 后刷新对话获取）
          store.setActiveTool(null)
          break

        case 'usage':
          store.setLastUsage(event.usage || null)
          break

        case 'approval':
          store.setPendingApproval(event.approval || null)
          break

        case 'done':
          // 先刷新对话拿到后端真实数据，再清乐观状态，避免短暂闪烁
          loadConversations().finally(() => {
            store.setIsGenerating(false)
            store.setActiveTool(null)
            store.resetStreamContent()
            store.setPendingUserMessage(null)
          })
          break

        case 'error':
          store.setIsGenerating(false)
          store.setActiveTool(null)
          store.setPendingUserMessage(null)
          break

        case 'auto_inspection_done':
          // 后台定时巡检完成：轻提示并刷新对应连接的报告列表
          if (event.report) {
            loadInspectionReports(event.report.connectionId)
            Message.info({
              content: `🛡️ 自动巡检完成，健康评分 ${event.report.healthScore ?? '—'}`,
              duration: 5000
            })
          }
          break
      }
    })
  }, [])

  const getApi = useCallback(() => {
    const api = (window as any).api
    if (!api?.agent) throw new Error('Agent API not available')
    return api.agent
  }, [])

  // 发送消息
  const sendMessage = useCallback(
    async (params: {
      connectionId: string
      database: string
      message: string
      conversationId?: string
    }) => {
      // 乐观更新：立即把用户消息显示出来并进入生成态，不等后端 start 事件
      store.setPendingUserMessage({
        id: `pending-${Date.now()}`,
        role: 'user',
        content: params.message,
        timestamp: Date.now()
      })
      store.setIsGenerating(true)
      store.resetStreamContent()
      store.setActiveTool(null)
      const api = getApi()
      return api.chatStream(params)
    },
    [getApi]
  )

  // 审批通过
  const approve = useCallback(
    async (approvalId: string) => {
      const api = getApi()
      await api.approve(approvalId)
      store.setPendingApproval(null)
    },
    [getApi]
  )

  // 审批拒绝
  const reject = useCallback(
    async (approvalId: string) => {
      const api = getApi()
      await api.reject(approvalId)
      store.setPendingApproval(null)
    },
    [getApi]
  )

  // 停止生成
  const stop = useCallback(async () => {
    const api = getApi()
    await api.stop()
    store.setIsGenerating(false)
  }, [getApi])

  // 加载对话列表
  const loadConversations = useCallback(async () => {
    const api = getApi()
    const conversations = await api.getConversations()
    store.setConversations(conversations || [])
  }, [getApi])

  // 加载设置
  const loadSettings = useCallback(async () => {
    const api = getApi()
    const settings = await api.getSettings()
    if (settings) store.setSettings(settings)
  }, [getApi])

  // 保存设置
  const saveSettings = useCallback(
    async (settings: AgentSettings) => {
      const api = getApi()
      await api.saveSettings(settings)
      store.setSettings(settings)
    },
    [getApi]
  )

  // 删除对话
  const deleteConversation = useCallback(
    async (conversationId: string) => {
      const api = getApi()
      await api.deleteConversation(conversationId)
      await loadConversations()
      if (store.currentConversationId === conversationId) {
        store.setCurrentConversation(null)
      }
    },
    [getApi, loadConversations]
  )

  // 加载巡检报告
  const loadInspectionReports = useCallback(
    async (connectionId?: string) => {
      const api = getApi()
      const reports = await api.getInspectionReports(connectionId)
      store.setInspectionReports(reports || [])
    },
    [getApi]
  )

  // 执行巡检
  const runInspection = useCallback(
    async (connectionId: string, database: string): Promise<InspectionReport> => {
      const api = getApi()
      store.setInspectionLoading(true)
      try {
        const report = await api.inspect(connectionId, database)
        await loadInspectionReports()
        return report
      } finally {
        store.setInspectionLoading(false)
      }
    },
    [getApi, loadInspectionReports]
  )

  // 加载洞察报告
  const loadInsightReports = useCallback(
    async (connectionId?: string) => {
      const api = getApi()
      const reports = await api.getInsightReports(connectionId)
      store.setInsightReports(reports || [])
    },
    [getApi]
  )

  // 执行数据洞察
  const runInsight = useCallback(
    async (
      connectionId: string,
      database: string,
      tableName: string
    ): Promise<DataInsightReport> => {
      const api = getApi()
      store.setInsightLoading(true)
      try {
        const report = await api.analyzeTable(connectionId, database, tableName)
        await loadInsightReports()
        return report
      } finally {
        store.setInsightLoading(false)
      }
    },
    [getApi, loadInsightReports]
  )

  return {
    ...store,
    sendMessage,
    approve,
    reject,
    stop,
    loadConversations,
    loadSettings,
    saveSettings,
    deleteConversation,
    loadInspectionReports,
    runInspection,
    loadInsightReports,
    runInsight
  }
}

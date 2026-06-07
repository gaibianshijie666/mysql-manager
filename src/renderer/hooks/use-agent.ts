import { useCallback, useEffect, useRef } from 'react'
import { useAgentStore } from '../stores/agent-store'
import type { AgentSettings } from '../../shared/types'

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
          if (event.conversationId) {
            store.setCurrentConversation(event.conversationId)
          }
          break

        case 'content':
          store.appendStreamContent(event.content || '')
          break

        case 'tool_result':
          // tool 结果在对话刷新时获取
          break

        case 'approval':
          store.setPendingApproval(event.approval || null)
          break

        case 'done':
          store.setIsGenerating(false)
          store.resetStreamContent()
          loadConversations()
          break

        case 'error':
          store.setIsGenerating(false)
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

  return {
    ...store,
    sendMessage,
    approve,
    reject,
    stop,
    loadConversations,
    loadSettings,
    saveSettings,
    deleteConversation
  }
}

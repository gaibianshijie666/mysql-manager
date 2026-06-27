import { ipcMain, BrowserWindow } from 'electron'
import { agentService } from '../services/agent/agent.service'
import { IPC_CHANNELS } from '../../shared/constants'
import logger from '../utils/logger'

export function registerAgentIpc(): void {
  // 处理用户消息（流式）
  ipcMain.handle(
    IPC_CHANNELS.AGENT_CHAT_STREAM,
    async (
      event,
      params: {
        connectionId: string
        database: string
        message: string
        conversationId?: string
      }
    ) => {
      const mainWindow = BrowserWindow.fromWebContents(event.sender)
      if (!mainWindow) return { conversationId: '' }
      logger.info('IPC: agent:chatStream', params.connectionId)
      return agentService.handleChat(mainWindow, params)
    }
  )

  // 审批通过
  ipcMain.handle(IPC_CHANNELS.AGENT_APPROVE, async (_event, approvalId: string) => {
    logger.info('IPC: agent:approve', approvalId)
    agentService.approveSql(approvalId)
  })

  // 审批拒绝
  ipcMain.handle(IPC_CHANNELS.AGENT_REJECT, async (_event, approvalId: string) => {
    logger.info('IPC: agent:reject', approvalId)
    agentService.rejectApproval(approvalId)
  })

  // 获取对话列表
  ipcMain.handle(IPC_CHANNELS.AGENT_GET_CONVERSATIONS, async () => {
    return agentService.loadConversations()
  })

  // 获取单个对话
  ipcMain.handle(IPC_CHANNELS.AGENT_GET_CONVERSATION, async (_event, conversationId: string) => {
    return agentService.getConversation(conversationId)
  })

  // 删除对话
  ipcMain.handle(IPC_CHANNELS.AGENT_DELETE_CONVERSATION, async (_event, conversationId: string) => {
    agentService.deleteConversation(conversationId)
  })

  // 获取设置
  ipcMain.handle(IPC_CHANNELS.AGENT_GET_SETTINGS, async () => {
    return agentService.loadSettings()
  })

  // 保存设置
  ipcMain.handle(IPC_CHANNELS.AGENT_SAVE_SETTINGS, async (_event, settings: any) => {
    agentService.saveSettings(settings)
  })

  // 停止生成
  ipcMain.handle(IPC_CHANNELS.AGENT_STOP, async () => {
    logger.info('IPC: agent:stop')
    agentService.stopGeneration()
  })

  // 获取巡检报告列表
  ipcMain.handle(
    IPC_CHANNELS.AGENT_GET_INSPECTION_REPORTS,
    async (_event, connectionId?: string) => {
      return agentService.loadInspectionReports(connectionId)
    }
  )

  // 执行巡检
  ipcMain.handle(
    IPC_CHANNELS.AGENT_INSPECT,
    async (_event, connectionId: string, database: string) => {
      logger.info('IPC: agent:inspect', connectionId, database)
      return agentService.runInspection(connectionId, database)
    }
  )

  // 获取洞察报告列表
  ipcMain.handle(IPC_CHANNELS.AGENT_GET_INSIGHT_REPORT, async (_event, connectionId?: string) => {
    return agentService.loadInsightReports(connectionId)
  })

  // 执行数据洞察分析
  ipcMain.handle(
    IPC_CHANNELS.AGENT_INSIGHT,
    async (_event, connectionId: string, database: string, tableName: string) => {
      logger.info('IPC: agent:insight', connectionId, database, tableName)
      return agentService.analyzeTable(connectionId, database, tableName)
    }
  )

  logger.info('Agent IPC handlers registered')
}

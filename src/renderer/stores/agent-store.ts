import { create } from 'zustand'
import type {
  AgentConversation,
  AgentMessage,
  AgentApprovalRequest,
  AgentSettings,
  InspectionReport,
  DataInsightReport
} from '../../shared/types'

/** 单轮 Agent 对话的 token 用量统计（对应后端 usage 事件） */
export interface AgentUsage {
  totalTokens: number
  iterations: number
}

interface AgentStore {
  // 侧边对话面板状态
  chatOpen: boolean
  chatCollapsed: boolean
  activeTab: 'chat' | 'inspection' | 'insight' | 'settings'

  // 当前对话
  currentConversationId: string | null
  conversations: AgentConversation[]

  // 流式消息缓冲
  streamingContent: string
  isGenerating: boolean

  // 工具执行进度（tool_start 事件；tool_result/done 时清空）
  activeTool: string | null
  // 最近一次 token 用量（usage 事件；新一轮对话时清空）
  lastUsage: AgentUsage | null
  // 乐观用户消息：发送瞬间本地显示，done/error 后清除（避免等后端 round-trip）
  pendingUserMessage: AgentMessage | null

  // 审批
  pendingApproval: AgentApprovalRequest | null

  // 设置
  settings: AgentSettings

  // 巡检报告
  inspectionReports: InspectionReport[]
  inspectionLoading: boolean

  // 洞察报告
  insightReports: DataInsightReport[]
  insightLoading: boolean

  // Actions
  toggleChat: () => void
  openChat: () => void
  closeChat: () => void
  setActiveTab: (tab: AgentStore['activeTab']) => void
  setCurrentConversation: (id: string | null) => void
  setConversations: (conversations: AgentConversation[]) => void
  appendStreamContent: (content: string) => void
  resetStreamContent: () => void
  setIsGenerating: (v: boolean) => void
  setActiveTool: (name: string | null) => void
  setLastUsage: (usage: AgentUsage | null) => void
  setPendingUserMessage: (msg: AgentMessage | null) => void
  setPendingApproval: (approval: AgentApprovalRequest | null) => void
  setSettings: (settings: AgentSettings) => void
  setInspectionReports: (reports: InspectionReport[]) => void
  setInspectionLoading: (v: boolean) => void
  setInsightReports: (reports: DataInsightReport[]) => void
  setInsightLoading: (v: boolean) => void
}

export const useAgentStore = create<AgentStore>((set) => ({
  chatOpen: false,
  chatCollapsed: false,
  activeTab: 'chat',
  currentConversationId: null,
  conversations: [],
  streamingContent: '',
  isGenerating: false,
  activeTool: null,
  lastUsage: null,
  pendingUserMessage: null,
  pendingApproval: null,
  settings: {
    apiKey: '',
    model: 'deepseek-chat',
    autoInspect: false,
    inspectInterval: 'weekly',
    confirmLevels: ['write', 'ddl', 'dangerous']
  },
  inspectionReports: [],
  inspectionLoading: false,
  insightReports: [],
  insightLoading: false,

  toggleChat: () => set((s) => ({ chatOpen: !s.chatOpen })),
  openChat: () => set({ chatOpen: true }),
  closeChat: () => set({ chatOpen: false }),
  setActiveTab: (tab) => set({ activeTab: tab }),
  setCurrentConversation: (id) => set({ currentConversationId: id }),
  setConversations: (conversations) => set({ conversations }),
  appendStreamContent: (content) =>
    set((s) => ({ streamingContent: s.streamingContent + content })),
  resetStreamContent: () => set({ streamingContent: '' }),
  setIsGenerating: (v) => set({ isGenerating: v }),
  setActiveTool: (name) => set({ activeTool: name }),
  setLastUsage: (usage) => set({ lastUsage: usage }),
  setPendingUserMessage: (msg) => set({ pendingUserMessage: msg }),
  setPendingApproval: (approval) => set({ pendingApproval: approval }),
  setSettings: (settings) => set({ settings }),
  setInspectionReports: (reports) => set({ inspectionReports: reports }),
  setInspectionLoading: (v) => set({ inspectionLoading: v }),
  setInsightReports: (reports) => set({ insightReports: reports }),
  setInsightLoading: (v) => set({ insightLoading: v })
}))

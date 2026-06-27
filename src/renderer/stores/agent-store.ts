import { create } from 'zustand'
import type {
  AgentConversation,
  AgentApprovalRequest,
  AgentSettings,
  InspectionReport,
  DataInsightReport
} from '../../../shared/types'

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
  setPendingApproval: (approval) => set({ pendingApproval: approval }),
  setSettings: (settings) => set({ settings }),
  setInspectionReports: (reports) => set({ inspectionReports: reports }),
  setInspectionLoading: (v) => set({ inspectionLoading: v }),
  setInsightReports: (reports) => set({ insightReports: reports }),
  setInsightLoading: (v) => set({ insightLoading: v })
}))

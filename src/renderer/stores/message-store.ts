import { create } from 'zustand'

export interface OutputMessage {
  id: number
  time: string
  type: 'info' | 'success' | 'error' | 'warning' | 'system'
  text: string
}

interface MessageStore {
  messages: OutputMessage[]
  nextId: number
  addMessage: (type: OutputMessage['type'], text: string) => void
  clearMessages: () => void
}

function formatTime(date: Date): string {
  return date.toLocaleTimeString('zh-CN', { hour12: false })
}

export const useMessageStore = create<MessageStore>((set) => ({
  messages: [
    { id: 1, time: formatTime(new Date()), type: 'system', text: '欢迎使用 MySQL Manager' },
    { id: 2, time: formatTime(new Date()), type: 'info', text: '就绪' }
  ],
  nextId: 3,

  addMessage: (type, text) =>
    set((state) => ({
      nextId: state.nextId + 1,
      messages: [
        ...state.messages,
        { id: state.nextId, time: formatTime(new Date()), type, text }
      ]
    })),

  clearMessages: () =>
    set({
      messages: [
        { id: 1, time: formatTime(new Date()), type: 'system', text: '欢迎使用 MySQL Manager' }
      ],
      nextId: 2
    })
}))

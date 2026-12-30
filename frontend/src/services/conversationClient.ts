import { apiClient } from './apiClient'

export interface Feedback {
  category: 'grammar' | 'vocabulary'
  original: string
  corrected: string
  explanationVi: string
}

export interface ChatMessage {
  role: 'learner' | 'assistant'
  text: string
}

export interface ChatReply {
  assistantText: string
  feedback: Feedback[]
}

// Số lẻ để đoạn gửi đi luôn bắt đầu và kết thúc bằng lời người học.
const MAX_HISTORY = 19

export async function sendMessages(messages: ChatMessage[]): Promise<ChatReply> {
  const { data } = await apiClient.post<ChatReply>(
    '/v1/conversation/reply',
    { messages: messages.slice(-MAX_HISTORY).map(({ role, text }) => ({ role, text })) },
    { timeout: 35_000 }, // Dài hơn thời gian chờ Gemini của backend (30 giây).
  )
  return data
}

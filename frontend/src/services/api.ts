import { apiClient } from './apiClient'

export type Level = 'A1' | 'A2' | 'B1' | 'B2' | 'C1'
export type FeedbackMode = 'FLUENCY' | 'BALANCED' | 'ACCURACY'
export type Persona = 'TUTOR' | 'PARTNER' | 'INTERVIEWER'

export interface User {
  email: string
  name: string
  level: Level
  goals: string
  voice: string
  speechRate: number
  feedbackMode: FeedbackMode
}

export interface Topic {
  id: string
  title: string
  titleVi: string
  aiRoleVi: string
  objectives: string[]
  vocabulary: string[]
}

export interface Feedback {
  id: string
  category: 'GRAMMAR' | 'VOCABULARY' | 'EXPRESSION'
  original: string
  corrected: string
  natural: string
  explanation: string
}

export interface Media {
  id: string
  kind: 'IMAGE' | 'VIDEO'
  externalId: string
  title: string
  description: string
  thumbnailUrl: string
  sourceUrl: string
  author: string
  license: string
}

export interface Message {
  id: string
  role: 'LEARNER' | 'ASSISTANT'
  text: string
  attachmentId: string | null
  weakWords: string[]
  feedback: Feedback[]
  media: Media[]
  videoProposal: { id: string; status: 'PENDING' | 'ACCEPTED' | 'DECLINED' } | null
}

export interface SessionSummary {
  id: string
  title: string
  mode: 'FREE' | 'GUIDED' | 'CUSTOM'
  status: 'ACTIVE' | 'COMPLETED' | 'CANCELLED'
  level: Level
  startedAt: string
}

export interface Session extends SessionSummary {
  feedbackMode: FeedbackMode
  persona: Persona
  scenario: string
  objectives: string[]
  vocabulary: string[]
  messages: Message[]
}

export type StartInput = { level: Level; feedbackMode: FeedbackMode } & (
  | { mode: 'FREE'; persona: Persona }
  | { mode: 'GUIDED'; topicId: string }
  | { mode: 'CUSTOM'; request: string; attachmentId?: string }
)

export interface Turn {
  clientTurnId: string
  text: string
  weakWords: string[]
  attachmentId?: string
}

export interface Report {
  title: string
  startedAt: string
  durationSeconds: number
  learnerTurns: number
  learnerWords: number
  practicePoints: number
  corrections: Feedback[]
  weakWords: string[]
  written: {
    summaryVi: string
    strengthVi: string
    objectives: { objective: string; achieved: boolean; evidence: string }[]
    vocabulary: { term: string; meaningVi: string; example: string }[]
    naturalPhrases: { original: string; better: string; noteVi: string }[]
    listening: { passage: string; question: string; options: string[]; answerIndex: number }
    speaking: { situationVi: string; openingLine: string }
  } | null
}

export interface ReviewItem {
  id: string
  kind: Feedback['category'] | 'PRONUNCIATION'
  prompt: string
  answer: string
  note: string
  stage: number
  dueAt: string
}

export interface Reviews {
  total: number
  due: ReviewItem[]
  upcoming: ReviewItem[]
}

export interface PronunciationAttempt {
  referenceText: string
  overall: number | null
  accuracy: number | null
  fluency: number | null
  prosody: number | null
  weakWords: string[]
}

export interface Progress {
  sessionCount: number
  totalMinutes: number
  totalWords: number
  dueReviews: number
  mistakes: { category: Feedback['category']; count: number }[]
  sessions: { id: string; title: string; startedAt: string; errorsPer100Words: number | null }[]
  pronunciation: { overall: number; createdAt: string }[]
}

// Lượt có AI có thể phải thử lại khi dịch vụ quá tải, nên chờ lâu hơn bình thường.
const slow = { timeout: 75_000 }

async function get<T>(url: string): Promise<T> {
  return (await apiClient.get<T>(url)).data
}
async function post<T>(url: string, body?: unknown, options = {}): Promise<T> {
  return (await apiClient.post<T>(url, body, options)).data
}

export interface TurnResult {
  messages: Message[]
  closedProposals: NonNullable<Message['videoProposal']>[]
  notices: string[]
}

export const api = {
  register: (input: { email: string; password: string; name: string }) =>
    post('/auth/register', input),
  login: (input: { email: string; password: string }) => post('/auth/login', input),
  logout: () => post('/auth/logout'),
  me: () => get<User>('/users/me'),
  updateProfile: async (changes: Partial<Omit<User, 'email'>>) =>
    (await apiClient.patch<User>('/users/me/profile', changes)).data,
  deleteAccount: (password: string) => apiClient.delete('/users/me', { data: { password } }),

  topics: () => get<Topic[]>('/topics'),
  startSession: (input: StartInput) => post<Session>('/sessions', input, slow),
  sessions: () => get<SessionSummary[]>('/sessions'),
  session: (id: string) => get<Session>(`/sessions/${id}`),
  deleteSession: (id: string) => apiClient.delete(`/sessions/${id}`),
  sendTurn: (id: string, turn: Turn) =>
    post<TurnResult>(`/sessions/${id}/messages`, turn, slow),
  answerVideo: (id: string, proposalId: string, accepted: boolean) =>
    post<Session>(`/sessions/${id}/video-answer`, { proposalId, accepted }, slow),
  endSession: (id: string) => post<Report>(`/sessions/${id}/end`, undefined, slow),
  report: (id: string) => get<Report>(`/sessions/${id}/report`),

  upload: (file: File) =>
    post<{ id: string }>('/attachments', file, {
      headers: { 'Content-Type': file.type || 'application/octet-stream' },
      timeout: 60_000,
    }),
  attachmentUrl: (id: string) => `/api/v1/attachments/${id}`,

  speechToken: () => post<{ token: string; region: string }>('/speech/token'),
  savePronunciation: (attempt: PronunciationAttempt) => post('/pronunciation/attempts', attempt),
  reviews: () => get<Reviews>('/reviews'),
  answerReview: (id: string, remembered: boolean) => post(`/reviews/${id}/answer`, { remembered }),
  progress: () => get<Progress>('/progress'),
}

import type { Feedback, FeedbackMode, Level, Persona, ReviewItem } from '../services/api'

export const levels: { id: Level; label: string }[] = [
  { id: 'A1', label: 'A1 · Mới bắt đầu' },
  { id: 'A2', label: 'A2 · Sơ cấp' },
  { id: 'B1', label: 'B1 · Trung cấp' },
  { id: 'B2', label: 'B2 · Trung cao cấp' },
  { id: 'C1', label: 'C1 · Cao cấp' },
]

export const feedbackModes: { id: FeedbackMode; label: string; hint: string }[] = [
  { id: 'FLUENCY', label: 'Ưu tiên trôi chảy', hint: 'Không ngắt lời; lỗi để dành đến báo cáo cuối buổi.' },
  { id: 'BALANCED', label: 'Cân bằng', hint: 'Chỉ hiện ngay những lỗi quan trọng.' },
  { id: 'ACCURACY', label: 'Ưu tiên chính xác', hint: 'Sửa kỹ mọi lỗi ngay sau mỗi câu.' },
]

export const personas: Record<Persona, string> = {
  PARTNER: 'Bạn trò chuyện',
  TUTOR: 'Gia sư tiếng Anh',
  INTERVIEWER: 'Người phỏng vấn',
}

export const categories: Record<Feedback['category'] | ReviewItem['kind'], string> = {
  GRAMMAR: 'Ngữ pháp',
  VOCABULARY: 'Từ vựng',
  EXPRESSION: 'Cách diễn đạt',
  PRONUNCIATION: 'Phát âm',
}

/** Dưới mức này thì gợi ý luyện lại. Đây là ngưỡng nhóm tự chọn, không phải chuẩn của Azure. */
export const WEAK_SCORE = 60

export interface PhonemeResult {
  symbol: string
  score: number | null
  /** Âm Azure nghe gần nhất, chỉ có khi khác âm cần đọc. */
  heardAs: string | null
}

export interface WordResult {
  word: string
  score: number | null
  /** None, Mispronunciation, Omission (bỏ sót) hoặc Insertion (thừa từ). */
  error: string
  phonemes: PhonemeResult[]
}

export interface Assessment {
  // null nghĩa là Azure không trả điểm này; không được tự điền số thay thế.
  overall: number | null
  accuracy: number | null
  fluency: number | null
  prosody: number | null
  words: WordResult[]
}

interface RawScores {
  PronScore?: number
  AccuracyScore?: number
  FluencyScore?: number
  ProsodyScore?: number
  ErrorType?: string
  NBestPhonemes?: { Phoneme: string }[]
}
interface RawResult {
  NBest?: {
    PronunciationAssessment?: RawScores
    Words?: {
      Word: string
      PronunciationAssessment?: RawScores
      Phonemes?: { Phoneme: string; PronunciationAssessment?: RawScores }[]
    }[]
  }[]
}

/** Đọc kết quả chấm phát âm từ JSON của Azure. */
export function parseAssessment(json: string): Assessment {
  const best = (JSON.parse(json || '{}') as RawResult).NBest?.[0]
  const scores = best?.PronunciationAssessment
  return {
    overall: scores?.PronScore ?? null,
    accuracy: scores?.AccuracyScore ?? null,
    fluency: scores?.FluencyScore ?? null,
    prosody: scores?.ProsodyScore ?? null,
    words: (best?.Words ?? []).map((word) => ({
      word: word.Word,
      score: word.PronunciationAssessment?.AccuracyScore ?? null,
      error: word.PronunciationAssessment?.ErrorType ?? 'None',
      phonemes: (word.Phonemes ?? []).map((phoneme) => {
        const heard = phoneme.PronunciationAssessment?.NBestPhonemes?.[0]?.Phoneme
        return {
          symbol: phoneme.Phoneme,
          score: phoneme.PronunciationAssessment?.AccuracyScore ?? null,
          heardAs: heard && heard !== phoneme.Phoneme ? heard : null,
        }
      }),
    })),
  }
}

/** Các từ nên luyện lại, không tính từ đọc thừa. */
export function findWeakWords(words: WordResult[]): string[] {
  const weak = words.filter(
    ({ error, score }) => error !== 'Insertion' && score !== null && score < WEAK_SCORE,
  )
  return [...new Set(weak.map(({ word }) => word.toLowerCase()))].slice(0, 20)
}

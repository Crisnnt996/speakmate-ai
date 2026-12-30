import { useEffect, useRef, useState } from 'react'
import { api } from '../services/api'
import { getErrorMessage } from '../services/apiClient'
import { WEAK_SCORE, type Assessment, type WordResult } from '../services/assessment'
import { assessReading, speak } from '../services/speechClient'
import { useUser } from '../services/userContext'

type Phase = 'idle' | 'playing' | 'preparing' | 'recording'

/** Nghe mẫu, đọc theo, nghe lại chính mình và xem âm nào cần sửa. */
export function ReadingPractice({ text }: { text: string }) {
  const { user } = useUser()
  const [phase, setPhase] = useState<Phase>('idle')
  const [result, setResult] = useState<{ assessment: Assessment; url: string }>()
  const [error, setError] = useState('')
  const playback = useRef<AbortController>(null)

  useEffect(() => () => playback.current?.abort(), [])
  useEffect(() => () => void (result && URL.revokeObjectURL(result.url)), [result])

  async function run(next: Phase, action: () => Promise<void>) {
    setError('')
    setPhase(next)
    try {
      await action()
    } catch (reason) {
      setError(getErrorMessage(reason))
    } finally {
      setPhase('idle')
    }
  }

  const playSample = (rate: number) =>
    run('playing', () => {
      playback.current = new AbortController()
      return speak(text, { voice: user.voice, rate, signal: playback.current.signal })
    })

  const record = () =>
    run('preparing', async () => {
      const { assessment, recording } = await assessReading(text, () => setPhase('recording'))
      setResult({ assessment, url: URL.createObjectURL(recording) })
      const { overall, accuracy, fluency, prosody, words } = assessment
      await api.savePronunciation({
        referenceText: text,
        overall,
        accuracy,
        fluency,
        prosody,
        // Mọi từ được đánh dấu trên màn hình đều vào lịch ôn tập.
        weakWords: words
          .filter((word) => word.error !== 'Insertion' && describeWord(word))
          .map(({ word }) => word.toLowerCase())
          .slice(0, 20),
      })
    })

  const busy = phase !== 'idle'
  return (
    <div className="practice">
      <div className="row">
        <button type="button" onClick={() => playSample(user.speechRate)} disabled={busy}>
          Nghe mẫu
        </button>
        <button type="button" onClick={() => playSample(0.6)} disabled={busy}>
          Nghe chậm
        </button>
        <button type="button" className="primary" onClick={record} disabled={busy}>
          {phase === 'recording' ? 'Đang nghe, mời bạn đọc…' : phase === 'preparing' ? 'Đang mở micro…' : result ? 'Đọc lại' : 'Đọc và chấm'}
        </button>
      </div>
      {error && <p role="alert" className="error">{error}</p>}
      {result && <Result {...result} />}
    </div>
  )
}

function Result({ assessment, url }: { assessment: Assessment; url: string }) {
  const scores = [
    ['Tổng', assessment.overall],
    ['Chính xác', assessment.accuracy],
    ['Trôi chảy', assessment.fluency],
    ['Ngữ điệu', assessment.prosody],
  ] as const
  const weak = assessment.words.filter((word) => describeWord(word))
  return (
    <div className="result" aria-live="polite">
      <dl className="scores">
        {scores.map(([label, value]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{value === null ? 'Chưa có' : Math.round(value)}</dd>
          </div>
        ))}
      </dl>
      <label className="playback">
        Giọng của bạn
        <audio controls src={url} />
      </label>
      <p className="words" lang="en">
        {assessment.words.map((word, i) => (
          <span key={i} className={describeWord(word) ? 'word weak' : 'word'}>
            {word.word}
          </span>
        ))}
      </p>
      {weak.length > 0 ? (
        <ul className="plain">
          {weak.map((word, i) => (
            <li key={i}>
              <strong lang="en">{word.word}</strong>: {describeWord(word)}
            </li>
          ))}
        </ul>
      ) : (
        <p>Không có từ nào dưới ngưỡng cần luyện lại.</p>
      )}
      <p className="note">
        Điểm do Azure chấm tự động từ âm thanh và có thể sai. Mục tiêu là nói dễ hiểu, không phải nói
        giống hệt người bản ngữ.
      </p>
    </div>
  )
}

function describeWord({ error, score, phonemes }: WordResult): string {
  if (error === 'Omission') return 'chưa nghe thấy từ này.'
  if (error === 'Insertion') return 'từ này không có trong câu mẫu.'
  const weak = phonemes.filter((p) => p.score !== null && p.score < WEAK_SCORE)
  if (weak.length === 0) return score !== null && score < WEAK_SCORE ? 'chưa rõ, hãy đọc lại.' : ''
  return weak
    .map((p) => `âm /${p.symbol}/ chưa rõ${p.heardAs ? `, nghe gần giống /${p.heardAs}/` : ''}`)
    .join('; ') + '.'
}

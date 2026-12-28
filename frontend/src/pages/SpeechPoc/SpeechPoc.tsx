import { useState } from 'react'
import { getErrorMessage } from '../../services/apiClient'
import {
  assessPronunciation,
  recognizeOnce,
  speak,
  type PronunciationScores,
} from '../../services/speechClient'

const SAMPLE = 'The ship is near the sheep.'

const scoreLabels = [
  ['overall', 'Tổng'],
  ['accuracy', 'Chính xác'],
  ['fluency', 'Trôi chảy'],
  ['completeness', 'Đầy đủ'],
] as const

// Trang thử nghiệm của G01, sẽ được thay bằng phòng hội thoại ở G04.
export function SpeechPoc() {
  const [busy, setBusy] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [transcript, setTranscript] = useState<string | null>(null)
  const [scores, setScores] = useState<PronunciationScores | null>(null)

  async function run(label: string, action: () => Promise<void>) {
    setBusy(label)
    setError(null)
    try {
      await action()
    } catch (e) {
      setError(getErrorMessage(e))
    } finally {
      setBusy(null)
    }
  }

  return (
    <section className="speech-poc">
      <h2>Thử giọng nói</h2>
      <p>
        Câu mẫu: <strong lang="en">{SAMPLE}</strong>
      </p>
      <div className="actions">
        <button
          type="button"
          disabled={busy !== null}
          onClick={() => run('Đang đọc câu mẫu…', () => speak(SAMPLE))}
        >
          1. Nghe câu mẫu
        </button>
        <button
          type="button"
          disabled={busy !== null}
          onClick={() => {
            setTranscript(null)
            void run('Đang nghe, hãy nói một câu tiếng Anh…', async () =>
              setTranscript(await recognizeOnce()),
            )
          }}
        >
          2. Nói tự do
        </button>
        <button
          type="button"
          disabled={busy !== null}
          onClick={() => {
            setScores(null)
            void run('Đang nghe, hãy đọc câu mẫu…', async () =>
              setScores(await assessPronunciation(SAMPLE)),
            )
          }}
        >
          3. Đọc câu mẫu để chấm
        </button>
      </div>

      <p role="status">{busy}</p>
      {error && (
        <p role="alert" className="status-failed">
          {error}
        </p>
      )}
      {transcript && (
        <p>
          Máy nghe được: <strong lang="en">{transcript}</strong>
        </p>
      )}
      {scores && (
        <>
          <p>
            Bạn đã đọc: <strong lang="en">{scores.heard}</strong>
          </p>
          <ul className="scores">
            {scoreLabels.map(([key, label]) => (
              <li key={key}>
                {label}: {scores[key] ?? 'chưa có điểm'}
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  )
}

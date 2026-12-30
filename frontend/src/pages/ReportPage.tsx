import { useCallback, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { ErrorNotice } from '../components/ErrorNotice'
import { FeedbackCard } from '../components/FeedbackCard'
import { api, type Report } from '../services/api'
import { getErrorCode, getErrorMessage } from '../services/apiClient'
import { speak } from '../services/speechClient'
import { useLoad } from '../services/useLoad'
import { useUser } from '../services/userContext'

type Written = NonNullable<Report['written']>

export function ReportPage() {
  const { id = '' } = useParams()
  const load = useCallback(
    () =>
      api.report(id).catch((reason) => {
        // Báo cáo chưa viết được lúc kết thúc phiên thì viết lại ở đây.
        if (getErrorCode(reason) === 'NO_REPORT') return api.endSession(id)
        throw reason
      }),
    [id],
  )
  const { data: report, error, reload } = useLoad(load)
  if (error) return <ErrorNotice message={error} onRetry={reload} />
  if (!report) return <p role="status">Đang mở báo cáo…</p>

  const { written, corrections, weakWords } = report
  const stats = [
    ['Thời gian', formatDuration(report.durationSeconds)],
    ['Lượt nói', report.learnerTurns],
    ['Số từ đã nói', report.learnerWords],
    ['Điểm cần luyện', report.practicePoints],
  ]
  return (
    <>
      <p className="note">{new Date(report.startedAt).toLocaleString('vi-VN')}</p>
      <h1>Báo cáo: {report.title}</h1>
      {written ? <p className="lead">{written.summaryVi}</p> : <p>Buổi này bạn chưa nói câu nào, nên chưa có gì để nhận xét.</p>}
      <dl className="tiles">
        {stats.map(([label, value]) => (
          <div key={label}><dt>{label}</dt><dd>{value}</dd></div>
        ))}
      </dl>
      {written && (
        <section>
          <h2>Điều bạn làm tốt</h2>
          <p>{written.strengthVi}</p>
          {written.objectives.length > 0 && (
            <ul className="plain">
              {written.objectives.map((o) => (
                <li key={o.objective}>
                  <span className="tag">{o.achieved ? 'Đã làm được' : 'Chưa thấy'}</span>{' '}
                  <span lang="en">{o.objective}</span>
                  {o.achieved && <q lang="en">{o.evidence}</q>}
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
      {(corrections.length > 0 || weakWords.length > 0) && (
        <section>
          <h2>Cần sửa</h2>
          <div className="cards">{corrections.map((item) => <FeedbackCard key={item.id} item={item} />)}</div>
          {weakWords.length > 0 && (
            <p>
              Từ phát âm chưa rõ: <strong lang="en">{weakWords.join(', ')}</strong>.{' '}
              <Link to="/review">Luyện lại ở trang Ôn tập</Link>
            </p>
          )}
        </section>
      )}
      {written && <Written written={written} />}
      <p className="row">
        <Link className="button primary" to="/">Nói buổi khác</Link>
        <Link className="button" to="/review">Xem lịch ôn tập</Link>
      </p>
    </>
  )
}

function Written({ written }: { written: Written }) {
  return (
    <>
      {written.vocabulary.length > 0 && (
        <section>
          <h2>Từ và cụm từ đáng nhớ</h2>
          <dl className="glossary">
            {written.vocabulary.map((item) => (
              <div key={item.term}>
                <dt lang="en">{item.term}</dt>
                <dd>{item.meaningVi} <q lang="en">{item.example}</q></dd>
              </div>
            ))}
          </dl>
        </section>
      )}
      {written.naturalPhrases.length > 0 && (
        <section>
          <h2>Nói tự nhiên hơn</h2>
          <ul className="plain">
            {written.naturalPhrases.map((item) => (
              <li key={item.original}>
                <q lang="en">{item.original}</q> → <strong lang="en">{item.better}</strong>
                <p className="note">{item.noteVi}</p>
              </li>
            ))}
          </ul>
        </section>
      )}
      <Listening exercise={written.listening} />
      <Speaking task={written.speaking} />
    </>
  )
}

function Listening({ exercise }: { exercise: Written['listening'] }) {
  const { user } = useUser()
  const [playing, setPlaying] = useState(false)
  const [answer, setAnswer] = useState<number>()
  const [error, setError] = useState('')

  async function play() {
    setPlaying(true)
    setError('')
    await speak(exercise.passage, { voice: user.voice, rate: user.speechRate }).catch((reason) =>
      setError(getErrorMessage(reason)),
    )
    setPlaying(false)
  }

  return (
    <section>
      <h2>Bài nghe ngắn</h2>
      <button type="button" className="primary" onClick={play} disabled={playing}>
        {playing ? 'Đang đọc…' : 'Nghe đoạn văn'}
      </button>
      {error && <p role="alert" className="error">{error}</p>}
      <p lang="en"><strong>{exercise.question}</strong></p>
      <div className="options">
        {exercise.options.map((option, i) => (
          <button
            key={i}
            type="button"
            lang="en"
            disabled={answer !== undefined}
            className={answer !== undefined && i === exercise.answerIndex ? 'correct' : ''}
            onClick={() => setAnswer(i)}
          >
            {option}
          </button>
        ))}
      </div>
      {answer !== undefined && (
        <div role="status">
          <p>{answer === exercise.answerIndex ? 'Đúng rồi!' : `Chưa đúng. Đáp án là: ${exercise.options[exercise.answerIndex]}`}</p>
          <p className="note" lang="en">{exercise.passage}</p>
        </div>
      )}
    </section>
  )
}

function Speaking({ task }: { task: Written['speaking'] }) {
  const { user } = useUser()
  const navigate = useNavigate()
  const [starting, setStarting] = useState(false)
  const [error, setError] = useState('')

  async function start() {
    setStarting(true)
    setError('')
    try {
      const session = await api.startSession({
        mode: 'CUSTOM',
        level: user.level,
        feedbackMode: user.feedbackMode,
        request: `${task.situationVi}\nOpening line: ${task.openingLine}`,
      })
      navigate(`/sessions/${session.id}`, { state: { greet: true } })
    } catch (reason) {
      setError(getErrorMessage(reason))
      setStarting(false)
    }
  }

  return (
    <section>
      <h2>Bài nói tiếp theo</h2>
      <p>{task.situationVi}</p>
      <button type="button" className="primary" onClick={start} disabled={starting}>
        {starting ? 'Đang chuẩn bị…' : 'Luyện ngay'}
      </button>
      {error && <p role="alert" className="error">{error}</p>}
    </section>
  )
}

function formatDuration(seconds: number): string {
  return seconds < 60 ? `${seconds} giây` : `${Math.floor(seconds / 60)} phút ${seconds % 60} giây`
}

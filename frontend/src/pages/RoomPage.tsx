import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, Navigate, useLocation, useNavigate, useParams } from 'react-router-dom'
import { Avatar } from '../components/Avatar'
import { ErrorNotice } from '../components/ErrorNotice'
import { FeedbackCard } from '../components/FeedbackCard'
import { Media } from '../components/Media'
import { feedbackModes, personas } from '../data/labels'
import { api, type Message, type Session } from '../services/api'
import { useLoad } from '../services/useLoad'
import { useUser } from '../services/userContext'
import { useRoom } from './useRoom'

export function RoomPage() {
  const { id = '' } = useParams()
  const { data, error, reload } = useLoad(useCallback(() => api.session(id), [id]))
  if (error) {
    return (
      <main className="page">
        <ErrorNotice message={error} onRetry={reload} />
        <Link to="/">Về trang chính</Link>
      </main>
    )
  }
  if (!data) return <main className="page"><p role="status">Đang vào phòng…</p></main>
  if (data.status !== 'ACTIVE') return <Navigate to={`/sessions/${id}/report`} replace />
  return <Room key={id} session={data} />
}

function Room({ session }: { session: Session }) {
  const { user } = useUser()
  const navigate = useNavigate()
  const location = useLocation()
  const [greet] = useState(() => Boolean((location.state as { greet?: boolean } | null)?.greet))
  const room = useRoom(session, greet)
  const [showText, setShowText] = useState(true)
  const [ending, setEnding] = useState(false)
  const bottom = useRef<HTMLDivElement>(null)
  const { messages, phase, partial, attachment } = room

  useEffect(() => {
    bottom.current?.scrollIntoView({ block: 'end', behavior: 'smooth' })
  }, [messages, partial, room.error, room.notices])

  async function end() {
    room.leave()
    setEnding(true)
    // Nếu báo cáo chưa viết được, trang báo cáo có nút tạo lại.
    await api.endSession(session.id).catch(() => undefined)
    navigate(`/sessions/${session.id}/report`, { replace: true })
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    const text = String(new FormData(form).get('text')).trim()
    if (!text) return
    form.reset()
    void room.sendText(text)
  }

  if (ending) {
    return (
      <main className="page center">
        <p role="status">Đang viết báo cáo cho buổi nói của bạn…</p>
      </main>
    )
  }

  const busy = phase === 'thinking'
  const watching = messages.at(-1)?.media.some(({ kind }) => kind === 'VIDEO')
  return (
    <main className="room">
      <aside className="stage">
        <header>
          <h1>{session.title}</h1>
          <p className="note">
            {personas[session.persona]} · {session.level} ·{' '}
            {feedbackModes.find(({ id }) => id === session.feedbackMode)?.label}
          </p>
        </header>
        <Avatar persona={session.persona} voice={user.voice} state={phase} viseme={room.viseme} />

        <div className="controls">
          {phase === 'listening' ? (
            <button type="button" className="primary mic live" onClick={room.finishTurn}>
              Nói xong
            </button>
          ) : phase === 'speaking' ? (
            <button type="button" className="primary mic" onClick={room.listen}>
              Ngắt lời để nói
            </button>
          ) : (
            <button type="button" className="primary mic" onClick={room.listen} disabled={busy}>
              {busy ? 'Đợi một chút…' : 'Nói'}
            </button>
          )}
          {phase === 'speaking' && (
            <button type="button" onClick={room.stopSpeaking}>Dừng đọc</button>
          )}
        </div>
        <div className="switches">
          <label>
            <input
              type="checkbox"
              checked={room.handsFree}
              onChange={(e) => room.setHandsFree(e.target.checked)}
            />
            Tự mở micro khi đến lượt tôi
          </label>
          <label>
            <input type="checkbox" checked={showText} onChange={(e) => setShowText(e.target.checked)} />
            Hiện lời của AI
          </label>
        </div>
        {session.objectives.length > 0 && (
          <details>
            <summary>Mục tiêu và từ vựng</summary>
            <ul lang="en">
              {session.objectives.map((objective) => <li key={objective}>{objective}</li>)}
            </ul>
            <p lang="en">{session.vocabulary.join(' · ')}</p>
          </details>
        )}
        <button type="button" className="end" onClick={end} disabled={busy}>
          Kết thúc và xem báo cáo
        </button>
      </aside>

      <section className="talk" aria-label="Nội dung hội thoại">
        <ol className="messages">
          {messages.map((message) => (
            <MessageItem
              key={message.id}
              message={message}
              showText={showText || message.role === 'LEARNER'}
              busy={busy}
              onReplay={() => room.replay(message)}
              onAnswerVideo={(accepted) =>
                message.videoProposal && room.answerVideo(message.videoProposal.id, accepted)
              }
            />
          ))}
          {partial && (
            <li className="message learner pending">
              <p lang="en">{partial}</p>
            </li>
          )}
        </ol>
        {room.notices.map((notice) => <p key={notice} role="status" className="banner">{notice}</p>)}
        {room.error && (
          <ErrorNotice message={room.error} onRetry={room.failedTurn ? room.retry : undefined} />
        )}
        {watching && (
          <button type="button" className="primary" onClick={room.finishVideo} disabled={busy}>
            Tôi đã xem xong
          </button>
        )}
        <div ref={bottom} className="talk-end" />

        <form className="composer" onSubmit={submit}>
          {attachment && (
            <p className="attached">
              <img src={attachment.url} alt="Ảnh bạn vừa chọn" />
              Ảnh sẽ được gửi cùng câu nói tiếp theo.
              <button type="button" className="link" onClick={room.removeAttachment}>Bỏ ảnh</button>
            </p>
          )}
          <label className="upload">
            Thêm ảnh
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              disabled={busy}
              onChange={(e) => {
                const file = e.target.files?.[0]
                e.target.value = ''
                if (file) void room.attach(file)
              }}
            />
          </label>
          <input name="text" aria-label="Gõ tiếng Anh" placeholder="Hoặc gõ tiếng Anh" maxLength={2000} disabled={busy} autoComplete="off" />
          <button disabled={busy}>Gửi</button>
        </form>
      </section>
    </main>
  )
}

function MessageItem(props: {
  message: Message
  showText: boolean
  busy: boolean
  onReplay: () => void
  onAnswerVideo: (accepted: boolean) => void
}) {
  const { message, showText, busy, onReplay, onAnswerVideo } = props
  const learner = message.role === 'LEARNER'
  return (
    <li className={`message ${learner ? 'learner' : 'assistant'}`}>
      {message.attachmentId && (
        <img className="uploaded" src={api.attachmentUrl(message.attachmentId)} alt="Ảnh bạn đã gửi" />
      )}
      {showText ? <p lang="en">{message.text}</p> : <p className="note">(Lời của AI đang ẩn)</p>}
      {!learner && (
        <button type="button" className="link" onClick={onReplay} disabled={busy}>Nghe lại</button>
      )}
      {message.media.length > 0 && (
        <div className="gallery">
          {message.media.map((item) => <Media key={item.id} item={item} />)}
        </div>
      )}
      {message.videoProposal?.status === 'PENDING' && (
        <div className="row">
          <button type="button" className="primary" disabled={busy} onClick={() => onAnswerVideo(true)}>
            Xem video
          </button>
          <button type="button" disabled={busy} onClick={() => onAnswerVideo(false)}>Không, cảm ơn</button>
        </div>
      )}
      {message.feedback.map((item) => <FeedbackCard key={item.id} item={item} />)}
      {message.weakWords.length > 0 && (
        <p className="note">
          Từ có thể chưa rõ: <span lang="en">{message.weakWords.join(', ')}</span>
        </p>
      )}
    </li>
  )
}

import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ErrorNotice } from '../components/ErrorNotice'
import { ReadingPractice } from '../components/ReadingPractice'
import { categories } from '../data/labels'
import { api, type ReviewItem } from '../services/api'
import { getErrorMessage } from '../services/apiClient'
import { useLoad } from '../services/useLoad'

export function ReviewPage() {
  const { data, error, reload } = useLoad(api.reviews)
  const [early, setEarly] = useState(false)
  if (error) return <ErrorNotice message={error} onRetry={reload} />
  if (!data) return <p role="status">Đang tải…</p>

  if (data.total === 0) {
    return (
      <>
        <h1>Ôn tập</h1>
        <p>Chưa có mục nào. Sau mỗi buổi nói, lỗi và từ mới sẽ tự vào đây.</p>
        <Link className="button primary" to="/">Bắt đầu một buổi nói</Link>
      </>
    )
  }
  const current = data.due[0] ?? (early ? data.upcoming[0] : undefined)
  return (
    <>
      <h1>Ôn tập</h1>
      <p>
        {data.due.length > 0
          ? `Hôm nay có ${data.due.length} mục cần ôn.`
          : 'Bạn đã ôn hết các mục đến hạn.'}
      </p>
      {current ? (
        <Card key={current.id + current.dueAt} item={current} onDone={reload} />
      ) : (
        <button type="button" className="primary" onClick={() => setEarly(true)}>Ôn sớm mục tiếp theo</button>
      )}
      {data.upcoming.length > 0 && (
        <section>
          <h2>Sắp tới</h2>
          <ul className="plain schedule">
            {data.upcoming.slice(0, 15).map((item) => (
              <li key={item.id}>
                <span className="tag">{categories[item.kind]}</span> <span>{item.prompt}</span>
                <time dateTime={item.dueAt}>{new Date(item.dueAt).toLocaleDateString('vi-VN')}</time>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  )
}

const questions: Record<ReviewItem['kind'], string> = {
  GRAMMAR: 'Câu này sai ở đâu? Hãy nói lại cho đúng.',
  VOCABULARY: 'Từ tiếng Anh là gì? Hãy nói thành tiếng.',
  EXPRESSION: 'Nói cách nào tự nhiên hơn?',
  PRONUNCIATION: 'Hãy nghe mẫu rồi đọc từ này.',
}

function Card({ item, onDone }: { item: ReviewItem; onDone: () => void }) {
  const pronunciation = item.kind === 'PRONUNCIATION'
  const [shown, setShown] = useState(pronunciation)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function answer(remembered: boolean) {
    setBusy(true)
    try {
      await api.answerReview(item.id, remembered)
      onDone()
    } catch (reason) {
      setError(getErrorMessage(reason))
      setBusy(false)
    }
  }

  return (
    <article className="card flashcard">
      <span className="tag">{categories[item.kind]}</span>
      <p className="note">{questions[item.kind]}</p>
      <p className="prompt">{item.prompt}</p>
      {shown ? (
        <>
          {!pronunciation && <p className="answer" lang="en">{item.answer}</p>}
          <p className="note">{item.note}</p>
          <ReadingPractice text={item.answer} />
          <div className="row">
            <button type="button" className="primary" disabled={busy} onClick={() => answer(true)}>
              {pronunciation ? 'Đã đọc tốt' : 'Tôi nhớ'}
            </button>
            <button type="button" disabled={busy} onClick={() => answer(false)}>
              {pronunciation ? 'Cần luyện thêm' : 'Tôi quên'}
            </button>
          </div>
        </>
      ) : (
        <button type="button" className="primary" onClick={() => setShown(true)}>Xem đáp án</button>
      )}
      {error && <p role="alert" className="error">{error}</p>}
    </article>
  )
}

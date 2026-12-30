import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ErrorNotice } from '../components/ErrorNotice'
import { TrendChart } from '../components/TrendChart'
import { categories } from '../data/labels'
import { api } from '../services/api'
import { getErrorMessage } from '../services/apiClient'
import { useLoad } from '../services/useLoad'

const formatDate = (value: string) => new Date(value).toLocaleDateString('vi-VN')

export function ProgressPage() {
  const { data, error, reload } = useLoad(api.progress)
  if (error) return <ErrorNotice message={error} onRetry={reload} />
  if (!data) return <p role="status">Đang tải…</p>
  const stats = [
    ['Buổi đã xong', data.sessionCount],
    ['Phút luyện nói', Math.round(data.totalMinutes)],
    ['Từ đã nói', data.totalWords.toLocaleString('vi-VN')],
    ['Mục cần ôn hôm nay', data.dueReviews],
  ]
  return (
    <>
      <h1>Tiến bộ của bạn</h1>
      <dl className="tiles">
        {stats.map(([label, value]) => (
          <div key={label}><dt>{label}</dt><dd>{value}</dd></div>
        ))}
      </dl>
      <div className="charts">
        <TrendChart
          title="Điểm phát âm qua các lần đọc"
          unit="điểm"
          max={100}
          points={data.pronunciation.map((p) => ({ label: formatDate(p.createdAt), value: p.overall }))}
          empty="Cần ít nhất hai lần đọc và chấm ở trang Phát âm."
        />
        <TrendChart
          title="Lỗi được ghi nhận trên 100 từ, theo buổi"
          unit="lỗi"
          points={data.sessions.flatMap((s) =>
            s.errorsPer100Words === null ? [] : [{ label: `${s.title}, ${formatDate(s.startedAt)}`, value: s.errorsPer100Words }],
          )}
          empty="Cần ít nhất hai buổi nói đã kết thúc."
        />
      </div>
      <p className="note">
        Các con số này mô tả hoạt động trong ứng dụng. Chủ đề khó hơn có thể làm số lỗi tăng, nên đây chưa
        phải bằng chứng trình độ tăng hay giảm.
      </p>
      {data.mistakes.length > 0 && (
        <section>
          <h2>Loại lỗi đã ghi nhận</h2>
          <ul className="plain">
            {data.mistakes.map(({ category, count }) => (
              <li key={category}>{categories[category]}: <strong>{count}</strong></li>
            ))}
          </ul>
        </section>
      )}
      <Sessions />
    </>
  )
}

function Sessions() {
  const { data, setData, error, reload } = useLoad(api.sessions)
  const [failure, setFailure] = useState('')
  if (error) return <ErrorNotice message={error} onRetry={reload} />

  async function remove(id: string, title: string) {
    if (!confirm(`Xóa vĩnh viễn buổi “${title}” cùng toàn bộ nội dung?`)) return
    setFailure('')
    try {
      await api.deleteSession(id)
      setData((sessions) => sessions?.filter((session) => session.id !== id))
    } catch (reason) {
      setFailure(getErrorMessage(reason))
    }
  }

  return (
    <section>
      <h2>Các buổi nói</h2>
      {failure && <ErrorNotice message={failure} />}
      {data?.length === 0 && <p>Chưa có buổi nào.</p>}
      <ul className="plain schedule">
        {data?.map(({ id, title, status, startedAt }) => (
          <li key={id}>
            <Link to={status === 'ACTIVE' ? `/sessions/${id}` : `/sessions/${id}/report`}>{title}</Link>
            {status === 'ACTIVE' && <span className="tag">Đang dở</span>}
            <time dateTime={startedAt}>{formatDate(startedAt)}</time>
            <button type="button" className="link" onClick={() => remove(id, title)}>Xóa</button>
          </li>
        ))}
      </ul>
    </section>
  )
}

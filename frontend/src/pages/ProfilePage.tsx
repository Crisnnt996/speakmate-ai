import { useState, type FormEvent } from 'react'
import { levels } from '../data/labels'
import { api, type Level } from '../services/api'
import { getErrorMessage } from '../services/apiClient'
import { speak, voices } from '../services/speechClient'
import { useUser } from '../services/userContext'

export function ProfilePage() {
  const { user, setUser } = useUser()
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  async function run(action: () => Promise<unknown>, done = '') {
    setMessage('')
    setError('')
    try {
      await action()
      setMessage(done)
    } catch (reason) {
      setError(getErrorMessage(reason))
    }
  }

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const field = (name: string) => String(form.get(name))
    void run(async () => {
      setUser(
        await api.updateProfile({
          name: field('name'),
          level: field('level') as Level,
          goals: field('goals'),
          voice: field('voice'),
          speechRate: Number(field('speechRate')),
        }),
      )
    }, 'Đã lưu.')
  }

  function tryVoice(form: HTMLFormElement | null) {
    if (!form) return
    const data = new FormData(form)
    void run(() =>
      speak('Hello! How was your day?', {
        voice: String(data.get('voice')),
        rate: Number(data.get('speechRate')),
      }),
    )
  }

  function remove(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const password = String(new FormData(event.currentTarget).get('password'))
    if (!confirm('Xóa vĩnh viễn tài khoản và toàn bộ dữ liệu học tập? Không thể khôi phục.')) return
    void run(async () => {
      await api.deleteAccount(password)
      setUser(null)
    })
  }

  return (
    <>
      <h1>Hồ sơ</h1>
      <p className="note">{user.email}</p>
      <form className="card" onSubmit={save}>
        <label>Tên<input name="name" defaultValue={user.name} required maxLength={60} /></label>
        <label>
          Trình độ
          <select name="level" defaultValue={user.level}>
            {levels.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
          </select>
        </label>
        <label>
          Mục tiêu và sở thích
          <textarea name="goals" defaultValue={user.goals} maxLength={300} rows={2} placeholder="Ví dụ: tự tin phỏng vấn, thích du lịch và nấu ăn" />
        </label>
        <label>
          Giọng của AI
          <select name="voice" defaultValue={user.voice}>
            {voices.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
          </select>
        </label>
        <label>
          Tốc độ nói
          <select name="speechRate" defaultValue={user.speechRate}>
            <option value={0.7}>Rất chậm</option>
            <option value={0.85}>Chậm</option>
            <option value={1}>Bình thường</option>
            <option value={1.15}>Nhanh</option>
          </select>
        </label>
        <div className="row">
          <button className="primary">Lưu</button>
          <button type="button" onClick={(e) => tryVoice(e.currentTarget.form)}>Nghe thử giọng</button>
        </div>
      </form>
      {message && <p role="status" className="banner">{message}</p>}
      {error && <p role="alert" className="error">{error}</p>}

      <section>
        <h2>Dữ liệu của bạn</h2>
        <p>
          SpeakMate lưu lời thoại dạng chữ, lỗi, điểm phát âm và tệp bạn tải lên. Bản ghi âm không được lưu.
          Khi bạn nói, âm thanh được gửi tới Microsoft Azure để nhận dạng và chấm phát âm. Lời thoại và tệp bạn
          gửi được chuyển tới Google Gemini để tạo câu trả lời. Đừng đưa thông tin nhạy cảm vào hội thoại.
        </p>
        <button type="button" onClick={() => run(async () => { await api.logout(); setUser(null) })}>
          Đăng xuất
        </button>
        <details>
          <summary>Xóa tài khoản</summary>
          <form onSubmit={remove}>
            <label>
              Nhập mật khẩu để xác nhận
              <input name="password" type="password" required autoComplete="current-password" />
            </label>
            <button className="danger">Xóa tài khoản và mọi dữ liệu</button>
          </form>
        </details>
      </section>
    </>
  )
}

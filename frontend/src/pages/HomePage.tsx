import { useState, type FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { ErrorNotice } from '../components/ErrorNotice'
import { feedbackModes, levels, personas } from '../data/labels'
import { api, type FeedbackMode, type Level, type Persona, type StartInput, type User } from '../services/api'
import { getErrorMessage } from '../services/apiClient'
import { useLoad } from '../services/useLoad'
import { useUser } from '../services/userContext'

type ModeInput = StartInput extends infer T ? (T extends unknown ? Omit<T, 'level' | 'feedbackMode'> : never) : never

export function HomePage() {
  const { user, setUser } = useUser()
  const navigate = useNavigate()
  const topics = useLoad(api.topics)
  const [starting, setStarting] = useState('')
  const [error, setError] = useState('')

  async function start(label: string, prepare: () => ModeInput | Promise<ModeInput>) {
    setStarting(label)
    setError('')
    try {
      const { level, feedbackMode } = user
      const session = await api.startSession({ ...(await prepare()), level, feedbackMode } as StartInput)
      navigate(`/sessions/${session.id}`, { state: { greet: true } })
    } catch (reason) {
      setError(getErrorMessage(reason))
      setStarting('')
    }
  }

  // Lựa chọn được nhớ cho các buổi sau.
  function saveSetting(changes: Partial<User>) {
    const before = user
    setUser({ ...user, ...changes })
    api.updateProfile(changes).catch((reason) => {
      setUser(before)
      setError(getErrorMessage(reason))
    })
  }

  function startCustom(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const file = form.get('file')
    void start('custom', async () => ({
      mode: 'CUSTOM',
      request: String(form.get('request')),
      ...(file instanceof File && file.size > 0 && { attachmentId: (await api.upload(file)).id }),
    }))
  }

  const busy = starting !== ''
  return (
    <>
      <h1>Chào {user.name}, hôm nay mình nói về gì?</h1>

      <section className="settings" aria-label="Cài đặt buổi nói">
        <label>
          Trình độ
          <select value={user.level} onChange={(e) => saveSetting({ level: e.target.value as Level })}>
            {levels.map(({ id, label }) => (
              <option key={id} value={id}>{label}</option>
            ))}
          </select>
        </label>
        <label>
          Cách sửa lỗi
          <select
            value={user.feedbackMode}
            onChange={(e) => saveSetting({ feedbackMode: e.target.value as FeedbackMode })}
          >
            {feedbackModes.map(({ id, label }) => (
              <option key={id} value={id}>{label}</option>
            ))}
          </select>
        </label>
        <p className="note">{feedbackModes.find(({ id }) => id === user.feedbackMode)?.hint}</p>
      </section>

      {error && <ErrorNotice message={error} />}
      {busy && <p role="status" className="banner">Đang chuẩn bị buổi nói cho bạn…</p>}

      <section>
        <h2>Trò chuyện tự do</h2>
        <p>Không cần chuẩn bị. Bạn muốn nói với ai?</p>
        <div className="row">
          {(Object.keys(personas) as Persona[]).map((persona) => (
            <button
              key={persona}
              type="button"
              className="primary"
              disabled={busy}
              onClick={() => start(persona, () => ({ mode: 'FREE', persona }))}
            >
              {personas[persona]}
            </button>
          ))}
        </div>
      </section>

      <section>
        <h2>Theo chủ đề</h2>
        {topics.error && <ErrorNotice message={topics.error} onRetry={topics.reload} />}
        <ul className="topics">
          {topics.data?.map((topic) => (
            <li key={topic.id}>
              <button
                type="button"
                className="topic"
                disabled={busy}
                onClick={() => start(topic.id, () => ({ mode: 'GUIDED', topicId: topic.id }))}
              >
                <strong>{topic.titleVi}</strong>
                <span lang="en">{topic.title}</span>
                <span className="note">Bạn nói với: {topic.aiRoleVi.toLowerCase()}</span>
                <span className="note" lang="en">{topic.vocabulary.slice(0, 3).join(', ')}…</span>
              </button>
            </li>
          ))}
        </ul>
      </section>

      <section>
        <h2>Tình huống của riêng bạn</h2>
        <form className="card" onSubmit={startCustom}>
          <label>
            Mô tả điều bạn muốn luyện, bằng tiếng Việt hoặc tiếng Anh
            <textarea
              name="request"
              required
              minLength={10}
              maxLength={3000}
              rows={3}
              placeholder="Ví dụ: Tuần tới tôi phỏng vấn vị trí Data Analyst, nhà tuyển dụng sẽ hỏi về đồ án của tôi."
            />
          </label>
          <label>
            Tài liệu kèm theo (không bắt buộc): PDF, TXT hoặc ảnh, tối đa 8 MB
            <input name="file" type="file" accept=".pdf,.txt,image/jpeg,image/png,image/webp" />
          </label>
          <button className="primary" disabled={busy}>
            {starting === 'custom' ? 'Đang thiết kế buổi luyện…' : 'Tạo buổi luyện'}
          </button>
        </form>
      </section>
    </>
  )
}

import { useState, type FormEvent } from 'react'
import { api } from '../services/api'
import { getErrorMessage } from '../services/apiClient'

export function AuthPage({ onDone }: { onDone: () => void }) {
  const [registering, setRegistering] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const field = (name: string) => String(form.get(name) ?? '')
    const account = { email: field('email'), password: field('password') }
    setBusy(true)
    setError('')
    try {
      await (registering ? api.register({ ...account, name: field('name') }) : api.login(account))
      onDone()
    } catch (reason) {
      setError(getErrorMessage(reason))
      setBusy(false)
    }
  }

  return (
    <main className="auth">
      <section>
        <p className="brand">
          SpeakMate <b>AI</b>
        </p>
        <h1>Nói tiếng Anh mỗi ngày với một người bạn kiên nhẫn</h1>
        <p>Trò chuyện bằng giọng nói, được sửa lỗi theo cách bạn chọn và ôn lại đúng chỗ mình yếu.</p>
      </section>
      <form className="card" onSubmit={submit}>
        <h2>{registering ? 'Tạo tài khoản' : 'Đăng nhập'}</h2>
        {registering && (
          <label>
            Tên của bạn
            <input name="name" required maxLength={60} autoComplete="given-name" />
          </label>
        )}
        <label>
          Email
          <input name="email" type="email" required autoComplete="email" />
        </label>
        <label>
          Mật khẩu
          <input
            name="password"
            type="password"
            required
            minLength={registering ? 8 : undefined}
            autoComplete={registering ? 'new-password' : 'current-password'}
          />
        </label>
        {registering && <p className="note">Ít nhất 8 ký tự.</p>}
        {error && <p role="alert" className="error">{error}</p>}
        <button className="primary" disabled={busy}>
          {busy ? 'Đang xử lý…' : registering ? 'Tạo tài khoản' : 'Đăng nhập'}
        </button>
        <button
          type="button"
          className="link"
          onClick={() => {
            setRegistering(!registering)
            setError('')
          }}
        >
          {registering ? 'Tôi đã có tài khoản' : 'Tạo tài khoản mới'}
        </button>
      </form>
    </main>
  )
}

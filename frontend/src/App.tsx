import { useEffect, useState } from 'react'
import { ChatPoc } from './pages/ChatPoc/ChatPoc'
import { SpeechPoc } from './pages/SpeechPoc/SpeechPoc'
import { checkHealth } from './services/apiClient'
import './App.css'

type Status = 'checking' | 'connected' | 'failed'

const statusText: Record<Status, string> = {
  checking: 'Đang kiểm tra…',
  connected: 'Đã kết nối',
  failed: 'Không kết nối được',
}

// Trang tạm của G01: kiểm tra kết nối backend thử giọng nói và trò chuyện.
function App() {
  const [status, setStatus] = useState<Status>('checking')
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    checkHealth(controller.signal)
      .then(() => setStatus('connected'))
      .catch(() => {
        // Bỏ qua lỗi do chính ta hủy yêu cầu khi rời trang.
        if (!controller.signal.aborted) setStatus('failed')
      })
    return () => controller.abort()
  }, [attempt])

  function retry() {
    setStatus('checking')
    setAttempt((n) => n + 1)
  }

  return (
    <main className="status-page">
      <h1>SpeakMate AI</h1>
      <p role="status" className={`status status-${status}`}>
        Backend: {statusText[status]}
      </p>
      {status === 'failed' && (
        <>
          <p>Hãy chạy backend, rồi thử lại.</p>
          <button type="button" onClick={retry}>
            Thử lại
          </button>
        </>
      )}
      {status === 'connected' && (
        <>
          <ChatPoc />
          <SpeechPoc />
        </>
      )}
    </main>
  )
}

export default App

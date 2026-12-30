import { useState, type FormEvent } from 'react'
import { getErrorMessage } from '../../services/apiClient'
import { sendMessages, type ChatMessage, type Feedback } from '../../services/conversationClient'
import { recognizeOnce, speak } from '../../services/speechClient'

type Turn = ChatMessage & { feedback?: Feedback[] }

// Trang thử nghiệm của G01: nói → Gemini trả lời → đọc thành tiếng. G04 sẽ thay bằng phòng hội thoại.
export function ChatPoc() {
  const [turns, setTurns] = useState<Turn[]>([])
  const [draft, setDraft] = useState('')
  const [busy, setBusy] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  async function run(getText: () => Promise<string>) {
    setError(null)
    try {
      const text = (await getText()).trim()
      if (!text) return
      // Giữ câu vừa nói trong ô nhập, để gửi lại được nếu Gemini lỗi.
      setDraft(text)
      setBusy('AI đang trả lời…')
      const learnerTurn: Turn = { role: 'learner', text }
      const reply = await sendMessages([...turns, learnerTurn])
      setTurns([
        ...turns,
        { ...learnerTurn, feedback: reply.feedback },
        { role: 'assistant', text: reply.assistantText },
      ])
      setDraft('')
      setBusy('AI đang nói…')
      await speak(reply.assistantText)
    } catch (e) {
      setError(getErrorMessage(e))
    } finally {
      setBusy(null)
    }
  }

  function talk() {
    setBusy('Đang nghe, hãy nói tiếng Anh…')
    void run(recognizeOnce)
  }

  function submit(event: FormEvent) {
    event.preventDefault()
    void run(async () => draft)
  }

  return (
    <section className="chat-poc">
      <h2>Trò chuyện với AI</h2>
      <p>Bấm nút rồi nói tiếng Anh, ví dụ: “Hello, yesterday I go to the market.”</p>

      <ol className="turns" aria-live="polite">
        {turns.map((turn, index) => (
          <li key={index} className={`turn turn-${turn.role}`}>
            <span className="turn-name">{turn.role === 'learner' ? 'Bạn' : 'AI'}</span>
            <span lang="en">{turn.text}</span>
            {turn.feedback?.map((item, i) => (
              <span key={i} className="feedback">
                <span lang="en">
                  <del>{item.original}</del> → <strong>{item.corrected}</strong>
                </span>
                <br />
                {item.explanationVi}
              </span>
            ))}
          </li>
        ))}
      </ol>

      <p role="status">{busy}</p>
      {error && (
        <p role="alert" className="status-failed">
          {error}
        </p>
      )}

      <button type="button" disabled={busy !== null} onClick={talk}>
        🎤 Bấm để nói
      </button>
      <form className="actions" onSubmit={submit}>
        <input
          lang="en"
          aria-label="Hoặc gõ tiếng Anh"
          placeholder="Hoặc gõ tiếng Anh ở đây"
          maxLength={2000}
          value={draft}
          disabled={busy !== null}
          onChange={(e) => setDraft(e.target.value)}
        />
        <button type="submit" disabled={busy !== null || !draft.trim()}>
          Gửi
        </button>
      </form>
    </section>
  )
}

import { useCallback, useEffect, useRef, useState } from 'react'
import type { AvatarState } from '../components/Avatar'
import { api, type Message, type Session, type Turn } from '../services/api'
import { getErrorMessage } from '../services/apiClient'
import { listenTurn, speak } from '../services/speechClient'
import { useUser } from '../services/userContext'

const FINISHED_VIDEO = 'I have finished watching the video.'

/** Vòng hội thoại: AI nói, người học nói, AI suy nghĩ, rồi lặp lại. */
export function useRoom(session: Session, greet: boolean) {
  const { user } = useUser()
  const [messages, setMessages] = useState(session.messages)
  const [phase, setPhase] = useState<AvatarState>('idle')
  const [viseme, setViseme] = useState(0)
  const [partial, setPartial] = useState('')
  const [failedTurn, setFailedTurn] = useState<Turn>()
  const [notices, setNotices] = useState<string[]>([])
  const [error, setError] = useState('')
  const [handsFree, setHandsFree] = useState(true)
  const [attachment, setAttachment] = useState<{ id: string; url: string }>()

  const handsFreeRef = useRef(handsFree)
  const attachmentRef = useRef(attachment)
  // Mỗi việc mới (nói, nghe) dừng việc đang chạy, nên không bao giờ có hai luồng chồng nhau.
  const speaking = useRef<AbortController>(null)
  const listening = useRef<AbortController>(null)
  const left = useRef(false)
  useEffect(() => {
    handsFreeRef.current = handsFree
    attachmentRef.current = attachment
  }, [handsFree, attachment])

  // Chỉ gọi micro khi không có việc khác; các hàm dưới gọi lẫn nhau nên giữ trong ref.
  const actions = useRef({ say, listen, send })
  useEffect(() => {
    actions.current = { say, listen, send }
  })

  async function say(message: Message, thenListen: boolean) {
    speaking.current?.abort()
    const controller = new AbortController()
    speaking.current = controller
    try {
      await speak(message.text, {
        voice: user.voice,
        rate: user.speechRate,
        signal: controller.signal,
        onStart: () => setPhase('speaking'),
        onViseme: setViseme,
      })
    } catch (reason) {
      if (!left.current) setError(getErrorMessage(reason))
      setPhase('idle')
      return
    }
    if (controller.signal.aborted || left.current) return
    setPhase('idle')
    // Khi có video thì chờ người học xem, không mở micro.
    const hasVideo = message.media.some(({ kind }) => kind === 'VIDEO')
    if (thenListen && handsFreeRef.current && !hasVideo) void actions.current.listen()
  }

  function stopSpeaking() {
    speaking.current?.abort()
    setPhase('idle')
  }

  async function listen() {
    if (listening.current) return
    stopSpeaking()
    setError('')
    setPartial('')
    const controller = new AbortController()
    listening.current = controller
    let heard: Awaited<ReturnType<typeof listenTurn>> = null
    try {
      heard = await listenTurn({
        finish: controller.signal,
        onReady: () => setPhase('listening'),
        onPartial: setPartial,
      })
      if (!heard && !left.current) setNotices(['Chưa nghe thấy bạn nói. Bấm “Nói” khi sẵn sàng.'])
    } catch (reason) {
      if (!left.current) setError(getErrorMessage(reason))
    } finally {
      listening.current = null
    }
    if (left.current) return
    setPhase('idle')
    if (heard) await actions.current.send(newTurn(heard.text, heard.weakWords))
  }

  function newTurn(text: string, weakWords: string[] = []): Turn {
    const attachmentId = attachmentRef.current?.id
    return { clientTurnId: crypto.randomUUID(), text, weakWords, ...(attachmentId && { attachmentId }) }
  }

  async function send(turn: Turn) {
    stopSpeaking()
    setPartial(turn.text)
    setError('')
    setNotices([])
    setFailedTurn(undefined)
    setPhase('thinking')
    try {
      const result = await api.sendTurn(session.id, turn)
      if (left.current) return
      const closed = (message: Message) =>
        result.closedProposals.find(({ id }) => id === message.videoProposal?.id) ?? message.videoProposal
      setMessages((current) => [
        ...current.map((message) => ({ ...message, videoProposal: closed(message) })),
        ...result.messages,
      ])
      setNotices(result.notices)
      setPartial('')
      setAttachment(undefined)
      const reply = result.messages.at(-1)
      if (reply) await actions.current.say(reply, true)
    } catch (reason) {
      if (left.current) return
      setError(getErrorMessage(reason))
      setFailedTurn(turn)
      setPhase('idle')
    }
  }

  async function answerVideo(proposalId: string, accepted: boolean) {
    stopSpeaking()
    setError('')
    setPhase('thinking')
    try {
      const updated = await api.answerVideo(session.id, proposalId, accepted)
      setMessages(updated.messages)
      setNotices(accepted ? ['Xem xong, hãy bấm “Tôi đã xem xong” để trò chuyện về video.'] : [])
    } catch (reason) {
      setError(getErrorMessage(reason))
    }
    setPhase('idle')
  }

  async function attach(file: File) {
    setError('')
    try {
      const { id } = await api.upload(file)
      setAttachment({ id, url: api.attachmentUrl(id) })
    } catch (reason) {
      setError(getErrorMessage(reason))
    }
  }

  const leave = useCallback(() => {
    left.current = true
    speaking.current?.abort()
    listening.current?.abort()
  }, [])

  useEffect(() => {
    left.current = false
    const first = session.messages.at(-1)
    // Chờ một nhịp để StrictMode không khởi động hai lần khi phát triển.
    const timer = setTimeout(() => {
      if (greet && first) void actions.current.say(first, true)
    })
    return () => {
      clearTimeout(timer)
      leave()
    }
  }, [session, greet, leave])

  return {
    messages,
    phase,
    viseme,
    partial,
    failedTurn,
    notices,
    error,
    handsFree,
    attachment,
    setHandsFree,
    listen,
    finishTurn: () => listening.current?.abort(),
    stopSpeaking,
    replay: (message: Message) => say(message, false),
    sendText: (text: string) => send(newTurn(text)),
    retry: () => failedTurn && send(failedTurn),
    finishVideo: () => send(newTurn(FINISHED_VIDEO)),
    answerVideo,
    attach,
    removeAttachment: () => setAttachment(undefined),
    leave,
  }
}

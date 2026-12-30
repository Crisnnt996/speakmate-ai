import * as sdk from 'microsoft-cognitiveservices-speech-sdk'
import { api } from './api'
import { findWeakWords, parseAssessment, type Assessment } from './assessment'

export const voices = [
  { id: 'en-US-JennyNeural', label: 'Jenny, giọng Mỹ (nữ)' },
  { id: 'en-US-GuyNeural', label: 'Guy, giọng Mỹ (nam)' },
  { id: 'en-GB-SoniaNeural', label: 'Sonia, giọng Anh (nữ)' },
  { id: 'en-GB-RyanNeural', label: 'Ryan, giọng Anh (nam)' },
  { id: 'en-AU-NatashaNeural', label: 'Natasha, giọng Úc (nữ)' },
]

const TOKEN_LIFETIME_MS = 9 * 60_000 // Token Azure sống 10 phút, lấy mới sớm hơn 1 phút.
const END_OF_TURN_MS = 1_200
const NO_SPEECH_MS = 12_000
const MAX_TURN_MS = 90_000

let token: { value: Awaited<ReturnType<typeof api.speechToken>>; expiresAt: number } | undefined

async function createSpeechConfig(): Promise<sdk.SpeechConfig> {
  if (!token || token.expiresAt < Date.now()) {
    token = { value: await api.speechToken(), expiresAt: Date.now() + TOKEN_LIFETIME_MS }
  }
  const config = sdk.SpeechConfig.fromAuthorizationToken(token.value.token, token.value.region)
  config.speechRecognitionLanguage = 'en-US'
  return config
}

/* ---------- Giọng đọc ---------- */

interface Speech {
  audio: Blob
  visemes: { id: number; time: number }[]
}

export interface SpeakOptions {
  voice: string
  rate?: number
  signal?: AbortSignal
  onStart?: () => void
  /** Khẩu hình 0 đến 21 của Azure, gọi đúng lúc âm tương ứng phát ra. */
  onViseme?: (id: number) => void
}

// Giữ lại câu đã đọc để nghe lại ngay mà không tốn thêm hạn mức Azure.
const speechCache = new Map<string, Speech>()
const CACHE_SIZE = 40

/** Đọc văn bản thành tiếng; hoàn tất khi phát xong hoặc khi bị dừng qua `signal`. */
export async function speak(text: string, options: SpeakOptions): Promise<void> {
  const ssml = buildSsml(text, options.voice, options.rate ?? 1)
  let speech = speechCache.get(ssml)
  if (!speech) {
    speech = await synthesize(ssml)
    if (speechCache.size >= CACHE_SIZE) speechCache.delete(speechCache.keys().next().value!)
    speechCache.set(ssml, speech)
  }
  if (!options.signal?.aborted) await play(speech, options)
}

export function buildSsml(text: string, voice: string, rate: number): string {
  const safe = text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  return `<speak version="1.0" xmlns="http://www.w3.org/2001/10/synthesis" xml:lang="${voice.slice(0, 5)}"><voice name="${voice}"><prosody rate="${rate}">${safe}</prosody></voice></speak>`
}

async function synthesize(ssml: string): Promise<Speech> {
  const config = await createSpeechConfig()
  config.speechSynthesisOutputFormat = sdk.SpeechSynthesisOutputFormat.Audio24Khz48KBitRateMonoMp3
  // audioConfig = null: SDK chỉ trả dữ liệu, ta tự phát để khớp khẩu hình và dừng được ngay.
  const synthesizer = new sdk.SpeechSynthesizer(config, null)
  const visemes: Speech['visemes'] = []
  synthesizer.visemeReceived = (_, event) => {
    visemes.push({ id: event.visemeId, time: event.audioOffset / 10_000_000 })
  }
  try {
    const result = await new Promise<sdk.SpeechSynthesisResult>((resolve, reject) =>
      synthesizer.speakSsmlAsync(ssml, resolve, (e) => reject(new Error(e))),
    )
    if (result.reason !== sdk.ResultReason.SynthesizingAudioCompleted) {
      throw new Error(describeAzureError(result.errorDetails))
    }
    return { audio: new Blob([result.audioData], { type: 'audio/mpeg' }), visemes }
  } finally {
    synthesizer.close()
  }
}

async function play({ audio: data, visemes }: Speech, options: SpeakOptions): Promise<void> {
  const url = URL.createObjectURL(data)
  const audio = new Audio(url)
  let frame = 0
  let shown = -1
  const animate = () => {
    const next = visemes.findLastIndex(({ time }) => time <= audio.currentTime)
    if (next !== shown) {
      shown = next
      options.onViseme?.(visemes[next]?.id ?? 0)
    }
    frame = requestAnimationFrame(animate)
  }
  try {
    await new Promise<void>((resolve, reject) => {
      audio.onended = () => resolve()
      audio.onerror = () => reject(new Error('Không phát được âm thanh.'))
      options.signal?.addEventListener('abort', () => resolve(), { once: true })
      audio.play().then(
        () => {
          options.onStart?.()
          if (options.onViseme) animate()
        },
        // Trình duyệt chỉ cho phát tiếng sau khi người dùng đã bấm vào trang.
        () => reject(new Error('Trình duyệt chưa cho phát tiếng. Hãy bấm nút Nghe lại.')),
      )
    })
  } finally {
    cancelAnimationFrame(frame)
    audio.pause()
    URL.revokeObjectURL(url)
    options.onViseme?.(0)
  }
}

/* ---------- Nghe người học trong hội thoại ---------- */

export interface Utterance {
  text: string
  weakWords: string[]
}

/**
 * Nghe một lượt nói, có thể gồm nhiều câu; tự kết thúc khi người học ngừng nói.
 * Trả null khi không nghe thấy gì. Hủy `finish` để kết thúc sớm và vẫn lấy phần đã nói.
 */
export async function listenTurn(options: {
  finish: AbortSignal
  onReady: () => void
  onPartial: (text: string) => void
}): Promise<Utterance | null> {
  const { stream, recognizer } = await openRecognizer((config) => {
    config.setProperty(sdk.PropertyId.Speech_SegmentationSilenceTimeoutMs, '800')
  })
  // Chấm phát âm trên chính lời nói tự do: không có câu mẫu.
  assessmentConfig('').applyTo(recognizer)

  const finished: string[] = []
  const weakWords = new Set<string>()
  let partial = ''
  let timer: number | undefined
  try {
    await new Promise<void>((resolve, reject) => {
      const stop = () => {
        clearTimeout(timer)
        recognizer.stopContinuousRecognitionAsync(resolve, (e) => reject(new Error(e)))
      }
      const stopAfter = (ms: number) => {
        clearTimeout(timer)
        timer = setTimeout(stop, ms)
      }
      recognizer.recognizing = (_, { result }) => {
        partial = result.text
        clearTimeout(timer)
        options.onPartial([...finished, partial].join(' '))
      }
      recognizer.recognized = (_, { result }) => {
        partial = ''
        if (!result.text) return
        finished.push(result.text)
        for (const word of findWeakWords(readAssessment(result).words)) weakWords.add(word)
        options.onPartial(finished.join(' '))
        stopAfter(END_OF_TURN_MS)
      }
      recognizer.canceled = (_, event) => {
        if (event.reason === sdk.CancellationReason.Error) {
          reject(new Error(describeAzureError(event.errorDetails)))
        }
      }
      options.finish.addEventListener('abort', stop, { once: true })
      setTimeout(stop, MAX_TURN_MS)
      recognizer.startContinuousRecognitionAsync(
        () => {
          options.onReady()
          stopAfter(NO_SPEECH_MS)
          if (options.finish.aborted) stop()
        },
        (e) => reject(new Error(describeAzureError(e))),
      )
    })
  } finally {
    clearTimeout(timer)
    recognizer.close()
    stopStream(stream)
  }
  const text = [...finished, partial].join(' ').trim()
  return text ? { text, weakWords: [...weakWords] } : null
}

/* ---------- Bài luyện phát âm ---------- */

/** Nghe người học đọc câu mẫu; điểm do Azure chấm từ âm thanh, không suy từ văn bản. */
export async function assessReading(
  referenceText: string,
  onReady: () => void,
): Promise<{ assessment: Assessment; recording: Blob }> {
  const { stream, recognizer } = await openRecognizer((config) => {
    config.setProperty(sdk.PropertyId.SpeechServiceConnection_EndSilenceTimeoutMs, '1200')
  })
  assessmentConfig(referenceText).applyTo(recognizer)

  // Bản ghi chỉ nằm trong trình duyệt để người học nghe lại, không gửi về máy chủ SpeakMate.
  const recorder = new MediaRecorder(stream)
  const chunks: Blob[] = []
  recorder.ondataavailable = ({ data }) => chunks.push(data)
  const recorded = new Promise<void>((resolve) => (recorder.onstop = () => resolve()))
  try {
    recorder.start()
    onReady()
    const result = await new Promise<sdk.SpeechRecognitionResult>((resolve, reject) =>
      recognizer.recognizeOnceAsync(resolve, (e) => reject(new Error(describeAzureError(e)))),
    )
    if (result.reason === sdk.ResultReason.Canceled) {
      throw new Error(describeAzureError(result.errorDetails))
    }
    if (result.reason !== sdk.ResultReason.RecognizedSpeech || !result.text) {
      throw new Error('Chưa nghe rõ. Hãy nói to hơn, gần micro hơn rồi thử lại.')
    }
    recorder.stop()
    await recorded
    return {
      assessment: readAssessment(result),
      recording: new Blob(chunks, { type: recorder.mimeType }),
    }
  } finally {
    if (recorder.state !== 'inactive') recorder.stop()
    recognizer.close()
    stopStream(stream)
  }
}

/* ---------- Dùng chung ---------- */

function assessmentConfig(referenceText: string): sdk.PronunciationAssessmentConfig {
  const config = sdk.PronunciationAssessmentConfig.fromJSON(
    JSON.stringify({
      referenceText,
      gradingSystem: 'HundredMark',
      granularity: 'Phoneme',
      phonemeAlphabet: 'IPA',
      nBestPhonemeCount: 3,
      enableMiscue: referenceText !== '',
    }),
  )
  config.enableProsodyAssessment = true
  return config
}

function readAssessment(result: sdk.SpeechRecognitionResult): Assessment {
  return parseAssessment(
    result.properties.getProperty(sdk.PropertyId.SpeechServiceResponse_JsonResult),
  )
}

async function openRecognizer(configure: (config: sdk.SpeechConfig) => void) {
  const [config, stream] = await Promise.all([createSpeechConfig(), openMicrophone()])
  configure(config)
  const recognizer = new sdk.SpeechRecognizer(config, sdk.AudioConfig.fromStreamInput(stream))
  return { stream, recognizer }
}

function stopStream(stream: MediaStream): void {
  for (const track of stream.getTracks()) track.stop()
}

async function openMicrophone(): Promise<MediaStream> {
  if (!navigator.mediaDevices) {
    throw new Error('Trình duyệt chỉ cho dùng micro trên localhost hoặc địa chỉ HTTPS.')
  }
  try {
    return await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
    })
  } catch (cause) {
    const name = cause instanceof DOMException ? cause.name : ''
    const message =
      {
        NotAllowedError:
          'Trình duyệt đang chặn micro. Bấm biểu tượng cạnh thanh địa chỉ để cho phép.',
        NotFoundError: 'Không tìm thấy micro. Hãy cắm micro hoặc tai nghe rồi thử lại.',
      }[name] ?? 'Không mở được micro. Hãy tắt ứng dụng khác đang dùng micro.'
    throw new Error(message, { cause })
  }
}

function describeAzureError(details = ''): string {
  if (/429|quota|too many|concurrent/i.test(details)) {
    return 'Azure Speech đang bận hoặc hết hạn mức miễn phí. Hãy đợi một phút rồi thử lại.'
  }
  if (/401|403|authenti/i.test(details)) {
    token = undefined // Lần sau lấy token mới.
    return 'Phiên giọng nói đã hết hạn. Hãy thử lại.'
  }
  console.error('Azure Speech:', details)
  return 'Dịch vụ giọng nói gặp lỗi. Hãy kiểm tra mạng rồi thử lại.'
}

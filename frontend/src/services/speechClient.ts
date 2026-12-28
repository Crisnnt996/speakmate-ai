import * as sdk from 'microsoft-cognitiveservices-speech-sdk'
import { apiClient } from './apiClient'

const LOCALE = 'en-US'
const VOICE = 'en-US-JennyNeural'

export interface PronunciationScores {
  heard: string
  // null nghĩa là Azure không trả điểm này; không được tự điền số thay thế.
  overall: number | null
  accuracy: number | null
  fluency: number | null
  completeness: number | null
}

async function createSpeechConfig(): Promise<sdk.SpeechConfig> {
  const { data } = await apiClient.post<{ token: string; region: string }>('/v1/speech/token')
  const config = sdk.SpeechConfig.fromAuthorizationToken(data.token, data.region)
  config.speechRecognitionLanguage = LOCALE
  config.speechSynthesisVoiceName = VOICE
  return config
}

/** Đọc văn bản thành tiếng; hoàn tất khi âm thanh đã phát xong. */
export async function speak(text: string): Promise<void> {
  // audioConfig = null: SDK chỉ trả dữ liệu, ta tự phát để biết chính xác lúc kết thúc.
  const synthesizer = new sdk.SpeechSynthesizer(await createSpeechConfig(), null)
  try {
    const result = await new Promise<sdk.SpeechSynthesisResult>((resolve, reject) =>
      synthesizer.speakTextAsync(text, resolve, (e) => reject(new Error(e))),
    )
    if (result.reason !== sdk.ResultReason.SynthesizingAudioCompleted) {
      throw new Error(`Không tạo được giọng đọc. ${result.errorDetails ?? ''}`)
    }
    await playAudio(result.audioData)
  } finally {
    synthesizer.close()
  }
}

async function playAudio(data: ArrayBuffer): Promise<void> {
  const url = URL.createObjectURL(new Blob([data], { type: 'audio/wav' }))
  try {
    const audio = new Audio(url)
    await new Promise<void>((resolve, reject) => {
      audio.onended = () => resolve()
      audio.onerror = () => reject(new Error('Không phát được âm thanh.'))
      audio.play().catch(reject)
    })
  } finally {
    URL.revokeObjectURL(url)
  }
}

/** Nghe một câu từ micro và trả về văn bản. */
export async function recognizeOnce(): Promise<string> {
  return (await listen()).text
}

/** Nghe người học đọc câu mẫu; điểm do Azure chấm từ âm thanh, không suy từ văn bản. */
export async function assessPronunciation(referenceText: string): Promise<PronunciationScores> {
  const result = await listen(
    new sdk.PronunciationAssessmentConfig(
      referenceText,
      sdk.PronunciationAssessmentGradingSystem.HundredMark,
      sdk.PronunciationAssessmentGranularity.Phoneme,
      true,
    ),
  )
  const json = result.properties.getProperty(sdk.PropertyId.SpeechServiceResponse_JsonResult)
  const scores = JSON.parse(json || '{}')?.NBest?.[0]?.PronunciationAssessment ?? {}
  const read = (name: string) => (typeof scores[name] === 'number' ? (scores[name] as number) : null)
  return {
    heard: result.text,
    overall: read('PronScore'),
    accuracy: read('AccuracyScore'),
    fluency: read('FluencyScore'),
    completeness: read('CompletenessScore'),
  }
}

async function listen(
  assessment?: sdk.PronunciationAssessmentConfig,
): Promise<sdk.SpeechRecognitionResult> {
  await ensureMicrophone()
  const config = await createSpeechConfig()
  const recognizer = new sdk.SpeechRecognizer(config, sdk.AudioConfig.fromDefaultMicrophoneInput())
  try {
    assessment?.applyTo(recognizer)
    const result = await new Promise<sdk.SpeechRecognitionResult>((resolve, reject) =>
      recognizer.recognizeOnceAsync(resolve, (e) => reject(new Error(e))),
    )
    if (result.reason === sdk.ResultReason.NoMatch || (!result.text && !result.errorDetails)) {
      throw new Error('Chưa nghe rõ. Hãy nói to hơn, gần micro hơn rồi thử lại.')
    }
    if (result.reason !== sdk.ResultReason.RecognizedSpeech) {
      throw new Error(`Azure không nhận dạng được. ${result.errorDetails ?? ''}`)
    }
    return result
  } finally {
    recognizer.close()
  }
}

// Xin quyền trước để báo lỗi micro rõ ràng, thay vì nhận lỗi chung chung từ SDK.
async function ensureMicrophone(): Promise<void> {
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
    stream.getTracks().forEach((track) => track.stop())
  } catch (error) {
    const name = error instanceof DOMException ? error.name : ''
    if (name === 'NotAllowedError') {
      throw new Error('Trình duyệt đang chặn micro. Bấm biểu tượng cạnh thanh địa chỉ để cho phép.', {
        cause: error,
      })
    }
    if (name === 'NotFoundError') {
      throw new Error('Không tìm thấy micro. Hãy cắm micro hoặc tai nghe rồi thử lại.', {
        cause: error,
      })
    }
    throw new Error('Không mở được micro. Hãy tắt ứng dụng khác đang dùng micro.', { cause: error })
  }
}

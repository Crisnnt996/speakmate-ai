import { describe, expect, it, vi } from 'vitest'
import { findWeakWords, parseAssessment } from '../src/services/assessment'
import { rhythmGroups, soundLessons } from '../src/data/sounds'

vi.mock('microsoft-cognitiveservices-speech-sdk', () => ({}))
const { buildSsml } = await import('../src/services/speechClient')

describe('parseAssessment', () => {
  const json = JSON.stringify({
    NBest: [
      {
        PronunciationAssessment: { PronScore: 71.5, AccuracyScore: 70, FluencyScore: 90 },
        Words: [
          {
            Word: 'think',
            PronunciationAssessment: { AccuracyScore: 40, ErrorType: 'Mispronunciation' },
            Phonemes: [
              { Phoneme: 'θ', PronunciationAssessment: { AccuracyScore: 10, NBestPhonemes: [{ Phoneme: 's' }] } },
              { Phoneme: 'ɪ', PronunciationAssessment: { AccuracyScore: 95, NBestPhonemes: [{ Phoneme: 'ɪ' }] } },
            ],
          },
          { Word: 'um', PronunciationAssessment: { AccuracyScore: 5, ErrorType: 'Insertion' } },
          { Word: 'so', PronunciationAssessment: { AccuracyScore: 0, ErrorType: 'Omission' } },
        ],
      },
    ],
  })

  it('giữ điểm trống là null, không tự điền số', () => {
    expect(parseAssessment(json)).toMatchObject({ overall: 71.5, prosody: null })
    expect(parseAssessment('')).toEqual({
      overall: null,
      accuracy: null,
      fluency: null,
      prosody: null,
      words: [],
    })
  })

  it('cho biết âm nghe được khi khác âm cần đọc, và bỏ qua từ đọc thừa', () => {
    const { words } = parseAssessment(json)
    expect(words[0].phonemes.map((p) => p.heardAs)).toEqual(['s', null])
    expect(findWeakWords(words)).toEqual(['think', 'so'])
  })
})

it('buildSsml thoát ký tự đặc biệt và chọn đúng giọng', () => {
  const ssml = buildSsml('Tom & <b>', 'en-GB-RyanNeural', 0.8)
  expect(ssml).toContain('Tom &amp; &lt;b&gt;')
  expect(ssml).toContain('xml:lang="en-GB"')
  expect(ssml).toContain('rate="0.8"')
})

it('bài nhấn giọng hiển thị đúng câu sẽ đọc', () => {
  const plain = (value: string) => value.toLowerCase().replace(/-/g, '')
  for (const { display, text } of rhythmGroups.flatMap((group) => group.items)) {
    expect(plain(display)).toBe(plain(text))
  }
  for (const { sounds, pairs } of soundLessons) {
    for (const pair of pairs) {
      pair.forEach((word, i) => expect(word.ipa).toContain(sounds[i].symbol))
    }
  }
})

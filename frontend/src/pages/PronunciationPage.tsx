import { useState, type FormEvent } from 'react'
import { MouthDiagram } from '../components/MouthDiagram'
import { ReadingPractice } from '../components/ReadingPractice'
import { rhythmGroups, soundLessons, type SoundLesson, type Word } from '../data/sounds'
import { getErrorMessage } from '../services/apiClient'
import { speak, voices } from '../services/speechClient'
import { useUser } from '../services/userContext'

const tabs = ['Cặp âm dễ nhầm', 'Trọng âm và ngữ điệu', 'Câu của bạn'] as const

export function PronunciationPage() {
  const [tab, setTab] = useState<(typeof tabs)[number]>(tabs[0])
  return (
    <>
      <h1>Luyện phát âm</h1>
      <div className="tabs" role="group" aria-label="Loại bài luyện">
        {tabs.map((name) => (
          <button key={name} type="button" aria-pressed={tab === name} onClick={() => setTab(name)}>
            {name}
          </button>
        ))}
      </div>
      {tab === tabs[0] && <Sounds />}
      {tab === tabs[1] && <Rhythm />}
      {tab === tabs[2] && <OwnSentence />}
    </>
  )
}

function Sounds() {
  const [lesson, setLesson] = useState(soundLessons[0])
  return (
    <>
      <label className="picker">
        Bài luyện
        <select
          value={lesson.id}
          onChange={(e) => setLesson(soundLessons.find(({ id }) => id === e.target.value) ?? lesson)}
        >
          {soundLessons.map(({ id, title }) => <option key={id} value={id}>{title}</option>)}
        </select>
      </label>
      <Lesson key={lesson.id} lesson={lesson} />
    </>
  )
}

function Lesson({ lesson }: { lesson: SoundLesson }) {
  const [selected, setSelected] = useState(lesson.pairs[0][0])
  return (
    <>
      <p className="lead">{lesson.why}</p>
      <div className="sounds">
        {lesson.sounds.map((sound) => (
          <article key={sound.symbol} className="card">
            <h2 lang="en">/{sound.symbol}/</h2>
            <MouthDiagram sound={sound} />
            <dl className="tips">
              <dt>Lưỡi</dt><dd>{sound.tips.tongue}</dd>
              <dt>Môi</dt><dd>{sound.tips.lips}</dd>
              <dt>Hơi</dt><dd>{sound.tips.air}</dd>
            </dl>
          </article>
        ))}
      </div>
      <ListeningQuiz lesson={lesson} />
      <section>
        <h2>Đọc từng từ</h2>
        <div className="pairs">
          {lesson.pairs.flat().map((word) => (
            <button
              key={word.text}
              type="button"
              className="pair"
              aria-pressed={word === selected}
              onClick={() => setSelected(word)}
            >
              <strong lang="en">{word.text}</strong>
              <span>{word.ipa}</span>
              <span className="note">{word.meaning}</span>
            </button>
          ))}
        </div>
        <p className="prompt" lang="en">{selected.text} <small>{selected.ipa}</small></p>
        <ReadingPractice key={selected.text} text={selected.text} />
      </section>
      <section>
        <h2>Đọc trong câu</h2>
        <p className="prompt" lang="en">{lesson.sentence}</p>
        <ReadingPractice text={lesson.sentence} />
      </section>
    </>
  )
}

function randomOf<T>(items: readonly T[]): T {
  return items[Math.floor(Math.random() * items.length)]
}

/** Nghe phân biệt với nhiều giọng khác nhau, có đáp án ngay sau mỗi lần chọn. */
function ListeningQuiz({ lesson }: { lesson: SoundLesson }) {
  const [question, setQuestion] = useState<{ pair: [Word, Word]; target: Word; voice: string }>()
  const [answer, setAnswer] = useState<Word>()
  const [score, setScore] = useState({ correct: 0, total: 0 })
  const [playing, setPlaying] = useState(false)
  const [error, setError] = useState('')

  async function play(current: NonNullable<typeof question>) {
    setPlaying(true)
    setError('')
    await speak(current.target.text, { voice: current.voice }).catch((reason) =>
      setError(getErrorMessage(reason)),
    )
    setPlaying(false)
  }
  function next() {
    const pair = randomOf(lesson.pairs)
    const current = { pair, target: randomOf(pair), voice: randomOf(voices).id }
    setQuestion(current)
    setAnswer(undefined)
    void play(current)
  }
  function choose(word: Word) {
    setAnswer(word)
    setScore({ correct: score.correct + Number(word === question?.target), total: score.total + 1 })
  }

  return (
    <section>
      <h2>Nghe và chọn</h2>
      <p>Mỗi lần nghe là một giọng khác nhau, để tai quen với âm chứ không quen với một người nói.</p>
      {question && (
        <div className="options">
          {question.pair.map((word) => (
            <button
              key={word.text}
              type="button"
              lang="en"
              disabled={answer !== undefined}
              className={answer && word === question.target ? 'correct' : ''}
              onClick={() => choose(word)}
            >
              {word.text} {word.ipa}
            </button>
          ))}
        </div>
      )}
      {answer && question && (
        <p role="status">
          {answer === question.target ? 'Đúng rồi!' : `Chưa đúng, đó là “${question.target.text}”.`}{' '}
          Đúng {score.correct} trên {score.total} câu.
        </p>
      )}
      <div className="row">
        {question && (
          <button type="button" disabled={playing} onClick={() => play(question)}>Nghe lại</button>
        )}
        {(!question || answer) && (
          <button type="button" className="primary" disabled={playing} onClick={next}>
            {question ? 'Câu tiếp theo' : 'Bắt đầu'}
          </button>
        )}
      </div>
      {error && <p role="alert" className="error">{error}</p>}
    </section>
  )
}

function Rhythm() {
  return rhythmGroups.map((group) => (
    <section key={group.title}>
      <h2>{group.title}</h2>
      <p>{group.hint}</p>
      <div className="cards">
        {group.items.map((item) => (
          <article key={item.text} className="card">
            <p className="prompt" lang="en">
              {item.display.split(/([A-Z]{2,})/).map((part, i) =>
                i % 2 ? <strong key={i}>{part.toLowerCase()}</strong> : part,
              )}
              {item.tune && (
                <svg viewBox="0 0 40 20" className="tune" role="img" aria-label={item.tune === 'rise' ? 'lên giọng' : 'xuống giọng'}>
                  <path d={item.tune === 'rise' ? 'M3 16q18 0 30-11m-7 0h7v7' : 'M3 4q18 0 30 11m-7 0h7v-7'} />
                </svg>
              )}
            </p>
            <p className="note">{item.note}</p>
            <ReadingPractice text={item.text} />
          </article>
        ))}
      </div>
    </section>
  ))
}

function OwnSentence() {
  const { user } = useUser()
  const [text, setText] = useState('')
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setText(String(new FormData(event.currentTarget).get('text')).trim())
  }
  return (
    <>
      <form className="card" onSubmit={submit}>
        <label>
          Câu tiếng Anh bạn muốn luyện
          <input name="text" required maxLength={300} placeholder="I'm interested in this position." />
        </label>
        <button className="primary">Luyện câu này</button>
      </form>
      {text && (
        <section>
          <p className="prompt" lang="en">{text}</p>
          <ReadingPractice key={text} text={text} />
        </section>
      )}
      <p className="note">Giọng mẫu: {voices.find(({ id }) => id === user.voice)?.label}. Đổi giọng ở trang Hồ sơ.</p>
    </>
  )
}

import { categories } from '../data/labels'
import type { Feedback } from '../services/api'

export function FeedbackCard({ item }: { item: Feedback }) {
  return (
    <div className="feedback">
      <span className="tag">{categories[item.category]}</span>
      <p lang="en">
        <del>{item.original}</del> <span aria-hidden="true">→</span> <ins>{item.corrected}</ins>
      </p>
      <p>
        Tự nhiên hơn: <q lang="en">{item.natural}</q>
      </p>
      <p className="note">{item.explanation}</p>
    </div>
  )
}

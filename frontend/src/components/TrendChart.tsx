import { useState } from 'react'

interface Props {
  title: string
  unit: string
  points: { label: string; value: number }[]
  max?: number
  empty: string
}

const W = 440
const H = 180
const PAD = { left: 34, right: 40, top: 16, bottom: 14 }

/** Biểu đồ đường một chuỗi, có bảng số liệu đi kèm cho người không dùng được hình. */
export function TrendChart({ title, unit, points, max, empty }: Props) {
  const [active, setActive] = useState<number>()
  if (points.length < 2) {
    return <section className="card chart"><h2>{title}</h2><p className="note">{empty}</p></section>
  }

  const top = max ?? niceCeiling(Math.max(...points.map((p) => p.value)))
  const x = (i: number) => PAD.left + (i * (W - PAD.left - PAD.right)) / (points.length - 1)
  const y = (value: number) => H - PAD.bottom - (value / top) * (H - PAD.top - PAD.bottom)
  const last = points.length - 1
  const format = (value: number) => value.toLocaleString('vi-VN', { maximumFractionDigits: 1 })
  const shown = active ?? last
  return (
    <section className="card chart">
      <h2>{title}</h2>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${title}. Lần gần nhất: ${format(points[last].value)} ${unit}.`} onPointerLeave={() => setActive(undefined)}>
        {[0, top / 2, top].map((tick) => (
          <g key={tick}>
            <line className="grid" x1={PAD.left} x2={W - PAD.right} y1={y(tick)} y2={y(tick)} />
            <text x={PAD.left - 8} y={y(tick) + 4} textAnchor="end">{format(tick)}</text>
          </g>
        ))}
        <polyline className="line" points={points.map((p, i) => `${x(i)},${y(p.value)}`).join(' ')} />
        <circle className="dot" cx={x(shown)} cy={y(points[shown].value)} r="5" />
        <text className="value" x={x(last) + 10} y={y(points[last].value) + 4}>{format(points[last].value)}</text>
        {points.map((_, i) => (
          <rect key={i} x={x(i) - (W / points.length) / 2} y="0" width={W / points.length} height={H} fill="transparent" onPointerEnter={() => setActive(i)} />
        ))}
      </svg>
      <p className="note" aria-hidden="true">{points[shown].label}: {format(points[shown].value)} {unit}</p>
      <details>
        <summary>Xem bảng số liệu</summary>
        <table>
          <tbody>
            {points.map((point, i) => (
              <tr key={i}><td>{point.label}</td><td>{format(point.value)}</td></tr>
            ))}
          </tbody>
        </table>
      </details>
    </section>
  )
}

/** Làm tròn trục lên số chẵn để các vạch chia dễ đọc. */
function niceCeiling(value: number): number {
  return Math.max(2, Math.ceil(value / 10) * 10)
}

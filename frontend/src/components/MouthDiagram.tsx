import type { Lips, Sound, Tongue } from '../data/sounds'

// Mặt cắt nghiêng, mặt quay sang trái. Mỗi hình lưỡi đi từ gốc lưỡi, qua thân lưỡi tới đầu lưỡi rồi về đáy miệng.
const tongues: Record<Tongue, string> = {
  high: 'M158 168C164 128 146 92 112 88 92 87 80 98 78 114 84 128 100 138 112 168Z',
  nearHigh: 'M158 168C164 134 146 102 114 97 94 96 80 104 78 117 84 130 100 140 112 168Z',
  mid: 'M158 168C163 138 144 112 114 107 94 106 80 111 77 121 84 133 100 142 112 168Z',
  low: 'M158 168C160 146 142 128 114 124 94 122 80 122 76 127 84 138 100 146 112 168Z',
  betweenTeeth: 'M158 168C162 140 142 116 112 113 88 111 66 107 50 109 47 112 50 116 66 118 86 124 100 142 112 168Z',
  ridge: 'M158 168C162 142 144 118 116 113 98 110 90 100 82 89 77 87 74 91 76 98 82 116 98 140 112 168Z',
  groove: 'M158 168C162 140 144 114 116 107 98 103 88 100 78 97 74 98 74 102 78 108 88 122 100 142 112 168Z',
  postalveolar: 'M158 168C164 134 146 102 118 92 104 88 96 90 90 96 82 104 82 110 88 116 94 126 102 144 112 168Z',
  curled: 'M158 168C164 136 148 110 124 108 108 108 102 104 98 95 94 90 88 92 88 99 86 118 100 142 112 168Z',
  rest: 'M158 168C162 144 142 122 114 119 94 117 80 116 76 122 84 134 100 144 112 168Z',
}

const lipShapes: Record<Lips, { upper: string; lower: string }> = {
  neutral: { upper: 'M56 88q-14 2-12 12 6 5 14 1z', lower: 'M56 122q-14 0-12 9 4 8 16 6z' },
  spread: { upper: 'M58 90q-10 1-9 9 5 4 11 1z', lower: 'M58 118q-10 0-9 8 4 7 14 5z' },
  open: { upper: 'M56 84q-13 2-11 11 6 5 14 1z', lower: 'M58 134q-13 0-11 9 4 8 15 6z' },
  rounded: { upper: 'M56 88q-24 0-22 12 10 7 24 1z', lower: 'M56 120q-24 0-22 11 8 9 26 6z' },
  closed: { upper: 'M56 92q-14 2-12 14 6 3 14 1z', lower: 'M56 108q-14 0-12 11 4 8 16 6z' },
}

/** Hình minh họa đơn giản vị trí lưỡi, môi và đường hơi; không phải ảnh giải phẫu chính xác. */
export function MouthDiagram({ sound }: { sound: Sound }) {
  const lips = lipShapes[sound.lips]
  const jaw = sound.lips === 'open' ? 12 : 0
  return (
    <svg viewBox="0 0 232 200" className="mouth" role="img" aria-label={`Vị trí miệng khi đọc âm ${sound.symbol}: ${sound.tips.tongue} ${sound.tips.lips} ${sound.tips.air}`}>
      <path
        className="mouth-head"
        d={`M96 8C70 12 62 30 60 46 54 58 40 66 36 74 38 82 50 80 56 86L58 ${138 + jaw}C50 ${146 + jaw} 54 ${166 + jaw} 74 ${170 + jaw} 92 ${174 + jaw} 108 176 116 198L216 198C204 160 212 110 202 66 190 22 140 2 96 8Z`}
      />
      <path className="mouth-cavity" d={`M58 90C70 92 74 84 82 80 98 72 132 72 150 88 160 98 168 112 170 134L170 198 150 198C152 176 140 168 112 168L74 ${140 + jaw}C66 ${134 + jaw} 60 126 58 ${116 + jaw}Z`} />
      <path className="mouth-air" d={sound.stop ? 'M160 190C160 150 162 116 146 100 132 90 112 88 98 90' : 'M160 190C160 150 162 112 146 96 128 84 96 84 72 103L26 107'} />
      <path className="mouth-tongue" d={tongues[sound.tongue]} />
      <path className="mouth-teeth" d="M60 88h8l-2 17q-3 3-5 0z" />
      <path className="mouth-teeth" d={`M61 ${134 + jaw}h8l-3-15q-3-3-5 0z`} />
      <path className="mouth-lips" d={lips.upper} />
      <path className="mouth-lips" d={lips.lower} />
      {sound.voiced ? (
        <path className="mouth-voice" d="M176 160q6-5 12 0t12 0M176 169q6-5 12 0t12 0M176 178q6-5 12 0t12 0" />
      ) : (
        <path className="mouth-voice-off" d="M178 169h20" />
      )}
      <text x="176" y="194">{sound.voiced ? 'rung' : 'không rung'}</text>
    </svg>
  )
}

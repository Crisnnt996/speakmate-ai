import type { Persona } from '../services/api'

export type AvatarState = 'idle' | 'listening' | 'thinking' | 'speaking'

interface Mouth {
  width: number
  height: number
  part?: 'teeth' | 'tongue'
}

// Khẩu hình cho 22 mã viseme của Azure, theo thứ tự 0 đến 21.
const mouths: Mouth[] = [
  { width: 15, height: 0 }, // im lặng
  { width: 15, height: 8 }, // æ, ə, ʌ
  { width: 17, height: 12 }, // ɑ
  { width: 12, height: 11 }, // ɔ
  { width: 15, height: 7 }, // ɛ, ʊ
  { width: 11, height: 7 }, // ɝ
  { width: 18, height: 5, part: 'teeth' }, // i, ɪ, j
  { width: 7, height: 6 }, // u, w
  { width: 9, height: 9 }, // o
  { width: 15, height: 12 }, // aʊ
  { width: 12, height: 10 }, // ɔɪ
  { width: 16, height: 11 }, // aɪ
  { width: 13, height: 6 }, // h
  { width: 10, height: 6 }, // ɹ
  { width: 14, height: 8, part: 'tongue' }, // l
  { width: 15, height: 4, part: 'teeth' }, // s, z
  { width: 10, height: 6, part: 'teeth' }, // ʃ, tʃ, dʒ, ʒ
  { width: 14, height: 6, part: 'tongue' }, // ð
  { width: 14, height: 4, part: 'teeth' }, // f, v
  { width: 14, height: 6, part: 'tongue' }, // d, t, n, θ
  { width: 14, height: 7 }, // k, ɡ, ŋ
  { width: 14, height: 0 }, // p, b, m
]

const stateLabels: Record<AvatarState, string> = {
  idle: 'Đang chờ bạn',
  listening: 'Đang nghe bạn nói',
  thinking: 'Đang suy nghĩ',
  speaking: 'Đang nói',
}

const outfits: Record<Persona, { main: string; shirt: string }> = {
  PARTNER: { main: '#e07a4f', shirt: '#e07a4f' },
  TUTOR: { main: '#3f7d6e', shirt: '#fdf6e9' },
  INTERVIEWER: { main: '#2c3e57', shirt: '#ffffff' },
}

interface Props {
  persona: Persona
  voice: string
  state: AvatarState
  viseme: number
}

/** Nhân vật 2D: miệng khớp với âm đang phát, ánh mắt và viền đổi theo trạng thái. */
export function Avatar({ persona, voice, state, viseme }: Props) {
  const mouth = mouths[viseme] ?? mouths[0]
  const longHair = !/Guy|Ryan/.test(voice)
  const hair = longHair ? '#4a2f27' : '#2b2523'
  const outfit = outfits[persona]
  const look = state === 'thinking' ? { x: 2.5, y: -3 } : { x: 0, y: 0 }

  return (
    <figure className={`avatar avatar-${state}`}>
      <svg viewBox="0 0 200 200" role="img" aria-label={`Nhân vật AI: ${stateLabels[state]}`}>
        <defs>
          <clipPath id="avatar-frame">
            <circle cx="100" cy="100" r="96" />
          </clipPath>
          <clipPath id="avatar-mouth">
            <ellipse cx="100" cy="128" rx={mouth.width} ry={mouth.height} />
          </clipPath>
        </defs>
        <g clipPath="url(#avatar-frame)">
          <rect width="200" height="200" className="avatar-background" />
          <g className="avatar-body">
            {longHair && (
              <path d="M50 92 Q48 36 100 34 Q152 36 150 92 L156 160 Q100 178 44 160Z" fill={hair} />
            )}
            <path d="M84 134h32v32q-16 12-32 0z" fill="#dba27f" />
            <path d="M26 206q4-44 58-48l16 14 16-14q54 4 58 48z" fill={outfit.main} />
            {persona !== 'PARTNER' && (
              <path d="M84 158l16 14 16-14 6 6-22 36-22-36z" fill={outfit.shirt} />
            )}
            {persona === 'INTERVIEWER' && <path d="M96 174h8l4 30h-16z" fill="#a33d3d" />}
            <ellipse cx="59" cy="102" rx="7" ry="11" fill="#e8b28e" />
            <ellipse cx="141" cy="102" rx="7" ry="11" fill="#e8b28e" />
            <path d="M60 88q0-40 40-40t40 40v18q0 42-40 44-40-2-40-44z" fill="#f3c5a3" />
            {longHair ? (
              <path d="M56 96Q54 42 100 40 146 42 144 96 138 66 108 62 78 74 56 96Z" fill={hair} />
            ) : (
              <path d="M58 88Q50 38 102 36 152 38 142 88 138 68 124 64 90 70 68 64 60 72 58 88Z" fill={hair} />
            )}
            <g className="avatar-brows" stroke={hair} strokeWidth="3.4" strokeLinecap="round" fill="none">
              <path d="M73 85q9-6 17-2" />
              <path d="M110 83q8-4 17 2" />
            </g>
            <g className="avatar-eyes">
              <ellipse cx="82" cy="99" rx="7.5" ry="6.5" fill="#fff" />
              <ellipse cx="118" cy="99" rx="7.5" ry="6.5" fill="#fff" />
              <g className="avatar-pupils" style={{ transform: `translate(${look.x}px, ${look.y}px)` }}>
                <circle cx="82" cy="99" r="4.2" fill="#38261f" />
                <circle cx="118" cy="99" r="4.2" fill="#38261f" />
                <circle cx="83.5" cy="97.5" r="1.3" fill="#fff" />
                <circle cx="119.5" cy="97.5" r="1.3" fill="#fff" />
              </g>
            </g>
            {persona === 'TUTOR' && (
              <g stroke="#3a4a54" strokeWidth="2.4" fill="none">
                <circle cx="82" cy="99" r="13" />
                <circle cx="118" cy="99" r="13" />
                <path d="M95 97q5-3 10 0M69 96l-9-3M131 96l9-3" />
              </g>
            )}
            <path d="M99 104q-4 9 3 10" stroke="#cf9270" strokeWidth="2.4" fill="none" strokeLinecap="round" />
            {mouth.height === 0 ? (
              <path
                d={`M${100 - mouth.width} 126q${mouth.width} 9 ${mouth.width * 2} 0`}
                stroke="#a8463f" strokeWidth="3.4" fill="none" strokeLinecap="round"
              />
            ) : (
              <>
                <ellipse
                  cx="100" cy="128" rx={mouth.width} ry={mouth.height}
                  fill="#6d1f23" stroke="#b5524a" strokeWidth="2.6"
                />
                <g clipPath="url(#avatar-mouth)">
                  <rect
                    x="80" y={128 - mouth.height} width="40"
                    height={mouth.part === 'teeth' ? mouth.height * 1.3 : mouth.height * 0.45}
                    fill="#fff"
                  />
                  <ellipse
                    cx="100" cy={mouth.part === 'tongue' ? 130 : 128 + mouth.height}
                    rx="9" ry={mouth.height * 0.6} fill="#d9706c"
                  />
                </g>
              </>
            )}
          </g>
        </g>
        <circle cx="100" cy="100" r="96" className="avatar-ring" />
      </svg>
      <figcaption role="status">
        {stateLabels[state]}
        {state !== 'idle' && <span className="dots" aria-hidden="true"><i /><i /><i /></span>}
      </figcaption>
    </figure>
  )
}

export type Tongue = 'high' | 'nearHigh' | 'mid' | 'low' | 'betweenTeeth' | 'ridge' | 'groove' | 'postalveolar' | 'curled' | 'rest'
export type Lips = 'spread' | 'neutral' | 'open' | 'rounded' | 'closed'

export interface Sound {
  symbol: string
  tongue: Tongue
  lips: Lips
  voiced: boolean
  /** Hơi bị chặn rồi bật ra, thay vì đi ra liên tục. */
  stop?: boolean
  tips: { tongue: string; lips: string; air: string }
}

export interface Word {
  text: string
  ipa: string
  meaning: string
}

export interface SoundLesson {
  id: string
  title: string
  why: string
  sounds: [Sound, Sound]
  /** Mỗi cặp: từ có âm thứ nhất, từ có âm thứ hai. */
  pairs: [Word, Word][]
  sentence: string
}

const word = (text: string, ipa: string, meaning: string): Word => ({ text, ipa: `/${ipa}/`, meaning })
const AIR_VOWEL = 'Hơi đi ra tự do, dây thanh rung.'

const s: Sound = {
  symbol: 's', tongue: 'groove', lips: 'spread', voiced: false,
  tips: { tongue: 'Đầu lưỡi gần lợi trên nhưng không chạm, tạo khe hẹp.', lips: 'Hai hàm răng gần khép, môi hơi dẹt.', air: 'Hơi xì ra liên tục, cổ họng không rung.' },
}
const t: Sound = {
  symbol: 't', tongue: 'ridge', lips: 'neutral', voiced: false, stop: true,
  tips: { tongue: 'Đầu lưỡi chạm lợi trên, chặn hơi.', lips: 'Thả lỏng.', air: 'Cuối từ: chặn hơi gọn, cổ họng không rung. Nguyên âm đứng trước nghe ngắn.' },
}
const d: Sound = {
  symbol: 'd', tongue: 'ridge', lips: 'neutral', voiced: true, stop: true,
  tips: { tongue: 'Đầu lưỡi chạm lợi trên, chặn hơi.', lips: 'Thả lỏng.', air: 'Cổ họng rung. Ở cuối từ, nguyên âm đứng trước kéo dài hơn.' },
}

export const soundLessons: SoundLesson[] = [
  {
    id: 'ship-sheep',
    title: 'ship và sheep',
    why: 'Tiếng Việt không phân biệt hai âm này, nên “live” dễ bị nghe thành “leave”.',
    sounds: [
      { symbol: 'ɪ', tongue: 'nearHigh', lips: 'neutral', voiced: true, tips: { tongue: 'Lưỡi cao vừa, thả lỏng, thấp hơn âm /iː/ một chút.', lips: 'Thả lỏng, không cười.', air: 'Ngắn, dây thanh rung.' } },
      { symbol: 'iː', tongue: 'high', lips: 'spread', voiced: true, tips: { tongue: 'Thân lưỡi nâng cao, đưa ra trước, căng.', lips: 'Kéo sang hai bên như mỉm cười.', air: 'Giữ dài, dây thanh rung.' } },
    ],
    pairs: [
      [word('ship', 'ʃɪp', 'tàu thủy'), word('sheep', 'ʃiːp', 'con cừu')],
      [word('live', 'lɪv', 'sống'), word('leave', 'liːv', 'rời đi')],
      [word('sit', 'sɪt', 'ngồi'), word('seat', 'siːt', 'chỗ ngồi')],
    ],
    sentence: 'The sheep will leave the ship.',
  },
  {
    id: 'bed-bad',
    title: 'bed và bad',
    why: 'Âm /æ/ không có trong tiếng Việt và hay bị đọc thành “e”.',
    sounds: [
      { symbol: 'e', tongue: 'mid', lips: 'neutral', voiced: true, tips: { tongue: 'Lưỡi ở độ cao trung bình, đưa ra trước.', lips: 'Mở vừa.', air: AIR_VOWEL } },
      { symbol: 'æ', tongue: 'low', lips: 'open', voiced: true, tips: { tongue: 'Lưỡi hạ thấp, đầu lưỡi sau răng dưới.', lips: 'Hạ hàm, mở miệng rộng hơn âm /e/.', air: AIR_VOWEL } },
    ],
    pairs: [
      [word('bed', 'bed', 'cái giường'), word('bad', 'bæd', 'tệ')],
      [word('men', 'men', 'những người đàn ông'), word('man', 'mæn', 'một người đàn ông')],
      [word('pen', 'pen', 'cây bút'), word('pan', 'pæn', 'cái chảo')],
    ],
    sentence: 'The man has a bad bed.',
  },
  {
    id: 'think-sink',
    title: 'think và sink',
    why: 'Âm /θ/ hay bị thay bằng “th” của tiếng Việt, hoặc bằng /s/, /t/.',
    sounds: [
      { symbol: 'θ', tongue: 'betweenTeeth', lips: 'neutral', voiced: false, tips: { tongue: 'Đầu lưỡi đặt nhẹ giữa hai hàm răng.', lips: 'Thả lỏng, thấy được đầu lưỡi.', air: 'Thổi hơi liên tục qua khe lưỡi và răng, cổ họng không rung.' } },
      s,
    ],
    pairs: [
      [word('think', 'θɪŋk', 'suy nghĩ'), word('sink', 'sɪŋk', 'bồn rửa')],
      [word('thumb', 'θʌm', 'ngón tay cái'), word('some', 'sʌm', 'một vài')],
      [word('mouth', 'maʊθ', 'cái miệng'), word('mouse', 'maʊs', 'con chuột')],
    ],
    sentence: 'I think she said something nice.',
  },
  {
    id: 'they-day',
    title: 'they và day',
    why: 'Âm /ð/ có trong the, this, that nên xuất hiện gần như ở mọi câu.',
    sounds: [
      { symbol: 'ð', tongue: 'betweenTeeth', lips: 'neutral', voiced: true, tips: { tongue: 'Đầu lưỡi đặt nhẹ giữa hai hàm răng, giống /θ/.', lips: 'Thả lỏng.', air: 'Hơi đi ra liên tục, cổ họng rung.' } },
      { ...d, tips: { ...d.tips, air: 'Hơi bị chặn rồi bật ra, cổ họng rung.' } },
    ],
    pairs: [
      [word('they', 'ðeɪ', 'họ'), word('day', 'deɪ', 'ngày')],
      [word('then', 'ðen', 'sau đó'), word('den', 'den', 'hang thú')],
      [word('those', 'ðoʊz', 'những cái đó'), word('doze', 'doʊz', 'ngủ gật')],
    ],
    sentence: 'They stayed there all day.',
  },
  {
    id: 'she-sea',
    title: 'she và sea',
    why: 'Hai âm xì này khác nhau ở vị trí lưỡi và độ tròn môi.',
    sounds: [
      { symbol: 'ʃ', tongue: 'postalveolar', lips: 'rounded', voiced: false, tips: { tongue: 'Mặt lưỡi nâng lên sau lợi trên, lùi hơn âm /s/.', lips: 'Hơi tròn và đưa ra trước.', air: 'Hơi xì trầm và rộng, cổ họng không rung.' } },
      s,
    ],
    pairs: [
      [word('she', 'ʃiː', 'cô ấy'), word('sea', 'siː', 'biển')],
      [word('ship', 'ʃɪp', 'tàu thủy'), word('sip', 'sɪp', 'nhấp một ngụm')],
      [word('shoe', 'ʃuː', 'chiếc giày'), word('sue', 'suː', 'khởi kiện')],
    ],
    sentence: 'She sells shoes by the sea.',
  },
  {
    id: 'light-right',
    title: 'light và right',
    why: 'Âm /r/ tiếng Anh không rung lưỡi như “r” tiếng Việt.',
    sounds: [
      { symbol: 'l', tongue: 'ridge', lips: 'neutral', voiced: true, tips: { tongue: 'Đầu lưỡi chạm lợi trên và giữ nguyên.', lips: 'Thả lỏng.', air: 'Hơi đi ra hai bên lưỡi, cổ họng rung.' } },
      { symbol: 'r', tongue: 'curled', lips: 'rounded', voiced: true, tips: { tongue: 'Đầu lưỡi cong lên, không chạm vào đâu.', lips: 'Hơi tròn.', air: 'Hơi đi ra liên tục, cổ họng rung.' } },
    ],
    pairs: [
      [word('light', 'laɪt', 'ánh sáng'), word('right', 'raɪt', 'đúng, bên phải')],
      [word('long', 'lɔːŋ', 'dài'), word('wrong', 'rɔːŋ', 'sai')],
      [word('glass', 'ɡlæs', 'thủy tinh'), word('grass', 'ɡræs', 'cỏ')],
    ],
    sentence: 'Turn right at the long red light.',
  },
  {
    id: 'seat-seed',
    title: 'Âm cuối: seat và seed',
    why: 'Bỏ âm cuối là lỗi dễ gây hiểu nhầm. Độ dài nguyên âm giúp người nghe phân biệt.',
    sounds: [t, d],
    pairs: [
      [word('seat', 'siːt', 'chỗ ngồi'), word('seed', 'siːd', 'hạt giống')],
      [word('right', 'raɪt', 'đúng, bên phải'), word('ride', 'raɪd', 'đi xe')],
      [word('bet', 'bet', 'cá cược'), word('bed', 'bed', 'cái giường')],
    ],
    sentence: 'I had a good seat on the last ride.',
  },
  {
    id: 'price-prize',
    title: 'Âm cuối: price và prize',
    why: 'Âm cuối /z/ có trong rất nhiều từ số nhiều như bags, rooms, hay bị đọc thành /s/ hoặc bị bỏ.',
    sounds: [
      s,
      { ...s, symbol: 'z', voiced: true, tips: { ...s.tips, air: 'Giống /s/ nhưng cổ họng rung. Nguyên âm đứng trước dài hơn.' } },
    ],
    pairs: [
      [word('price', 'praɪs', 'giá tiền'), word('prize', 'praɪz', 'giải thưởng')],
      [word('ice', 'aɪs', 'nước đá'), word('eyes', 'aɪz', 'đôi mắt')],
      [word('place', 'pleɪs', 'nơi chốn'), word('plays', 'pleɪz', 'chơi')],
    ],
    sentence: 'His eyes were on the prize.',
  },
]

export interface RhythmExercise {
  /** Chữ in hoa là phần cần nhấn. */
  display: string
  text: string
  note: string
  tune?: 'rise' | 'fall'
}

export const rhythmGroups: { title: string; hint: string; items: RhythmExercise[] }[] = [
  {
    title: 'Trọng âm từ',
    hint: 'Âm tiết được nhấn nghe dài hơn, to hơn và cao hơn. Nhấn sai chỗ dễ làm người nghe nhận ra từ khác.',
    items: [
      { display: 'I bought a PRE-sent.', text: 'I bought a present.', note: 'Danh từ “món quà”: nhấn âm tiết đầu.' },
      { display: 'I will pre-SENT my project.', text: 'I will present my project.', note: 'Động từ “trình bày”: nhấn âm tiết sau.' },
      { display: 'PHO-to-graph, pho-TO-gra-phy', text: 'photograph, photography', note: 'Cùng gốc từ nhưng trọng âm di chuyển.' },
    ],
  },
  {
    title: 'Nhịp điệu câu',
    hint: 'Tiếng Anh nhấn từ mang nghĩa và đọc lướt các từ nhỏ như a, to, of. Tiếng Việt thì các tiếng khá đều nhau.',
    items: [
      { display: "I'd LIKE a CUP of TEA.", text: "I'd like a cup of tea.", note: '“a” và “of” đọc nhẹ, nhanh: /ə/, /əv/.' },
      { display: 'She WENT to the MAR-ket on SUN-day.', text: 'She went to the market on Sunday.', note: 'Giữ khoảng cách giữa các phần nhấn gần đều nhau.' },
    ],
  },
  {
    title: 'Ngữ điệu',
    hint: 'Giọng lên hay xuống ở cuối câu giúp người nghe biết bạn đang hỏi gì.',
    items: [
      { display: 'Are you READY?', text: 'Are you ready?', note: 'Câu hỏi có hoặc không: thường lên giọng ở cuối.', tune: 'rise' },
      { display: 'Where do you LIVE?', text: 'Where do you live?', note: 'Câu hỏi có từ để hỏi: thường xuống giọng ở cuối.', tune: 'fall' },
      { display: 'It was a GREAT TRIP.', text: 'It was a great trip.', note: 'Câu kể: xuống giọng ở cuối.', tune: 'fall' },
    ],
  },
]

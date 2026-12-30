/** Đưa về chữ thường, bỏ dấu câu để so sánh nội dung lời nói. */
export function normalizeSpeech(value: string): string {
  return value
    .toLowerCase()
    .replace(/[’']/g, "")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

/** Kiểm tra cụm từ có thật sự xuất hiện trong đoạn văn, tính theo từ trọn vẹn. */
export function containsPhrase(text: string, phrase: string): boolean {
  const needle = normalizeSpeech(phrase);
  return needle !== "" && ` ${normalizeSpeech(text)} `.includes(` ${needle} `);
}

// Khoảng cách ôn tăng dần. Nghiên cứu không cho thấy lịch nào là tối ưu, nên đây là lựa chọn thực dụng.
const INTERVAL_DAYS = [1, 3, 7, 14, 30];

export function nextReview(stage: number, remembered: boolean, now: Date) {
  const nextStage = remembered ? Math.min(stage + 1, INTERVAL_DAYS.length - 1) : 0;
  return { stage: nextStage, dueAt: addDays(now, INTERVAL_DAYS[nextStage] ?? 1) };
}

export function firstReview(now: Date): Date {
  return addDays(now, INTERVAL_DAYS[0] ?? 1);
}

function addDays(date: Date, days: number): Date {
  return new Date(date.getTime() + days * 86_400_000);
}

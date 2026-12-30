const MAX_GAP_SECONDS = 180;

/**
 * Thời gian luyện thật sự, tính từ các mốc trong phiên.
 * Khoảng trống dài (người học đóng máy rồi quay lại) chỉ được tính tối đa 3 phút.
 */
export function activeSeconds(times: Date[]): number {
  return times
    .slice(1)
    .reduce((total, time, i) => {
      const gap = (time.getTime() - (times[i]?.getTime() ?? 0)) / 1000;
      return total + Math.min(Math.max(gap, 0), MAX_GAP_SECONDS);
    }, 0);
}

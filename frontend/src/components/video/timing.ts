/** Câu đang phát = câu cuối cùng có start <= time (tìm nhị phân vì danh sách đã sắp theo thời gian) */
export function activeIndex(sentences: { start: number }[], time: number) {
  let lo = 0;
  let hi = sentences.length - 1;
  let ans = 0;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    // Cộng 0,05 giây để tua tới đúng start vẫn tính là câu đó (getCurrentTime có sai số nhỏ)
    if (sentences[mid].start <= time + 0.05) {
      ans = mid;
      lo = mid + 1;
    } else hi = mid - 1;
  }
  return ans;
}

/** 75.4 → "1:15", 3725 → "1:02:05" */
export function fmtTime(sec: number) {
  const s = Math.max(0, Math.floor(sec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const ss = String(s % 60).padStart(2, '0');
  return h ? `${h}:${String(m).padStart(2, '0')}:${ss}` : `${m}:${ss}`;
}

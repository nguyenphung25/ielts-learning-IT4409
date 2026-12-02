/** Phát âm: ưu tiên phát file audio từ điển, nếu không có thì dùng Web Speech API của trình duyệt. */
export function speak(text: string, audioUrl?: string, rate = 0.9) {
  if (audioUrl) {
    new Audio(audioUrl).play().catch(() => speakTts(text, rate));
    return;
  }
  speakTts(text, rate);
}

function speakTts(text: string, rate: number) {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  window.speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = 'en-US';
  u.rate = rate;
  window.speechSynthesis.speak(u);
}

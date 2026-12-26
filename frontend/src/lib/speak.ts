/** Phát âm: ưu tiên phát file audio từ điển (giọng thật), nếu không có thì dùng Web Speech API với giọng Anh tự nhiên nhất. */
let voicesCache: SpeechSynthesisVoice[] = [];
let currentAudio: HTMLAudioElement | null = null;

function loadVoices() {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return [];
  voicesCache = window.speechSynthesis.getVoices();
  return voicesCache;
}

if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
  loadVoices();
  window.speechSynthesis.onvoiceschanged = loadVoices;
}

function pickVoice(lang: string): SpeechSynthesisVoice | undefined {
  const voices = voicesCache.length ? voicesCache : loadVoices();
  const sameLang = voices.filter((v) => v.lang.replace('_', '-').toLowerCase() === lang.toLowerCase());
  const pool = sameLang.length ? sameLang : voices.filter((v) => v.lang.toLowerCase().startsWith('en'));
  return (
    pool.find((v) => /natural|online/i.test(v.name)) ??
    pool.find((v) => /google/i.test(v.name)) ??
    pool.find((v) => /aria|jenny|guy|samantha|daniel|libby|sonia/i.test(v.name)) ??
    pool[0]
  );
}

export function speak(text: string, audioUrl?: string, rate = 0.92, accent: 'us' | 'uk' = 'us') {
  currentAudio?.pause();
  if (audioUrl) {
    const audio = new Audio(audioUrl);
    currentAudio = audio;
    audio.play().catch(() => speakTts(text, rate, accent));
    return;
  }
  speakTts(text, rate, accent);
}

function speakTts(text: string, rate: number, accent: 'us' | 'uk') {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  const synth = window.speechSynthesis;
  synth.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = accent === 'uk' ? 'en-GB' : 'en-US';
  u.rate = rate;
  const voice = pickVoice(u.lang);
  if (voice) u.voice = voice;
  synth.speak(u);
}

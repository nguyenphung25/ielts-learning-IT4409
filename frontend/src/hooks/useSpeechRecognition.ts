import { useEffect, useRef, useState } from 'react';

interface SpeechRecognitionEvent {
  results: ArrayLike<ArrayLike<{ transcript: string }>>;
}

interface Recognition {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((event: SpeechRecognitionEvent) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start(): void;
  stop(): void;
  abort(): void;
}

type RecognitionConstructor = new () => Recognition;

function getRecognition() {
  if (typeof window === 'undefined') return undefined;
  const browser = window as Window & {
    SpeechRecognition?: RecognitionConstructor;
    webkitSpeechRecognition?: RecognitionConstructor;
  };
  return browser.SpeechRecognition ?? browser.webkitSpeechRecognition;
}

const recognitionErrors: Record<string, string> = {
  'not-allowed': 'Bạn chưa cho phép dùng micro. Hãy cấp quyền rồi thử lại.',
  'service-not-allowed': 'Trình duyệt chưa cho phép nhận dạng giọng nói.',
  'audio-capture': 'Không tìm thấy micro. Hãy kiểm tra thiết bị rồi thử lại.',
  'no-speech': 'Chưa nghe thấy giọng nói. Hãy thử lại.',
  network: 'Không kết nối được với dịch vụ nhận dạng giọng nói.',
};

export function useSpeechRecognition() {
  const active = useRef<Recognition | null>(null);
  const [listening, setListening] = useState(false);
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const SpeechRecognition = getRecognition();

  useEffect(() => () => {
    const recognition = active.current;
    active.current = null;
    if (!recognition) return;
    recognition.onresult = null;
    recognition.onerror = null;
    recognition.onend = null;
    recognition.abort();
  }, []);

  function start(onComplete: (result: string) => void) {
    if (!SpeechRecognition || active.current) return false;

    setText('');
    setError('');
    const recognition = new SpeechRecognition();
    recognition.lang = 'en-US';
    recognition.interimResults = true;
    recognition.continuous = false;
    let transcript = '';

    function finish(result: string) {
      if (active.current !== recognition) return;
      active.current = null;
      setListening(false);
      onComplete(result);
    }

    recognition.onresult = (event) => {
      if (active.current !== recognition) return;
      transcript = Array.from(event.results, (result) => result[0]?.transcript.trim() ?? '').filter(Boolean).join(' ');
      setText(transcript);
    };
    recognition.onerror = ({ error: reason }) => {
      if (active.current !== recognition) return;
      setError(recognitionErrors[reason] ?? 'Không nhận dạng được giọng nói. Hãy thử lại.');
      finish('');
    };
    recognition.onend = () => finish(transcript);

    active.current = recognition;
    try {
      recognition.start();
      setListening(true);
      return true;
    } catch {
      active.current = null;
      setError('Không bật được nhận dạng giọng nói. Hãy kiểm tra quyền micro.');
      return false;
    }
  }

  function stop() {
    active.current?.stop();
  }

  return { supported: Boolean(SpeechRecognition), listening, text, error, start, stop };
}

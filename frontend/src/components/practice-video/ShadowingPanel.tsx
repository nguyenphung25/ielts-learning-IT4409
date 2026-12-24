import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { sendShadowing } from '../../api/speaking.ts';
import { useRecorder } from '../../hooks/useRecorder.ts';
import { useSpeechRecognition } from '../../hooks/useSpeechRecognition.ts';
import { diffWords } from '../../lib/diff.ts';
import type { ShadowingPanelProps } from '../../types/practice-video.ts';
import DiffView from './DiffView.tsx';

function ShadowingAttempt({ videoId, sentence, player }: ShadowingPanelProps) {
  const recorder = useRecorder();
  const speech = useSpeechRecognition();
  const client = useQueryClient();
  const [result, setResult] = useState<{ text: string; diff: ReturnType<typeof diffWords> } | null>(null);
  const submit = useMutation({
    mutationFn: sendShadowing,
    onSuccess: ({ xp }) => { if (xp) return client.invalidateQueries({ queryKey: ['home'] }); },
  });

  async function startSpeaking() {
    player.pause();
    setResult(null);
    submit.reset();
    if (!await recorder.start()) return;

    const started = speech.start((text) => {
      recorder.stop();
      if (!text) return;
      const diff = diffWords(sentence.text, text);
      setResult({ text, diff });
      submit.mutate({ videoId, sentenceIndex: sentence.i, score: diff.score });
    });
    if (!started) recorder.stop();
  }

  return (
    <section className="card space-y-3 p-4" aria-label="Shadowing">
      <p lang="en" className="text-lg">{sentence.text}</p>
      <div className="flex flex-wrap gap-2">
        <button type="button" className="btn-ghost" disabled={speech.listening || recorder.starting} onClick={() => player.playSegment(sentence.start, sentence.end)}>
          Nghe câu
        </button>
        {speech.listening ? (
          <button type="button" className="btn-primary" onClick={speech.stop}>Dừng nói</button>
        ) : (
          <button type="button" className="btn-primary" disabled={!speech.supported || recorder.starting || submit.isPending} onClick={() => void startSpeaking()}>
            {recorder.starting ? 'Đang bật micro…' : 'Nói'}
          </button>
        )}
      </div>
      {!speech.supported && <p>Trình duyệt chưa hỗ trợ nhận dạng giọng nói. Hãy dùng Chrome hoặc Edge.</p>}
      {speech.listening && <p role="status">Đang nghe… <span lang="en">{speech.text}</span></p>}
      {(recorder.error || speech.error) && <p role="alert" className="text-red-700">{recorder.error || speech.error}</p>}
      {recorder.url && !speech.listening && <audio controls src={recorder.url} aria-label="Nghe lại giọng của bạn" />}
      {result && (
        <div className="space-y-2" aria-live="polite">
          <DiffView tokens={result.diff.tokens} />
          <p className="font-semibold">{Math.round(result.diff.score * 100)}% · {result.diff.score >= 0.8 ? 'Tốt lắm!' : 'Thử lại nhé'}</p>
          <p className="text-sm text-slate-600">Máy nghe được: <span lang="en">{result.text}</span></p>
          {!!submit.data?.xp && <p>+{submit.data.xp} XP</p>}
        </div>
      )}
      {submit.isError && <p role="alert" className="text-red-700">Chưa gửi được kết quả Shadowing.</p>}
    </section>
  );
}

export default function ShadowingPanel(props: ShadowingPanelProps) {
  return <ShadowingAttempt key={`${props.videoId}:${props.sentence.i}`} {...props} />;
}

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { sendDictation } from '../../api/speaking.ts';
import { diffWords, type DiffResult } from '../../lib/diff.ts';
import type { DictationPanelProps, PracticePlayer } from '../../types/practice-video.ts';
import DiffView from './DiffView.tsx';

function DictationAttempt({ videoId, sentence, player, onNext }: DictationPanelProps) {
  const inputId = useId();
  const slowPlayer = useRef<PracticePlayer | null>(null);
  const [input, setInput] = useState('');
  const [checked, setChecked] = useState<DiffResult | null>(null);
  const client = useQueryClient();
  const submit = useMutation({
    mutationFn: sendDictation,
    onSuccess: ({ xp }) => { if (xp) return client.invalidateQueries({ queryKey: ['home'] }); },
  });

  useEffect(() => () => slowPlayer.current?.setRate(1), []);

  function play(rate: number) {
    slowPlayer.current = rate === 1 ? null : player;
    player.setRate(rate);
    player.playSegment(sentence.start, sentence.end);
  }

  function check(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (checked) {
      onNext();
      return;
    }
    if (!input.trim()) return;
    const diff = diffWords(sentence.text, input);
    setChecked(diff);
    submit.mutate({ videoId, sentenceIndex: sentence.i, score: diff.score });
  }

  return (
    <section className="card space-y-3 p-4" aria-label="Chép chính tả">
      <p className="font-medium">Chép chính tả câu {sentence.i + 1}</p>
      <div className="flex flex-wrap gap-2">
        <button type="button" className="btn-ghost" onClick={() => play(1)}>Nghe câu</button>
        <button type="button" className="btn-ghost" onClick={() => play(0.75)}>Nghe chậm 0,75×</button>
      </div>
      <form className="space-y-2" onSubmit={check}>
        <label htmlFor={inputId} className="block">Câu bạn nghe được</label>
        <input
          id={inputId}
          className="input w-full"
          lang="en"
          autoComplete="off"
          spellCheck={false}
          maxLength={1000}
          readOnly={Boolean(checked)}
          value={input}
          onChange={(event) => setInput(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter' && !event.nativeEvent.isComposing) event.stopPropagation();
          }}
        />
        <button type="submit" className="btn-primary" disabled={!input.trim()}>{checked ? 'Câu tiếp' : 'Kiểm tra'}</button>
      </form>
      {checked && (
        <div className="space-y-2" aria-live="polite">
          <DiffView tokens={checked.tokens} />
          <p>Câu đúng: <span lang="en" className="font-medium">{sentence.text}</span></p>
          <p className="font-semibold">{Math.round(checked.score * 100)}%</p>
          {!!submit.data?.xp && <p>+{submit.data.xp} XP</p>}
        </div>
      )}
      {submit.isError && <p role="alert" className="text-red-700">Chưa gửi được kết quả chép chính tả.</p>}
    </section>
  );
}

export default function DictationPanel(props: DictationPanelProps) {
  return <DictationAttempt key={`${props.videoId}:${props.sentence.i}`} {...props} />;
}

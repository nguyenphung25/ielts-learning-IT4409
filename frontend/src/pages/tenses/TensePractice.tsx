import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, Eye, Flag, Keyboard, Lightbulb, Mic, RotateCcw, Square, Volume2, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { toast } from 'sonner';
import { checkAnswer, getSession, recognize, reportItem } from '../../api/tenses.ts';
import { Bar, FormChip, SpeakButton } from '../../components/tenses/bits.tsx';
import { FORM_META, seconds } from '../../components/tenses/meta.ts';
import { Emoji3D } from '../../components/ui/Emoji3D.tsx';
import Empty from '../../components/ui/Empty.tsx';
import ErrorBox from '../../components/ui/ErrorBox.tsx';
import Spinner from '../../components/ui/Spinner.tsx';
import { useSpeechRecognition } from '../../hooks/useSpeechRecognition.ts';
import { cn } from '../../lib/cn.ts';
import { speak } from '../../lib/speak.ts';
import type { CheckResult, LessonId, ProduceItem, ProduceMode, RecognizeItem, SessionItem, SessionMode } from '../../types/tenses.ts';

interface Outcome {
  item: SessionItem;
  correct: boolean;
  xp: number;
  text?: string;
}
type Answered = (o: Omit<Outcome, 'item'>) => void;

const MODE_TITLE: Record<SessionMode, string> = {
  mixed: 'Trộn thì', recognize: 'Nhận ra', speak: 'Nói phản xạ', type: 'Gõ phản xạ', fix: 'Sửa câu sai',
};
/** Mục tiêu thời gian (ms) cho một câu */
const TARGET = { speak: 6000, type: 16000, fix: 16000 };

function RecognizeCard({ item, onAnswered, onNext }: { item: RecognizeItem; onAnswered: Answered; onNext: () => void }) {
  const [pick, setPick] = useState<number | null>(null);
  const [played] = useState(() => (item.kind === 'listen' ? Math.floor(Math.random() * item.options.length) : 0));
  const options = item.kind === 'meaning' ? item.options : item.kind === 'ccq' ? ['Có', 'Không'] : item.options.map((o) => o.text);
  const answer = item.kind === 'meaning' ? item.answer : item.kind === 'ccq' ? (item.answer ? 0 : 1) : played;
  const done = pick !== null;
  const play = () => {
    if (item.kind === 'listen') speak(item.options[played].text);
  };

  useEffect(() => {
    const t = window.setTimeout(play, 250);
    return () => window.clearTimeout(t);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const choose = (i: number) => {
    if (done) return;
    setPick(i);
    const correct = i === answer;
    recognize({ itemId: item.id, ok: correct, answer: options[i] })
      .then((r) => onAnswered({ correct, xp: r.xp }))
      .catch((e: Error) => {
        toast.error(e.message);
        onAnswered({ correct, xp: 0 });
      });
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const i = Number(e.key) - 1;
      if (i >= 0 && i < options.length) choose(i);
      else if (e.key.toLowerCase() === 'r') play();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  return (
    <div className="space-y-4">
      <p className="muted text-sm font-semibold">
        {item.kind === 'meaning' && (item.question || 'Câu này nói gì? Nhìn động từ, đừng đoán theo từ chỉ thời gian.')}
        {item.kind === 'ccq' && 'Đọc câu rồi trả lời câu hỏi về ý nghĩa:'}
        {item.kind === 'listen' && 'Nghe máy đọc rồi chọn đúng câu bạn nghe được:'}
      </p>
      {item.kind === 'listen' ? (
        <button type="button" className="btn-ghost" onClick={play}><Volume2 className="h-4 w-4" /> Nghe lại (R)</button>
      ) : (
        <p className="flex items-start gap-1 text-xl font-bold leading-snug sm:text-2xl">
          <span className="flex-1">{item.sentence}</span>
          <SpeakButton text={item.sentence} />
        </p>
      )}
      {item.kind === 'ccq' && <p className="rounded-xl bg-surface-2 px-3 py-2 font-semibold">{item.question}</p>}
      <div className={cn('grid gap-2', item.kind === 'ccq' ? 'grid-cols-2' : 'grid-cols-1')}>
        {options.map((o, i) => (
          <button key={o} type="button" disabled={done} onClick={() => choose(i)}
            className={cn('flex min-h-12 items-center gap-3 rounded-2xl border-2 px-4 py-2.5 text-left font-semibold',
              !done && 'border-line hover:border-brand-300',
              done && i === answer && 'border-emerald-500 bg-emerald-50 dark:bg-emerald-500/15',
              done && pick === i && i !== answer && 'border-rose-400 bg-rose-50 dark:bg-rose-500/15',
              done && i !== answer && pick !== i && 'border-line opacity-55')}>
            <span className="muted rounded-lg bg-surface-2 px-2 text-xs font-black">{i + 1}</span>
            <span className="min-w-0 flex-1">
              {o}
              {done && item.kind === 'listen' && (
                <span className="muted block text-sm font-normal">{FORM_META[item.options[i].form].label} — {item.options[i].meaning}</span>
              )}
            </span>
            {done && i === answer && <Check className="h-5 w-5 shrink-0 text-emerald-600" />}
            {done && pick === i && i !== answer && <X className="h-5 w-5 shrink-0 text-rose-600" />}
          </button>
        ))}
      </div>
      {done && (
        <div className="rounded-2xl bg-surface-2 p-3 text-sm" role="status">
          <p className="font-bold">{pick === answer ? 'Chính xác!' : 'Chưa đúng — xem lại ý nghĩa:'}</p>
          <p>{item.explain}</p>
          <div className="mt-3 flex justify-end">
            <button type="button" className="btn-primary" onClick={onNext} autoFocus>Tiếp (Enter)</button>
          </div>
        </div>
      )}
    </div>
  );
}

function ProduceCard({ item, onAnswered, onNext }: { item: ProduceItem; onAnswered: Answered; onNext: () => void }) {
  const mic = useSpeechRecognition();
  const [forceType, setForceType] = useState(false);
  const mode: ProduceMode = item.task === 'fix' ? 'fix' : item.task === 'speak' && mic.supported && !forceType ? 'speak' : 'type';
  const [attempt, setAttempt] = useState(1);
  const [result, setResult] = useState<CheckResult | null>(null);
  const [text, setText] = useState(item.task === 'fix' ? (item.wrongSentence ?? '') : '');
  const [sent, setSent] = useState('');
  const [busy, setBusy] = useState(false);
  const [elapsed, setElapsed] = useState<number | null>(null);
  const shownAt = useRef(performance.now());
  const final = result !== null && (result.correct || attempt >= 2);

  const submit = async (answer: string, tryNo = attempt) => {
    if (!answer.trim() || busy) return;
    setBusy(true);
    try {
      const r = await checkAnswer({ itemId: item.id, answer, mode, attempt: tryNo });
      if (tryNo === 1) setElapsed(performance.now() - shownAt.current);
      setAttempt(tryNo);
      setSent(answer);
      setResult(r);
      // Chỉ lần đầu quyết định đúng / sai; các lần sau chỉ cộng thêm XP
      onAnswered({ correct: r.correct && tryNo === 1, xp: r.xp, text: answer });
    } catch (e) {
      toast.error((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const retry = () => {
    setAttempt(2);
    setResult(null);
  };

  return (
    <div className="space-y-4">
      <div className="space-y-1.5">
        <p className="muted text-sm font-semibold">
          {item.task === 'fix'
            ? 'Câu này sai thì — sửa lại cho đúng:'
            : item.cueType === 'translate'
              ? `${mode === 'speak' ? 'Nói' : 'Gõ'} câu này bằng tiếng Anh, thật nhanh:`
              : `Tình huống — ${mode === 'speak' ? 'nói' : 'gõ'} một câu tiếng Anh phù hợp:`}
        </p>
        {item.task === 'fix' ? (
          <>
            <p className="error text-xl font-bold line-through sm:text-2xl">{item.wrongSentence}</p>
            <p className="muted text-sm">Ý định nói: {item.cue}</p>
          </>
        ) : (
          <p className="text-xl font-bold leading-snug sm:text-2xl">{item.cue}</p>
        )}
      </div>

      {!result && (mode === 'speak' ? (
        <div className="flex flex-col items-center gap-3 rounded-2xl bg-surface-2 p-4">
          <button type="button" autoFocus disabled={busy} className={cn('h-20 w-20 rounded-full text-white', mic.listening ? 'bg-rose-500' : 'bg-brand')}
            onClick={() => (mic.listening ? mic.stop() : mic.start((heard) => void submit(heard)))}
            aria-label={mic.listening ? 'Dừng' : 'Bắt đầu nói'}>
            {mic.listening ? <Square className="mx-auto h-7 w-7 fill-current" /> : <Mic className="mx-auto h-8 w-8" />}
          </button>
          <p className="min-h-6 text-center text-lg font-semibold">{mic.text || (mic.listening ? 'Đang nghe… nói ngay!' : 'Bấm micro rồi nói')}</p>
          {mic.error && <p className="error text-sm" role="alert">{mic.error}</p>}
          <button type="button" className="muted inline-flex items-center gap-1 text-xs font-semibold hover:text-ink"
            onClick={() => { mic.stop(); setForceType(true); }}>
            <Keyboard className="h-3.5 w-3.5" /> Gõ thay vì nói
          </button>
        </div>
      ) : (
        <form className="space-y-2" onSubmit={(e) => { e.preventDefault(); void submit(text); }}>
          <input className="input h-12 text-lg" value={text} onChange={(e) => setText(e.target.value)} autoFocus autoComplete="off"
            autoCapitalize="off" spellCheck={false} maxLength={400} aria-label="Câu trả lời"
            placeholder={item.task === 'fix' ? 'Sửa câu ở đây…' : 'Gõ câu tiếng Anh…'} />
          <div className="flex justify-end">
            <button type="submit" className="btn-primary" disabled={busy || !text.trim()}>Kiểm tra (Enter)</button>
          </div>
        </form>
      ))}

      {result && !final && (
        <div className="space-y-2 rounded-2xl bg-amber-50 p-4 text-amber-950 dark:bg-amber-500/10 dark:text-amber-100" role="status">
          <p className="flex items-center gap-1.5 font-bold"><Lightbulb className="h-4 w-4" /> Chưa đúng — thử nghĩ lại một chút</p>
          <p className="text-sm">
            {mode === 'speak' ? 'App nghe được' : 'Bạn viết'}: “{sent}”
            {result.usedLabel && <> — đang dùng <b>{result.usedLabel}</b>{result.usedText ? ` (${result.usedText})` : ''}</>}
          </p>
          {result.reason === 'unchanged' && <p className="text-sm">Câu vẫn y như câu sai ban đầu.</p>}
          {result.hint && <p className="font-semibold">{result.hint}</p>}
          {result.issues.map((i) => <p key={i.type + i.text} className="text-sm">• “{i.text}”: {i.hint}</p>)}
          <div className="flex flex-wrap gap-2 pt-1">
            <button type="button" className="btn-primary" onClick={retry} autoFocus>
              <RotateCcw className="h-4 w-4" /> {mode === 'speak' ? 'Nói lại' : 'Sửa lại'}
            </button>
            <button type="button" className="btn-ghost" disabled={busy} onClick={() => void submit(sent, 2)}>
              <Eye className="h-4 w-4" /> Xem đáp án
            </button>
          </div>
        </div>
      )}

      {result && final && (
        <div className={cn('space-y-2 rounded-2xl p-4', result.correct ? 'bg-emerald-50 dark:bg-emerald-500/10' : 'bg-rose-50 dark:bg-rose-500/10')} role="status">
          <p className="flex flex-wrap items-center gap-2 font-bold">
            {result.correct ? <Check className="h-5 w-5 text-emerald-600" /> : <X className="h-5 w-5 text-rose-600" />}
            {result.correct ? (attempt === 1 ? 'Đúng thì!' : 'Đúng rồi (lần 2)') : 'Câu đúng là:'}
            {result.correct && result.usedLabel && <FormChip form={item.form} label={result.usedLabel} />}
            {elapsed != null && mode !== 'fix' && (
              <span className="muted text-xs">Trả lời sau {seconds(elapsed)}{elapsed <= TARGET[mode] ? ' ⚡' : ''}</span>
            )}
          </p>
          {result.correct && result.paraphrase && <p className="text-sm">Bạn dùng động từ khác nhưng đúng thì — vẫn tính đúng.</p>}
          <p className="flex items-start gap-1 text-lg font-semibold">
            <span className="flex-1">{result.answer}</span>
            {result.answer && <SpeakButton text={result.answer} />}
          </p>
          {result.answers && result.answers.length > 1 && <p className="text-sm">Cũng đúng: {result.answers.slice(1).join(' · ')}</p>}
          {result.explain && <p className="text-sm">{result.explain}</p>}
          {result.issues.filter((i) => i.explain).map((i) => (
            <p key={i.type + i.text} className="text-sm">• “{i.text}”{i.fix ? ` → “${i.fix}”` : ''}: {i.explain}</p>
          ))}
          <div className="flex justify-end">
            <button type="button" className="btn-primary" onClick={onNext} autoFocus>Tiếp (Enter)</button>
          </div>
        </div>
      )}
    </div>
  );
}

function report(itemId: string) {
  const note = window.prompt('Câu này sai ở đâu? (nội dung hoặc chấm chưa đúng)')?.trim();
  if (!note) return;
  reportItem({ itemId, note: note.slice(0, 500) })
    .then(() => toast.success('Đã gửi báo lỗi, cảm ơn bạn'))
    .catch((e: Error) => toast.error(e.message));
}

function Results({ outcomes, xp, lesson, onAgain }: { outcomes: Outcome[]; xp: number; lesson?: LessonId; onAgain: () => void }) {
  const right = outcomes.filter((o) => o.correct).length;
  const pct = outcomes.length ? Math.round((right / outcomes.length) * 100) : 0;
  const forms = [...new Set(outcomes.map((o) => o.item.form))];
  const mistakes = outcomes.filter((o) => !o.correct);
  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <div className="card space-y-4 text-center">
        <Emoji3D emoji={pct >= 80 ? '🏆' : pct >= 50 ? '💪' : '🧠'} size={80} className="mx-auto" />
        <h1 className="text-2xl font-black">{pct >= 80 ? 'Phản xạ rất tốt!' : pct >= 50 ? 'Đang tiến bộ!' : 'Cứ luyện tiếp nhé!'}</h1>
        <p className="font-semibold">Đúng ngay lần đầu {right}/{outcomes.length} · +{xp} XP</p>
        <div className="space-y-1.5 text-left">
          {forms.map((form) => {
            const rows = outcomes.filter((o) => o.item.form === form);
            return (
              <p key={form} className="flex items-center justify-between gap-2 text-sm">
                <FormChip form={form} />
                <span className="font-semibold">{rows.filter((o) => o.correct).length}/{rows.length}</span>
              </p>
            );
          })}
        </div>
        <div className="flex flex-wrap justify-center gap-2">
          <button type="button" className="btn-primary" onClick={onAgain}><RotateCcw className="h-4 w-4" /> Luyện tiếp</button>
          <Link to={lesson ? `/tenses/${lesson}` : '/tenses'} className="btn-ghost">{lesson ? 'Về bài học' : 'Về trang Thì'}</Link>
        </div>
      </div>
      {mistakes.length > 0 && (
        <div className="card space-y-2">
          <h2 className="font-extrabold">Câu cần xem lại</h2>
          {mistakes.map(({ item, text }) => (
            <div key={item.id} className="rounded-xl bg-surface-2 p-3 text-sm">
              <p className="muted">{item.kind === 'produce' ? item.cue : item.kind === 'listen' ? 'Bài nghe' : item.sentence}</p>
              {item.kind === 'produce' ? (
                <>
                  <p className="font-semibold">→ {item.answers[0]} <span className="muted font-normal">({item.formLabel})</span></p>
                  {text && <p className="error">Bạn: {text}</p>}
                </>
              ) : (
                <p>{item.explain}</p>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function Run({ mode, lesson, count, onAgain }: { mode: SessionMode; lesson?: LessonId; count: number; onAgain: () => void }) {
  const qc = useQueryClient();
  const { supported } = useSpeechRecognition();
  const session = useQuery({
    queryKey: ['tense-session', mode, lesson ?? '', count],
    queryFn: () => getSession({ mode, lesson, count, speak: supported ? '1' : '0' }),
    staleTime: Infinity,
    gcTime: 0,
    refetchOnWindowFocus: false,
  });
  const [index, setIndex] = useState(0);
  const [outcomes, setOutcomes] = useState<Outcome[]>([]);
  const items = session.data?.items ?? [];
  const item = items[index];
  const finished = items.length > 0 && index >= items.length;

  useEffect(() => {
    if (!finished) return;
    void qc.invalidateQueries({ queryKey: ['tenses'] });
    void qc.invalidateQueries({ queryKey: ['tense-lesson'] });
  }, [finished, qc]);

  if (session.isPending) return <Spinner />;
  if (session.isError) return <ErrorBox error={session.error} onRetry={session.refetch} />;
  if (!items.length) return <Empty title="Chưa có câu luyện" action={<Link to="/tenses" className="btn-primary">Về trang Thì</Link>} />;

  const xp = outcomes.reduce((s, o) => s + o.xp, 0);
  if (finished) return <Results outcomes={outcomes} xp={xp} lesson={lesson} onAgain={onAgain} />;

  const answered: Answered = (o) => setOutcomes((prev) => (
    prev.some((x) => x.item.id === item.id)
      ? prev.map((x) => (x.item.id === item.id ? { ...x, xp: x.xp + o.xp } : x))
      : [...prev, { ...o, item }]
  ));
  const next = () => setIndex((i) => i + 1);

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <div className="flex items-center gap-3">
        <Link to={lesson ? `/tenses/${lesson}` : '/tenses'} className="muted rounded-xl p-2 hover:bg-surface-2" aria-label="Thoát">
          <X className="h-5 w-5" />
        </Link>
        <div className="min-w-0 flex-1">
          <p className="muted flex justify-between text-xs font-semibold">
            <span>{MODE_TITLE[mode]} · câu {index + 1}/{items.length}</span>
            <span>+{xp} XP</span>
          </p>
          <Bar value={(index / items.length) * 100} className="mt-1 h-2" />
        </div>
      </div>
      {/* Không hiện tên thì trước khi trả lời: tự chọn thì chính là điều cần luyện */}
      <div className="card space-y-3 sm:p-6">
        <div className="flex items-center justify-between gap-2">
          <span className="muted rounded-full bg-surface-2 px-2 py-0.5 text-[11px] font-bold">{item.level}</span>
          <button type="button" className="muted inline-flex items-center gap-1 text-xs font-semibold hover:text-ink" onClick={() => report(item.id)}>
            <Flag className="h-3.5 w-3.5" /> Báo lỗi
          </button>
        </div>
        {item.kind === 'produce'
          ? <ProduceCard key={item.id} item={item} onAnswered={answered} onNext={next} />
          : <RecognizeCard key={item.id} item={item} onAnswered={answered} onNext={next} />}
      </div>
      {item.task === 'recognize' && <p className="muted text-center text-xs">Phím 1–4 chọn đáp án · Enter để qua câu</p>}
    </div>
  );
}

export default function TensePractice() {
  const [params] = useSearchParams();
  const raw = params.get('mode') ?? 'mixed';
  const mode = (raw in MODE_TITLE ? raw : 'mixed') as SessionMode;
  const lesson = (params.get('lesson') as LessonId | null) ?? undefined;
  const count = Math.min(30, Math.max(4, Number(params.get('count')) || 10));
  const [round, setRound] = useState(0);
  return <Run key={`${mode}-${lesson ?? ''}-${count}-${round}`} mode={mode} lesson={lesson} count={count} onAgain={() => setRound((r) => r + 1)} />;
}

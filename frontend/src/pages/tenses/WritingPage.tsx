import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Check, Eye, Send, SpellCheck, X } from 'lucide-react';
import { useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { toast } from 'sonner';
import { analyze, getPrompts, getWritings, submitWriting } from '../../api/tenses.ts';
import { FormChip } from '../../components/tenses/bits.tsx';
import { FORM_META } from '../../components/tenses/meta.ts';
import { TenseReport } from '../../components/tenses/TenseReport.tsx';
import ErrorBox from '../../components/ui/ErrorBox.tsx';
import Spinner from '../../components/ui/Spinner.tsx';
import type { TenseAnalysis, TensePrompt, WritingResult } from '../../types/tenses.ts';

const countSentences = (t: string) => (t.match(/[^.!?\n]+/g) ?? []).filter((s) => /\p{L}/u.test(s)).length;
const draftKey = (id: string) => `tense-draft:${id}`;

function readDraft(id: string) {
  try {
    return localStorage.getItem(draftKey(id)) ?? '';
  } catch {
    return '';
  }
}

function saveDraft(id: string, text: string) {
  try {
    if (text.trim()) localStorage.setItem(draftKey(id), text);
    else localStorage.removeItem(draftKey(id));
  } catch {
    /* chế độ ẩn danh */
  }
}

function Editor({ prompt }: { prompt: TensePrompt }) {
  const qc = useQueryClient();
  const [text, setText] = useState(() => readDraft(prompt.id));
  const [analysis, setAnalysis] = useState<TenseAnalysis | null>(null);
  const [result, setResult] = useState<WritingResult | null>(null);
  const [showModel, setShowModel] = useState(false);
  const check = useMutation({ mutationFn: analyze, onSuccess: setAnalysis, onError: (e) => toast.error(e.message) });
  const submit = useMutation({
    mutationFn: submitWriting,
    onSuccess: (r) => {
      setResult(r);
      setAnalysis(r.analysis);
      setShowModel(true);
      saveDraft(prompt.id, '');
      void qc.invalidateQueries({ queryKey: ['tense-writings'] });
      void qc.invalidateQueries({ queryKey: ['tenses'] });
      if (r.xp) toast.success(`Đã nộp bài · +${r.xp} XP`);
    },
    onError: (e) => toast.error(e.message),
  });
  const n = countSentences(text);

  return (
    <>
      <div className="card space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="font-display text-lg font-extrabold">{prompt.title}</h2>
          {prompt.ielts && (
            <span className="rounded-full bg-surface-2 px-2 py-0.5 text-[10px] font-bold uppercase">
              IELTS {prompt.ielts === 'speaking' ? 'Speaking' : prompt.ielts === 'task1' ? 'Task 1' : 'Task 2'}
            </span>
          )}
        </div>
        <p>{prompt.prompt}</p>
        <ul className="muted list-inside list-disc text-sm">
          {prompt.guide.map((g) => <li key={g}>{g}</li>)}
        </ul>
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="muted text-xs font-semibold">Nên dùng:</span>
          {prompt.targets.map((f) => {
            const t = result?.targets.find((x) => x.form === f);
            if (!t) return <FormChip key={f} form={f} />;
            return (
              <span key={f} className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-bold ${t.used
                ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-200'
                : 'bg-rose-100 text-rose-800 dark:bg-rose-500/15 dark:text-rose-200'}`}>
                {t.used ? <Check className="h-3 w-3" aria-label="đã dùng" /> : <X className="h-3 w-3" aria-label="chưa dùng" />}
                {FORM_META[f].label}
              </span>
            );
          })}
        </div>
      </div>

      <div className="card space-y-3">
        <textarea className="input leading-relaxed" rows={9} value={text} maxLength={6000} spellCheck={false} aria-label="Bài viết"
          placeholder="Viết bằng tiếng Anh ở đây… (mỗi câu kết thúc bằng dấu chấm)"
          onChange={(e) => {
            setText(e.target.value);
            saveDraft(prompt.id, e.target.value);
            setResult(null);
          }} />
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="muted text-xs font-semibold">{n} câu · cần ít nhất {prompt.minSentences} câu</p>
          <div className="flex gap-2">
            <button type="button" className="btn-ghost" onClick={() => check.mutate(text)} disabled={check.isPending || !text.trim()}>
              <SpellCheck className="h-4 w-4" /> Soát thì
            </button>
            <button type="button" className="btn-primary" onClick={() => submit.mutate({ promptId: prompt.id, text })}
              disabled={submit.isPending || text.trim().length < 10}>
              <Send className="h-4 w-4" /> Nộp bài
            </button>
          </div>
        </div>
      </div>

      {analysis && (
        <div className="card space-y-3">
          <h2 className="font-extrabold">Kết quả soát thì</h2>
          {result && !result.enough && (
            <p className="text-sm font-semibold text-amber-700 dark:text-amber-300">
              Bài mới có {result.sentenceCount} câu — viết đủ {result.minSentences} câu để được tính XP.
            </p>
          )}
          <TenseReport analysis={analysis} />
        </div>
      )}

      <div className="card space-y-2">
        <h2 className="font-extrabold">Bài mẫu</h2>
        {showModel ? (
          <p className="leading-relaxed">{prompt.model}</p>
        ) : (
          <button type="button" className="btn-ghost" onClick={() => setShowModel(true)}>
            <Eye className="h-4 w-4" /> Xem (nên viết xong rồi mới xem)
          </button>
        )}
      </div>
    </>
  );
}

export default function WritingPage() {
  const [params, setParams] = useSearchParams();
  const prompts = useQuery({ queryKey: ['tense-prompts'], queryFn: getPrompts, staleTime: Infinity });
  const writings = useQuery({ queryKey: ['tense-writings'], queryFn: getWritings });

  if (prompts.isPending) return <Spinner />;
  if (prompts.isError) return <ErrorBox error={prompts.error} onRetry={prompts.refetch} />;

  const list = prompts.data.prompts;
  const lesson = params.get('lesson');
  const prompt = list.find((p) => p.id === params.get('prompt')) ?? list.find((p) => p.lesson === lesson) ?? list[0];

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <Link to="/tenses" className="muted inline-flex items-center gap-1 text-sm font-semibold hover:text-ink">
        <ArrowLeft className="h-4 w-4" /> Thì
      </Link>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-black">Viết đoạn & soát thì</h1>
          <p className="muted text-sm">Viết theo đề, bấm “Soát thì” bao nhiêu lần cũng được; nộp bài để lưu và xem bài mẫu.</p>
        </div>
        <select className="input sm:w-80" value={prompt?.id} onChange={(e) => setParams({ prompt: e.target.value })} aria-label="Chọn đề">
          {list.map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}
        </select>
      </div>

      {prompt && <Editor key={prompt.id} prompt={prompt} />}

      {!!writings.data?.writings.length && (
        <div className="card space-y-2">
          <h2 className="font-extrabold">Bài đã nộp gần đây</h2>
          <ul className="divide-y divide-line">
            {writings.data.writings.map((w) => (
              <li key={w.id} className="py-2">
                <p className="flex flex-wrap items-baseline justify-between gap-2 text-sm">
                  <b>{w.title}</b>
                  <span className="muted text-xs">
                    {new Date(`${w.createdAt.replace(' ', 'T')}Z`).toLocaleString('vi-VN')} · {w.issueCount ? `${w.issueCount} chỗ cần xem` : 'không lỗi thì'}
                  </span>
                </p>
                <p className="muted line-clamp-2 text-sm">{w.text}</p>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, Check, Eye, PenLine, Play, X } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { Link, useParams } from 'react-router';
import { getLesson } from '../../api/tenses.ts';
import { FormChip, SpeakButton, StatTriple } from '../../components/tenses/bits.tsx';
import { Timeline } from '../../components/tenses/Timeline.tsx';
import { Emoji3D } from '../../components/ui/Emoji3D.tsx';
import ErrorBox from '../../components/ui/ErrorBox.tsx';
import Spinner from '../../components/ui/Spinner.tsx';
import { cn } from '../../lib/cn.ts';
import type { Lesson } from '../../types/tenses.ts';

function Section({ title, desc, children }: { title: string; desc?: string; children: ReactNode }) {
  return (
    <section className="space-y-3">
      <div>
        <h2 className="text-lg font-extrabold">{title}</h2>
        {desc && <p className="muted text-sm">{desc}</p>}
      </div>
      {children}
    </section>
  );
}

function CcqCard({ ccq }: { ccq: Lesson['ccq'][number] }) {
  const [pick, setPick] = useState<boolean | null>(null);
  const done = pick !== null;
  return (
    <div className="card space-y-2 p-4">
      <p className="flex items-start gap-1 font-semibold">
        <span className="flex-1">“{ccq.sentence}”</span>
        <SpeakButton text={ccq.sentence} />
      </p>
      <p className="text-sm">{ccq.question}</p>
      <div className="flex gap-2">
        {[true, false].map((v) => (
          <button key={String(v)} type="button" disabled={done} onClick={() => setPick(v)}
            className={cn('h-9 flex-1 rounded-xl border-2 text-sm font-bold',
              !done && 'border-line hover:border-brand-300',
              done && v === ccq.answer && 'border-emerald-500 bg-emerald-50 dark:bg-emerald-500/15',
              done && v === pick && v !== ccq.answer && 'border-rose-400 bg-rose-50 dark:bg-rose-500/15',
              done && v !== ccq.answer && v !== pick && 'border-line opacity-50')}>
            {v ? 'Có' : 'Không'}
          </button>
        ))}
      </div>
      {done && (
        <p className="rounded-xl bg-surface-2 p-2.5 text-sm" role="status">
          <b>{pick === ccq.answer ? 'Đúng rồi. ' : 'Chưa đúng. '}</b>{ccq.explain}
        </p>
      )}
    </div>
  );
}

function ContrastCard({ c }: { c: Lesson['contrasts'][number] }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="card space-y-3 p-4">
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
        {[{ side: c.a, answer: c.answerA }, { side: c.b, answer: c.answerB }].map(({ side, answer }) => (
          <div key={side.en} className="rounded-xl border border-line p-3">
            <div className="flex items-center justify-between gap-2">
              <FormChip form={side.form} />
              <SpeakButton text={side.en} />
            </div>
            <p className="mt-1.5 font-semibold">{side.en}</p>
            {open && (
              <>
                <p className="muted text-sm">{side.vi}</p>
                <p className="mt-1.5 rounded-lg bg-surface-2 px-2 py-1 text-sm">{answer}</p>
              </>
            )}
          </div>
        ))}
      </div>
      <p className="text-sm font-semibold">{c.question}</p>
      {open ? (
        <p className="rounded-xl bg-surface-2 p-2.5 text-sm">{c.explain}</p>
      ) : (
        <button type="button" className="btn-ghost" onClick={() => setOpen(true)}>
          <Eye className="h-4 w-4" /> Tự trả lời trước, rồi bấm xem đáp án
        </button>
      )}
    </div>
  );
}

export default function LessonPage() {
  const { id = '' } = useParams();
  const q = useQuery({ queryKey: ['tense-lesson', id], queryFn: () => getLesson(id) });
  if (q.isPending) return <Spinner />;
  if (q.isError) return <ErrorBox error={q.error} onRetry={q.refetch} />;
  const { lesson, stats, prompts, counts } = q.data;
  const practice = (mode: string) => `/tenses/practice?mode=${mode}&lesson=${lesson.id}&count=10`;

  return (
    <div className="mx-auto max-w-4xl space-y-8">
      <div className="space-y-4">
        <Link to="/tenses" className="muted inline-flex items-center gap-1 text-sm font-semibold hover:text-ink">
          <ArrowLeft className="h-4 w-4" /> Thì
        </Link>
        <div className="card flex flex-col gap-4 sm:flex-row sm:items-start">
          <Emoji3D emoji={lesson.emoji} size={56} />
          <div className="min-w-0 flex-1 space-y-2">
            <p className="text-xs font-bold uppercase tracking-wider text-brand-600 dark:text-brand-300">Bài {lesson.order} / 6</p>
            <h1 className="text-2xl font-black sm:text-3xl">{lesson.title}</h1>
            <p className="font-semibold">💡 {lesson.idea}</p>
            <div className="flex flex-wrap gap-1.5">
              {lesson.forms.map((f) => <FormChip key={f} form={f} />)}
            </div>
            <div className="max-w-md pt-1"><StatTriple stats={stats} /></div>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link to={practice('mixed')} className="btn-primary"><Play className="h-4 w-4 fill-current" /> Luyện bài này</Link>
          <Link to={practice('recognize')} className="btn-ghost">🎧 Nhận ra ({counts.meaning + counts.ccq + counts.listen})</Link>
          <Link to={practice('speak')} className="btn-ghost">🎤 Nói phản xạ</Link>
          <Link to={practice('type')} className="btn-ghost">⌨️ Gõ phản xạ</Link>
          <Link to={practice('fix')} className="btn-ghost">🔍 Sửa câu sai</Link>
        </div>
      </div>

      <Section title="Ý nghĩa & cách dùng" desc="Nhìn trục thời gian trước, đọc giải thích sau. Bấm loa để nghe ví dụ.">
        {lesson.uses.map((u, i) => (
          <div key={u.title} className="card grid grid-cols-1 gap-4 p-4 md:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="font-display text-[17px] font-extrabold">{i + 1}. {u.title}</h3>
                <FormChip form={u.form} />
              </div>
              <p className="text-sm">{u.explain}</p>
              <ul className="space-y-1.5">
                {u.examples.map((ex) => (
                  <li key={ex.en} className="rounded-xl bg-surface-2 px-3 py-2">
                    <p className="flex items-start gap-1 font-semibold">
                      <span className="flex-1">{ex.en}</span>
                      <SpeakButton text={ex.en} />
                    </p>
                    <p className="muted text-sm">{ex.vi}</p>
                  </li>
                ))}
              </ul>
            </div>
            <Timeline spec={u.timeline} className="self-start" />
          </div>
        ))}
      </Section>

      {lesson.ccq.length > 0 && (
        <Section title="Kiểm tra hiểu" desc="Trả lời câu hỏi về ý nghĩa để tự kiểm tra.">
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {lesson.ccq.map((c) => <CcqCard key={c.sentence + c.question} ccq={c} />)}
          </div>
        </Section>
      )}

      {lesson.contrasts.length > 0 && (
        <Section title="Cặp câu dễ nhầm" desc="Hai câu chỉ khác dạng động từ — nhưng nghĩa khác hẳn.">
          {lesson.contrasts.map((c) => <ContrastCard key={c.a.en} c={c} />)}
        </Section>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Section title="So với tiếng Việt" desc="Tiếng Việt dùng từ (đã, đang, sẽ…); tiếng Anh bắt buộc đổi động từ.">
          <div className="card divide-y divide-line">
            {lesson.vietnamese.map((v) => (
              <div key={v.marker} className="py-2">
                <p className="text-sm"><b>{v.marker}</b> → <b className="text-brand-700 dark:text-brand-300">{v.english}</b></p>
                <p className="muted text-sm">{v.note}</p>
              </div>
            ))}
          </div>
        </Section>
        <Section title="Bẫy hay gặp của người Việt">
          <div className="card divide-y divide-line">
            {lesson.traps.map((t) => (
              <div key={t.wrong} className="space-y-1 py-2">
                <p className="error flex items-start gap-1.5 text-sm line-through"><X className="mt-0.5 h-4 w-4 shrink-0" /> {t.wrong}</p>
                <p className="flex items-start gap-1.5 text-sm font-semibold text-emerald-700 dark:text-emerald-300">
                  <Check className="mt-0.5 h-4 w-4 shrink-0" /> {t.right}
                </p>
                <p className="muted text-sm">{t.why}</p>
              </div>
            ))}
          </div>
        </Section>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Section title="Cụm nói nhanh" desc="Thuộc nguyên cụm để nói không phải nghĩ.">
          <div className="card divide-y divide-line">
            {lesson.chunks.map((c) => (
              <div key={c.en} className="flex items-center gap-2 py-2">
                <div className="min-w-0 flex-1">
                  <p className="font-semibold">{c.en}</p>
                  <p className="muted text-sm">{c.vi}</p>
                </div>
                <SpeakButton text={c.en} />
              </div>
            ))}
          </div>
        </Section>
        <div className="space-y-6">
          <Section title="Từ hay đi kèm" desc={lesson.signals.note}>
            <div className="flex flex-wrap gap-1.5">
              {lesson.signals.words.map((w) => <span key={w} className="rounded-full bg-surface-2 px-2.5 py-1 text-sm font-semibold">{w}</span>)}
            </div>
          </Section>
          {lesson.pronunciation && (
            <Section title={`Phát âm: ${lesson.pronunciation.title}`}>
              <div className="card divide-y divide-line">
                {lesson.pronunciation.items.map((p) => (
                  <div key={p.text} className="flex items-center gap-2 py-2">
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold">{p.text}</p>
                      <p className="muted text-sm">{p.note}</p>
                    </div>
                    <SpeakButton text={p.text.replace(/\/[^/]*\//g, '').replace(/[()→]/g, ' ')} />
                  </div>
                ))}
              </div>
            </Section>
          )}
        </div>
      </div>

      <details className="card p-4">
        <summary className="font-display font-extrabold">Hình dạng câu (để tra cứu — không cần học thuộc)</summary>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full min-w-120 text-sm">
            <thead>
              <tr className="muted text-left text-xs">
                <th className="py-1 pr-3">Thì</th><th className="py-1 pr-3">Khẳng định</th><th className="py-1 pr-3">Phủ định</th><th className="py-1">Câu hỏi</th>
              </tr>
            </thead>
            <tbody>
              {lesson.shapes.map((s) => (
                <tr key={s.form} className="border-t border-line align-top">
                  <td className="py-2 pr-3"><FormChip form={s.form} /></td>
                  <td className="py-2 pr-3">{s.affirmative}</td>
                  <td className="py-2 pr-3">{s.negative}</td>
                  <td className="py-2">{s.question}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>

      <Section title="Viết đoạn với thì này">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {prompts.map((p) => (
            <Link key={p.id} to={`/tenses/write?prompt=${p.id}`} className="card card-hover flex items-start gap-3 p-4">
              <PenLine className="mt-0.5 h-5 w-5 shrink-0 text-brand-600 dark:text-brand-300" />
              <span className="min-w-0">
                <span className="block font-display font-extrabold">{p.title}</span>
                <span className="muted line-clamp-2 text-sm">{p.prompt}</span>
              </span>
            </Link>
          ))}
        </div>
      </Section>
    </div>
  );
}

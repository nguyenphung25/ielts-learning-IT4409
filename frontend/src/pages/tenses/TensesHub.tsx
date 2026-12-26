import { useQuery } from '@tanstack/react-query';
import { Play } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { getTenses } from '../../api/tenses.ts';
import { FormChip, percent, StatTriple } from '../../components/tenses/bits.tsx';
import { FORM_META, FORM_ORDER, tenseColor } from '../../components/tenses/meta.ts';
import { Emoji3D } from '../../components/ui/Emoji3D.tsx';
import ErrorBox from '../../components/ui/ErrorBox.tsx';
import Spinner from '../../components/ui/Spinner.tsx';
import { useSpeechRecognition } from '../../hooks/useSpeechRecognition.ts';
import type { LessonId, SessionMode } from '../../types/tenses.ts';

const MODES: { key: SessionMode | 'write'; title: string; desc: string; emoji: string }[] = [
  { key: 'mixed', title: 'Trộn thì', desc: 'Xen kẽ mọi thì: nhận ra nghĩa, tự nói / gõ, sửa câu sai — giống lúc nói thật', emoji: '🎯' },
  { key: 'recognize', title: 'Nhận ra', desc: 'Nhìn / nghe động từ để đoán nghĩa', emoji: '🎧' },
  { key: 'speak', title: 'Nói phản xạ', desc: 'Nhìn gợi ý tiếng Việt, nói câu tiếng Anh thật nhanh', emoji: '🎤' },
  { key: 'type', title: 'Gõ phản xạ', desc: 'Gõ câu tiếng Anh — app chấm động từ có đúng thì', emoji: '⌨️' },
  { key: 'fix', title: 'Sửa câu sai', desc: 'Câu mắc lỗi thì người Việt hay gặp — tìm và sửa lại', emoji: '🔍' },
  { key: 'write', title: 'Viết đoạn', desc: 'Viết theo đề (có đề IELTS), app soát thì từng câu', emoji: '📝' },
];

export default function TensesHub() {
  const navigate = useNavigate();
  const q = useQuery({ queryKey: ['tenses'], queryFn: getTenses });
  const [lesson, setLesson] = useState<LessonId | ''>('');
  const [count, setCount] = useState(10);
  const { supported: canSpeak } = useSpeechRecognition();

  if (q.isPending) return <Spinner />;
  if (q.isError) return <ErrorBox error={q.error} onRetry={q.refetch} />;
  const data = q.data;

  const start = (key: (typeof MODES)[number]['key']) => {
    if (key === 'write') return navigate(`/tenses/write${lesson ? `?lesson=${lesson}` : ''}`);
    const params = new URLSearchParams({ mode: key, count: String(count) });
    if (lesson) params.set('lesson', lesson);
    navigate(`/tenses/practice?${params}`);
  };

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <header className="relative overflow-hidden rounded-3xl bg-hero p-6 text-white shadow-glow [--hero-glow:var(--color-sky-400)] sm:p-8">
        <Emoji3D emoji="⏳" size={96} className="absolute right-4 top-4 rotate-[8deg] max-sm:hidden" />
        <h1 className="text-2xl font-black sm:text-3xl">Thì — hiểu nghĩa, nói phản xạ</h1>
        <p className="mt-1 max-w-xl text-sm text-white/90 sm:pr-10">
          Học 6 ý nghĩa thay vì 12 công thức: hiểu bằng trục thời gian → nhận ra trong câu thật → nói và viết thật nhanh.
        </p>
        <button type="button" className="btn-ghost mt-4" onClick={() => navigate('/tenses/practice?mode=mixed&count=10')}>
          <Play className="h-4 w-4 fill-current" /> Bắt đầu trộn thì
        </button>
        <div className="mt-4 max-w-md rounded-2xl bg-surface p-3">
          <StatTriple stats={data.stats} />
        </div>
      </header>

      <section className="space-y-3">
        <h2 className="text-lg font-extrabold">1. Hiểu theo ý nghĩa</h2>
        <p className="muted text-sm">Mỗi bài một ý: trục thời gian, câu hỏi kiểm tra, cặp câu dễ nhầm và bẫy hay gặp. Học theo thứ tự từ trên xuống.</p>
        <div className="stagger grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {data.lessons.map((l) => (
            <Link key={l.id} to={`/tenses/${l.id}`} className="card card-hover flex flex-col gap-3 p-4">
              <div className="flex items-start gap-3">
                <Emoji3D emoji={l.emoji} size={40} />
                <span className="min-w-0">
                  <span className="block font-display text-[17px] font-extrabold">{l.order}. {l.title}</span>
                  <span className="muted line-clamp-3 text-sm">{l.summary || l.idea}</span>
                </span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {l.forms.map((f) => <FormChip key={f} form={f} />)}
              </div>
              <div className="mt-auto"><StatTriple stats={l.stats} /></div>
            </Link>
          ))}
        </div>
      </section>

      <section className="space-y-3">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <h2 className="text-lg font-extrabold">2. Luyện phản xạ</h2>
          <div className="flex flex-wrap items-center gap-2">
            <select className="input w-auto" value={lesson} onChange={(e) => setLesson(e.target.value as LessonId | '')} aria-label="Luyện thì nào">
              <option value="">Mọi thì</option>
              {data.lessons.map((l) => <option key={l.id} value={l.id}>{l.order}. {l.title}</option>)}
            </select>
            <select className="input w-auto" value={count} onChange={(e) => setCount(Number(e.target.value))} aria-label="Số câu">
              <option value={10}>10 câu</option>
              <option value={20}>20 câu</option>
            </select>
          </div>
        </div>
        <div className="stagger grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {MODES.map((m) => {
            const off = m.key === 'speak' && !canSpeak;
            return (
              <button key={m.key} type="button" onClick={() => start(m.key)} disabled={off}
                className="card card-hover flex items-start gap-3 p-4 text-left disabled:opacity-55">
                <Emoji3D emoji={m.emoji} size={36} />
                <span className="min-w-0">
                  <span className="block font-display text-[17px] font-extrabold">{m.title}</span>
                  <span className="muted block text-sm">{m.desc}</span>
                  {off && <span className="error block text-xs font-semibold">Cần Chrome hoặc Edge (nhận dạng giọng nói)</span>}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      <section className="card flex flex-col gap-4 sm:flex-row sm:items-center">
        <Emoji3D emoji="🔎" size={56} />
        <div className="min-w-0 flex-1">
          <h2 className="text-lg font-extrabold">Thấy thì trong video thật: Kính thì</h2>
          <p className="muted text-sm">Khi xem video, bật nút <b className="text-ink">“Kính thì”</b>: động từ trong phụ đề được tô màu theo thì.</p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {FORM_ORDER.slice(0, 9).map((f) => <FormChip key={f} form={f} />)}
          </div>
        </div>
        <Link to="/explore" className="btn-ghost">Chọn video</Link>
      </section>

      <section className="card space-y-3">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-lg font-extrabold">Tiến bộ theo từng thì</h2>
          <p className="muted text-xs">{data.stats.attempts} lượt luyện · {data.totals.writings} bài viết · {data.totals.items} câu luyện, {data.totals.prompts} đề viết</p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-96 text-sm">
            <thead>
              <tr className="muted text-left text-xs">
                <th className="py-1 pr-3">Thì</th><th className="py-1 pr-3">Hiểu</th><th className="py-1 pr-3">Dùng</th>
                <th className="py-1 pr-3">Nắm vững</th><th className="py-1">Lượt</th>
              </tr>
            </thead>
            <tbody>
              {data.forms.map((f) => (
                <tr key={f.form} className="border-t border-line">
                  <td className="py-2 pr-3 font-semibold">
                    <span className="mr-2 inline-block h-2.5 w-2.5 rounded-full" style={{ background: tenseColor(f.form) }} />
                    {FORM_META[f.form].label}
                  </td>
                  <td className="py-2 pr-3">{percent(f.understand)}</td>
                  <td className="py-2 pr-3">{percent(f.use)}</td>
                  <td className="py-2 pr-3">{percent(f.mastery)}</td>
                  <td className="muted py-2">{f.attempts}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="muted text-xs">
          <b>Hiểu</b>: % câu nhận ra đúng · <b>Dùng</b>: % câu tự nói / gõ đúng ngay lần đầu · <b>Nắm vững</b>: % câu trong kho mà lần làm gần nhất là đúng.
        </p>
      </section>
    </div>
  );
}

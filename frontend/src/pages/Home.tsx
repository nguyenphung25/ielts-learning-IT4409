import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router';
import {
  ArrowUpRight, BookMarked, BookOpenText, CheckCircle2, Circle, Compass, Dumbbell, Flame, Layers, Mic, RotateCcw,
  Trophy, Zap,
} from 'lucide-react';
import { api } from '../lib/api.ts';
import type { HomeSummary } from '../types/home.ts';
import { useAuth } from '../hooks/useAuth.ts';
import Spinner from '../components/ui/Spinner.tsx';
import ErrorBox from '../components/ui/ErrorBox.tsx';

function XpChart({ data }: { data: HomeSummary }) {
  const [range, setRange] = useState<7 | 14>(7);
  const days = range === 7 ? data.last7 : data.last14;
  const max = Math.max(1, ...days.map((d) => d.xp));
  const sum = days.reduce((total, day) => total + day.xp, 0);
  const stats = data.todayStats;
  const chips = [
    { label: 'Lượt ôn', value: stats.reviews },
    { label: 'Từ mới', value: stats.newWords },
    { label: 'Phút xem', value: Math.floor(stats.watchSeconds / 60) },
    { label: 'Shadowing', value: stats.shadow },
    { label: 'Chính tả', value: stats.dictation },
  ];
  // Chế độ 14 ngày trên màn hình hẹp: ẩn bớt nhãn để không chồng chữ
  const crowded = range === 14;
  return (
    <section className="card sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-extrabold">{range} ngày qua</h2>
        <div className="flex items-center gap-3">
          <span className="font-bold text-indigo-700 dark:text-indigo-300">{sum} XP</span>
          <div role="group" aria-label="Khoảng thời gian" className="flex gap-1">
            {([7, 14] as const).map((n) => (
              <button key={n} type="button" aria-pressed={range === n} onClick={() => setRange(n)}
                className={`${range === n ? 'btn-primary' : 'btn-ghost'} px-3 text-sm`}>{n} ngày</button>
            ))}
          </div>
        </div>
      </div>
      <ol className={`mt-6 grid ${crowded ? 'grid-cols-14 gap-1 sm:gap-2' : 'grid-cols-7 gap-2 sm:gap-4'}`}>
        {days.map(({ day, xp }, i) => {
          const isToday = i === days.length - 1;
          const hideDate = crowded && (days.length - 1 - i) % 3 !== 0;
          return (
            <li key={day} className="flex min-w-0 flex-col items-center gap-2 text-xs font-bold sm:text-sm">
              <span className={`tabular-nums ${crowded ? 'max-sm:sr-only' : ''}`}>{xp}<span className="sr-only"> XP</span></span>
              <div title={`${xp} XP`} className="flex h-28 w-full max-w-12 items-end overflow-hidden rounded-lg bg-slate-100 dark:bg-slate-800">
                <div className="w-full rounded-lg bg-indigo-500" style={{ height: `${100 * xp / max}%` }} />
              </div>
              <time dateTime={day}
                className={`whitespace-nowrap ${isToday ? 'text-indigo-700 dark:text-indigo-300' : 'muted'} ${hideDate ? 'max-lg:invisible' : ''}`}>
                {isToday ? 'Nay' : day.slice(5).split('-').reverse().join('/')}
              </time>
            </li>
          );
        })}
      </ol>
      <h3 className="mt-5 text-sm font-extrabold">Hôm nay bạn đã luyện</h3>
      <ul className="mt-2 flex flex-wrap gap-2">
        {chips.map(({ label, value }) => (
          <li key={label} className="rounded-full bg-slate-100 px-3 py-1.5 text-sm font-bold dark:bg-slate-800">
            <span className="muted">{label}</span> <span className="tabular-nums">{value}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

const STEPS = {
  review: { title: 'Ôn thẻ FSRS', hint: 'Ôn hết thẻ đến hạn hoặc ít nhất 5 lượt', to: '/review', action: 'Ôn tập', icon: RotateCcw },
  video: { title: 'Xem video và luyện nghe nói', hint: 'Xem 2 phút, hoặc làm 1 câu shadowing / chính tả', to: '/explore', action: 'Xem video', icon: Mic },
  practice: { title: 'Luyện tập hoặc học từ mới', hint: 'Làm 1 bài luyện tập hoặc lưu 3 từ mới', to: '/practice', action: 'Luyện tập', icon: Dumbbell },
};

function TodayPlan({ plan }: { plan: HomeSummary['plan'] }) {
  const completed = plan.filter((step) => step.done).length;
  return (
    <section className="card sm:p-6">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-lg font-extrabold">Lộ trình học hôm nay</h2>
        <span className="font-bold text-indigo-700 dark:text-indigo-300">{completed}/{plan.length} bước</span>
      </div>
      {completed === plan.length && <p className="muted mt-1 text-sm">Bạn đã hoàn thành lộ trình hôm nay. Tuyệt vời!</p>}
      <ol className="mt-4 space-y-3">
        {plan.map(({ id, done }) => {
          const { title, hint, to, action, icon: Icon } = STEPS[id];
          return (
            <li key={id} className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 p-3 dark:border-slate-700">
              {done
                ? <CheckCircle2 className="shrink-0 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                : <Circle className="shrink-0 text-slate-400" aria-hidden="true" />}
              <div className="min-w-0 flex-1 basis-48">
                <p className="font-extrabold">{title}</p>
                <p className="muted text-sm">{hint}</p>
              </div>
              <span className={`rounded-full px-2.5 py-1 text-xs font-bold ${done
                ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                : 'bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-200'}`}>
                {done ? 'Đã xong' : 'Chưa xong'}
              </span>
              <Link to={to} className={done ? 'btn-ghost' : 'btn-primary'}><Icon size={18} />{action}</Link>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

export default function Home() {
  const { user } = useAuth();
  const q = useQuery({ queryKey: ['home'], queryFn: () => api.get<HomeSummary>('/home'), staleTime: 0 });
  if (q.isPending) return <Spinner />;
  if (q.error) return <ErrorBox error={q.error} onRetry={q.refetch} />;
  const h = q.data;

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-3xl font-black tracking-tight wrap-anywhere">Chào {user?.name}!</h1>
        <p className="muted mt-1">{h.dueCount ? `Bạn có ${h.dueCount} thẻ đến hạn ôn tập.` : 'Bạn chưa có thẻ nào đến hạn ôn tập.'}</p>
      </header>
      <section className="grid grid-cols-2 gap-3 lg:grid-cols-5 lg:gap-5" aria-label="Tiến độ học">
        <div className="col-span-2 rounded-2xl bg-indigo-600 p-5 text-white">
          <div className="flex items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 text-xl font-black"><Trophy size={22} />Cấp {h.level}</h2>
            <span className="text-sm font-bold">Tổng {h.xpTotal} XP</span>
          </div>
          <div className="mt-5 h-2 overflow-hidden rounded-full bg-indigo-400">
            <div className="h-full rounded-full bg-amber-300" style={{ width: `${100 * h.current / h.needed}%` }} />
          </div>
          <p className="mt-2 text-sm">Còn {h.needed - h.current} XP để lên cấp {h.level + 1}</p>
        </div>
        <div className="card">
          <Flame className="text-orange-500" />
          <p className="mt-2 text-2xl font-black">{h.streak} ngày</p>
          <p className="muted text-sm">Chuỗi ngày học</p>
        </div>
        <div className="card">
          <Zap className="text-amber-500" />
          <p className="mt-2 text-2xl font-black">{h.xpToday} XP</p>
          <p className="muted text-sm">Hôm nay · mục tiêu {h.dailyGoal} XP</p>
          <div role="progressbar" aria-label="Mục tiêu XP hôm nay" aria-valuemin={0} aria-valuemax={h.dailyGoal}
            aria-valuenow={Math.min(h.xpToday, h.dailyGoal)}
            className="mt-2 h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
            <div className={`h-full rounded-full ${h.xpToday >= h.dailyGoal ? 'bg-emerald-500' : 'bg-amber-400'}`}
              style={{ width: `${Math.min(100, 100 * h.xpToday / h.dailyGoal)}%` }} />
          </div>
        </div>
        <div className="card col-span-2 lg:col-span-1">
          <BookMarked className="text-emerald-500" />
          <p className="mt-2 text-2xl font-black">{h.vocabStats.total} từ</p>
          <p className="muted text-sm">Đã lưu · {h.vocabStats.known} đã thuộc</p>
        </div>
      </section>
      <TodayPlan plan={h.plan} />
      <XpChart data={h} />
      <nav aria-label="Học nhanh" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {[
          { to: '/review', label: `Ôn tập (${h.dueCount})`, icon: RotateCcw },
          { to: '/explore', label: 'Xem video', icon: Compass },
          { to: '/topics', label: 'Bộ từ chủ đề', icon: Layers },
          { to: '/practice', label: 'Luyện tập', icon: Dumbbell },
          { to: '/fluency', label: 'Luyện nói trôi chảy', icon: Mic },
          { to: '/glossary', label: 'Giải thích thuật ngữ', icon: BookOpenText },
        ].map(({ to, label, icon: Icon }) => (
          <Link key={to} to={to} className="card flex items-center gap-3 font-extrabold hover:border-indigo-400">
            <Icon className="shrink-0 text-indigo-500" size={22} />{label}
            <ArrowUpRight className="ml-auto shrink-0 text-slate-400" size={18} />
          </Link>
        ))}
      </nav>
    </div>
  );
}

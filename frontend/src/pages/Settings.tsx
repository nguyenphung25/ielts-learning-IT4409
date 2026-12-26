import { useState, type FormEvent, type ReactNode } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { changePassword, getSettings, saveSettings, updateProfile, type UserSettings } from '../api/settings.ts';
import { useAuth } from '../hooks/useAuth.ts';
import { useTheme, type Theme } from '../hooks/useTheme.ts';
import { cn } from '../lib/cn.ts';
import { Emoji3D } from '../components/ui/Emoji3D.tsx';
import PushCard from '../components/settings/PushCard.tsx';
import ErrorBox from '../components/ui/ErrorBox.tsx';
import Spinner from '../components/ui/Spinner.tsx';

const THEMES: [Theme, string][] = [['light', 'Sáng'], ['dark', 'Tối'], ['system', 'Hệ thống']];

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block space-y-1">
      <span className="text-sm font-bold">{label}</span>
      {children}
    </label>
  );
}

function ProfileForm({ name: initial, email }: { name: string; email: string }) {
  const [name, setName] = useState(initial);
  const qc = useQueryClient();
  const save = useMutation({
    mutationFn: () => updateProfile(name),
    onSuccess: ({ user }) => {
      qc.setQueryData(['me'], user);
      setName(user.name);
      toast.success('Đã đổi tên');
    },
    onError: (e) => toast.error(e.message),
  });
  return (
    <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
      <p className="text-sm text-muted">{email}</p>
      <Field label="Tên hiển thị">
        <input className="input" value={name} onChange={(e) => setName(e.target.value)} required autoComplete="name" />
      </Field>
      <button className="btn-primary" disabled={save.isPending || !name.trim()}>Lưu tên</button>
    </form>
  );
}

function PasswordForm({ email }: { email: string }) {
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [again, setAgain] = useState('');
  const save = useMutation({
    mutationFn: () => changePassword(current, next),
    onSuccess: () => {
      setCurrent('');
      setNext('');
      setAgain('');
      toast.success('Đã đổi mật khẩu. Các thiết bị khác đã đăng xuất.');
    },
    onError: (e) => toast.error(e.message),
  });
  function submit(e: FormEvent) {
    e.preventDefault();
    if (next !== again) return void toast.error('Mật khẩu nhập lại không khớp');
    save.mutate();
  }
  return (
    <form className="space-y-3 border-t border-line pt-4" onSubmit={submit}>
      {/* Giúp trình quản lý mật khẩu biết đang đổi cho tài khoản nào */}
      <input type="email" autoComplete="username" value={email} readOnly hidden />
      <Field label="Mật khẩu hiện tại">
        <input className="input" type="password" autoComplete="current-password" required
          value={current} onChange={(e) => setCurrent(e.target.value)} />
      </Field>
      <Field label="Mật khẩu mới (ít nhất 8 ký tự)">
        <input className="input" type="password" autoComplete="new-password" required minLength={8}
          value={next} onChange={(e) => setNext(e.target.value)} />
      </Field>
      <Field label="Nhập lại mật khẩu mới">
        <input className="input" type="password" autoComplete="new-password" required minLength={8}
          value={again} onChange={(e) => setAgain(e.target.value)} />
      </Field>
      <button className="btn-primary" disabled={save.isPending}>Đổi mật khẩu</button>
    </form>
  );
}

function GoalForm({ initial }: { initial: UserSettings }) {
  const [goal, setGoal] = useState(String(initial.dailyGoal));
  const [newPerDay, setNewPerDay] = useState(String(initial.newPerDay));
  const [rate, setRate] = useState(initial.ttsRate);
  const qc = useQueryClient();
  const save = useMutation({
    mutationFn: () => saveSettings({ dailyGoal: Number(goal), newPerDay: Number(newPerDay), ttsRate: rate }),
    onSuccess: (data) => {
      qc.setQueryData(['settings'], data);
      qc.invalidateQueries({ queryKey: ['home'] });
      qc.invalidateQueries({ queryKey: ['progress'] });
      toast.success('Đã lưu mục tiêu học tập');
    },
    onError: (e) => toast.error(e.message),
  });
  return (
    <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); save.mutate(); }}>
      <Field label="Mục tiêu XP mỗi ngày (10–500)">
        <input className="input" type="number" min={10} max={500} required value={goal}
          onChange={(e) => setGoal(e.target.value)} />
      </Field>
      <Field label="Số thẻ mới mỗi ngày (1–100)">
        <input className="input" type="number" min={1} max={100} required value={newPerDay}
          onChange={(e) => setNewPerDay(e.target.value)} />
      </Field>
      <Field label={`Tốc độ đọc: ${rate.toFixed(2)}×`}>
        <input className="w-full accent-brand-600" type="range" min={0.5} max={1.5} step={0.05} value={rate}
          onChange={(e) => setRate(Number(e.target.value))} />
      </Field>
      <button className="btn-primary" disabled={save.isPending}>Lưu mục tiêu</button>
    </form>
  );
}

export default function Settings({ extra }: { extra?: ReactNode }) {
  const { user } = useAuth();
  const { theme, setTheme } = useTheme();
  const settings = useQuery({ queryKey: ['settings'], queryFn: getSettings });

  return (
    <div className="space-y-5">
      <header className="relative overflow-hidden rounded-3xl bg-hero px-5 py-7 text-white shadow-glow sm:px-8">
        <div className="flex items-center gap-3">
          <h1 className="min-w-0 flex-1 font-display text-2xl font-black sm:text-3xl">Cài đặt</h1>
          <Emoji3D emoji="⚙️" size={48} />
        </div>
        <p className="mt-1 text-sm text-white/85">Tài khoản, mục tiêu học tập và giao diện.</p>
      </header>

      <div className="grid items-start gap-4 lg:grid-cols-2">
        <section className="card space-y-4">
          <h2 className="font-display text-lg font-extrabold">Tài khoản</h2>
          {user && (
            <>
              <ProfileForm key={user.id} name={user.name} email={user.email} />
              <PasswordForm email={user.email} />
            </>
          )}
        </section>

        <div className="space-y-4">
          <section className="card space-y-4">
            <h2 className="font-display text-lg font-extrabold">Mục tiêu học tập</h2>
            {settings.isLoading && <Spinner />}
            {settings.error && <ErrorBox error={settings.error} onRetry={() => settings.refetch()} />}
            {settings.data && <GoalForm initial={settings.data} />}
          </section>

          <section className="card space-y-3">
            <h2 className="font-display text-lg font-extrabold">Giao diện</h2>
            <div className="flex gap-1 rounded-2xl bg-surface-2 p-1" role="group" aria-label="Giao diện">
              {THEMES.map(([key, label]) => (
                <button key={key} type="button" aria-pressed={theme === key}
                  className={cn('flex-1 rounded-xl px-4 py-2 font-display text-sm font-extrabold transition',
                    theme === key ? 'bg-surface text-ink shadow-soft' : 'text-muted hover:text-ink')}
                  onClick={() => {
                    setTheme(key);
                    toast.success(`Giao diện: ${label}`);
                  }}>
                  {label}
                </button>
              ))}
            </div>
          </section>

          <PushCard />

          {extra}
        </div>
      </div>
    </div>
  );
}

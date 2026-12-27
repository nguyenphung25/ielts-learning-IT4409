import { useCallback, useId, useState, useSyncExternalStore, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { BookMarked, Eye, EyeOff, Languages, Layers, Mic, Shapes, ShieldCheck } from 'lucide-react';
import { toast } from 'sonner';
import { Scene3D } from '../components/three/Scene3D.tsx';
import { useLogin } from '../hooks/useAuth.ts';
import { api } from '../lib/api.ts';
import { cn } from '../lib/cn.ts';

function safeNext(next: string | null) {
  return next && next.startsWith('/') && !next.startsWith('//') && !next.startsWith('/login') && !next.startsWith('/register') ? next : '/';
}

const FEATURES = [
  { icon: Mic, text: 'Nói đuổi (shadowing) & chép chính tả với video YouTube' },
  { icon: Languages, text: 'Bấm vào từ để tra nghĩa đúng theo câu trong video' },
  { icon: Layers, text: 'Thẻ ghi nhớ tự hẹn ngày ôn đúng lúc bạn sắp quên' },
  { icon: Shapes, text: '26 bộ từ vựng IELTS theo chủ đề' },
  { icon: BookMarked, text: 'Sổ từ vựng riêng, đồng bộ trên mọi thiết bị dùng chung máy chủ' },
];

const STRENGTH = [
  { label: 'Quá yếu', bar: 'bg-rose-500' },
  { label: 'Yếu', bar: 'bg-orange-500' },
  { label: 'Trung bình', bar: 'bg-amber-500' },
  { label: 'Khá mạnh', bar: 'bg-lime-500' },
  { label: 'Mạnh', bar: 'bg-emerald-500' },
];

const FIELD = 'input h-11 text-sm focus:border-brand-400 focus:ring-4 focus:ring-brand-500/15';

function strength(password: string) {
  const score = [
    password.length >= 8,
    password.length >= 12,
    /[a-z]/.test(password) && /[A-Z]/.test(password),
    /\d/.test(password),
    /[^A-Za-z0-9]/.test(password),
  ].filter(Boolean).length;
  return Math.min(4, score);
}

function useMediaQuery(query: string) {
  const subscribe = useCallback((listener: () => void) => {
    const media = window.matchMedia(query);
    media.addEventListener('change', listener);
    return () => media.removeEventListener('change', listener);
  }, [query]);
  return useSyncExternalStore(subscribe, () => window.matchMedia(query).matches);
}

function PasswordInput({ id, value, onChange, autoComplete, placeholder, minLength }: {
  id: string; value: string; onChange: (value: string) => void; autoComplete: string; placeholder?: string; minLength?: number;
}) {
  const [show, setShow] = useState(false);
  return (
    <div className="relative">
      <input id={id} type={show ? 'text' : 'password'} value={value} onChange={(e) => onChange(e.target.value)}
        autoComplete={autoComplete} placeholder={placeholder} minLength={minLength} maxLength={200} required
        className={cn(FIELD, 'pr-11')} />
      <button type="button" onClick={() => setShow((v) => !v)} aria-label={show ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
        className="absolute top-1/2 right-1.5 -translate-y-1/2 rounded-lg p-2 text-muted hover:text-ink">
        {show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
      </button>
    </div>
  );
}

export default function Auth({ register = false }: { register?: boolean }) {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const login = useLogin(register ? 'register' : 'login');
  const status = useQuery({
    queryKey: ['auth-status'],
    queryFn: () => api.get<{ hasUsers: boolean; registrationOpen: boolean }>('/auth/status'),
    staleTime: 30_000,
  });
  const id = useId();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [remember, setRemember] = useState(true);
  const [mismatch, setMismatch] = useState(false);
  // Chỉ dựng một cảnh 3D: khung trái (màn hình rộng) hoặc bản gọn trên form (màn hình hẹp)
  const wide = useMediaQuery('(min-width: 1024px)');
  const score = strength(password);
  const next = safeNext(params.get('next'));
  const closed = register && status.data && !status.data.registrationOpen;
  const forAdmin = !register && next.startsWith('/admin');
  const title = register ? 'Tạo tài khoản' : 'Đăng nhập';
  const error = mismatch ? 'Mật khẩu nhập lại không khớp.' : login.error?.message;

  function submit(event: FormEvent) {
    event.preventDefault();
    const bad = register && password !== confirm;
    setMismatch(bad);
    if (bad) return;
    // mutateAsync: đăng nhập xong trang này bị gỡ ngay, callback của mutate() sẽ không chạy
    login.mutateAsync(register ? { name, email, password, remember } : { email, password, remember }).then(
      ({ user }) => {
        toast.success(register ? `Chào mừng ${user.name} 🎉` : `Chào mừng trở lại, ${user.name}!`);
        navigate(next, { replace: true });
      },
      () => {}, // lỗi hiển thị qua login.error
    );
  }

  return (
    <div className="flex min-h-dvh bg-bg">
      <aside className="relative hidden w-[46%] overflow-hidden bg-hero px-12 py-10 text-white lg:flex lg:flex-col">
        <div className="relative flex items-center gap-3">
          <img src="/favicon.svg" alt="" className="h-11 w-11 rounded-2xl bg-white/15 p-0.5" />
          <span className="font-display text-2xl font-black tracking-tight">IELTS Learn</span>
        </div>
        {wide && <Scene3D className="-mx-12 my-2 min-h-56 flex-1" />}
        <div className="relative">
          <h2 className="max-w-md text-4xl leading-tight font-black">Học tiếng Anh qua video bạn thích — mỗi ngày một chút.</h2>
          <ul className="stagger mt-6 space-y-3">
            {FEATURES.map(({ icon: Icon, text }) => (
              <li key={text} className="flex items-center gap-3 text-[15px] text-white/90">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-white/15 shadow-[inset_0_1px_0_rgb(255_255_255/0.3)] ring-1 ring-white/20">
                  <Icon className="size-5" />
                </span>
                {text}
              </li>
            ))}
          </ul>
        </div>
        <p className="relative pt-8 text-sm text-white/70">Dữ liệu học của bạn được lưu trên máy chủ của chính bạn.</p>
      </aside>

      <main className="flex flex-1 items-center justify-center px-4 py-10 sm:px-8">
        <div className="w-full max-w-md">
          <div className="flex items-center gap-2.5 lg:hidden">
            <img src="/favicon.svg" alt="" className="h-10 w-10 rounded-xl" />
            <span className="font-display text-xl font-black">
              IELTS <span className="text-brand-600 dark:text-brand-300">Learn</span>
            </span>
          </div>
          {!wide && <Scene3D compact className="-mx-4 my-2 h-40 sm:h-48" />}
          {wide && <div className="mb-8" />}
          <h1 className="text-3xl font-extrabold tracking-tight text-ink">{title}</h1>
          <p className="mt-1.5 text-muted">
            {register ? 'Bắt đầu lưu sổ từ, chuỗi ngày học và tiến độ của riêng bạn.' : 'Tiếp tục hành trình học tiếng Anh của bạn.'}
          </p>

          {forAdmin && (
            <p className="mt-4 flex items-center gap-2 rounded-2xl border border-brand-200 bg-brand-50 px-4 py-3 text-sm font-medium text-brand-800 dark:border-brand-800 dark:bg-brand-500/10 dark:text-brand-200">
              <ShieldCheck className="size-4 shrink-0" />
              Đăng nhập bằng tài khoản quản trị để truy cập trang Quản trị (/admin).
            </p>
          )}
          {closed && (
            <p className="mt-4 rounded-2xl bg-amber-50 p-4 text-sm text-amber-800 dark:bg-amber-500/10 dark:text-amber-200">
              Máy chủ này đang tắt đăng ký tài khoản mới. Hãy đăng nhập bằng tài khoản có sẵn.
            </p>
          )}

          <form onSubmit={submit} className="mt-6 space-y-4">
            {register && (
              <div className="space-y-1.5">
                <label htmlFor={`${id}name`} className="text-sm font-semibold text-ink">Tên hiển thị</label>
                <input id={`${id}name`} value={name} onChange={(e) => setName(e.target.value)} autoComplete="name"
                  placeholder="VD: Minh Anh" required maxLength={60} autoFocus className={FIELD} />
              </div>
            )}
            <div className="space-y-1.5">
              <label htmlFor={`${id}email`} className="text-sm font-semibold text-ink">Email</label>
              <input id={`${id}email`} type="email" value={email} onChange={(e) => setEmail(e.target.value)}
                autoComplete={register ? 'email' : 'username'} placeholder="ban@example.com" required autoFocus={!register}
                className={FIELD} />
            </div>
            <div className="space-y-1.5">
              <label htmlFor={`${id}password`} className="text-sm font-semibold text-ink">Mật khẩu</label>
              <PasswordInput id={`${id}password`} value={password} onChange={setPassword}
                autoComplete={register ? 'new-password' : 'current-password'}
                placeholder={register ? 'Ít nhất 8 ký tự' : undefined} minLength={register ? 8 : undefined} />
              {register && password && (
                <div className="flex items-center gap-2 pt-1" aria-live="polite">
                  <div className="flex flex-1 gap-1">
                    {[0, 1, 2, 3].map((i) => (
                      <span key={i} className={cn('h-1.5 flex-1 rounded-full', i < score ? STRENGTH[score].bar : 'bg-surface-3')} />
                    ))}
                  </div>
                  <span className="text-xs font-semibold text-muted">{STRENGTH[score].label}</span>
                </div>
              )}
            </div>
            {register && (
              <div className="space-y-1.5">
                <label htmlFor={`${id}confirm`} className="text-sm font-semibold text-ink">Nhập lại mật khẩu</label>
                <PasswordInput id={`${id}confirm`} value={confirm} onChange={setConfirm} autoComplete="new-password" />
              </div>
            )}
            <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-muted">
              <label className="flex cursor-pointer items-center gap-2.5 select-none">
                <input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)}
                  className="size-4 rounded accent-brand-600" />
                Ghi nhớ đăng nhập (30 ngày)
              </label>
              {!register && (
                <details className="text-right">
                  <summary className="cursor-pointer list-none font-semibold text-brand-600 hover:underline dark:text-brand-300">
                    Quên mật khẩu?
                  </summary>
                  <p className="mt-1.5 max-w-xs rounded-xl bg-surface-2 p-2.5 text-left text-xs text-muted">
                    Ứng dụng không dùng email tự động. Hãy liên hệ quản trị viên lớp/nhóm để đặt lại mật khẩu cho tài khoản của bạn.
                  </p>
                </details>
              )}
            </div>
            {error && (
              <p role="alert" className="rounded-xl bg-rose-50 px-3.5 py-2.5 text-sm font-medium text-rose-700 dark:bg-rose-500/10 dark:text-rose-300">
                {error}
              </p>
            )}
            <button type="submit" className="btn-primary h-12 w-full px-6 text-base" disabled={login.isPending || Boolean(closed)}>
              {login.isPending && <span className="size-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />}
              {title}
            </button>
          </form>

          <p className="mt-6 text-center text-sm text-muted">
            {register ? 'Đã có tài khoản? ' : 'Chưa có tài khoản? '}
            <Link to={register ? '/login' : '/register'} className="font-semibold text-brand-600 hover:underline dark:text-brand-300">
              {register ? 'Đăng nhập' : 'Tạo tài khoản mới'}
            </Link>
          </p>
        </div>
      </main>
    </div>
  );
}

import { useCallback, useEffect, useId, useState, useSyncExternalStore, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { useMutation, useQuery } from '@tanstack/react-query';
import { ArrowLeft, BookMarked, Eye, EyeOff, KeyRound, Languages, Layers, MailCheck, Mic, Shapes, ShieldCheck } from 'lucide-react';
import { toast } from 'sonner';
import { Scene3D } from '../components/three/Scene3D.tsx';
import { useLogin, useVerifyEmail } from '../hooks/useAuth.ts';
import { api, ApiError } from '../lib/api.ts';
import { cn } from '../lib/cn.ts';

function safeNext(next: string | null) {
  return next && next.startsWith('/') && !next.startsWith('//') && !next.startsWith('/login') && !next.startsWith('/register') && !next.startsWith('/forgot-password') ? next : '/';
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
const OTP_FIELD = 'input h-13 text-center font-mono text-2xl font-black tracking-[0.45em] focus:border-brand-400 focus:ring-4 focus:ring-brand-500/15';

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

function useCooldown() {
  const [left, setLeft] = useState(0);
  useEffect(() => {
    if (left <= 0) return;
    const id = window.setInterval(() => setLeft((s) => Math.max(0, s - 1)), 1000);
    return () => window.clearInterval(id);
  }, [left]);
  return { left, start: (sec = 60) => setLeft(sec) };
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

function DevCodeBanner({ code }: { code?: string }) {
  if (!code) return null;
  return (
    <p className="rounded-xl border border-amber-400/40 bg-amber-500/10 px-3.5 py-2.5 text-xs font-medium text-amber-800 dark:text-amber-200">
      Chế độ local dev (chưa cấu hình <code>RESEND_API_KEY</code>) — mã OTP thử nghiệm: <strong className="font-mono text-sm">{code}</strong>
    </p>
  );
}

function VerifyEmailView({
  email, remember, next, initialDevCode, initialCooldown = 60, onBack,
}: {
  email: string; remember: boolean; next: string; initialDevCode?: string; initialCooldown?: number; onBack: () => void;
}) {
  const id = useId();
  const navigate = useNavigate();
  const [code, setCode] = useState('');
  const [devCode, setDevCode] = useState(initialDevCode);
  const cooldown = useCooldown();
  const verify = useVerifyEmail();
  const resend = useMutation({
    mutationFn: () => api.post<{ ok: true; devCode?: string }>('/auth/resend-verification', { email }),
    onSuccess: (d) => {
      verify.reset();
      if (d.devCode) setDevCode(d.devCode);
      cooldown.start(60);
      toast.success('Đã gửi lại mã xác thực 6 số.');
    },
  });

  useEffect(() => {
    if (initialCooldown > 0) cooldown.start(initialCooldown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function submit(e: FormEvent) {
    e.preventDefault();
    verify.mutateAsync({ email, code: code.trim(), remember }).then(
      ({ user }) => {
        toast.success(`Xác thực thành công! Chào mừng ${user.name} 🎉`);
        navigate(next, { replace: true });
      },
      () => {},
    );
  }

  return (
    <>
      <div className="mb-3 inline-flex size-12 items-center justify-center rounded-2xl bg-brand-500/15 text-brand-600 dark:text-brand-300">
        <MailCheck className="size-6" />
      </div>
      <h1 className="text-3xl font-extrabold tracking-tight text-ink">Xác thực email</h1>
      <p className="mt-1.5 text-sm text-muted">
        Nhập mã OTP 6 số đã gửi tới <strong className="text-ink">{email}</strong> (có hiệu lực trong 15 phút).
      </p>

      <form onSubmit={submit} className="mt-6 space-y-4">
        <DevCodeBanner code={devCode} />
        <div className="space-y-1.5">
          <label htmlFor={`${id}otp`} className="text-sm font-semibold text-ink">Mã xác thực (6 chữ số)</label>
          <input
            id={`${id}otp`}
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={6}
            placeholder="000000"
            value={code}
            onChange={(e) => {
              setCode(e.target.value.replace(/\D/g, '').slice(0, 6));
              if (verify.error) verify.reset();
              if (resend.error) resend.reset();
            }}
            required
            autoFocus
            className={OTP_FIELD}
          />
        </div>

        {(verify.error || resend.error) && (
          <p role="alert" className="rounded-xl bg-rose-50 px-3.5 py-2.5 text-sm font-medium text-rose-700 dark:bg-rose-500/10 dark:text-rose-300">
            {(verify.error ?? resend.error)!.message}
          </p>
        )}

        <button type="submit" className="btn-primary h-12 w-full px-6 text-base" disabled={code.length !== 6 || verify.isPending}>
          {verify.isPending && <span className="size-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />}
          Xác thực & đăng nhập
        </button>
      </form>

      <div className="mt-5 flex flex-wrap items-center justify-between gap-2 text-sm">
        <button type="button" onClick={onBack} className="inline-flex items-center gap-1 font-semibold text-muted hover:text-ink">
          <ArrowLeft className="size-4" /> Quay lại
        </button>
        <button
          type="button"
          disabled={cooldown.left > 0 || resend.isPending}
          onClick={() => resend.mutate()}
          className="font-semibold text-brand-600 hover:underline disabled:text-muted disabled:no-underline dark:text-brand-300"
        >
          {cooldown.left > 0 ? `Gửi lại mã (${cooldown.left}s)` : resend.isPending ? 'Đang gửi…' : 'Gửi lại mã'}
        </button>
      </div>
    </>
  );
}

function ForgotPasswordView() {
  const id = useId();
  const navigate = useNavigate();
  const [step, setStep] = useState<'email' | 'reset'>('email');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [mismatch, setMismatch] = useState(false);
  const [devCode, setDevCode] = useState<string | undefined>();
  const [info, setInfo] = useState('');
  const cooldown = useCooldown();
  const score = strength(newPassword);

  const sendCode = useMutation({
    mutationFn: () => api.post<{ ok: true; message: string; devCode?: string }>('/auth/forgot-password', { email }),
    onSuccess: (d) => {
      reset.reset();
      setInfo(d.message);
      setDevCode(d.devCode);
      setStep('reset');
      cooldown.start(60);
      toast.success('Đã gửi mã đặt lại mật khẩu.');
    },
  });

  const reset = useMutation({
    mutationFn: () => api.post<{ ok: true }>('/auth/reset-password', { email, code: code.trim(), newPassword }),
    onSuccess: () => {
      toast.success('Đã đặt lại mật khẩu thành công! Hãy đăng nhập lại.');
      navigate('/login', { replace: true });
    },
  });

  function submitEmail(e: FormEvent) {
    e.preventDefault();
    sendCode.mutate();
  }

  function submitReset(e: FormEvent) {
    e.preventDefault();
    const bad = newPassword !== confirm;
    setMismatch(bad);
    if (bad) return;
    reset.mutate();
  }

  const error = mismatch ? 'Mật khẩu nhập lại không khớp.' : (sendCode.error ?? reset.error)?.message;

  return (
    <>
      <div className="mb-3 inline-flex size-12 items-center justify-center rounded-2xl bg-brand-500/15 text-brand-600 dark:text-brand-300">
        <KeyRound className="size-6" />
      </div>
      <h1 className="text-3xl font-extrabold tracking-tight text-ink">Quên mật khẩu</h1>
      <p className="mt-1.5 text-sm text-muted">
        {step === 'email'
          ? 'Nhập email bạn đã dùng đăng ký để nhận mã OTP 6 số đặt lại mật khẩu.'
          : (info || `Nhập mã 6 số đã gửi tới ${email} cùng mật khẩu mới.`)}
      </p>

      {step === 'email' ? (
        <form onSubmit={submitEmail} className="mt-6 space-y-4">
          <div className="space-y-1.5">
            <label htmlFor={`${id}femail`} className="text-sm font-semibold text-ink">Email tài khoản</label>
            <input
              id={`${id}femail`}
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="email"
              placeholder="ban@example.com"
              required
              autoFocus
              className={FIELD}
            />
          </div>
          {error && (
            <p role="alert" className="rounded-xl bg-rose-50 px-3.5 py-2.5 text-sm font-medium text-rose-700 dark:bg-rose-500/10 dark:text-rose-300">
              {error}
            </p>
          )}
          <button type="submit" className="btn-primary h-12 w-full px-6 text-base" disabled={sendCode.isPending}>
            {sendCode.isPending && <span className="size-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />}
            Gửi mã đặt lại mật khẩu
          </button>
        </form>
      ) : (
        <form onSubmit={submitReset} className="mt-6 space-y-4">
          <DevCodeBanner code={devCode} />
          <div className="space-y-1.5">
            <label htmlFor={`${id}fotp`} className="text-sm font-semibold text-ink">Mã OTP (6 chữ số)</label>
            <input
              id={`${id}fotp`}
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              placeholder="000000"
              value={code}
              onChange={(e) => {
                setCode(e.target.value.replace(/\D/g, '').slice(0, 6));
                if (reset.error) reset.reset();
              }}
              required
              autoFocus
              className={OTP_FIELD}
            />
          </div>
          <div className="space-y-1.5">
            <label htmlFor={`${id}fpw`} className="text-sm font-semibold text-ink">Mật khẩu mới</label>
            <PasswordInput id={`${id}fpw`} value={newPassword} onChange={setNewPassword} autoComplete="new-password" placeholder="Ít nhất 8 ký tự" minLength={8} />
            {newPassword && (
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
          <div className="space-y-1.5">
            <label htmlFor={`${id}fconfirm`} className="text-sm font-semibold text-ink">Nhập lại mật khẩu mới</label>
            <PasswordInput id={`${id}fconfirm`} value={confirm} onChange={setConfirm} autoComplete="new-password" />
          </div>
          {error && (
            <p role="alert" className="rounded-xl bg-rose-50 px-3.5 py-2.5 text-sm font-medium text-rose-700 dark:bg-rose-500/10 dark:text-rose-300">
              {error}
            </p>
          )}
          <button type="submit" className="btn-primary h-12 w-full px-6 text-base" disabled={code.length !== 6 || reset.isPending}>
            {reset.isPending && <span className="size-4 animate-spin rounded-full border-2 border-white/40 border-t-white" />}
            Đặt lại mật khẩu
          </button>
          <div className="flex items-center justify-between text-sm">
            <button type="button" onClick={() => setStep('email')} className="font-semibold text-muted hover:text-ink">
              Đổi email
            </button>
            <button
              type="button"
              disabled={cooldown.left > 0 || sendCode.isPending}
              onClick={() => sendCode.mutate()}
              className="font-semibold text-brand-600 hover:underline disabled:text-muted disabled:no-underline dark:text-brand-300"
            >
              {cooldown.left > 0 ? `Gửi lại mã (${cooldown.left}s)` : 'Gửi lại mã'}
            </button>
          </div>
        </form>
      )}

      <p className="mt-6 text-center text-sm text-muted">
        Nhớ mật khẩu rồi?{' '}
        <Link to="/login" className="font-semibold text-brand-600 hover:underline dark:text-brand-300">
          Quay lại đăng nhập
        </Link>
      </p>
    </>
  );
}

export default function Auth({ register = false, forgot = false }: { register?: boolean; forgot?: boolean }) {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const login = useLogin(register ? 'register' : 'login');
  const status = useQuery({
    queryKey: ['auth-status'],
    queryFn: () => api.get<{ hasUsers: boolean; registrationOpen: boolean; emailVerificationRequired?: boolean }>('/auth/status'),
    staleTime: 30_000,
  });
  const id = useId();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [remember, setRemember] = useState(true);
  const [mismatch, setMismatch] = useState(false);
  const [pendingVerify, setPendingVerify] = useState<{ email: string; devCode?: string; cooldown?: number } | null>(null);
  // Chỉ dựng một cảnh 3D: khung trái (màn hình rộng) hoặc bản gọn trên form (màn hình hẹp)
  const wide = useMediaQuery('(min-width: 1024px)');
  const score = strength(password);
  const next = safeNext(params.get('next'));
  const closed = register && status.data && !status.data.registrationOpen;
  const forAdmin = !register && !forgot && next.startsWith('/admin');
  const title = register ? 'Tạo tài khoản' : 'Đăng nhập';
  const error = mismatch ? 'Mật khẩu nhập lại không khớp.' : login.error?.message;

  function submit(event: FormEvent) {
    event.preventDefault();
    const bad = register && password !== confirm;
    setMismatch(bad);
    if (bad) return;
    // mutateAsync: đăng nhập xong trang này bị gỡ ngay, callback của mutate() sẽ không chạy
    login.mutateAsync(register ? { name, email, password, remember } : { email, password, remember }).then(
      (res) => {
        if (res.needsVerification && res.email) {
          setPendingVerify({ email: res.email, devCode: res.devCode, cooldown: res.waitSec ?? 60 });
          toast.success(
            res.alreadySent
              ? 'Mã OTP đã được gửi trước đó — hãy kiểm tra hộp thư và nhập mã.'
              : 'Đã gửi mã xác thực 6 số tới email của bạn.',
          );
          return;
        }
        if (res.user) {
          toast.success(register ? `Chào mừng ${res.user.name} 🎉` : `Chào mừng trở lại, ${res.user.name}!`);
          navigate(next, { replace: true });
        }
      },
      (err) => {
        if (err instanceof ApiError && err.code === 'EMAIL_NOT_VERIFIED') {
          // Mở thẳng màn nhập OTP (không tự gửi lại để không làm mất hiệu lực mã cũ đang có trong email)
          const normalized = email.trim().toLowerCase();
          setPendingVerify({ email: normalized, cooldown: 0 });
        }
      },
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

          {forgot ? (
            <ForgotPasswordView />
          ) : pendingVerify ? (
            <VerifyEmailView
              email={pendingVerify.email}
              remember={remember}
              next={next}
              initialDevCode={pendingVerify.devCode}
              initialCooldown={pendingVerify.cooldown}
              onBack={() => setPendingVerify(null)}
            />
          ) : (
            <>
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
                    <Link to="/forgot-password" className="font-semibold text-brand-600 hover:underline dark:text-brand-300">
                      Quên mật khẩu?
                    </Link>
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
            </>
          )}
        </div>
      </main>
    </div>
  );
}

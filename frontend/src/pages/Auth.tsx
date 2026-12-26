import { useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import { ArrowRight, BookOpen, Eye, EyeOff, Headphones, Languages, Layers, Mic, PenLine, Shapes, Timer } from 'lucide-react';
import Brand from '../components/layout/Brand.tsx';
import { useLogin } from '../hooks/useAuth.ts';

const FEATURES = [
  { icon: Mic, text: 'Nói đuổi (shadowing) & chép chính tả với video YouTube' },
  { icon: Languages, text: 'Bấm vào từ trong phụ đề để tra nghĩa và lưu vào sổ từ' },
  { icon: Layers, text: 'Thẻ ghi nhớ tự hẹn ngày ôn đúng lúc bạn sắp quên' },
  { icon: Shapes, text: '26 bộ từ vựng IELTS theo chủ đề' },
  { icon: Timer, text: 'Luyện nói trôi chảy 4/3/2 với đề IELTS Speaking' },
];

const SKILLS = [
  { icon: Headphones, name: 'Listening', hint: 'Nghe', tile: 'bg-sky-600', tilt: '-rotate-3' },
  { icon: Mic, name: 'Speaking', hint: 'Nói', tile: 'bg-orange-600', tilt: 'rotate-2 translate-y-3' },
  { icon: BookOpen, name: 'Reading', hint: 'Đọc', tile: 'bg-emerald-600', tilt: 'rotate-2' },
  { icon: PenLine, name: 'Writing', hint: 'Viết', tile: 'bg-rose-600', tilt: '-rotate-2 translate-y-3' },
];

const STRENGTH = [
  { label: 'Quá yếu', bar: 'bg-rose-500' },
  { label: 'Yếu', bar: 'bg-orange-500' },
  { label: 'Trung bình', bar: 'bg-amber-500' },
  { label: 'Khá mạnh', bar: 'bg-lime-500' },
  { label: 'Mạnh', bar: 'bg-emerald-500' },
];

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

export default function Auth({ register = false }: { register?: boolean }) {
  const login = useLogin(register ? 'register' : 'login');
  const [visible, setVisible] = useState(false);
  const [password, setPassword] = useState('');
  const title = register ? 'Tạo tài khoản' : 'Đăng nhập';
  const score = strength(password);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const body: Record<string, string> = { email: String(data.get('email')), password: String(data.get('password')) };
    if (register) body.name = String(data.get('name'));
    login.mutate(body);
  }

  return (
    <div className="flex min-h-dvh">
      <aside className="hidden w-[46%] flex-col bg-hero px-12 py-10 text-white lg:flex">
        <div className="flex items-center gap-3">
          <img src="/favicon.svg" alt="" className="h-11 w-11 rounded-2xl bg-white/15 p-0.5" />
          <span className="font-display text-2xl font-black tracking-tight">IELTS Learn</span>
        </div>
        <div aria-hidden="true" className="flex flex-1 items-center justify-center py-8">
          <ul className="grid w-full max-w-sm grid-cols-2 gap-4">
            {SKILLS.map(({ icon: Icon, name, hint, tile, tilt }) => (
              <li key={name} className={tilt}>
                <div className="flex animate-float items-center gap-3 rounded-2xl bg-white/15 p-3.5 shadow-[inset_0_1px_0_rgb(255_255_255/0.3),0_6px_0_rgb(0_0_0/0.14)] ring-1 ring-white/20">
                  <span className={`icon-tile grid size-11 shrink-0 place-items-center rounded-xl ${tile}`}><Icon size={22} /></span>
                  <span className="leading-tight">
                    <span className="block font-display font-extrabold">{name}</span>
                    <span className="text-xs text-white/80">{hint}</span>
                  </span>
                </div>
              </li>
            ))}
          </ul>
        </div>
        <h2 className="max-w-md text-4xl leading-tight font-black">Học tiếng Anh qua video bạn thích — mỗi ngày một chút.</h2>
        <ul className="stagger mt-6 space-y-3">
          {FEATURES.map(({ icon: Icon, text }) => (
            <li key={text} className="flex items-center gap-3 text-[15px] text-white/90">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-white/15 shadow-[inset_0_1px_0_rgb(255_255_255/0.3)] ring-1 ring-white/20">
                <Icon size={20} />
              </span>
              {text}
            </li>
          ))}
        </ul>
      </aside>

      <main className="flex flex-1 items-center justify-center bg-bg px-4 py-10 sm:px-8">
        <div className="w-full max-w-md animate-page">
          <div className="mb-8 lg:hidden"><Brand /></div>
          <h1 className="text-3xl font-extrabold tracking-tight">{title}</h1>
          <p className="muted mt-1.5">
            {register ? 'Lưu từ vựng và theo dõi tiến độ học mỗi ngày.' : 'Tiếp tục học từ vựng IELTS của bạn.'}
          </p>
          <form onSubmit={submit} className="mt-6 space-y-4">
            {register && (
              <label className="block text-sm font-semibold">Họ và tên
                <input className="input mt-1.5 h-11" name="name" required maxLength={60} autoComplete="name" />
              </label>
            )}
            <label className="block text-sm font-semibold">Email
              <input className="input mt-1.5 h-11" name="email" type="email" required autoComplete="email" placeholder="ban@example.com" />
            </label>
            <div>
              <label htmlFor="password" className="text-sm font-semibold">Mật khẩu</label>
              <div className="relative mt-1.5">
                <input className="input h-11 pr-12" id="password" name="password" required maxLength={200}
                  type={visible ? 'text' : 'password'} minLength={register ? 8 : 1}
                  autoComplete={register ? 'new-password' : 'current-password'}
                  value={password} onChange={(e) => setPassword(e.target.value)} />
                <button type="button" className="absolute inset-y-0 right-0 grid w-12 place-items-center text-muted hover:text-ink"
                  aria-label={visible ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'} onClick={() => setVisible(!visible)}>
                  {visible ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
              {register && !password && <p className="muted mt-1 text-sm">Tối thiểu 8 ký tự.</p>}
              {register && password && (
                <div className="flex items-center gap-2 pt-2" aria-live="polite">
                  <div className="flex flex-1 gap-1">
                    {[0, 1, 2, 3].map((i) => (
                      <span key={i} className={`h-1.5 flex-1 rounded-full ${i < score ? STRENGTH[score].bar : 'bg-surface-3'}`} />
                    ))}
                  </div>
                  <span className="muted text-xs font-semibold">{STRENGTH[score].label}</span>
                </div>
              )}
            </div>
            {login.error && (
              <p role="alert" className="error rounded-xl bg-rose-500/10 px-3.5 py-2.5 text-sm font-medium">{login.error.message}</p>
            )}
            <button type="submit" className="btn-primary min-h-12 w-full text-base" disabled={login.isPending}>
              {login.isPending ? 'Đang xử lý…' : title}<ArrowRight size={18} />
            </button>
          </form>
          <p className="muted mt-6 text-center text-sm">
            {register ? 'Đã có tài khoản? ' : 'Chưa có tài khoản? '}
            <Link className="font-bold text-brand-600 hover:underline dark:text-brand-300" to={register ? '/login' : '/register'}>
              {register ? 'Đăng nhập' : 'Đăng ký'}
            </Link>
          </p>
        </div>
      </main>
    </div>
  );
}

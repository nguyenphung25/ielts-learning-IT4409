import { useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import { ArrowRight, Eye, EyeOff } from 'lucide-react';
import Brand from '../components/layout/Brand.tsx';
import { useLogin } from '../hooks/useAuth.ts';

export default function Auth({ register = false }: { register?: boolean }) {
  const login = useLogin(register ? 'register' : 'login');
  const [visible, setVisible] = useState(false);
  const title = register ? 'Tạo tài khoản' : 'Đăng nhập';

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const body: Record<string, string> = { email: String(data.get('email')), password: String(data.get('password')) };
    if (register) body.name = String(data.get('name'));
    login.mutate(body);
  }

  return (
    <main className="grid min-h-dvh place-items-center bg-indigo-50/60 p-4 dark:bg-slate-950">
      <div className="w-full max-w-[430px]">
        <div className="mb-7 text-center"><Brand /></div>
        <form onSubmit={submit} className="card space-y-5 p-6 sm:p-9">
          <header>
            <h1 className="text-3xl font-black tracking-tight">{title}</h1>
            <p className="muted mt-1">{register ? 'Lưu từ vựng và theo dõi tiến độ học mỗi ngày.' : 'Tiếp tục học từ vựng IELTS của bạn.'}</p>
          </header>
          {register && (
            <label className="block font-bold">Họ và tên
              <input className="input mt-1.5" name="name" required maxLength={60} autoComplete="name" />
            </label>
          )}
          <label className="block font-bold">Email
            <input className="input mt-1.5" name="email" type="email" required autoComplete="email" />
          </label>
          <div>
            <label htmlFor="password" className="font-bold">Mật khẩu</label>
            <div className="relative mt-1.5">
              <input className="input pr-12" id="password" name="password" required maxLength={200}
                type={visible ? 'text' : 'password'} minLength={register ? 8 : 1}
                autoComplete={register ? 'new-password' : 'current-password'} />
              <button type="button" className="absolute inset-y-0 right-0 grid w-12 place-items-center text-slate-500"
                aria-label={visible ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'} onClick={() => setVisible(!visible)}>
                {visible ? <EyeOff size={19} /> : <Eye size={19} />}
              </button>
            </div>
            {register && <p className="muted mt-1 text-sm">Tối thiểu 8 ký tự.</p>}
          </div>
          {login.error && <p role="alert" className="error">{login.error.message}</p>}
          <button className="btn-primary w-full" disabled={login.isPending}>
            {login.isPending ? 'Đang xử lý…' : title}<ArrowRight size={18} />
          </button>
          <p className="muted text-center">
            {register ? 'Đã có tài khoản? ' : 'Chưa có tài khoản? '}
            <Link className="font-extrabold text-indigo-700 hover:underline dark:text-indigo-300" to={register ? '/login' : '/register'}>
              {register ? 'Đăng nhập' : 'Đăng ký'}
            </Link>
          </p>
        </form>
      </div>
    </main>
  );
}

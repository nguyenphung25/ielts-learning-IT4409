import { Route, Routes } from 'react-router';
import Auth from './pages/Auth.tsx';
import { useAuth, useLogout } from './hooks/useAuth.ts';

export default function App() {
  const { user, isLoading, error, retry } = useAuth();
  const logout = useLogout();
  if (isLoading) return <p>Đang tải…</p>;
  if (error) return <button onClick={() => retry()}>Không thể kết nối. Thử lại</button>;
  if (!user) return (
    <Routes>
      <Route path="/register" element={<Auth key="register" register />} />
      <Route path="*" element={<Auth key="login" />} />
    </Routes>
  );
  return (
    <main className="grid min-h-dvh place-content-center gap-4">
      <h1 className="text-2xl font-bold">Chào {user.name}!</h1>
      <button className="btn-ghost" onClick={() => logout.mutate()}>Đăng xuất</button>
    </main>
  );
}

import { useQuery } from '@tanstack/react-query';
import { api } from './lib/api.ts';

export default function App() {
  const health = useQuery({ queryKey: ['health'], queryFn: () => api.get('/health') });
  return (
    <main className="grid min-h-dvh place-content-center text-center">
      <h1 className="text-3xl font-bold">IELTS Learn</h1>
      <p>{health.isPending ? 'Đang kết nối…' : health.error?.message ?? 'Đã kết nối máy chủ'}</p>
    </main>
  );
}

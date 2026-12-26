import type { ComponentType } from 'react';
import { Link, Navigate, Route, Routes } from 'react-router';
import AppShell from './components/layout/AppShell.tsx';
import Empty from './components/ui/Empty.tsx';
import ErrorBox from './components/ui/ErrorBox.tsx';
import Spinner from './components/ui/Spinner.tsx';
import { useAuth } from './hooks/useAuth.ts';
import Home from './pages/Home.tsx';
import Admin from './pages/Admin.tsx';
import Auth from './pages/Auth.tsx';

// Các trang được ghép từ nhánh riêng, không tạo tệp trùng đường dẫn khi hợp nhất.
const pages = import.meta.glob<ComponentType>('./pages/{Explore,Watch,Library,Channel,Notebook,Review,Practice,Topics,TopicDetail,Fluency,Progress,Settings,Glossary,Placement,WordProfile,Upgrades}.tsx',
  { eager: true, import: 'default' });

function feature(name: string, title: string) {
  const Page = pages[`./pages/${name}.tsx`];
  return Page ? <Page /> : <Empty title={title} hint="Tính năng này đang được cập nhật."
    action={<Link to="/" className="btn-ghost">Về Trang chủ</Link>} />;
}

export default function App() {
  const { user, isLoading, error, retry } = useAuth();
  if (isLoading) return <Spinner full />;
  if (error) return <ErrorBox error={error} onRetry={retry} />;
  if (!user) return (
    <Routes>
      <Route path="/register" element={<Auth key="register" register />} />
      <Route path="*" element={<Auth key="login" />} />
    </Routes>
  );
  return (
    <Routes>
      <Route element={<AppShell />}>
        <Route index element={<Home />} />
        <Route path="explore" element={feature('Explore', 'Khám phá')} />
        <Route path="library" element={feature('Library', 'Thư viện của tôi')} />
        <Route path="channel/:id" element={feature('Channel', 'Kênh YouTube')} />
        <Route path="watch/:id" element={feature('Watch', 'Xem video')} />
        <Route path="notebook" element={feature('Notebook', 'Sổ từ')} />
        <Route path="review" element={feature('Review', 'Ôn tập')} />
        <Route path="practice" element={feature('Practice', 'Luyện tập')} />
        <Route path="topics" element={feature('Topics', 'Chủ đề')} />
        <Route path="topics/:slug" element={feature('TopicDetail', 'Bộ từ chủ đề')} />
        <Route path="fluency" element={feature('Fluency', 'Nói trôi chảy 4/3/2')} />
        <Route path="progress" element={feature('Progress', 'Tiến độ học tập')} />
        <Route path="settings" element={feature('Settings', 'Cài đặt')} />
        <Route path="glossary" element={feature('Glossary', 'Thuật ngữ học tập')} />
        <Route path="practice/upgrades" element={feature('Upgrades', 'Nâng band từ cơ bản')} />
        <Route path="placement" element={feature('Placement', 'Ước lượng vốn từ')} />
        <Route path="profile/:term" element={feature('WordProfile', 'Hồ sơ từ')} />
        {user.role === 'admin' && <Route path="admin" element={<Admin />} />}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}

import { lazy, Suspense, type ComponentType } from 'react';
import { Link, Navigate, Route, Routes, useLocation } from 'react-router';
import AppShell from './components/layout/AppShell.tsx';
import Empty from './components/ui/Empty.tsx';
import ErrorBox from './components/ui/ErrorBox.tsx';
import Spinner from './components/ui/Spinner.tsx';
import { useAuth } from './hooks/useAuth.ts';

// Mỗi trang là một gói riêng, chỉ tải khi mở tới
const Home = lazy(() => import('./pages/Home.tsx'));
const Admin = lazy(() => import('./pages/Admin.tsx'));
const Auth = lazy(() => import('./pages/Auth.tsx'));
const LessonPage = lazy(() => import('./pages/tenses/LessonPage.tsx'));
const TensePractice = lazy(() => import('./pages/tenses/TensePractice.tsx'));
const TensesHub = lazy(() => import('./pages/tenses/TensesHub.tsx'));
const WritingPage = lazy(() => import('./pages/tenses/WritingPage.tsx'));

// Các trang được ghép từ nhánh riêng, không tạo tệp trùng đường dẫn khi hợp nhất.
const loaders = import.meta.glob<{ default: ComponentType }>('./pages/{Explore,Watch,Library,Channel,Notebook,Review,Practice,Topics,TopicDetail,Fluency,Progress,Settings,Glossary,Placement,WordProfile,Upgrades,Speaking}.tsx');
const pages = Object.fromEntries(Object.entries(loaders).map(([path, load]) => [path, lazy(load)]));

function feature(name: string, title: string) {
  const Page = pages[`./pages/${name}.tsx`];
  return Page ? <Page /> : <Empty title={title} hint="Tính năng này đang được cập nhật."
    action={<Link to="/" className="btn-ghost">Về Trang chủ</Link>} />;
}

function RedirectToLogin() {
  const location = useLocation();
  const next = location.pathname + location.search;
  return <Navigate to={next === '/' ? '/login' : `/login?next=${encodeURIComponent(next)}`} replace />;
}

export default function App() {
  const { user, isLoading, error, retry } = useAuth();
  if (isLoading) return <Spinner full />;
  if (error) return (
    <div className="grid min-h-dvh place-items-center bg-bg p-6">
      <div className="w-full max-w-md space-y-4 text-center">
        <div className="inline-flex items-center gap-2.5">
          <img src="/favicon.svg" alt="" className="size-9 rounded-xl" />
          <span className="font-display text-xl font-black text-ink">IELTS Learn</span>
        </div>
        <ErrorBox error={error} onRetry={retry} />
      </div>
    </div>
  );
  if (!user) return (
    <Suspense fallback={<Spinner full />}>
      <Routes>
        <Route path="/login" element={<Auth key="login" />} />
        <Route path="/register" element={<Auth key="register" register />} />
        <Route path="/forgot-password" element={<Auth key="forgot" forgot />} />
        <Route path="*" element={<RedirectToLogin />} />
      </Routes>
    </Suspense>
  );
  return (
    <Suspense fallback={<Spinner full />}>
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
          <Route path="tenses" element={<TensesHub />} />
          <Route path="tenses/practice" element={<TensePractice />} />
          <Route path="tenses/write" element={<WritingPage />} />
          <Route path="tenses/:id" element={<LessonPage />} />
          <Route path="fluency" element={feature('Fluency', 'Nói trôi chảy 4/3/2')} />
          <Route path="speaking" element={feature('Speaking', 'Luyện nói lại')} />
          <Route path="progress" element={feature('Progress', 'Tiến độ học tập')} />
          <Route path="settings" element={feature('Settings', 'Cài đặt')} />
          <Route path="glossary" element={feature('Glossary', 'Thuật ngữ học tập')} />
          <Route path="practice/upgrades" element={feature('Upgrades', 'Nâng band từ cơ bản')} />
          <Route path="placement" element={feature('Placement', 'Ước lượng vốn từ')} />
          <Route path="profile/:term" element={feature('WordProfile', 'Hồ sơ từ')} />
          <Route path="admin" element={<Admin />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </Suspense>
  );
}

import { BookOpenCheck, Brain, ChevronRight } from 'lucide-react';
import { NavLink, Navigate, Route, Routes } from 'react-router-dom';
import Practice from './pages/Practice.tsx';
import Review from './pages/Review.tsx';

export default function App() {
  return (
    <div className="app">
      <header className="app-header">
        <NavLink className="brand" to="/review" aria-label="IELTS Learn — Trang ôn tập">
          <span className="brand__mark"><BookOpenCheck size={21} /></span>
          <span>IELTS<span className="brand__accent">Learn</span></span>
        </NavLink>
        <nav className="main-nav" aria-label="Điều hướng chính">
          <NavLink to="/review" className={({ isActive }) => `nav-link ${isActive ? 'nav-link--active' : ''}`}>
            <Brain size={17} /> Ôn tập
          </NavLink>
          <NavLink to="/practice" className={({ isActive }) => `nav-link ${isActive ? 'nav-link--active' : ''}`}>
            <ChevronRight size={17} /> Luyện tập
          </NavLink>
        </nav>
        <span className="local-badge">BẢN DÙNG THỬ</span>
      </header>
      <Routes>
        <Route path="/review" element={<Review />} />
        <Route path="/practice" element={<Practice />} />
        <Route path="*" element={<Navigate to="/review" replace />} />
      </Routes>
      <footer className="app-footer">Học đều mỗi ngày, tiến bộ từng chút một.</footer>
    </div>
  );
}

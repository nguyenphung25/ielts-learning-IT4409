import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Toaster } from 'sonner';
import App from './App.tsx';
import { registerServiceWorker } from './lib/push.ts';
import './index.css';

registerServiceWorker();

// Bản mới triển khai làm tệp trang cũ biến mất → tải lại một lần
window.addEventListener('vite:preloadError', (event) => {
  try {
    if (Date.now() - Number(sessionStorage.getItem('chunk-reload')) < 30_000) return;
    sessionStorage.setItem('chunk-reload', String(Date.now()));
  } catch {
    return;
  }
  event.preventDefault();
  location.reload();
});

const queryClient = new QueryClient({
  defaultOptions: { queries: { staleTime: 30_000, retry: 1, refetchOnWindowFocus: false } },
});

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <App />
      </BrowserRouter>
      <Toaster richColors position="bottom-right" />
    </QueryClientProvider>
  </StrictMode>,
);

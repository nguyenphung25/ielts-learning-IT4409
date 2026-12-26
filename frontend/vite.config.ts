import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  // studyScene (three.js) được tải lười thành một chunk riêng ~550KB
  build: { chunkSizeWarningLimit: 600 },
  server: {
    port: 5173,
    // Gọi /api ở cổng 5173 → chuyển sang backend 4000, nên cookie dùng chung một origin
    proxy: { '/api': 'http://127.0.0.1:4000' },
  },
});

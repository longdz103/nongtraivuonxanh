/// <reference types="vitest/config" />
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { fileURLToPath, URL } from 'node:url';

/**
 * Hai entry riêng (mục 26.4 tài liệu): index.html = cửa hàng (có WebGL liquid glass),
 * admin.html = back-office (giao diện phẳng, không nạp engine).
 * Plugin này cho dev/preview server trả admin.html với mọi đường dẫn /admin/*.
 */
function adminSpaFallback(): Plugin {
  const rewrite = (req: { url?: string }) => {
    if (req.url && /^\/admin(\/|$|\?)/.test(req.url) && !req.url.startsWith('/admin.html')) {
      req.url = '/admin.html';
    }
  };
  return {
    name: 'admin-spa-fallback',
    configureServer(server) {
      server.middlewares.use((req, _res, next) => { rewrite(req); next(); });
    },
    configurePreviewServer(server) {
      server.middlewares.use((req, _res, next) => { rewrite(req); next(); });
    },
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), adminSpaFallback()],
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  // Khai báo sẵn thư viện để Vite không "phát hiện phụ thuộc mới rồi tải lại trang" giữa chừng (gây mất trạng thái form)
  optimizeDeps: {
    include: ['react', 'react-dom', 'react-dom/client', 'react-router', '@tanstack/react-query', 'react-hook-form', '@hookform/resolvers/zod', 'zod', 'lucide-react', 'qrcode', '@supabase/supabase-js'],
  },
  // warmup: biên dịch sẵn các trang lazy để lần mở đầu (và E2E) không phải chờ
  server: { port: 5173, strictPort: true, warmup: { clientFiles: ['./src/main.tsx', './src/admin/main.tsx', './src/views/pages/**/*.tsx', './src/services/mock/server.ts'] } },
  preview: { port: 4173 },
  build: {
    rollupOptions: {
      input: {
        store: fileURLToPath(new URL('./index.html', import.meta.url)),
        admin: fileURLToPath(new URL('./admin.html', import.meta.url)),
      },
    },
  },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./tests/setup.ts'],
    include: ['tests/**/*.test.{ts,tsx}'],
  },
});

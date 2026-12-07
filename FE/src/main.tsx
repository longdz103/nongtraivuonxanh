/**
 * ENTRY CỬA HÀNG (index.html). Back-office là entry riêng (admin.html → src/admin/main.tsx)
 *
 * Kiến trúc MVC phía FE:
 *   models/      — kiểu dữ liệu, schema validate, state machine (M)
 *   views/       — layout, component, page: chỉ hiển thị (V)
 *   controllers/ — hook điều phối: gọi service, giữ state, xử lý nghiệp vụ UI (C)
 *   services/    — gọi API /api/v1 (+ mock API khi VITE_USE_MOCK=true)
 */
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { RouterProvider } from 'react-router';
import { QueryClientProvider } from '@tanstack/react-query';
import '@fontsource/phudu/700.css';
import '@fontsource/phudu/800.css';
import '@fontsource/be-vietnam-pro/400.css';
import '@fontsource/be-vietnam-pro/600.css';
import '@fontsource/be-vietnam-pro/800.css';
import './styles/index.css';
import { applyTokens } from './styles/tokens';
import { queryClient } from './controllers/queryClient';
import { storeRouter } from './router';
import { wakeBackend } from './services/http';
import { initFx } from './lib/fx';

applyTokens();
wakeBackend();
initFx();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={storeRouter} />
    </QueryClientProvider>
  </StrictMode>,
);

/**
 * ENTRY BACK-OFFICE (admin.html). Giao diện phẳng Tailwind, không nạp engine WebGL (26.1, TC-UI-04).
 * Chỉ dùng Be Vietnam Pro (26.9).
 */
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { RouterProvider } from 'react-router';
import { QueryClientProvider } from '@tanstack/react-query';
import '@fontsource/be-vietnam-pro/400.css';
import '@fontsource/be-vietnam-pro/600.css';
import '@fontsource/be-vietnam-pro/800.css';
import '@fontsource/phudu/800.css';
import '../styles/index.css';
import { applyTokens } from '../styles/tokens';
import { queryClient } from '../controllers/queryClient';
import { adminRouter } from './router';
import { wakeBackend } from '../services/http';
import { initFx } from '../lib/fx';

applyTokens();
wakeBackend();
initFx();
document.documentElement.classList.add('lg-mode-off', 'admin');

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <RouterProvider router={adminRouter} />
    </QueryClientProvider>
  </StrictMode>,
);

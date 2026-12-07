/** Trang chủ Vườn Xanh (mock API). Phiên flash sale phụ thuộc giờ → cố định đồng hồ. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { resetDb } from '@/services/mock/db';
import { CartProvider } from '@/controllers/useCart';
import { ToastProvider } from '@/controllers/useToast';
import { AuthProvider } from '@/controllers/useAuth';
import { AreaProvider } from '@/controllers/useArea';
import HomePage from '@/views/pages/store/HomePage';

function renderHome() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const router = createMemoryRouter([
    {
      path: '/',
      element: (
        <QueryClientProvider client={qc}>
          <ToastProvider>
            <AuthProvider>
              <AreaProvider>
                <CartProvider>
                  <HomePage />
                </CartProvider>
              </AreaProvider>
            </AuthProvider>
          </ToastProvider>
        </QueryClientProvider>
      ),
    },
  ]);
  render(<RouterProvider router={router} />);
}

const at = (h: number) => {
  vi.useFakeTimers({ toFake: ['Date'] });
  const d = new Date();
  d.setHours(h, 0, 0, 0);
  vi.setSystemTime(d);
};

beforeEach(() => {
  localStorage.clear();
});
afterEach(() => vi.useRealTimers());

describe('HomePage', () => {
  it('đủ các khối theo thứ tự: banner, cam kết, danh mục, flash sale, hôm nay ăn gì, bán chạy, bài viết', { timeout: 20000 }, async () => {
    at(7);
    resetDb();
    renderHome();
    expect(screen.getByRole('region', { name: 'Khuyến mãi' })).toBeInTheDocument();
    expect(screen.getByText('Hái mỗi sáng')).toBeInTheDocument();
    const order = ['Danh mục', 'Flash sale', 'Hôm nay ăn gì', 'Bán chạy', 'Bài viết mới'];
    for (const name of order) expect(await screen.findByRole('heading', { level: 2, name: new RegExp(name) }, { timeout: 8000 })).toBeInTheDocument();
    const hs = screen.getAllByRole('heading', { level: 2 }).map((h) => h.textContent ?? '');
    const idx = order.map((n) => hs.findIndex((t) => t.includes(n)));
    expect([...idx].sort((a, b) => a - b)).toEqual(idx);
    expect(await screen.findAllByText(/Đã bán/)).not.toHaveLength(0);
  });

  it('ngoài giờ phiên chợ → không có khối Flash sale', async () => {
    at(12);
    resetDb();
    renderHome();
    expect(await screen.findByRole('heading', { level: 2, name: /Bán chạy/ }, { timeout: 8000 })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { level: 2, name: /Flash sale/ })).not.toBeInTheDocument();
  });
});

/** Trang danh mục: bộ lọc luôn trong tầm mắt, thanh sắp xếp kiểu sàn TMĐT. */
import { beforeEach, describe, expect, it } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { createMemoryRouter, RouterProvider, useLocation } from 'react-router';
import { resetDb } from '@/services/mock/db';
import { CartProvider } from '@/controllers/useCart';
import { ToastProvider } from '@/controllers/useToast';
import { AuthProvider } from '@/controllers/useAuth';
import { AreaProvider } from '@/controllers/useArea';
import CatalogPage from '@/views/pages/store/CatalogPage';

function Loc() {
  const l = useLocation();
  return <output data-testid="loc">{l.pathname + l.search}</output>;
}

function renderAt(path: string) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const el = (
    <QueryClientProvider client={qc}>
      <ToastProvider>
        <AuthProvider>
          <AreaProvider>
            <CartProvider>
              <CatalogPage mode="category" />
              <Loc />
            </CartProvider>
          </AreaProvider>
        </AuthProvider>
      </ToastProvider>
    </QueryClientProvider>
  );
  const router = createMemoryRouter([{ path: '/danh-muc/:slug', element: el }], { initialEntries: [path] });
  render(<RouterProvider router={router} />);
}

beforeEach(() => {
  localStorage.clear();
  resetDb();
});

describe('CatalogPage', () => {
  it('có cột bộ lọc với cây danh mục, mục đang xem được đánh dấu', async () => {
    renderAt('/danh-muc/rau-la');
    const aside = screen.getByRole('complementary', { name: 'Bộ lọc' });
    const current = await within(aside).findByRole('link', { name: /^Rau$/ });
    expect(current).toHaveAttribute('aria-current', 'page');
  });

  it('bấm "Giá ↑" đổi sort trên URL và đánh dấu nút', async () => {
    renderAt('/danh-muc/rau-la');
    const u = userEvent.setup();
    const bar = screen.getByRole('group', { name: 'Sắp xếp theo' });
    await u.click(within(bar).getByRole('button', { name: 'Giá ↑' }));
    await waitFor(() => expect(screen.getByTestId('loc').textContent).toContain('sort=price_asc'));
    expect(within(bar).getByRole('button', { name: 'Giá ↑' })).toHaveAttribute('aria-pressed', 'true');
  });

  it('nút "Lọc (n)" đếm số bộ lọc đang bật', async () => {
    renderAt('/danh-muc/rau-la?onSale=true');
    expect(screen.getByRole('button', { name: /Lọc \(1\)/ })).toBeInTheDocument();
  });

  it('thanh dính trên điện thoại có chip danh mục con', async () => {
    renderAt('/danh-muc/rau-la');
    const chips = await screen.findByRole('navigation', { name: 'Danh mục con' });
    expect(within(chips).getByRole('link', { name: 'Rau thơm' })).toHaveAttribute('href', '/danh-muc/rau-thom');
  });
});

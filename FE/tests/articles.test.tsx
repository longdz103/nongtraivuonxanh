/** Trang Bài viết (mock API). */
import { beforeEach, describe, expect, it } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { resetDb } from '@/services/mock/db';
import { mockFetch } from '@/services/mock/server';
import { CartProvider } from '@/controllers/useCart';
import { ToastProvider } from '@/controllers/useToast';
import { AuthProvider } from '@/controllers/useAuth';
import { AreaProvider } from '@/controllers/useArea';
import { ArticleDetailPage, ArticlesPage } from '@/views/pages/store/ArticlePages';

function renderAt(path: string) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const wrap = (el: React.ReactNode) => (
    <QueryClientProvider client={qc}>
      <ToastProvider>
        <AuthProvider>
          <AreaProvider>
            <CartProvider>{el}</CartProvider>
          </AreaProvider>
        </AuthProvider>
      </ToastProvider>
    </QueryClientProvider>
  );
  const router = createMemoryRouter(
    [
      { path: '/bai-viet', element: wrap(<ArticlesPage />) },
      { path: '/bai-viet/:slug', element: wrap(<ArticleDetailPage />) },
    ],
    { initialEntries: [path] },
  );
  render(<RouterProvider router={router} />);
}

beforeEach(() => {
  localStorage.clear();
  resetDb();
});

describe('mock /content/articles', () => {
  it('danh sách mới nhất trước, lọc theo mục', async () => {
    const all = (await mockFetch('GET', '/api/v1/content/articles', {}, undefined, {})).body as { items: { slug: string; publishedAt: string }[]; total: number };
    expect(all.total).toBe(8);
    expect([...all.items].sort((a, b) => b.publishedAt.localeCompare(a.publishedAt))).toEqual(all.items);
    const dd = (await mockFetch('GET', '/api/v1/content/articles', { category: 'dinh-duong' }, undefined, {})).body as { items: { category: string }[] };
    expect(dd.items.length).toBeGreaterThan(0);
    expect(dd.items.every((a) => a.category === 'dinh-duong')).toBe(true);
  });
  it('slug sai → 404', async () => {
    expect((await mockFetch('GET', '/api/v1/content/articles/khong-co', {}, undefined, {})).status).toBe(404);
  });
});

describe('ArticlesPage', () => {
  it('bấm chip "Mẹo chọn & bảo quản" chỉ còn bài thuộc mục đó', async () => {
    renderAt('/bai-viet');
    expect(await screen.findByRole('heading', { name: /Rau lá xanh mỗi ngày/ })).toBeInTheDocument();
    await userEvent.setup().click(screen.getByRole('button', { name: 'Mẹo chọn & bảo quản' }));
    await waitFor(() => expect(screen.queryByRole('heading', { name: /Rau lá xanh mỗi ngày/ })).not.toBeInTheDocument());
    expect(screen.getByRole('heading', { name: /chọn cà chua ngon/i })).toBeInTheDocument();
  });
});

describe('ArticleDetailPage', () => {
  it('hiện tiêu đề, nội dung và sản phẩm liên quan', async () => {
    renderAt('/bai-viet/chon-ca-chua-ngon');
    expect(await screen.findByRole('heading', { level: 1, name: /chọn cà chua ngon/i })).toBeInTheDocument();
    const related = await screen.findByRole('region', { name: 'Sản phẩm trong bài' });
    expect(within(related).getAllByRole('link', { name: /Cà chua/ }).length).toBeGreaterThan(0);
    expect(screen.getByRole('region', { name: 'Món nên thử' })).toBeInTheDocument();
  });
  it('slug sai → báo không tìm thấy', async () => {
    renderAt('/bai-viet/khong-co');
    expect(await screen.findByText(/Không tìm thấy bài viết/)).toBeInTheDocument();
  });
});

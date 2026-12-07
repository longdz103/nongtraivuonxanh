/** Công thức (trong trang Hôm nay ăn gì): lọc món chay; /cong-thuc cũ chuyển hướng. */
import { beforeEach, describe, expect, it } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { resetDb, db } from '@/services/mock/db';
import RecipesPage, { RecipeBrowser } from '@/views/pages/store/RecipesPage';

function renderPage(initial = '/hom-nay-an-gi') {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const router = createMemoryRouter([{ path: '/hom-nay-an-gi', element: <QueryClientProvider client={qc}><RecipeBrowser /></QueryClientProvider> }, { path: '/cong-thuc', element: <RecipesPage /> }], { initialEntries: [initial] });
  render(<RouterProvider router={router} />);
}

beforeEach(() => {
  localStorage.clear();
  resetDb();
});

describe('RecipesPage', () => {
  it('lọc "Món chay" chỉ còn công thức chay, có ảnh', async () => {
    renderPage();
    await screen.findByRole('link', { name: /Thịt kho trứng/ });
    await userEvent.setup().click(screen.getByRole('button', { name: 'Món chay' }));
    await waitFor(() => expect(screen.queryByRole('link', { name: /Thịt kho trứng/ })).not.toBeInTheDocument());
    const veg = new Set(db().recipes.filter((r) => r.isVegetarian).map((r) => r.name));
    const shown = (await screen.findAllByRole('heading', { level: 3 })).map((h) => h.textContent ?? '');
    expect(shown.length).toBeGreaterThan(0);
    expect(shown.every((n) => veg.has(n))).toBe(true);
    expect(screen.getAllByRole('img').length).toBeGreaterThan(0);
  });
});

describe('/cong-thuc cũ', () => {
  it('chuyển sang Hôm nay ăn gì, giữ bộ lọc', async () => {
    renderPage('/cong-thuc?chay=true');
    expect(await screen.findByRole('heading', { name: 'Tất cả công thức' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Món chay' })).toHaveAttribute('aria-pressed', 'true');
  });
});

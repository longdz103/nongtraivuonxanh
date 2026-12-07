/** Menu chính, mega menu "Sản phẩm", footer. */
import { describe, expect, it } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { FOOTER_LINKS, MAIN_NAV } from '@/config/site';
import { MegaMenu } from '@/views/components/store/MegaMenu';
import type { Category } from '@/models/catalog';

const cat = (id: number, name: string, slug: string, children?: Category[]): Category =>
  ({ id, name, slug, parentId: null, trackExpiry: false, sortOrder: id, status: 'ACTIVE', children }) as Category;
const TREE: Category[] = [
  cat(1, 'Rau củ', 'rau-cu', [cat(2, 'Rau lá, rau thơm', 'rau-la'), cat(3, 'Củ quả', 'cu-qua')]),
  cat(4, 'Trái cây', 'trai-cay', [cat(5, 'Trong nước', 'trong-nuoc')]),
  cat(6, 'Trứng & đậu', 'trung-dau', []),
];

function renderMenu() {
  const router = createMemoryRouter([{ path: '*', element: <><MegaMenu tree={TREE} /><button>ngoài</button></> }]);
  render(<RouterProvider router={router} />);
}

describe('menu', () => {
  it('MAIN_NAV: có Hôm nay ăn gì, Bài viết; bỏ Công thức (trùng) và Tra cứu đơn', () => {
    const labels = MAIN_NAV.map((n) => n.label);
    expect(labels).not.toContain('Tra cứu đơn');
    expect(labels).toEqual(['Flash sale', 'Hôm nay ăn gì', 'Bài viết', 'Liên hệ']);
    expect(MAIN_NAV.some((n) => (n.to as string) === '/tra-cuu-don')).toBe(false);
  });

  it('footer có link Tra cứu đơn', () => {
    expect(FOOTER_LINKS.some((l) => l.to === '/tra-cuu-don' && l.label === 'Tra cứu đơn')).toBe(true);
  });

  it('mega menu mở bằng Enter, có cột cho từng danh mục cha, đóng bằng Esc', async () => {
    renderMenu();
    const u = userEvent.setup();
    const btn = screen.getByRole('button', { name: /Sản phẩm/ });
    expect(btn).toHaveAttribute('aria-expanded', 'false');
    btn.focus();
    await u.keyboard('{Enter}');
    expect(btn).toHaveAttribute('aria-expanded', 'true');
    const panel = screen.getByRole('region', { name: 'Danh mục sản phẩm' });
    expect(within(panel).getByRole('link', { name: 'Rau củ' })).toHaveAttribute('href', '/danh-muc/rau-cu');
    expect(within(panel).getByRole('link', { name: 'Củ quả' })).toHaveAttribute('href', '/danh-muc/cu-qua');
    expect(within(panel).getByRole('link', { name: 'Trái cây' })).toBeInTheDocument();
    await u.keyboard('{Escape}');
    expect(btn).toHaveAttribute('aria-expanded', 'false');
    expect(btn).toHaveFocus();
  });

  it('danh mục cha không có con vẫn hiện tiêu đề cột', async () => {
    renderMenu();
    await userEvent.setup().click(screen.getByRole('button', { name: /Sản phẩm/ }));
    expect(screen.getByRole('link', { name: 'Trứng & đậu' })).toHaveAttribute('href', '/danh-muc/trung-dau');
  });

  it('rê chuột vào thì mở, rời đi thì đóng', async () => {
    renderMenu();
    const u = userEvent.setup();
    const btn = screen.getByRole('button', { name: /Sản phẩm/ });
    await u.hover(btn);
    expect(btn).toHaveAttribute('aria-expanded', 'true');
    await u.unhover(btn);
    await u.hover(screen.getByRole('button', { name: 'ngoài' }));
    await new Promise((r) => setTimeout(r, 250));
    expect(btn).toHaveAttribute('aria-expanded', 'false');
  });
});

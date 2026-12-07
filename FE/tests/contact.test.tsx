/** Trang Liên hệ: thông tin cửa hàng, bản đồ, form. */
import { beforeEach, describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { resetDb } from '@/services/mock/db';
import { ToastProvider } from '@/controllers/useToast';
import { ContactPage } from '@/views/pages/store/ContentPages';

beforeEach(() => {
  localStorage.clear();
  resetDb();
});

describe('ContactPage', () => {
  it('có hotline, giờ mở cửa, bản đồ theo toạ độ cửa hàng và form', async () => {
    const qc = new QueryClient();
    const router = createMemoryRouter([{ path: '/lien-he', element: <QueryClientProvider client={qc}><ToastProvider><ContactPage /></ToastProvider></QueryClientProvider> }], { initialEntries: ['/lien-he'] });
    render(<RouterProvider router={router} />);
    const tels = await screen.findAllByRole('link', { name: /0900 000 000/ });
    expect(tels.every((a) => a.getAttribute('href') === 'tel:0900000000')).toBe(true);
    expect(screen.getByText(/Giờ mở cửa/)).toBeInTheDocument();
    const map = await screen.findByTitle(/Bản đồ đường tới Vườn Xanh/);
    expect(map.getAttribute('src')).toContain('21.0362');
    expect(screen.getByRole('heading', { name: /Gửi câu hỏi hoặc khiếu nại/ })).toBeInTheDocument();
  });
});

/**
 * Một cửa đăng nhập chung cho khách và nhân viên; chế độ lai: /auth/* + GET /me gọi BE thật, phần còn lại chạy mock.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { createMemoryRouter, Outlet, RouterProvider } from 'react-router';
import { env } from '@/config/env';
import { db, resetDb } from '@/services/mock/db';
import { mockFetch } from '@/services/mock/server';
import { syncMockUser } from '@/services/mock/router';
import { authService, initAuth } from '@/services/auth.service';
import { http } from '@/services/http';
import { AuthProvider } from '@/controllers/useAuth';
import { ToastProvider } from '@/controllers/useToast';
import { LoginPage } from '@/views/pages/store/AuthPages';

/** JWT giả (chỉ phần payload có nghĩa với mock; mock không kiểm chữ ký — BE thật mới kiểm) */
function fakeJwt(sub: number, expSec = Math.floor(Date.now() / 1000) + 1800) {
  const b64 = (o: object) =>
    btoa(JSON.stringify(o)).replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_');
  return `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub: String(sub), typ: 'access', exp: expSec })}.chuky`;
}

beforeEach(() => {
  localStorage.clear();
  resetDb();
  initAuth('store');
});
afterEach(() => {
  env.realAuth = false;
  vi.unstubAllGlobals();
});

describe('đăng nhập chung', () => {
  it('nhân viên đăng nhập ở trang khách → phiên lưu cho back-office, không lưu cho cửa hàng', async () => {
    const r = await authService.login('admin', 'Demo@1234');
    expect(r.user.role).toBe('admin');
    expect(authService.hasSession('admin')).toBe(true);
    expect(authService.hasSession('store')).toBe(false);
  });

  it('khách đăng nhập → phiên cửa hàng', async () => {
    await authService.login('khach', 'Demo@1234');
    expect(authService.hasSession('store')).toBe(true);
    expect(authService.hasSession('admin')).toBe(false);
  });

  it('nút đăng nhập nhanh nhân viên → đăng nhập và sang /admin', async () => {
    const assign = vi.fn();
    vi.stubGlobal('location', { ...window.location, assign, pathname: '/dang-nhap', search: '' });
    renderLogin();
    const u = userEvent.setup();
    for (const name of [/Quản trị viên/, /Nhân viên bán hàng/, /Nhân viên kho/])
      expect(screen.getByRole('button', { name })).toBeInTheDocument();
    await u.click(screen.getByRole('button', { name: /Nhân viên kho/ }));
    await waitFor(() => expect(assign).toHaveBeenCalledWith('/admin'));
    expect(authService.hasSession('admin')).toBe(true);
  });

  it('VITE_QUICK_LOGIN=false → không có nút đăng nhập nhanh', () => {
    env.quickLogin = false;
    renderLogin();
    expect(screen.queryByRole('button', { name: /Quản trị viên/ })).not.toBeInTheDocument();
    env.quickLogin = true;
  });

  it('LoginPage: nhân viên đăng nhập xong chuyển sang /admin', async () => {
    const assign = vi.fn();
    vi.stubGlobal('location', { ...window.location, assign, pathname: '/dang-nhap', search: '' });
    renderLogin();
    const u = userEvent.setup();
    await u.type(screen.getByLabelText(/Tên tài khoản/), 'banhang');
    await u.type(screen.getByLabelText(/Mật khẩu/), 'Demo@1234');
    await u.click(screen.getByRole('button', { name: 'Đăng nhập' }));
    await waitFor(() => expect(assign).toHaveBeenCalledWith('/admin'));
  });
});

function renderLogin() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const router = createMemoryRouter(
    [
      {
        element: (
          <QueryClientProvider client={qc}>
            <ToastProvider>
              <AuthProvider>
                <Outlet />
              </AuthProvider>
            </ToastProvider>
          </QueryClientProvider>
        ),
        children: [
          { path: '/dang-nhap', element: <LoginPage /> },
          { path: '/', element: <h1>Trang chủ</h1> },
        ],
      },
    ],
    { initialEntries: ['/dang-nhap'] },
  );
  render(<RouterProvider router={router} />);
}

describe('chế độ lai (VITE_REAL_AUTH)', () => {
  it('API cửa hàng/đăng nhập đi BE thật; API quản trị (/admin) vẫn chạy mock', async () => {
    env.realAuth = true;
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ ok: true }), { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);
    await http.post('/api/v1/auth/login', { identifier: 'x', password: 'y' });
    await http.get('/api/v1/categories');
    await http.get('/api/v1/admin/products').catch(() => undefined); // mock: chưa đăng nhập → 401, không gọi mạng
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(fetchMock.mock.calls.map((c) => String((c as unknown[])[0]))).toEqual([
      expect.stringContaining('/api/v1/auth/login'),
      expect.stringContaining('/api/v1/categories'),
    ]);
  });

  it('mock nhận access token JWT của BE cho user đã đồng bộ', async () => {
    syncMockUser({
      id: 9001,
      username: 'chi.tran',
      email: null,
      fullName: 'Trần Chi',
      role: 'customer',
      status: 'active',
      phone: '0911111111',
    });
    const r = await mockFetch('GET', '/api/v1/me', {}, undefined, {
      Authorization: `Bearer ${fakeJwt(9001)}`,
    });
    expect(r.status).toBe(200);
    expect((r.body as { fullName: string }).fullName).toBe('Trần Chi');
    expect(db().users.filter((u) => u.id === 9001)).toHaveLength(1);
  });

  it('JWT hết hạn → 401 để http tự refresh với BE', async () => {
    syncMockUser({ id: 9002, username: 'd', email: null, fullName: 'D', role: 'customer', status: 'active' });
    const r = await mockFetch('GET', '/api/v1/me', {}, undefined, {
      Authorization: `Bearer ${fakeJwt(9002, 1)}`,
    });
    expect(r.status).toBe(401);
  });
});

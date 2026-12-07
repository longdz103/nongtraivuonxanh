/** Trang đăng nhập / đăng ký (mock API). */
import { beforeEach, describe, expect, it } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { createMemoryRouter, Outlet, RouterProvider } from 'react-router';
import { resetDb } from '@/services/mock/db';
import { mockFetch } from '@/services/mock/server';
import { AuthProvider } from '@/controllers/useAuth';
import { ToastProvider } from '@/controllers/useToast';
import { LoginPage, RegisterPage } from '@/views/pages/store/AuthPages';

function renderAt(path: string) {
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
          { path: '/dang-ky', element: <RegisterPage /> },
          { path: '/gio-hang', element: <h1>Trang giỏ</h1> },
          { path: '/', element: <h1>Trang chủ</h1> },
        ],
      },
    ],
    { initialEntries: [path] },
  );
  render(<RouterProvider router={router} />);
}

beforeEach(() => {
  localStorage.clear();
  resetDb();
});

describe('RegisterPage', () => {
  it('báo lỗi khi mật khẩu nhập lại không khớp', async () => {
    renderAt('/dang-ky');
    const u = userEvent.setup();
    await u.type(screen.getByLabelText(/Họ tên/), 'Nguyễn An');
    await u.type(screen.getByLabelText(/Tên tài khoản/), 'an.nguyen');
    await u.type(screen.getByLabelText(/Số điện thoại/), '0912345678');
    await u.type(screen.getByLabelText(/^Mật khẩu/), 'matkhau123');
    await u.type(screen.getByLabelText(/Nhập lại mật khẩu/), 'khac12345');
    await u.click(screen.getByRole('button', { name: 'Đăng ký' }));
    expect(await screen.findByText('Mật khẩu nhập lại không khớp')).toBeInTheDocument();
  });

  it('hiện lỗi trùng tên tài khoản từ API', async () => {
    await mockFetch('POST', '/api/v1/auth/register', {}, { fullName: 'Có Rồi', username: 'an.nguyen', phone: '0987654321', password: 'matkhau123' }, {});
    renderAt('/dang-ky');
    const u = userEvent.setup();
    await u.type(screen.getByLabelText(/Họ tên/), 'Nguyễn An');
    await u.type(screen.getByLabelText(/Tên tài khoản/), 'an.nguyen');
    await u.type(screen.getByLabelText(/Số điện thoại/), '0912345678');
    await u.type(screen.getByLabelText(/^Mật khẩu/), 'matkhau123');
    await u.type(screen.getByLabelText(/Nhập lại mật khẩu/), 'matkhau123');
    await u.click(screen.getByRole('button', { name: 'Đăng ký' }));
    expect(await screen.findByText('Tên tài khoản đã được dùng')).toBeInTheDocument();
  });
});

describe('LoginPage', () => {
  it('đăng nhập thành công rồi quay về trang next', async () => {
    renderAt('/dang-nhap?next=%2Fgio-hang');
    const u = userEvent.setup();
    await u.type(screen.getByLabelText(/Tên tài khoản hoặc số điện thoại/), 'khach');
    await u.type(screen.getByLabelText(/^Mật khẩu/), 'Demo@1234');
    await u.click(screen.getByRole('button', { name: 'Đăng nhập' }));
    await waitFor(() => expect(screen.getByRole('heading', { name: 'Trang giỏ' })).toBeInTheDocument());
  });

  it('sai mật khẩu → thông báo chung', async () => {
    renderAt('/dang-nhap');
    const u = userEvent.setup();
    await u.type(screen.getByLabelText(/Tên tài khoản hoặc số điện thoại/), 'khach');
    await u.type(screen.getByLabelText(/^Mật khẩu/), 'sai12345');
    await u.click(screen.getByRole('button', { name: 'Đăng nhập' }));
    expect(await screen.findByText('Sai tài khoản hoặc mật khẩu')).toBeInTheDocument();
  });
});

describe('ChangePasswordBlock', () => {
  it('sai mật khẩu hiện tại → báo lỗi; đúng → báo thành công', async () => {
    const { authService } = await import('@/services/auth.service');
    const { ChangePasswordBlock } = await import('@/views/pages/account/AccountPages');
    await authService.login('khach', 'Demo@1234', 'store');
    const qc = new QueryClient();
    render(
      <QueryClientProvider client={qc}>
        <ToastProvider>
          <ChangePasswordBlock />
        </ToastProvider>
      </QueryClientProvider>,
    );
    const u = userEvent.setup();
    await u.type(screen.getByLabelText(/Mật khẩu hiện tại/), 'sai12345');
    await u.type(screen.getByLabelText(/^Mật khẩu mới/), 'moi12345');
    await u.type(screen.getByLabelText(/Nhập lại mật khẩu mới/), 'moi12345');
    await u.click(screen.getByRole('button', { name: 'Đổi mật khẩu' }));
    expect(await screen.findByText('Mật khẩu hiện tại không đúng')).toBeInTheDocument();
    await u.clear(screen.getByLabelText(/Mật khẩu hiện tại/));
    await u.type(screen.getByLabelText(/Mật khẩu hiện tại/), 'Demo@1234');
    await u.click(screen.getByRole('button', { name: 'Đổi mật khẩu' }));
    expect(await screen.findByText('Đã đổi mật khẩu')).toBeInTheDocument();
  });
});

/**
 * CONTROLLER — phiên đăng nhập của khách (cửa hàng). Vai trò lấy từ GET /me (MySQL), không từ token.
 * Đăng nhập: tên tài khoản/SĐT + mật khẩu, hoặc Google. signIn() chỉ điều hướng tới trang /dang-nhap.
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { accountService } from '@/services/account.service';
import { authService, initAuth } from '@/services/auth.service';
import type { Me, RegisterForm } from '@/models/user';

interface AuthCtx {
  me: Me | null;
  loading: boolean;
  /** Chuyển tới trang đăng nhập, quay lại `redirectPath` sau khi xong */
  signIn: (redirectPath?: string) => void;
  /** Trả user vừa đăng nhập; nhân viên → trang gọi tự chuyển sang /admin */
  login: (identifier: string, password: string) => Promise<Me>;
  register: (form: RegisterForm) => Promise<void>;
  loginWithGoogle: (idToken: string) => Promise<void>;
  signOut: () => Promise<void>;
}
const Ctx = createContext<AuthCtx | null>(null);
initAuth('store');

export function AuthProvider({ children }: { children: ReactNode }) {
  const qc = useQueryClient();
  const navigate = useNavigate();
  const [tick, setTick] = useState(0);
  const enabled = authService.hasSession('store');
  const meQ = useQuery({
    queryKey: ['me', tick],
    queryFn: accountService.me,
    enabled,
    retry: false,
    staleTime: 5 * 60_000,
  });
  useEffect(() => authService.onChange(() => setTick((t) => t + 1)), []);

  const signIn = useCallback(
    (redirectPath = window.location.pathname + window.location.search) => {
      navigate(`/dang-nhap?next=${encodeURIComponent(redirectPath)}`);
    },
    [navigate],
  );
  const login = useCallback(async (identifier: string, password: string) => {
    return (await authService.login(identifier, password, 'store')).user;
  }, []);
  const register = useCallback(async (form: RegisterForm) => {
    await authService.register(form, 'store');
  }, []);
  const loginWithGoogle = useCallback(async (idToken: string) => {
    await authService.loginWithGoogle(idToken, 'store');
  }, []);
  const signOut = useCallback(async () => {
    await authService.signOut('store');
    qc.removeQueries({ queryKey: ['me'] });
    qc.removeQueries({ queryKey: ['account'] });
    qc.removeQueries({ queryKey: ['orders'] });
  }, [qc]);

  const me = enabled && meQ.data && meQ.data.role === 'customer' ? meQ.data : null;
  const value = useMemo(
    () => ({ me, loading: enabled && meQ.isLoading, signIn, login, register, loginWithGoogle, signOut }),
    [me, enabled, meQ.isLoading, signIn, login, register, loginWithGoogle, signOut],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAuth() {
  const c = useContext(Ctx);
  if (!c) throw new Error('useAuth phải nằm trong AuthProvider');
  return c;
}

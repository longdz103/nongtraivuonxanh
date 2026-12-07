/**
 * CONTROLLER — phiên back-office. Nhân viên đăng nhập ở trang chung /dang-nhap của cửa hàng (authService.login tự lưu
 * phiên back-office cho role khác customer), admin tạo tài khoản. Vai trò đọc từ GET /me (MySQL); khách không vào được.
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { adminService } from '@/services/admin.service';
import { authService, initAuth } from '@/services/auth.service';
import { SECTION_ROLES, type AdminSection } from '@/models/admin';
import type { Me } from '@/models/user';

interface Ctx {
  me: Me | null;
  loading: boolean;
  signOut: () => Promise<void>;
  can: (s: AdminSection) => boolean;
}
const C = createContext<Ctx | null>(null);
initAuth('admin');

export function AdminAuthProvider({ children }: { children: ReactNode }) {
  const qc = useQueryClient();
  const [tick, setTick] = useState(0);
  const enabled = authService.hasSession('admin');
  const q = useQuery({ queryKey: ['admin-me', tick], queryFn: adminService.me, enabled, retry: false });
  const me = q.data && q.data.role !== 'customer' && q.data.status === 'active' ? q.data : null;
  useEffect(() => authService.onChange(() => setTick((t) => t + 1)), []);
  const signOut = useCallback(async () => {
    await authService.signOut('admin');
    qc.clear();
    setTick((t) => t + 1);
  }, [qc]);
  const can = useCallback((s: AdminSection) => Boolean(me && SECTION_ROLES[s].includes(me.role)), [me]);
  const value = useMemo(() => ({ me, loading: enabled && q.isLoading, signOut, can }), [me, enabled, q.isLoading, signOut, can]);
  return <C.Provider value={value}>{children}</C.Provider>;
}

export function useAdminAuth() {
  const c = useContext(C);
  if (!c) throw new Error('useAdminAuth phải nằm trong AdminAuthProvider');
  return c;
}

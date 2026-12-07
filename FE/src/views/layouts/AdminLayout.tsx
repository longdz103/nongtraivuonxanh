/**
 * LAYOUT BACK-OFFICE: thanh menu trái 11 mục (18.15) ẩn theo vai trò (TC-NAV-04); tablet thu gọn còn biểu tượng;
 * điện thoại: ☰ mở ngăn kéo, chỉ tác vụ nhanh. Ẩn menu KHÔNG phải bảo mật — BE vẫn kiểm tra quyền ở mọi API.
 */
import { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router';
import { BarChart3, Boxes, ChefHat, ClipboardList, LayoutDashboard, LogOut, Menu, Package, Settings, Store, Truck, Users, Wallet, Zap, RefreshCw } from 'lucide-react';
import { useAdminAuth } from '@/controllers/admin/useAdminAuth';
import { useMedia } from '@/controllers/useUi';
import { Drawer, ConfirmDialog } from '../components/common/overlay';
import { ServerStatusBar, ToastHost } from '../components/common/misc';
import { Spinner } from '../components/common/ui';
import { cn } from '@/lib/cn';
import { env } from '@/config/env';
import { ROLE_LABEL } from '@/models/user';
import type { AdminSection } from '@/models/admin';
import { http } from '@/services/http';
import { useQueryClient } from '@tanstack/react-query';

export const ADMIN_MENU: { to: string; label: string; icon: typeof Store; section: AdminSection; quick?: boolean }[] = [
  { to: '/admin', label: 'Dashboard', icon: LayoutDashboard, section: 'dashboard', quick: true },
  { to: '/admin/don-hang', label: 'Đơn hàng · Phiếu', icon: ClipboardList, section: 'orders', quick: true },
  { to: '/admin/giao-hang', label: 'Giao hàng', icon: Truck, section: 'delivery' },
  { to: '/admin/san-pham', label: 'Sản phẩm & quầy', icon: Package, section: 'catalog' },
  { to: '/admin/kho', label: 'Kho', icon: Boxes, section: 'inventory', quick: true },
  { to: '/admin/tien', label: 'Tiền (sổ quỹ)', icon: Wallet, section: 'finance' },
  { to: '/admin/flash-sale', label: 'Flash sale phiên chợ', icon: Zap, section: 'flash-sales' },
  { to: '/admin/cong-thuc', label: 'Công thức & AI', icon: ChefHat, section: 'recipes' },
  { to: '/admin/khach-hang', label: 'Khách hàng & nội dung', icon: Users, section: 'customers' },
  { to: '/admin/bao-cao', label: 'Báo cáo & xuất CSV', icon: BarChart3, section: 'reports' },
  { to: '/admin/he-thong', label: 'Hệ thống & phân quyền', icon: Settings, section: 'system' },
];

function Menu_({ compact, onlyQuick }: { compact?: boolean; onlyQuick?: boolean }) {
  const { can } = useAdminAuth();
  return (
    <ul className="space-y-1">
      {ADMIN_MENU.filter((m) => can(m.section) && (!onlyQuick || m.quick || m.section === 'finance')).map((m) => (
        <li key={m.to}>
          <NavLink
            to={m.to}
            end={m.to === '/admin'}
            title={compact ? m.label : undefined}
            className={({ isActive }) => cn('flex h-11 items-center gap-3 rounded-xl px-3 text-sm font-medium', isActive ? 'bg-accent text-white' : 'text-ink hover:bg-day', compact && 'justify-center px-0')}
          >
            <m.icon className="size-5 shrink-0" aria-hidden />
            <span className={cn(compact && 'sr-only')}>{m.label}</span>
          </NavLink>
        </li>
      ))}
    </ul>
  );
}

/** Không có trang đăng nhập riêng cho back-office: dùng trang /dang-nhap chung của cửa hàng (khác SPA → tải lại trang) */
export function ToStoreLogin({ next }: { next: string }) {
  useEffect(() => {
    window.location.replace(`/dang-nhap?next=${encodeURIComponent(next)}`);
  }, [next]);
  return <Spinner />;
}

export function AdminLayout() {
  const { me, loading, signOut } = useAdminAuth();
  const loc = useLocation();
  const tablet = useMedia('(min-width: 768px) and (max-width: 1023px)');
  const [drawer, setDrawer] = useState(false);
  const [reset, setReset] = useState(false);
  const qc = useQueryClient();
  if (loading) return <Spinner />;
  if (!me) return <ToStoreLogin next={loc.pathname + loc.search} />;
  return (
    <div className="min-h-dvh bg-[#f5f7f5]">
      <ServerStatusBar />
      <div className="flex">
        <aside className={cn('sticky top-0 hidden h-dvh shrink-0 flex-col border-r border-rule bg-white p-3 md:flex', tablet ? 'w-[72px]' : 'w-64')} aria-label="Menu quản trị">
          <a href="/" className={cn('mb-4 flex items-center gap-2 px-2 font-heading text-xl font-extrabold uppercase', tablet && 'justify-center px-0')}>
            <Store className="size-6 text-accent" aria-hidden /> {!tablet && <span>Vườn Xanh · Admin</span>}
          </a>
          <nav className="flex-1 overflow-y-auto"><Menu_ compact={tablet} /></nav>
        </aside>
        <div className="min-w-0 flex-1">
          <header className="sticky top-0 z-30 flex items-center gap-2 border-b border-rule bg-white/95 px-3 py-2 backdrop-blur md:px-6">
            <button type="button" className="grid size-11 place-items-center rounded-xl hover:bg-rule md:hidden" aria-label="Mở menu" onClick={() => setDrawer(true)}>
              <Menu className="size-6" aria-hidden />
            </button>
            <p className="min-w-0 flex-1 truncate text-sm">
              <b>{me.fullName}</b> <span className="text-ink-2">· {ROLE_LABEL[me.role]}</span>
            </p>
            {env.useMock && !env.realAuth && me.role === 'admin' && (
              <button type="button" onClick={() => setReset(true)} className="hidden h-10 items-center gap-2 rounded-xl px-3 text-sm ring-1 ring-rule hover:bg-day sm:inline-flex">
                <RefreshCw className="size-4" aria-hidden /> Reset dữ liệu demo
              </button>
            )}
            <a href="/" className="hidden h-10 items-center rounded-xl px-3 text-sm ring-1 ring-rule hover:bg-day sm:inline-flex">Xem cửa hàng</a>
            <button type="button" onClick={signOut} className="inline-flex h-10 items-center gap-2 rounded-xl px-3 text-sm text-red-700 hover:bg-red-50">
              <LogOut className="size-4" aria-hidden /> <span className="hidden sm:inline">Đăng xuất</span>
            </button>
          </header>
          <main id="main" className="px-3 py-5 md:px-6">
            <div key={loc.pathname} className="fx-page">
              <Outlet />
            </div>
          </main>
        </div>
      </div>
      <Drawer open={drawer} onClose={() => setDrawer(false)} title="Back-office">
        <div onClick={() => setDrawer(false)}>
          <Menu_ onlyQuick />
          <p className="mt-3 px-3 text-xs text-ink-2">Báo cáo, cấu hình: dùng tốt nhất trên PC ≥ 1024 px.</p>
        </div>
      </Drawer>
      <ConfirmDialog open={reset} onClose={() => setReset(false)} danger title="Dựng lại dữ liệu demo?" confirmLabel="Reset"
        onConfirm={async () => { await http.post('/api/v1/admin/demo/reset'); qc.clear(); setReset(false); window.location.reload(); }}>
        Xóa mọi thay đổi trên trình duyệt này và nạp lại bộ dữ liệu mẫu của DA (checklist ngày demo 27.6).
      </ConfirmDialog>
      <ToastHost />
    </div>
  );
}

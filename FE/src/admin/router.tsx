/** Định tuyến back-office /admin/* — mỗi mục kiểm tra vai trò ở FE (tiện ích) và BE (bảo mật) */
import { lazy, Suspense, type ReactNode } from 'react';
import { createBrowserRouter, Link, Outlet } from 'react-router';
import { ShieldX } from 'lucide-react';
import { AdminAuthProvider, useAdminAuth } from '../controllers/admin/useAdminAuth';
import { ToastProvider } from '../controllers/useToast';
import { AdminLayout, ToStoreLogin } from '../views/layouts/AdminLayout';
import { Spinner } from '../views/components/common/ui';
import type { AdminSection } from '../models/admin';

const DashboardPage = lazy(() => import('../views/pages/admin/DashboardPage'));
const O = () => import('../views/pages/admin/OrdersPages');
const C = () => import('../views/pages/admin/CatalogPages');
const I = () => import('../views/pages/admin/InventoryPages');
const F = () => import('../views/pages/admin/FinancePages');
const M = () => import('../views/pages/admin/MarketingPages');
const K = () => import('../views/pages/admin/CustomerPages');
const R = () => import('../views/pages/admin/ReportsSystemPages');
type Loader = () => Promise<Record<string, unknown>>;
const L = (loader: Loader, name: string) => lazy(() => loader().then((m) => ({ default: m[name] as React.ComponentType })));

function Forbidden() {
  return (
    <div className="mx-auto max-w-md py-16 text-center">
      <ShieldX className="mx-auto size-12 text-red-700" aria-hidden />
      <h1 className="mt-3 text-xl font-bold">Bạn không có quyền vào mục này</h1>
      <p className="mt-1 text-ink-2">Máy chủ cũng từ chối mọi API của mục này với vai trò hiện tại (403).</p>
      <Link to="/admin" className="mt-4 inline-block font-semibold underline">Về Dashboard</Link>
    </div>
  );
}
function Guard({ s, children }: { s: AdminSection; children: ReactNode }) {
  const { can } = useAdminAuth();
  return can(s) ? <Suspense fallback={<Spinner />}>{children}</Suspense> : <Forbidden />;
}
const page = (s: AdminSection, loader: Loader, name: string) => {
  const P = L(loader, name);
  return <Guard s={s}><P /></Guard>;
};

function Root() {
  return (
    <ToastProvider>
      <AdminAuthProvider>
        <Outlet />
      </AdminAuthProvider>
    </ToastProvider>
  );
}

export const adminRouter = createBrowserRouter([
  {
    path: '/admin',
    element: <Root />,
    children: [
      { path: 'dang-nhap', element: <ToStoreLogin next="/admin" /> },
      { path: 'in-phieu/:code', element: page('orders', O, 'AdminReceiptPrintPage') },
      {
        element: <AdminLayout />,
        children: [
          { index: true, element: <Guard s="dashboard"><DashboardPage /></Guard> },
          { path: 'don-hang', element: page('orders', O, 'OrdersListPage') },
          { path: 'don-hang/tra-hang', element: page('orders', O, 'ReturnsPage') },
          { path: 'don-hang/phieu', element: page('orders', O, 'ReceiptsPage') },
          { path: 'don-hang/tao-don', element: page('orders', O, 'PhoneOrderPage') },
          { path: 'don-hang/:code', element: page('orders', O, 'OrderAdminDetailPage') },
          { path: 'giao-hang', element: page('delivery', C, 'DeliveryAdminPage') },
          { path: 'san-pham', element: page('catalog', C, 'ProductsAdminPage') },
          { path: 'san-pham/quay', element: page('catalog', C, 'CategoriesAdminPage') },
          { path: 'san-pham/nha-cung-cap', element: page('catalog', C, 'SuppliersAdminPage') },
          { path: 'kho', element: page('inventory', I, 'BalancesPage') },
          { path: 'kho/the-kho/:pid', element: page('inventory', I, 'LedgerPage') },
          { path: 'kho/lo', element: page('inventory', I, 'BatchesPage') },
          { path: 'kho/phieu-nhap', element: page('inventory', I, 'GoodsReceiptsPage') },
          { path: 'kho/phieu-huy', element: page('inventory', I, 'DisposalsPage') },
          { path: 'kho/kiem-ke', element: page('inventory', I, 'StocktakesPage') },
          { path: 'tien', element: page('finance', F, 'CashBookPage') },
          { path: 'tien/cong-no', element: page('finance', F, 'SupplierDebtsPage') },
          { path: 'tien/doi-soat-cod', element: page('finance', F, 'CodSettlementsPage') },
          { path: 'tien/vietqr', element: page('finance', F, 'VietQrPage') },
          { path: 'tien/khoa-so', element: page('finance', F, 'PeriodsPage') },
          { path: 'flash-sale', element: page('flash-sales', M, 'FlashSalesAdminPage') },
          { path: 'cong-thuc', element: page('recipes', M, 'RecipesAdminPage') },
          { path: 'cong-thuc/do-phu', element: page('recipes', M, 'RecipeCoveragePage') },
          { path: 'cong-thuc/ai', element: page('recipes', M, 'AiLogsPage') },
          { path: 'cong-thuc/:id', element: page('recipes', M, 'RecipeEditorPage') },
          { path: 'khach-hang', element: page('customers', K, 'CustomersPage') },
          { path: 'khach-hang/chan-sdt', element: page('customers', K, 'BlockedPhonesPage') },
          { path: 'khach-hang/danh-gia', element: page('customers', K, 'ReviewsAdminPage') },
          { path: 'khach-hang/lien-he', element: page('customers', K, 'ContactMessagesPage') },
          { path: 'khach-hang/du-lieu', element: page('customers', K, 'DataRequestsPage') },
          { path: 'khach-hang/noi-dung', element: page('customers', K, 'ContentAdminPage') },
          { path: 'bao-cao', element: page('reports', R, 'GrossProfitPage') },
          { path: 'bao-cao/dong-tien', element: page('reports', R, 'CashflowPage') },
          { path: 'bao-cao/doi-chieu', element: page('reports', R, 'ReconciliationPage') },
          { path: 'bao-cao/thue', element: page('reports', R, 'TaxReportPage') },
          { path: 'bao-cao/kpi', element: page('reports', R, 'KpiPage') },
          { path: 'bao-cao/nhap-xuat-ton', element: page('reports', R, 'StockSummaryPage') },
          { path: 'bao-cao/flash-sale', element: page('reports', R, 'FlashReportPage') },
          { path: 'he-thong', element: page('system', R, 'StaffPage') },
          { path: 'he-thong/audit', element: page('system', R, 'AuditPage') },
          { path: 'he-thong/cau-hinh', element: page('system', R, 'SettingsPage') },
          { path: '*', element: <Forbidden /> },
        ],
      },
    ],
  },
]);

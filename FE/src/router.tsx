/** Định tuyến cửa hàng (sitemap mục 6.1). Trang tải lười (lazy) để giảm JS ban đầu (NFR-UI-01). */
import { lazy, Suspense, type ReactNode } from 'react';
import { createBrowserRouter, Outlet } from 'react-router';
import { AuthProvider } from './controllers/useAuth';
import { CartProvider } from './controllers/useCart';
import { AreaProvider } from './controllers/useArea';
import { ToastProvider } from './controllers/useToast';
import { StoreLayout, CheckoutLayout } from './views/layouts/StoreLayout';
import { Spinner } from './views/components/common/ui';
import HomePage from './views/pages/store/HomePage';

const CatalogPage = lazy(() => import('./views/pages/store/CatalogPage'));
const ProductDetailPage = lazy(() => import('./views/pages/store/ProductDetailPage'));
const FlashSalePage = lazy(() => import('./views/pages/store/FlashSalePage'));
const RecipesPage = lazy(() => import('./views/pages/store/RecipesPage'));
const RecipeDetailPage = lazy(() => import('./views/pages/store/RecipeDetailPage'));
const AskPage = lazy(() => import('./views/pages/store/AskPage'));
const CartPage = lazy(() => import('./views/pages/store/CartPage'));
const CheckoutPage = lazy(() => import('./views/pages/store/CheckoutPage'));
const O = () => import('./views/pages/store/OrderPages');
const OrderSuccessPage = lazy(() => O().then((m) => ({ default: m.OrderSuccessPage })));
const MockPayPage = lazy(() => O().then((m) => ({ default: m.MockPayPage })));
const LookupPage = lazy(() => O().then((m) => ({ default: m.LookupPage })));
const OrderTrackGuest = lazy(() => O().then((m) => ({ default: () => <m.OrderTrackPage mode="guest" /> })));
const OrderTrackMe = lazy(() => O().then((m) => ({ default: () => <m.OrderTrackPage mode="me" /> })));
const ReceiptGuest = lazy(() => O().then((m) => ({ default: () => <m.ReceiptPage mode="guest" /> })));
const ReceiptMe = lazy(() => O().then((m) => ({ default: () => <m.ReceiptPage mode="me" /> })));
const AU = () => import('./views/pages/store/AuthPages');
const LoginPage = lazy(() => AU().then((m) => ({ default: m.LoginPage })));
const RegisterPage = lazy(() => AU().then((m) => ({ default: m.RegisterPage })));
const AR = () => import('./views/pages/store/ArticlePages');
const ArticlesPage = lazy(() => AR().then((m) => ({ default: m.ArticlesPage })));
const ArticleDetailPage = lazy(() => AR().then((m) => ({ default: m.ArticleDetailPage })));
const C = () => import('./views/pages/store/ContentPages');
const PolicyPage = lazy(() => C().then((m) => ({ default: m.PolicyPage })));
const FaqPage = lazy(() => C().then((m) => ({ default: m.FaqPage })));
const ContactPage = lazy(() => C().then((m) => ({ default: m.ContactPage })));
const NotFoundPage = lazy(() => C().then((m) => ({ default: m.NotFoundPage })));
const A = () => import('./views/pages/account/AccountPages');
const AccountLayout = lazy(() => A().then((m) => ({ default: m.AccountLayout })));
const AccountIndex = lazy(() => A().then((m) => ({ default: m.AccountIndex })));
const MyOrdersPage = lazy(() => A().then((m) => ({ default: m.MyOrdersPage })));
const AddressesPage = lazy(() => A().then((m) => ({ default: m.AddressesPage })));
const WishlistPage = lazy(() => A().then((m) => ({ default: m.WishlistPage })));
const MyReturnsPage = lazy(() => A().then((m) => ({ default: m.MyReturnsPage })));
const ProfilePage = lazy(() => A().then((m) => ({ default: m.ProfilePage })));
const PrivacyPage = lazy(() => A().then((m) => ({ default: m.PrivacyPage })));

const S = (el: ReactNode) => <Suspense fallback={<Spinner />}>{el}</Suspense>;

/** Provider gốc: thứ tự quan trọng — Auth trước Cart (gộp giỏ khi đăng nhập) */
function Root() {
  return (
    <ToastProvider>
      <AuthProvider>
        <AreaProvider>
          <CartProvider>
            <Outlet />
          </CartProvider>
        </AreaProvider>
      </AuthProvider>
    </ToastProvider>
  );
}

export const storeRouter = createBrowserRouter([
  {
    element: <Root />,
    children: [
      {
        element: <StoreLayout />,
        children: [
          { index: true, element: <HomePage /> },
          { path: 'danh-muc', element: S(<CatalogPage mode="category" />) },
          { path: 'danh-muc/:slug', element: S(<CatalogPage mode="category" />) },
          { path: 'tim-kiem', element: S(<CatalogPage mode="search" />) },
          { path: 'san-pham/:slug', element: S(<ProductDetailPage />) },
          { path: 'flash-sale', element: S(<FlashSalePage />) },
          { path: 'cong-thuc', element: S(<RecipesPage />) },
          { path: 'cong-thuc/:slug', element: S(<RecipeDetailPage />) },
          { path: 'hom-nay-an-gi', element: S(<AskPage />) },
          { path: 'gio-hang', element: S(<CartPage />) },
          { path: 'dat-hang-thanh-cong/:code', element: S(<OrderSuccessPage />) },
          { path: 'tra-cuu-don', element: S(<LookupPage />) },
          { path: 'don-hang/:code', element: S(<OrderTrackGuest />) },
          { path: 'don-hang/:code/phieu', element: S(<ReceiptGuest />) },
          { path: 'trang/:slug', element: S(<PolicyPage />) },
          { path: 'faq', element: S(<FaqPage />) },
          { path: 'bai-viet', element: S(<ArticlesPage />) },
          { path: 'bai-viet/:slug', element: S(<ArticleDetailPage />) },
          { path: 'lien-he', element: S(<ContactPage />) },
          { path: 'dang-nhap', element: S(<LoginPage />) },
          { path: 'dang-ky', element: S(<RegisterPage />) },
          {
            path: 'tai-khoan',
            element: S(<AccountLayout />),
            children: [
              { index: true, element: S(<AccountIndex />) },
              { path: 'don-hang', element: S(<MyOrdersPage />) },
              { path: 'don-hang/:code', element: S(<OrderTrackMe />) },
              { path: 'don-hang/:code/phieu', element: S(<ReceiptMe />) },
              { path: 'dia-chi', element: S(<AddressesPage />) },
              { path: 'yeu-thich', element: S(<WishlistPage />) },
              { path: 'tra-hang', element: S(<MyReturnsPage />) },
              { path: 'ho-so', element: S(<ProfilePage />) },
              { path: 'du-lieu', element: S(<PrivacyPage />) },
            ],
          },
          { path: '*', element: S(<NotFoundPage />) },
        ],
      },
      {
        element: <CheckoutLayout />,
        children: [
          { path: 'thanh-toan', element: S(<CheckoutPage />) },
          { path: 'mockpay/:ref', element: S(<MockPayPage />) },
        ],
      },
    ],
  },
]);

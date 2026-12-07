/** LAYOUT — khung cửa hàng: header + menu · nội dung · footer · thanh tab dưới */
import { useEffect } from 'react';
import { Link, Outlet, ScrollRestoration, useLocation } from 'react-router';
import { Phone, ShieldCheck } from 'lucide-react';
import { StoreHeader, StoreFooter, TabBar, AreaPicker, Logo } from '../components/store/nav';
import { ServerStatusBar, ToastHost } from '../components/common/misc';
import { useStoreInfo } from '@/controllers/useContent';

export function StoreLayout() {
  const { pathname } = useLocation();
  return (
    <>
      <ScrollRestoration />
      <ServerStatusBar />
      <a href="#main" className="sr-only z-[100] rounded-xl bg-white px-4 py-2 focus:not-sr-only focus:fixed focus:left-3 focus:top-3">
        Bỏ qua tới nội dung chính
      </a>
      <StoreHeader />
      <main id="main" className="relative z-[1] mx-auto w-full max-w-[1280px] px-3 pb-8 sm:px-4 md:px-6 lg:px-8">
        <div key={pathname} className="fx-page">
          <Outlet />
        </div>
      </main>
      <StoreFooter />
      <TabBar />
      <AreaPicker />
      <ToastHost />
    </>
  );
}

/** Checkout: ẩn menu chính, chỉ giữ logo + "Thanh toán an toàn" + hotline (TC-NAV-05) */
export function CheckoutLayout() {
  const { data } = useStoreInfo();
  const loc = useLocation();
  useEffect(() => {
    document.documentElement.style.setProperty('--tabbar-h', '0px');
  }, [loc.pathname]);
  const tel = data?.hotline ?? '0900 000 000';
  return (
    <>
      <ScrollRestoration />
      <ServerStatusBar />
      <header className="sticky top-0 z-30 border-b border-rule bg-white/90 backdrop-blur">
        <div className="mx-auto flex max-w-[1280px] items-center gap-3 px-4 py-2 md:px-6 lg:px-8">
          <Link to="/gio-hang" className="inline-flex h-11 items-center font-semibold md:hidden">‹ Quay lại giỏ</Link>
          <Logo className="hidden md:block" />
          <span className="hidden items-center gap-2 text-sm font-semibold text-accent md:flex">
            <ShieldCheck className="size-4" aria-hidden /> Thanh toán an toàn
          </span>
          <a href={`tel:${tel.replace(/\s/g, '')}`} className="ml-auto inline-flex h-11 items-center gap-2 rounded-xl px-3 text-sm font-semibold ring-1 ring-rule">
            <Phone className="size-4" aria-hidden /> {tel}
          </a>
        </div>
      </header>
      <main id="main" className="relative z-[1] mx-auto w-full max-w-[1280px] px-3 pb-10 sm:px-4 md:px-6 lg:px-8">
        <Outlet />
      </main>
      <ToastHost />
    </>
  );
}

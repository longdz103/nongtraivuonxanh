/**
 * VIEW — điều hướng cửa hàng: header xanh dính (logo · ô tìm kiếm · giỏ · tài khoản), thanh menu (Sản phẩm ▾ + MAIN_NAV),
 * ngăn kéo ☰ + thanh tab dưới (điện thoại), chọn khu vực giao, footer.
 * Cây danh mục lấy từ API — thêm quầy mới trong admin là menu tự có (TC-NAV-03).
 */
import { useEffect, useId, useRef, useState } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router';
import { ChevronDown, Home, LayoutGrid, MapPin, Menu, Phone, Search, ShoppingBasket, User, UtensilsCrossed, LogOut } from 'lucide-react';
import { Drawer, Modal } from '../common/overlay';
import { Button, Field, Select } from '../common/ui';
import { LoginButton } from './bits';
import { MegaMenu } from './MegaMenu';
import { cn } from '@/lib/cn';
import { MAIN_NAV, ACCOUNT_NAV, FOOTER_LINKS, POLICY_LINKS } from '@/config/site';
import { useCategories, useFlashSales, useSearchSuggest } from '@/controllers/useCatalog';
import { useCart } from '@/controllers/useCart';
import { useArea } from '@/controllers/useArea';
import { useAuth } from '@/controllers/useAuth';
import { useStoreInfo } from '@/controllers/useContent';
import { useDebounced } from '@/controllers/useUi';
import { useToast } from '@/controllers/useToast';
import { ContactBlock } from './bits';
import { Logo as BrandLogo } from '../common/Logo';

export function Logo({ className }: { className?: string }) {
  return (
    <Link to="/" className={cn('inline-flex h-10 items-center', className)} aria-label="Vườn Xanh — trang chủ">
      <BrandLogo className="h-10" />
    </Link>
  );
}

/* ------------------------------------------------------------------ ô tìm + gợi ý */
export function SearchBox({ className, autoFocus }: { className?: string; autoFocus?: boolean }) {
  const nav = useNavigate();
  const loc = useLocation();
  const [q, setQ] = useState(() => new URLSearchParams(loc.search).get('q') ?? '');
  const [open, setOpen] = useState(false);
  const dq = useDebounced(q, 250);
  const sug = useSearchSuggest(dq);
  const listId = useId();
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    setOpen(false);
    if (q.trim()) nav(`/tim-kiem?q=${encodeURIComponent(q.trim())}`);
  };
  const has = open && dq.length >= 2 && sug.data && (sug.data.products.length || sug.data.recipes.length);
  return (
    <form role="search" onSubmit={submit} className={cn('relative', className)}>
      <div className="flex h-11 items-center gap-2 rounded-md bg-white pl-3 shadow-sm ring-1 ring-black/5">
        <label htmlFor={`${listId}-q`} className="sr-only">Tìm sản phẩm hoặc công thức</label>
        <input
          id={`${listId}-q`}
          value={q}
          autoFocus={autoFocus}
          onChange={(e) => {
            setQ(e.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onBlur={() => setTimeout(() => setOpen(false), 150)}
          placeholder="Tìm rau củ, trái cây, gạo, gia vị, món ăn…"
          className="min-w-0 flex-1 bg-transparent text-base outline-none placeholder:text-ink-2"
          aria-autocomplete="list"
          aria-controls={has ? listId : undefined}
          enterKeyHint="search"
        />
        <button type="submit" aria-label="Tìm kiếm" className="m-1 grid h-9 w-14 place-items-center rounded bg-accent text-white hover:bg-accent-dark">
          <Search className="size-5" aria-hidden />
        </button>
      </div>
      {has ? (
        <div id={listId} className="anim-fade absolute inset-x-0 top-12 z-50 overflow-hidden rounded-md bg-white text-ink shadow-xl ring-1 ring-rule">
          {sug.data!.products.map((p) => (
            <Link key={p.id} to={`/san-pham/${p.slug}`} className="flex items-center gap-3 px-4 py-2.5 hover:bg-day" onClick={() => setOpen(false)}>
              <span className="size-3 rounded-full" style={{ background: p.tone }} aria-hidden />
              <span className="flex-1">{p.name}</span>
              <span className="text-sm text-ink-2">{p.packLabel}</span>
            </Link>
          ))}
          {sug.data!.recipes.map((r) => (
            <Link key={r.slug} to={`/cong-thuc/${r.slug}`} className="flex items-center gap-3 border-t border-rule px-4 py-2.5 hover:bg-day" onClick={() => setOpen(false)}>
              <UtensilsCrossed className="size-4 text-ink-2" aria-hidden /> <span>Công thức: {r.name}</span>
            </Link>
          ))}
        </div>
      ) : null}
    </form>
  );
}

/* ------------------------------------------------------------------ khu vực giao */
export function AreaButton({ className }: { className?: string }) {
  const { area, openPicker } = useArea();
  return (
    <button type="button" onClick={() => openPicker(true)} className={cn('flex min-h-10 items-center gap-1.5 rounded-md px-2 text-left text-sm text-white hover:bg-white/15', className)}>
      <MapPin className="size-4 shrink-0" aria-hidden />
      <span className="leading-tight">
        <span className="block text-xs text-white/80">Giao tới</span>
        <b className="line-clamp-1">{area ? `${area.wardName.replace(/^(Phường|Xã) /, '')}, ${area.provinceName}` : 'Chọn khu vực'}</b>
      </span>
    </button>
  );
}

export function AreaPicker() {
  const { provinces, area, setArea, pickerOpen, openPicker } = useArea();
  const toast = useToast();
  const [prov, setProv] = useState(area?.provinceCode ?? 'HN');
  const [ward, setWard] = useState(area?.wardCode ?? '');
  const p = provinces.find((x) => x.code === prov);
  const w = p?.wards.find((x) => x.code === ward);
  return (
    <Modal
      open={pickerOpen}
      onClose={() => openPicker(false)}
      title="Chọn khu vực giao hàng"
      footer={
        <Button
          disabled={!w}
          onClick={() => {
            setArea(prov, ward);
            openPicker(false);
            toast.ok(w!.served ? `Đã chọn ${w!.name}. Cửa hàng giao được tới đây.` : `${w!.name} ngoài vùng giao; bạn vẫn có thể nhận tại cửa hàng.`);
          }}
        >
          Lưu khu vực
        </Button>
      }
    >
      <p className="mb-4 text-sm text-ink-2">Địa chỉ 2 cấp theo địa giới áp dụng từ 01/07/2025: tỉnh/thành → phường/xã. Lựa chọn được nhớ cho lần sau.</p>
      <div className="grid gap-4">
        <Field label="Tỉnh/thành" htmlFor="area-prov">
          <Select id="area-prov" value={prov} onChange={(e) => { setProv(e.target.value); setWard(''); }}>
            {provinces.map((x) => <option key={x.code} value={x.code}>{x.name}</option>)}
          </Select>
        </Field>
        <Field label="Phường/xã" htmlFor="area-ward">
          <Select id="area-ward" value={ward} onChange={(e) => setWard(e.target.value)}>
            <option value="">— Chọn phường/xã —</option>
            {p?.wards.map((x) => <option key={x.code} value={x.code}>{x.name}{x.served ? '' : ' (ngoài vùng giao)'}</option>)}
          </Select>
        </Field>
        {w && (
          <p className={cn('rounded-xl p-3 text-sm', w.served ? 'bg-emerald-50 text-emerald-900' : 'bg-amber-50 text-amber-900')}>
            {w.served ? `Giao theo khung giờ: 20.000 đ, miễn phí từ 200.000 đ${w.express ? ' · Có giao nhanh 2 giờ' : ''}. Nhận tại cửa hàng: 0 đ.` : 'Chưa giao tới khu vực này. Bạn có thể chọn "Nhận tại cửa hàng".'}
          </p>
        )}
      </div>
    </Modal>
  );
}

/* ------------------------------------------------------------------ mega menu (bấm để mở, không chỉ rê chuột) */
function NavItems({ className, itemClass, tone = 'light' }: { className?: string; itemClass?: string; tone?: 'light' | 'dark' }) {
  const flash = useFlashSales();
  const live = flash.data?.some((f) => f.status === 'RUNNING');
  return (
    <ul className={className}>
      {MAIN_NAV.map((n) => (
        <li key={n.to} className="shrink-0">
          <NavLink to={n.to} className={({ isActive }) => cn('relative flex h-10 items-center gap-1.5 whitespace-nowrap rounded-md px-3 font-medium', tone === 'dark' ? cn('text-white hover:bg-white/15', isActive && 'bg-white/20 font-bold') : cn('hover:bg-day', isActive && 'font-bold text-accent'), itemClass)}>
            {n.label}
            {'live' in n && live && (
              <span className="size-2 animate-pulse rounded-full bg-yellow-300" aria-label="(đang chạy)" />
            )}
          </NavLink>
        </li>
      ))}
    </ul>
  );
}

/* ------------------------------------------------------------------ menu tài khoản */
function AccountMenu() {
  const { me, signOut, loading } = useAuth();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const fn = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    document.addEventListener('mousedown', fn);
    return () => document.removeEventListener('mousedown', fn);
  }, [open]);
  if (!me)
    return (
      <div className="flex items-center gap-1 text-sm font-semibold text-white">
        <Link to={`/dang-nhap?next=${encodeURIComponent(loading ? '/' : window.location.pathname)}`} className="inline-flex h-10 items-center rounded-md px-2 hover:bg-white/15">Đăng nhập</Link>
        <span className="text-white/50" aria-hidden>|</span>
        <Link to="/dang-ky" className="inline-flex h-10 items-center rounded-md px-2 hover:bg-white/15">Đăng ký</Link>
      </div>
    );
  return (
    <div ref={ref} className="relative" onKeyDown={(e) => e.key === 'Escape' && setOpen(false)}>
      <button type="button" aria-expanded={open} onClick={() => setOpen((v) => !v)} className="flex h-10 items-center gap-2 rounded-md px-2 text-white hover:bg-white/15">
        <span className="grid size-8 place-items-center rounded-full bg-white font-bold text-accent">{me.fullName[0]}</span>
        <span className="hidden max-w-28 truncate text-sm font-semibold xl:block">{me.fullName}</span>
        <ChevronDown className="size-4" aria-hidden />
      </button>
      {open && (
        <div className="anim-fade absolute right-0 top-11 z-50 w-56 rounded-md bg-white p-2 text-ink shadow-xl ring-1 ring-rule">
          {ACCOUNT_NAV.map((a) => (
            <Link key={a.to} to={a.to} onClick={() => setOpen(false)} className="block rounded-lg px-3 py-2.5 hover:bg-day">
              {a.label}
            </Link>
          ))}
          <button type="button" onClick={() => { setOpen(false); signOut(); }} className="flex w-full items-center gap-2 rounded-lg px-3 py-2.5 text-left text-red-700 hover:bg-red-50">
            <LogOut className="size-4" aria-hidden /> Đăng xuất
          </button>
        </div>
      )}
    </div>
  );
}

function CartButton() {
  const { count } = useCart();
  return (
    <Link to="/gio-hang" data-cart-target className="relative grid size-11 shrink-0 place-items-center rounded-md text-white hover:bg-white/15" aria-label={`Giỏ hàng, ${count} món`}>
      <ShoppingBasket className="size-7" aria-hidden />
      {count > 0 && <span className="absolute right-0 top-0.5 grid min-w-5 place-items-center rounded-full bg-white px-1 text-xs font-bold text-hot ring-2 ring-accent tabular">{count}</span>}
    </Link>
  );
}

/* ------------------------------------------------------------------ header */
export function StoreHeader() {
  const [drawer, setDrawer] = useState(false);
  const cats = useCategories();
  const { data: info } = useStoreInfo();
  const ref = useRef<HTMLElement>(null);
  // chiều cao header → --header-h (bộ lọc danh mục dính ngay dưới header)
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(() => document.documentElement.style.setProperty('--header-h', `${el.offsetHeight}px`));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return (
    <>
      <header ref={ref} className="sticky top-0 z-40 bg-gradient-to-b from-accent to-accent-dark text-white shadow-md">
        <div className="hidden border-b border-white/15 md:block">
          <div className="mx-auto flex h-8 max-w-[1280px] items-center gap-4 px-6 text-xs text-white/90 lg:px-8">
            <span>Rau củ hái mỗi sáng · Giao trong 2 giờ</span>
            {info && (
              <a href={`tel:${info.hotline.replace(/\s/g, '')}`} className="ml-auto inline-flex items-center gap-1 hover:text-white">
                <Phone className="size-3.5" aria-hidden /> Hotline <b className="tabular">{info.hotline}</b>
              </a>
            )}
            <Link to="/faq" className="hover:text-white">Hỗ trợ</Link>
          </div>
        </div>
        <div className="mx-auto flex max-w-[1280px] items-center gap-2 px-3 py-2 sm:px-4 md:gap-4 md:px-6 md:py-3 lg:px-8">
          <button type="button" onClick={() => setDrawer(true)} aria-label="Mở menu" aria-haspopup="dialog" className="grid size-10 place-items-center rounded-md hover:bg-white/15 lg:hidden">
            <Menu className="size-6" aria-hidden />
          </button>
          <Link to="/" aria-label="Vườn Xanh — trang chủ" className="flex shrink-0 items-center rounded-md bg-white px-2 py-1">
            <BrandLogo className="h-8 md:h-9" />
          </Link>
          <SearchBox className="hidden flex-1 md:block" />
          <AreaButton className="ml-auto hidden max-w-44 lg:flex" />
          <div className="ml-auto hidden md:block lg:ml-0"><AccountMenu /></div>
          <div className="ml-auto md:ml-0"><CartButton /></div>
        </div>
        <div className="px-3 pb-2 sm:px-4 md:hidden">
          <SearchBox />
        </div>
        <nav aria-label="Menu chính" className="mx-auto hidden max-w-[1280px] items-center gap-1 px-6 pb-1.5 lg:flex lg:px-8">
          <MegaMenu tree={cats.data ?? []} />
          <NavItems tone="dark" className="flex flex-1 gap-1" />
        </nav>
      </header>
      <MobileDrawer open={drawer} onClose={() => setDrawer(false)} />
    </>
  );
}

/* ------------------------------------------------------------------ ngăn kéo ☰ */
function MobileDrawer({ open, onClose }: { open: boolean; onClose: () => void }) {
  const cats = useCategories();
  const { me, signOut } = useAuth();
  const [expanded, setExpanded] = useState<number | null>(null);
  const loc = useLocation();
  useEffect(() => onClose(), [loc.pathname]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <Drawer open={open} onClose={onClose} title="Menu">
      <nav aria-label="Menu điện thoại">
        <p className="px-3 pb-1 pt-2 text-xs font-bold uppercase text-ink-2">Danh mục</p>
        <ul>
          {cats.data?.map((c) => (
            <li key={c.id}>
              <button type="button" aria-expanded={expanded === c.id} onClick={() => setExpanded(expanded === c.id ? null : c.id)} className="flex h-12 w-full items-center justify-between rounded-xl px-3 font-semibold hover:bg-day">
                {c.name} <ChevronDown className={cn('size-4 transition', expanded === c.id && 'rotate-180')} aria-hidden />
              </button>
              {expanded === c.id && (
                <ul className="mb-1 ml-3 border-l border-rule pl-2">
                  <li><Link to={`/danh-muc/${c.slug}`} className="flex h-11 items-center rounded-lg px-3 hover:bg-day">Tất cả {c.name.toLowerCase()}</Link></li>
                  {c.children?.map((q) => (
                    <li key={q.id}><Link to={`/danh-muc/${q.slug}`} className="flex h-11 items-center rounded-lg px-3 hover:bg-day">{q.name}</Link></li>
                  ))}
                </ul>
              )}
            </li>
          ))}
        </ul>
        <div className="my-2 border-t border-rule" />
        <NavItems className="flex flex-col" itemClass="h-12" />
        <div className="my-2 border-t border-rule" />
        {me ? (
          <>
            {ACCOUNT_NAV.map((a) => <Link key={a.to} to={a.to} className="flex h-12 items-center rounded-xl px-3 hover:bg-day">{a.label}</Link>)}
            <button type="button" onClick={signOut} className="flex h-12 w-full items-center gap-2 rounded-xl px-3 text-red-700 hover:bg-red-50"><LogOut className="size-4" aria-hidden /> Đăng xuất</button>
          </>
        ) : (
          <div className="px-3 py-2"><LoginButton next={window.location.pathname} className="w-full" /></div>
        )}
        <div className="my-2 border-t border-rule" />
        <p className="px-3 pb-1 text-xs font-bold uppercase text-ink-2">Chính sách · FAQ</p>
        {POLICY_LINKS.map((p) => <Link key={p.to} to={p.to} className="flex h-11 items-center rounded-xl px-3 text-sm hover:bg-day">{p.label}</Link>)}
        <ContactBlock compact className="m-2" />
      </nav>
    </Drawer>
  );
}

/* ------------------------------------------------------------------ thanh tab dưới (điện thoại, 5 mục cố định) */
export function TabBar() {
  const { count } = useCart();
  const { me } = useAuth();
  const items = [
    { to: '/', label: 'Trang chủ', icon: Home, end: true },
    { to: '/danh-muc', label: 'Danh mục', icon: LayoutGrid },
    { to: '/hom-nay-an-gi', label: 'Món ngon', icon: UtensilsCrossed },
    { to: '/gio-hang', label: 'Giỏ', icon: ShoppingBasket, badge: count },
    { to: me ? '/tai-khoan/don-hang' : '/tra-cuu-don', label: 'Tôi', icon: User },
  ];
  useEffect(() => {
    document.documentElement.style.setProperty('--tabbar-h', window.matchMedia('(max-width: 767px)').matches ? '64px' : '0px');
  }, []);
  return (
    <nav aria-label="Thanh tab" className="fixed inset-x-0 bottom-0 z-50 border-t border-rule bg-white/95 backdrop-blur md:hidden">
      <ul className="grid grid-cols-5 safe-bottom pt-1">
        {items.map((it) => (
          <li key={it.label}>
            <NavLink to={it.to} end={it.end} className={({ isActive }) => cn('relative flex h-14 flex-col items-center justify-center gap-0.5 text-xs', isActive ? 'font-bold text-accent' : 'text-ink-2')}>
              <it.icon className="size-6" aria-hidden />
              {it.label}
              {it.badge ? <span className="absolute right-[22%] top-1 grid min-w-5 place-items-center rounded-full bg-hot px-1 text-xs font-bold text-white tabular" aria-label={`${it.badge} món`}>{it.badge}</span> : null}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}

/* ------------------------------------------------------------------ footer */
export function StoreFooter() {
  const { data } = useStoreInfo();
  const tel = data?.hotline ?? '';
  return (
    <footer className="relative z-[1] mt-12 border-t-4 border-accent bg-white">
      <div className="mx-auto grid max-w-[1280px] gap-8 px-4 py-10 sm:grid-cols-2 md:px-6 lg:grid-cols-4 lg:px-8">
        <div className="space-y-3">
          <Logo />
          <p className="text-sm text-ink-2">Chợ nông sản trực tuyến: rau củ, trái cây, gạo, đồ khô và gia vị chọn lọc từ nhà vườn, đóng gói định lượng, giao trong ngày.</p>
          {data?.address && <p className="text-sm text-ink-2">{data.address}</p>}
        </div>
        <div>
          <p className="mb-3 font-bold uppercase tracking-wide text-ink">Hỗ trợ khách hàng</p>
          <ul className="space-y-1 text-sm">
            {FOOTER_LINKS.map((l) => <li key={l.to}><Link className="inline-flex min-h-8 items-center text-ink-2 hover:text-accent" to={l.to}>{l.label}</Link></li>)}
          </ul>
        </div>
        <div>
          <p className="mb-3 font-bold uppercase tracking-wide text-ink">Chính sách</p>
          <ul className="space-y-1 text-sm">
            {POLICY_LINKS.filter((p) => p.to !== '/faq').map((p) => <li key={p.to}><Link className="inline-flex min-h-8 items-center text-ink-2 hover:text-accent" to={p.to}>{p.label}</Link></li>)}
          </ul>
        </div>
        <div className="space-y-3 text-sm">
          <p className="font-bold uppercase tracking-wide text-ink">Liên hệ</p>
          {tel && <a href={`tel:${tel.replace(/\s/g, '')}`} className="flex items-center gap-2 text-ink-2 hover:text-accent"><Phone className="size-4" aria-hidden /> {tel}{data?.supportHours ? ` (${data.supportHours})` : ''}</a>}
          {data?.email && <a href={`mailto:${data.email}`} className="block text-ink-2 hover:text-accent">{data.email}</a>}
          <div className="flex gap-2 pt-1">
            {data?.zaloUrl && <a href={data.zaloUrl} target="_blank" rel="noreferrer" className="rounded-md bg-[#0068ff] px-3 py-1.5 text-xs font-bold text-white">Zalo</a>}
            {data?.messengerUrl && <a href={data.messengerUrl} target="_blank" rel="noreferrer" className="rounded-md bg-[#0866ff] px-3 py-1.5 text-xs font-bold text-white">Messenger</a>}
          </div>
        </div>
      </div>
      <div className="border-t border-rule px-4 py-4 pb-[calc(var(--tabbar-h)+16px)] text-center text-xs text-ink-2 md:pb-4">
        © 2026 Vườn Xanh · Ảnh sản phẩm từ Pexels / Unsplash (<a href="/images/CREDITS.md" className="underline">ghi nguồn</a>)
      </div>
    </footer>
  );
}

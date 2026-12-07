/**
 * Các khối trang chủ Vườn Xanh: banner trượt · dải cam kết · icon danh mục · flash sale · hôm nay ăn gì · bán chạy · bài viết mới.
 * Dữ liệu từ API (controllers), ảnh banner tĩnh trong /images/banner.
 */
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import { ArrowRight, ChevronLeft, ChevronRight, Leaf, RotateCcw, Sprout, Truck, Zap } from 'lucide-react';
import { useCategories, useFlashSales, useProducts } from '@/controllers/useCatalog';
import { useRecipeList } from '@/controllers/useRecipes';
import { useArticles } from '@/controllers/useArticles';
import { FLASH_SLOT_LABEL } from '@/models/catalog';
import { cn } from '@/lib/cn';
import { Countdown } from '../common/misc';
import { ErrorBox, Skeleton } from '../common/ui';
import { ProductCard, ProductGridSkeleton } from './product';
import { RecipeCard } from './bits';
import { ArticleCard } from '../../pages/store/ArticlePages';
import { LeafField } from '../common/LeafField';

/* ------------------------------------------------------------------ khung khối */
export function HomeSection({ id, title, icon, more, children, className, tone = 'white' }: {
  id: string;
  title: React.ReactNode;
  icon?: React.ReactNode;
  more?: { to: string; label: string };
  children: React.ReactNode;
  className?: string;
  tone?: 'white' | 'hot';
}) {
  return (
    <section aria-labelledby={id} className={cn('mt-4 overflow-hidden rounded-md bg-white ring-1 ring-rule', className)}>
      <div className={cn('flex items-center justify-between gap-2 border-b px-4 py-3', tone === 'hot' ? 'border-hot/20 bg-gradient-to-r from-hot to-orange-500 text-white' : 'border-rule')}>
        <h2 id={id} className={cn('flex items-center gap-2 text-lg font-extrabold uppercase tracking-wide', tone === 'white' && 'text-accent-dark')}>
          {icon}
          {title}
        </h2>
        {more && (
          <Link to={more.to} className={cn('inline-flex min-h-9 shrink-0 items-center gap-1 text-sm font-semibold', tone === 'hot' ? 'text-white hover:underline' : 'text-accent hover:underline')}>
            {more.label} <ArrowRight className="size-4" aria-hidden />
          </Link>
        )}
      </div>
      <div className="p-3 md:p-4">{children}</div>
    </section>
  );
}

/* ------------------------------------------------------------------ banner */
const SLIDES = [
  { img: '/images/banner/banner-1.webp', title: 'Rau củ hái mỗi sáng', sub: 'Nhập từ nhà vườn VietGAP lúc 5 giờ, giao tận bếp trong ngày.', cta: { to: '/danh-muc/rau-la', label: 'Đi chợ rau củ' } },
  { img: '/images/banner/banner-2.webp', title: 'Trái cây đúng mùa', sub: 'Bưởi da xanh, cam sành, thanh long — ngọt tự nhiên, giá vườn.', cta: { to: '/danh-muc/trai-cay', label: 'Xem trái cây' } },
  { img: '/images/banner/banner-3.webp', title: 'Hôm nay ăn gì?', sub: '36 công thức cơm nhà, thêm đủ nguyên liệu vào giỏ chỉ một chạm.', cta: { to: '/hom-nay-an-gi', label: 'Gợi ý món ngay' } },
];
const SLIDE_MS = 5000;

export function HeroBanner() {
  const [i, setI] = useState(0);
  const [paused, setPaused] = useState(false);
  const reduce = useRef(typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
  useEffect(() => {
    if (paused || reduce.current) return;
    const t = setInterval(() => setI((v) => (v + 1) % SLIDES.length), SLIDE_MS);
    return () => clearInterval(t);
  }, [paused]);
  const go = (d: number) => setI((v) => (v + d + SLIDES.length) % SLIDES.length);
  return (
    <section aria-label="Khuyến mãi" className="mt-4 grid gap-2 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
      <div
        className="group relative aspect-[16/7] overflow-hidden rounded-md bg-accent-dark lg:aspect-auto lg:h-[300px]"
        onMouseEnter={() => setPaused(true)}
        onMouseLeave={() => setPaused(false)}
        onFocus={() => setPaused(true)}
        onBlur={() => setPaused(false)}
        aria-roledescription="carousel"
      >
        {SLIDES.map((s, n) => (
          <div key={s.img} aria-hidden={n !== i} className={cn('absolute inset-0 transition-opacity duration-700', n === i ? 'opacity-100' : 'pointer-events-none opacity-0')} role="group" aria-roledescription="slide" aria-label={`${n + 1} / ${SLIDES.length}`}>
            <img src={s.img} alt="" className="fx-parallax size-full object-cover" loading={n === 0 ? 'eager' : 'lazy'} fetchPriority={n === 0 ? 'high' : 'auto'} />
            <div className="absolute inset-0 bg-gradient-to-r from-black/65 via-black/30 to-transparent" />
            <div className="absolute inset-y-0 left-0 flex max-w-[70%] flex-col justify-center gap-2 p-5 text-white md:p-10">
              <p className="font-heading text-2xl font-extrabold leading-tight md:text-4xl">{s.title}</p>
              <p className="hidden text-sm text-white/90 sm:block md:text-base">{s.sub}</p>
              <Link to={s.cta.to} tabIndex={n === i ? 0 : -1} className="mt-1 inline-flex h-10 w-fit items-center gap-1 rounded-md bg-white px-4 text-sm font-bold text-accent-dark hover:bg-yellow-300">
                {s.cta.label} <ArrowRight className="size-4" aria-hidden />
              </Link>
            </div>
          </div>
        ))}
        <LeafField />
        <button type="button" onClick={() => go(-1)} aria-label="Ảnh trước" className="absolute left-2 top-1/2 hidden size-9 -translate-y-1/2 place-items-center rounded-full bg-black/30 text-white hover:bg-black/50 group-hover:grid">
          <ChevronLeft className="size-5" aria-hidden />
        </button>
        <button type="button" onClick={() => go(1)} aria-label="Ảnh sau" className="absolute right-2 top-1/2 hidden size-9 -translate-y-1/2 place-items-center rounded-full bg-black/30 text-white hover:bg-black/50 group-hover:grid">
          <ChevronRight className="size-5" aria-hidden />
        </button>
        <div className="absolute bottom-3 left-1/2 flex -translate-x-1/2 gap-1.5">
          {SLIDES.map((s, n) => (
            <button key={s.img} type="button" onClick={() => setI(n)} aria-label={`Xem ảnh ${n + 1}`} aria-current={n === i} className={cn('h-2 rounded-full transition-all', n === i ? 'w-6 bg-white' : 'w-2 bg-white/60')} />
          ))}
        </div>
      </div>
      <div className="hidden grid-rows-2 gap-2 lg:grid">
        <PromoTile img="/images/banner/promo-market.webp" title="Flash sale 3 phiên mỗi ngày" sub="Sáng 6–9h · Chiều 15–18h · Tối 20–22h" to="/flash-sale" />
        <PromoTile img="/images/banner/promo-fresh.webp" title="Miễn phí giao từ 200.000 đ" sub="Giao nhanh 2 giờ nội thành" to="/trang/van-chuyen" />
      </div>
    </section>
  );
}

function PromoTile({ img, title, sub, to }: { img: string; title: string; sub: string; to: string }) {
  return (
    <Link to={to} className="group relative overflow-hidden rounded-md transition hover:shadow-xl">
      <img src={img} alt="" loading="lazy" className="size-full object-cover transition duration-300 group-hover:scale-105" />
      <span className="absolute inset-0 bg-gradient-to-t from-black/70 to-transparent" />
      <span className="absolute inset-x-0 bottom-0 p-3 text-white">
        <b className="block leading-tight">{title}</b>
        <span className="text-xs text-white/85">{sub}</span>
      </span>
    </Link>
  );
}

/* ------------------------------------------------------------------ cam kết */
const PROMISES = [
  { icon: Sprout, title: 'Hái mỗi sáng', sub: 'Nhập 5 giờ sáng từ nhà vườn' },
  { icon: Truck, title: 'Giao trong 2 giờ', sub: 'Nội thành, miễn phí từ 200k' },
  { icon: Leaf, title: 'Chuẩn VietGAP', sub: 'Nguồn gốc rõ ràng từng lô' },
  { icon: RotateCcw, title: 'Đổi trả 24h', sub: 'Dập, héo — đổi mới ngay' },
];

export function PromiseStrip() {
  return (
    <ul className="mt-2 grid grid-cols-2 gap-2 rounded-md bg-white p-3 ring-1 ring-rule md:grid-cols-4">
      {PROMISES.map((p) => (
        <li key={p.title} className="flex items-center gap-3 rounded-md p-1.5">
          <span className="grid size-10 shrink-0 place-items-center rounded-full bg-accent/10 text-accent">
            <p.icon className="size-5" aria-hidden />
          </span>
          <span className="min-w-0 leading-tight">
            <b className="block text-sm">{p.title}</b>
            <span className="text-xs text-ink-2">{p.sub}</span>
          </span>
        </li>
      ))}
    </ul>
  );
}

/* ------------------------------------------------------------------ danh mục */
export function CategoryIcons() {
  const cats = useCategories();
  const items = cats.data ?? []; // chỉ nhóm chính — nhóm con nằm trong menu "Sản phẩm"
  return (
    <HomeSection id="h-cats" title="Danh mục">
      {cats.error ? (
        <ErrorBox error={cats.error} onRetry={() => cats.refetch()} />
      ) : (
        <ul className="no-scrollbar grid auto-cols-[88px] grid-flow-col grid-rows-2 gap-1 overflow-x-auto md:auto-cols-auto md:grid-flow-row md:grid-cols-7 md:grid-rows-none">
          {cats.isLoading
            ? Array.from({ length: 10 }, (_, i) => <li key={i}><Skeleton className="h-24" /></li>)
            : items.map((c) => (
                <li key={c.id}>
                  <Link to={`/danh-muc/${c.slug}`} className="group flex h-full flex-col items-center gap-2 rounded-md p-2 text-center transition hover:-translate-y-1 hover:bg-accent/5 hover:text-accent hover:shadow-md">
                    <span className="size-16 overflow-hidden rounded-full bg-day ring-1 ring-rule transition group-hover:ring-2 group-hover:ring-accent">
                      {c.imageUrl ? <img src={c.imageUrl} alt="" loading="lazy" className="size-full object-cover transition duration-300 group-hover:scale-110" /> : <Leaf className="m-auto mt-4 size-8 text-accent" aria-hidden />}
                    </span>
                    <span className="line-clamp-2 text-xs font-medium leading-tight">{c.name}</span>
                  </Link>
                </li>
              ))}
        </ul>
      )}
    </HomeSection>
  );
}

/* ------------------------------------------------------------------ flash sale */
export function FlashSaleRow() {
  const f = useFlashSales();
  const running = f.data?.find((s) => s.status === 'RUNNING');
  if (!running) return null;
  const items = running.items.filter((i) => i.sold < i.quota).slice(0, 10);
  return (
    <HomeSection
      id="h-flash"
      tone="hot"
      icon={<Zap className="size-5 fill-yellow-300 text-yellow-300" aria-hidden />}
      title={
        <>
          Flash sale <span className="hidden text-sm font-semibold normal-case sm:inline">· {FLASH_SLOT_LABEL[running.slot]}</span>
          <span className="ml-2 rounded bg-black/80 px-2 py-0.5 font-sans text-sm font-bold normal-case tabular">
            <Countdown to={running.endAt} />
          </span>
        </>
      }
      more={{ to: '/flash-sale', label: 'Xem tất cả' }}
    >
      <div className="no-scrollbar -mx-1 flex snap-x gap-2 overflow-x-auto px-1 pb-1">
        {items.map((i) => {
          const pct = Math.round((i.sold / i.quota) * 100);
          return (
            <div key={i.productId} className="flex w-40 shrink-0 snap-start flex-col gap-1.5 sm:w-44">
              <ProductCard p={i.product} />
              <div className="relative h-4 overflow-hidden rounded-full bg-hot/20" role="meter" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct} aria-label={`Đã bán ${pct}% suất`}>
                <div className="h-full rounded-full bg-gradient-to-r from-orange-400 to-hot" style={{ width: `${Math.max(pct, 8)}%` }} />
                <span className="absolute inset-0 grid place-items-center text-[10px] font-bold uppercase text-white [text-shadow:0_0_2px_rgba(0,0,0,.4)]">
                  {pct >= 80 ? 'Sắp hết' : `Đã bán ${i.sold}`}
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </HomeSection>
  );
}

/* ------------------------------------------------------------------ hôm nay ăn gì */
export function TodayDishes() {
  const r = useRecipeList({ fullBuyOnly: true, quick: true });
  if (r.data && !r.data.length) return null;
  return (
    <HomeSection id="h-dish" title="Hôm nay ăn gì?" more={{ to: '/hom-nay-an-gi', label: 'Gợi ý thêm' }}>
      <div className="grid grid-cols-2 gap-2 md:gap-3 lg:grid-cols-4">
        {r.isLoading ? Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="h-64" />) : r.data?.slice(0, 4).map((x) => <RecipeCard key={x.id} r={x} compact />)}
      </div>
    </HomeSection>
  );
}

/* ------------------------------------------------------------------ bán chạy */
export function BestSellers() {
  const q = useProducts({ sort: 'popular', pageSize: 12, inStock: true });
  return (
    <HomeSection id="h-best" title="Bán chạy" more={{ to: '/danh-muc?sort=popular', label: 'Xem thêm' }}>
      {q.error ? (
        <ErrorBox error={q.error} onRetry={() => q.refetch()} />
      ) : q.isLoading ? (
        <ProductGridSkeleton n={12} />
      ) : (
        <div className="grid grid-cols-2 gap-2 md:grid-cols-3 md:gap-3 lg:grid-cols-4 xl:grid-cols-6">
          {q.data?.items.map((p) => <ProductCard key={p.id} p={p} />)}
        </div>
      )}
      <div className="mt-4 text-center">
        <Link to="/danh-muc?sort=popular" className="inline-flex h-10 items-center rounded-md px-10 font-semibold text-accent ring-1 ring-accent hover:bg-accent hover:text-white">
          Xem thêm sản phẩm
        </Link>
      </div>
    </HomeSection>
  );
}

/* ------------------------------------------------------------------ bài viết mới */
export function LatestArticles() {
  const q = useArticles({ pageSize: 3 });
  if (q.data && !q.data.items.length) return null;
  return (
    <HomeSection id="h-articles" title="Bài viết mới" more={{ to: '/bai-viet', label: 'Tất cả bài viết' }}>
      <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
        {q.isLoading ? Array.from({ length: 3 }, (_, i) => <Skeleton key={i} className="h-72" />) : q.data?.items.map((a) => <ArticleCard key={a.slug} a={a} />)}
      </div>
    </HomeSection>
  );
}

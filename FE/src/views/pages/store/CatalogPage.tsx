/**
 * DANH MỤC / TÌM KIẾM: bộ lọc luôn trong tầm mắt, không phải cuộn xuống.
 *  - PC (≥1024px): cột trái 240px dính dưới header (cây danh mục + bộ lọc); thanh sắp xếp kiểu sàn TMĐT trên lưới.
 *  - Điện thoại / tablet: thanh dính ngay dưới header gồm chip danh mục con + nút "Lọc (n)" + sắp xếp.
 * Bộ lọc nằm trên URL để chia sẻ và quay lại được.
 */
import { useMemo, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router';
import { ChevronRight, SlidersHorizontal } from 'lucide-react';
import { findCategory, useCategories, useProducts } from '@/controllers/useCatalog';
import { ProductCard, ProductGridSkeleton } from '../../components/store/product';
import { SlipBar } from '../../components/store/Slip';
import { Breadcrumb } from '../../components/common/misc';
import { BottomSheet, Drawer } from '../../components/common/overlay';
import { Button, EmptyState, ErrorBox, Pagination, Select } from '../../components/common/ui';
import { useMedia } from '@/controllers/useUi';
import { cn } from '@/lib/cn';
import type { Category, ProductQuery, ProductSort } from '@/models/catalog';

const SORTS: { v: ProductSort; label: string }[] = [
  { v: 'popular', label: 'Bán chạy' },
  { v: 'newest', label: 'Mới về' },
  { v: 'price_asc', label: 'Giá ↑' },
  { v: 'price_desc', label: 'Giá ↓' },
  { v: 'name', label: 'Tên A–Z' },
];
const PRICE = [
  { label: 'Dưới 20.000 đ', min: 0, max: 20000 },
  { label: '20.000 – 50.000 đ', min: 20000, max: 50000 },
  { label: '50.000 – 100.000 đ', min: 50000, max: 100000 },
  { label: 'Trên 100.000 đ', min: 100000, max: undefined },
];
const ORIGINS = ['Lâm Đồng', 'Hà Nội', 'Sóc Trăng', 'Tiền Giang', 'Mỹ', 'Úc', 'New Zealand', 'Hàn Quốc'];
const FILTER_KEYS = ['onSale', 'inStock', 'certified', 'origin', 'minPrice'];

function CategoryTree({ tree, current }: { tree: Category[]; current?: string }) {
  return (
    <nav aria-label="Cây danh mục">
      <p className="mb-2 flex items-center gap-2 font-bold uppercase tracking-wide text-ink">Danh mục</p>
      <ul className="space-y-0.5 text-sm">
        {tree.map((c) => (
          <li key={c.id}>
            <Link
              to={`/danh-muc/${c.slug}`}
              aria-current={current === c.slug ? 'page' : undefined}
              className={cn('flex min-h-9 items-center gap-1 rounded px-2 font-semibold hover:text-accent', current === c.slug && 'bg-accent/10 text-accent')}
            >
              {current === c.slug && <ChevronRight className="size-3.5" aria-hidden />}
              {c.name}
            </Link>
            {!!c.children?.length && (
              <ul className="ml-3 border-l border-rule pl-1">
                {c.children.map((q) => (
                  <li key={q.id}>
                    <Link
                      to={`/danh-muc/${q.slug}`}
                      aria-current={current === q.slug ? 'page' : undefined}
                      className={cn('flex min-h-8 items-center gap-1 rounded px-2 text-ink-2 hover:text-accent', current === q.slug && 'bg-accent/10 font-semibold text-accent')}
                    >
                      {current === q.slug && <ChevronRight className="size-3.5" aria-hidden />}
                      {q.name}
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </li>
        ))}
      </ul>
    </nav>
  );
}

function Filters({ params, set }: { params: URLSearchParams; set: (k: string, v?: string) => void }) {
  const bool = (k: string) => params.get(k) === 'true';
  const toggle = (k: string) => set(k, bool(k) ? undefined : 'true');
  const priceIdx = PRICE.findIndex((p) => String(p.min) === params.get('minPrice') && String(p.max ?? '') === (params.get('maxPrice') ?? ''));
  return (
    <div className="space-y-5">
      <fieldset>
        <legend className="mb-1 font-bold uppercase tracking-wide">Tình trạng</legend>
        {[
          ['onSale', 'Đang flash sale'],
          ['inStock', 'Chỉ hàng còn bán'],
          ['certified', 'Có chứng nhận (VietGAP…)'],
        ].map(([k, l]) => (
          <label key={k} className="flex min-h-10 cursor-pointer items-center gap-2.5 text-sm">
            <input type="checkbox" checked={bool(k)} onChange={() => toggle(k)} className="size-4 accent-[var(--accent)]" /> {l}
          </label>
        ))}
      </fieldset>
      <fieldset>
        <legend className="mb-1 font-bold uppercase tracking-wide">Khoảng giá</legend>
        {PRICE.map((p, i) => (
          <label key={p.label} className="flex min-h-10 cursor-pointer items-center gap-2.5 text-sm">
            <input
              type="radio"
              name="price"
              checked={priceIdx === i}
              onChange={() => {
                set('minPrice', String(p.min));
                set('maxPrice', p.max ? String(p.max) : undefined);
              }}
              className="size-4 accent-[var(--accent)]"
            />
            {p.label}
          </label>
        ))}
        {priceIdx >= 0 && (
          <Button variant="link" size="sm" onClick={() => { set('minPrice'); set('maxPrice'); }}>
            Bỏ lọc giá
          </Button>
        )}
      </fieldset>
      <fieldset>
        <legend className="mb-1 font-bold uppercase tracking-wide">Xuất xứ</legend>
        <Select value={params.get('origin') ?? ''} onChange={(e) => set('origin', e.target.value || undefined)} aria-label="Lọc theo xuất xứ" className="h-10 text-sm">
          <option value="">Tất cả</option>
          {ORIGINS.map((o) => <option key={o}>{o}</option>)}
        </Select>
      </fieldset>
    </div>
  );
}

function SortBar({ value, onChange, total }: { value: ProductSort; onChange: (v: ProductSort) => void; total?: number }) {
  return (
    <div className="flex flex-wrap items-center gap-2 rounded-md bg-[#ededed] px-3 py-2.5">
      <span className="text-sm text-ink-2">Sắp xếp theo</span>
      <div role="group" aria-label="Sắp xếp theo" className="flex flex-wrap gap-2">
        {SORTS.map((s) => (
          <button
            key={s.v}
            type="button"
            aria-pressed={value === s.v}
            onClick={() => onChange(s.v)}
            className={cn('h-9 rounded px-3 text-sm font-medium shadow-sm', value === s.v ? 'bg-accent text-white' : 'bg-white text-ink hover:text-accent')}
          >
            {s.label}
          </button>
        ))}
      </div>
      {total != null && <span className="ml-auto text-sm text-ink-2">{total} sản phẩm</span>}
    </div>
  );
}

export default function CatalogPage({ mode }: { mode: 'category' | 'search' }) {
  const { slug } = useParams();
  const [params, setParams] = useSearchParams();
  const cats = useCategories();
  const { node, parent } = findCategory(cats.data, slug);
  const page = Number(params.get('page') ?? 1);
  const isPhone = useMedia('(max-width: 767px)');
  const [filterOpen, setFilterOpen] = useState(false);

  const query: ProductQuery = useMemo(
    () => ({
      category: slug,
      q: mode === 'search' ? params.get('q') ?? '' : undefined,
      sort: (params.get('sort') as ProductSort) ?? 'popular',
      onSale: params.get('onSale') === 'true' || undefined,
      inStock: params.get('inStock') === 'true' || undefined,
      certified: params.get('certified') === 'true' || undefined,
      origin: params.get('origin') ?? undefined,
      minPrice: params.get('minPrice') ? Number(params.get('minPrice')) : undefined,
      maxPrice: params.get('maxPrice') ? Number(params.get('maxPrice')) : undefined,
      page,
      pageSize: 24,
    }),
    [slug, params, page, mode],
  );
  const q = useProducts(query, mode === 'category' ? true : Boolean(query.q));
  const set = (k: string, v?: string) =>
    setParams((p) => {
      const n = new URLSearchParams(p);
      if (v == null || v === '') n.delete(k);
      else n.set(k, v);
      if (k !== 'page') n.delete('page');
      return n;
    });

  // trang "Danh mục" của thanh tab (không có slug): toàn bộ sản phẩm + cây danh mục
  const tree = cats.data ?? [];
  const title = mode === 'search' ? `Kết quả cho “${params.get('q') ?? ''}”` : node?.name ?? 'Tất cả sản phẩm';
  const crumbs = [
    { to: '/', label: 'Trang chủ' },
    ...(parent ? [{ to: `/danh-muc/${parent.slug}`, label: parent.name }] : []),
    { label: mode === 'search' ? 'Tìm kiếm' : title },
  ];
  // chip: con của danh mục đang xem; nếu đang ở danh mục con → anh em cùng cha; không có slug → các danh mục gốc
  const chips: Category[] = node?.children?.length ? node.children : parent?.children ?? (slug ? [] : tree);
  const activeCount = FILTER_KEYS.filter((k) => params.get(k)).length;
  const filters = <Filters params={params} set={set} />;

  return (
    <div className="pt-3">
      <Breadcrumb items={crumbs} />

      {/* thanh dính (điện thoại + tablet): chip danh mục con · Lọc (n) · sắp xếp */}
      <div className="sticky z-30 -mx-3 mt-2 border-b border-rule bg-white/95 px-3 py-2 backdrop-blur sm:-mx-4 sm:px-4 md:-mx-6 md:px-6 lg:hidden" style={{ top: 'var(--header-h)' }}>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" icon={<SlidersHorizontal className="size-4" aria-hidden />} onClick={() => setFilterOpen(true)} aria-haspopup="dialog" className="shrink-0">
            Lọc{activeCount ? ` (${activeCount})` : ''}
          </Button>
          {chips.length > 0 && (
            <nav aria-label="Danh mục con" className="no-scrollbar flex min-w-0 flex-1 gap-2 overflow-x-auto">
              {chips.map((c) => (
                <Link
                  key={c.id}
                  to={`/danh-muc/${c.slug}`}
                  aria-current={slug === c.slug ? 'page' : undefined}
                  className={cn('inline-flex h-9 shrink-0 items-center rounded-full px-3 text-sm font-medium ring-1', slug === c.slug ? 'bg-accent text-white ring-accent' : 'bg-white ring-rule')}
                >
                  {c.name}
                </Link>
              ))}
            </nav>
          )}
          <label className="sr-only" htmlFor="sort-m">Sắp xếp</label>
          <div className="ml-auto w-[7.5rem] shrink-0">
            <Select id="sort-m" value={query.sort} onChange={(e) => set('sort', e.target.value)} className="px-2 py-0 text-sm" style={{ height: 36 }}>
              {SORTS.map((s) => <option key={s.v} value={s.v}>{s.label}</option>)}
            </Select>
          </div>
        </div>
      </div>

      <div className="mt-3 grid items-start gap-4 lg:grid-cols-[240px_minmax(0,1fr)]">
        <aside
          aria-label="Bộ lọc"
          className="no-scrollbar hidden space-y-6 overflow-y-auto rounded-md bg-white p-4 ring-1 ring-rule lg:sticky lg:block"
          style={{ top: 'calc(var(--header-h) + 12px)', maxHeight: 'calc(100vh - var(--header-h) - 24px)' }}
        >
          <CategoryTree tree={tree} current={slug} />
          <div className="border-t border-rule pt-4">
            <p className="mb-3 flex items-center gap-2 font-bold uppercase tracking-wide">
              <SlidersHorizontal className="size-4" aria-hidden /> Bộ lọc tìm kiếm
            </p>
            {filters}
            {activeCount > 0 && (
              <Button variant="outline" size="sm" block className="mt-4" onClick={() => setParams(params.get('q') ? { q: params.get('q')! } : {})}>
                Xoá tất cả ({activeCount})
              </Button>
            )}
          </div>
        </aside>

        <section aria-live="polite" className="min-w-0">
          <div className="mb-3 rounded-md bg-white p-4 ring-1 ring-rule">
            <h1 className="text-xl font-bold md:text-2xl">{title}</h1>
            {node?.note && <p className="text-sm text-ink-2">{node.note}</p>}
          </div>
          <div className="mb-3 hidden lg:block">
            <SortBar value={query.sort ?? 'popular'} onChange={(v) => set('sort', v)} total={q.data?.total} />
          </div>
          {q.data && <p className="mb-2 text-sm text-ink-2 lg:hidden">{q.data.total} sản phẩm</p>}
          {q.isLoading && <ProductGridSkeleton n={12} />}
          {q.error && <ErrorBox error={q.error} onRetry={() => q.refetch()} />}
          {q.data && q.data.items.length === 0 && (
            <EmptyState title="Không tìm thấy sản phẩm phù hợp" action={<Button variant="outline" onClick={() => setParams(params.get('q') ? { q: params.get('q')! } : {})}>Bỏ bộ lọc</Button>}>
              Thử từ khóa ngắn hơn (ví dụ “cà chua”), bỏ bớt bộ lọc, hoặc xem <Link to="/flash-sale" className="underline">phiên chợ đang giảm giá</Link>.
            </EmptyState>
          )}
          <div className={cn('grid grid-cols-2 gap-2 md:grid-cols-3 md:gap-3 xl:grid-cols-4 2xl:grid-cols-5', q.isPlaceholderData && 'opacity-60')}>
            {q.data?.items.map((p) => <ProductCard key={p.id} p={p} showCountdown />)}
          </div>
          {q.data && (
            <div className="mt-6">
              <Pagination page={q.data.page} pageSize={q.data.pageSize} total={q.data.total} onChange={(n) => { set('page', String(n)); window.scrollTo({ top: 0 }); }} />
            </div>
          )}
        </section>
      </div>

      {isPhone ? (
        <BottomSheet open={filterOpen} onClose={() => setFilterOpen(false)} title="Lọc sản phẩm" footer={<Button block onClick={() => setFilterOpen(false)}>Xem {q.data?.total ?? ''} sản phẩm</Button>}>
          {filters}
        </BottomSheet>
      ) : (
        <Drawer open={filterOpen} onClose={() => setFilterOpen(false)} title="Lọc sản phẩm">
          <div className="space-y-6 p-2">
            <CategoryTree tree={tree} current={slug} />
            {filters}
          </div>
        </Drawer>
      )}
      <SlipBar />
    </div>
  );
}

/**
 * CHI TIẾT SẢN PHẨM — đủ thông tin bắt buộc (mục 18.3, 22.3): tên, giá/đơn vị, quy cách, xuất xứ + nhà nhập khẩu,
 * nhà cung cấp, hạn dùng, bảo quản, chứng nhận, tình trạng, đổi trả rút gọn; "Món nấu được"; đánh giá.
 * Điện thoại: thanh "Thêm vào giỏ" dính đáy, phần dài dạng accordion (26.10).
 */
import { useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router';
import { Heart, ShieldCheck, Truck, Zap } from 'lucide-react';
import { findCategory, useCategories, useProduct, useRelated, useReviews } from '@/controllers/useCatalog';
import { useRecipesForProduct } from '@/controllers/useRecipes';
import { useCart } from '@/controllers/useCart';
import { useWishlist } from '@/controllers/useAccount';
import { useToast } from '@/controllers/useToast';
import { useMedia } from '@/controllers/useUi';
import { track } from '@/controllers/useAnalytics';
import { Breadcrumb, Countdown, Price, ProductThumb, QtyStepper } from '../../components/common/misc';
import { Badge, Button, EmptyState, ErrorBox, Pagination, Skeleton, Stars } from '../../components/common/ui';
import { ProductCard, StockBadge } from '../../components/store/product';
import { RecipeCard } from '../../components/store/bits';
import { SlipBar } from '../../components/store/Slip';
import { date, money } from '@/lib/format';
import { STOCK_LABEL } from '@/models/catalog';

function Section({ title, children, defaultOpen = true }: { title: string; children: React.ReactNode; defaultOpen?: boolean }) {
  const desktop = useMedia('(min-width: 768px)');
  return (
    <details open={desktop || defaultOpen} className="group rounded-md bg-white ring-1 ring-rule">
      <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between px-4 font-bold">
        {title} <span className="text-ink-2 transition group-open:rotate-180 md:hidden" aria-hidden>▾</span>
      </summary>
      <div className="px-4 pb-4">{children}</div>
    </details>
  );
}

export default function ProductDetailPage() {
  const { slug = '' } = useParams();
  const q = useProduct(slug);
  const cats = useCategories();
  const related = useRelated(slug);
  const recipes = useRecipesForProduct(q.data?.id);
  const [reviewPage, setReviewPage] = useState(1);
  const reviews = useReviews(slug, reviewPage);
  const cart = useCart();
  const toast = useToast();
  const wish = useWishlist();
  const [qty, setQty] = useState(1);
  const btn = useRef<HTMLButtonElement>(null);
  const btnMobile = useRef<HTMLButtonElement>(null);
  const pid = q.data?.id;
  useEffect(() => {
    if (pid) track('view_product', { productId: pid });
  }, [pid]);

  if (q.isLoading) return <div className="grid gap-6 pt-6 md:grid-cols-2"><Skeleton className="aspect-square" /><Skeleton className="h-96" /></div>;
  if (q.error || !q.data) return <div className="pt-6"><ErrorBox error={q.error ?? new Error('Không tìm thấy sản phẩm')} /></div>;
  const p = q.data;
  const { node, parent } = findCategory(cats.data, p.categorySlug);
  const out = p.stockStatus === 'OUT';
  const price = p.flashSale?.salePrice ?? p.price;
  const inCart = cart.qtyOf(p.id);
  const attrs = p.attributes as Record<string, unknown>;
  const credit = attrs.imageCredit as { artist?: string; license?: string; source?: string } | undefined;
  const retail = typeof attrs.retailPrice === 'number' ? attrs.retailPrice : null;
  const plainAttrs = Object.entries(attrs).filter(([k, v]) => k !== 'retailPrice' && (typeof v === 'string' || typeof v === 'number'));
  const addToCart = (_el?: Element | null) => {
    cart.add(p.id, qty);
    toast.ok(`Đã thêm ${qty} ${p.sellUnit} ${p.name} vào giỏ`);
  };

  return (
    <div className="pt-4">
      <Breadcrumb items={[{ to: '/', label: 'Trang chủ' }, ...(parent ? [{ to: `/danh-muc/${parent.slug}`, label: parent.name }] : []), ...(node ? [{ to: `/danh-muc/${node.slug}`, label: node.name }] : []), { label: p.name }]} />
      <div className="mt-3 grid gap-4 rounded-md bg-white p-3 ring-1 ring-rule md:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] md:gap-8 md:p-5">
        <div data-tone={p.tone} className="relative grid aspect-square place-items-center overflow-hidden rounded-md" style={{ background: `${p.tone}22` }}>
          {p.imageUrl ? (
            <ProductThumb tone={p.tone} name={p.name} size={0} src={p.imageUrl} className="size-full" />
          ) : (
            <ProductThumb tone={p.tone} name={p.name} size={260} round={/quả|trái/.test(p.sellUnit + p.packUnit)} />
          )}
          {credit?.source && (
            <a href={credit.source} target="_blank" rel="noopener noreferrer" className="absolute inset-x-0 bottom-0 truncate bg-black/45 px-2 py-1 text-[11px] text-white/90 hover:text-white">
              Ảnh: {credit.artist} · {credit.license} · Wikimedia Commons
            </a>
          )}
        </div>
        <div className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center gap-2">
            {p.flashSale && <Badge tone="hot"><Zap className="size-3" aria-hidden /> {p.flashSale.sessionName}</Badge>}
            <StockBadge p={p} />
            {p.stockStatus === 'IN_STOCK' && <Badge tone="ok">{STOCK_LABEL.IN_STOCK}</Badge>}
            {p.certifications.map((c) => <Badge key={c} tone="ok">{c}</Badge>)}
          </div>
          <h1 className="text-xl font-semibold leading-snug md:text-2xl">{p.name}</h1>
          {!p.isBundle && <p className="text-ink-2">{p.shortDescription}</p>}
          <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-ink-2">
            {p.rating && <span className="flex items-center gap-1.5 text-ink"><b className="text-accent">{p.rating.average}</b> <Stars value={p.rating.average} size={14} /> · {p.rating.count} đánh giá</span>}
            {!!p.soldCount && <span>Đã bán <b className="text-ink">{p.soldCount}</b></span>}
          </p>
          <div className="rounded-md bg-day px-4 py-3">
            <Price value={price} regular={p.flashSale ? p.price : null} size="lg" />
            <span className="ml-2 text-ink-2">/ {p.sellUnit} ({p.packLabel})</span>
            {p.flashSale && (
              <p className="mt-1 text-sm font-semibold text-hot">
                Giá phiên chợ đến hết <Countdown to={p.flashSale.endsAt} /> · còn {p.flashSale.remaining}/{p.flashSale.quota} suất · tối đa {p.flashSale.perCustomerLimit} {p.sellUnit}/khách
              </p>
            )}
            {retail != null && retail > price && (
              <p className="mt-1 text-sm font-semibold text-accent">Tiết kiệm {money(retail - price)} so với mua lẻ ({money(retail)})</p>
            )}
            <p className="mt-1 text-xs text-ink-2">Giá đã gồm thuế (nếu có)</p>
          </div>
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-sm">
            <dt className="text-ink-2">Quy cách</dt><dd className="font-semibold">{p.packLabel}</dd>
            <dt className="text-ink-2">Xuất xứ</dt><dd>{p.origin}</dd>
            {p.importer && (<><dt className="text-ink-2">Nhà nhập khẩu</dt><dd>{p.importer}</dd></>)}
            <dt className="text-ink-2">Nhà cung cấp</dt><dd>{p.supplierName}</dd>
            <dt className="text-ink-2">Hạn dùng</dt><dd>{p.shelfLifeText}</dd>
            <dt className="text-ink-2">Mã SKU</dt><dd className="tabular">{p.sku}</dd>
          </dl>
          <div className="hidden items-center gap-3 md:flex">
            <QtyStepper name={p.name} value={qty} onDec={() => setQty(Math.max(1, qty - 1))} onInc={() => setQty(qty + 1)} />
            <Button ref={btn} variant="primary" size="lg" disabled={out} onClick={() => addToCart(btn.current)} className="flex-1">
              {out ? 'Tạm hết hàng' : `Thêm vào giỏ · ${money(price * qty)}`}
            </Button>
            {wish.enabled && (
              <Button variant="outline" size="lg" aria-pressed={wish.has(p.id)} onClick={() => wish.toggle.mutate(p.id)} aria-label="Yêu thích">
                <Heart className={wish.has(p.id) ? 'size-5 fill-hot text-hot' : 'size-5'} aria-hidden />
              </Button>
            )}
          </div>
          {inCart > 0 && <p className="text-sm text-accent">Giỏ của bạn đang có {inCart} {p.sellUnit}. <Link to="/gio-hang" className="underline">Xem giỏ</Link></p>}
          <ul className="space-y-1 text-sm text-ink-2">
            <li className="flex gap-2"><Truck className="size-4 shrink-0" aria-hidden /> Giao theo khung giờ trong ngày · miễn phí từ 200.000 đ</li>
            <li className="flex gap-2"><ShieldCheck className="size-4 shrink-0" aria-hidden /> Hàng tươi: báo trong 24 giờ kèm ảnh để đổi mới hoặc hoàn tiền. <Link to="/trang/doi-tra" className="underline">Chính sách</Link></li>
          </ul>
        </div>
      </div>

      <div className="mt-8 grid gap-4 lg:grid-cols-[2fr_1fr]">
        <div className="space-y-4">
          {p.bundleItems?.length ? (
            <Section title={`Trong set gồm (${p.bundleItems.length} món)`}>
              <ul className="divide-y divide-rule">
                {p.bundleItems.map((b) => (
                  <li key={b.productId}>
                    <Link to={`/san-pham/${b.slug}`} className="flex items-center gap-3 py-2 hover:text-accent">
                      <ProductThumb tone={b.tone ?? '#4fae34'} name={b.name} size={48} src={b.imageUrl ?? undefined} />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-medium">{b.name}</span>
                        <span className="text-sm text-ink-2">{b.packLabel} × {b.qty}</span>
                      </span>
                      <span className="tabular text-sm">{money(b.price * b.qty)}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </Section>
          ) : null}
          <Section title="Món nấu được">
            {recipes.data?.length ? (
              <div className="grid grid-cols-2 gap-2 md:gap-3">{recipes.data.slice(0, 4).map((s) => <RecipeCard key={s.recipe.id} r={s.recipe} compact />)}</div>
            ) : (
              <p className="text-ink-2">Chưa có công thức dùng sản phẩm này.</p>
            )}
          </Section>
          <Section title="Bảo quản & thông tin hàng hóa" defaultOpen={false}>
            <p>{p.storage}</p>
            {plainAttrs.map(([k, v]) => <p key={k} className="text-sm text-ink-2">{k.replace(/_/g, ' ')}: {String(v)}</p>)}
          </Section>
          <Section title={`Đánh giá${p.rating ? ` (${p.rating.count})` : ''}`} defaultOpen={false}>
            {reviews.data?.items.length ? (
              <ul className="divide-y divide-rule">
                {reviews.data.items.map((r) => (
                  <li key={r.id} className="py-3">
                    <p className="flex items-center gap-2 text-sm"><Stars value={r.rating} size={14} /> <b>{r.authorName}</b> · {date(r.createdAt)}</p>
                    {/* nội dung hiển thị dạng text → không thực thi script (TC-SEC-02) */}
                    <p className="mt-1 whitespace-pre-line">{r.content}</p>
                    {r.reply && <p className="mt-2 rounded-xl bg-day px-3 py-2 text-sm"><b>Cửa hàng:</b> {r.reply}</p>}
                  </li>
                ))}
              </ul>
            ) : (
              <EmptyState title="Chưa có đánh giá">Chỉ khách đã nhận hàng (đơn Hoàn tất) mới đánh giá được.</EmptyState>
            )}
            {reviews.data && <Pagination page={reviews.data.page} pageSize={reviews.data.pageSize} total={reviews.data.total} onChange={setReviewPage} />}
          </Section>
        </div>
        {related.data && related.data.length > 0 && (
          <aside>
            <h2 className="mb-3 text-xl font-bold">Thường được mua cùng</h2>
            <div className="grid grid-cols-2 gap-2 lg:grid-cols-1">
              {related.data.slice(0, 3).map((r) => <ProductCard key={r.id} p={r} />)}
            </div>
          </aside>
        )}
      </div>

      {/* điện thoại: thanh dính đáy (chừa thanh tab + vùng an toàn) */}
      <div className="fixed inset-x-0 bottom-[var(--tabbar-h)] z-40 border-t border-rule bg-white/95 px-3 py-2 backdrop-blur md:hidden">
        <div className="flex items-center gap-2">
          <QtyStepper size="sm" name={p.name} value={qty} onDec={() => setQty(Math.max(1, qty - 1))} onInc={() => setQty(qty + 1)} />
          <Button ref={btnMobile} block disabled={out} onClick={() => addToCart(btnMobile.current)}>
            {out ? 'Tạm hết hàng' : `Thêm · ${money(price * qty)}`}
          </Button>
        </div>
      </div>
      <div className="h-20 md:hidden" aria-hidden />
      <div className="hidden md:block"><SlipBar /></div>
    </div>
  );
}

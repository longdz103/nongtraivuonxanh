/** VIEW — hiển thị sản phẩm: dòng hàng kính (bố cục "phiếu đi chợ") và thẻ lưới (danh mục, tìm kiếm) */
import { useRef } from 'react';
import { Link } from 'react-router';
import { Heart, Plus, Zap } from 'lucide-react';
import { ProductThumb, Price, QtyStepper, Countdown } from '../common/misc';
import { Badge } from '../common/ui';
import { cn } from '@/lib/cn';
import { useCart } from '@/controllers/useCart';
import { useWishlist } from '@/controllers/useAccount';
import { useToast } from '@/controllers/useToast';
import { STOCK_LABEL, type Product } from '@/models/catalog';
import { flyToCart } from '@/lib/fx';

/** Hành vi thêm/bớt dùng chung */
function useProductCart(p: Product) {
  const cart = useCart();
  const toast = useToast();
  const qty = cart.qtyOf(p.id);
  const out = p.stockStatus === 'OUT';
  return {
    qty,
    out,
    inc: (el?: Element | null) => {
      if (out) return;
      flyToCart(el, p.imageUrl);
      cart.add(p.id, 1);
      if (qty === 0) toast.info(`Đã thêm ${p.name} vào phiếu đi chợ`);
    },
    dec: (_el?: Element | null) => {
      cart.setQty(p.id, qty - 1);
    },
  };
}

export function StockBadge({ p }: { p: Product }) {
  if (p.stockStatus === 'IN_STOCK') return null;
  return <Badge tone={p.stockStatus === 'OUT' ? 'bad' : 'warn'}>{STOCK_LABEL[p.stockStatus]}</Badge>;
}

/** Thẻ lưới kiểu sàn TMĐT: ảnh vuông · tên 2 dòng · giá · nhãn giảm · đã bán · xuất xứ · thêm nhanh */
export function ProductCard({ p, showCountdown }: { p: Product; showCountdown?: boolean }) {
  const plus = useRef<HTMLButtonElement>(null);
  const { qty, out, inc, dec } = useProductCart(p);
  const wish = useWishlist();
  const price = p.flashSale?.salePrice ?? p.price;
  const off = p.flashSale ? Math.round((1 - p.flashSale.salePrice / p.price) * 100) : 0;
  return (
    <article data-tilt className={cn('group relative flex h-full flex-col overflow-hidden rounded-md bg-white ring-1 ring-rule transition duration-200 hover:-translate-y-1 hover:shadow-xl hover:ring-accent', out && 'opacity-60')} data-tone={p.tone}>
      <Link to={`/san-pham/${p.slug}`} className="block" aria-label={p.name}>
        <div className="relative aspect-square overflow-hidden" style={{ background: `${p.tone}22` }}>
          {p.imageUrl ? (
            <ProductThumb tone={p.tone} name={p.name} size={0} src={p.imageUrl} className="size-full transition duration-300 group-hover:scale-105" />
          ) : (
            <span className="grid size-full place-items-center">
              <ProductThumb tone={p.tone} name={p.name} size={120} round={/quả|trái/.test(p.sellUnit + p.packUnit)} />
            </span>
          )}
          {off > 0 && (
            <span className="absolute right-0 top-0 flex flex-col items-center bg-yellow-300 px-1.5 pb-1 pt-0.5 text-xs font-extrabold leading-tight text-hot" aria-label={`Giảm ${off}%`}>
              {off}%<span className="text-[10px] font-bold uppercase text-white [text-shadow:0_0_2px_#ee4d2d]">giảm</span>
            </span>
          )}
          <div className="absolute bottom-2 left-2 flex flex-col items-start gap-1">
            {p.flashSale && (
              <Badge tone="hot">
                <Zap className="size-3" aria-hidden /> Flash sale
              </Badge>
            )}
            <StockBadge p={p} />
          </div>
        </div>
      </Link>
      {wish.enabled && (
        <button type="button" onClick={() => wish.toggle.mutate(p.id)} aria-pressed={wish.has(p.id)} aria-label={wish.has(p.id) ? `Bỏ yêu thích ${p.name}` : `Yêu thích ${p.name}`} className="absolute left-2 top-2 grid size-9 place-items-center rounded-full bg-white/90 shadow hover:scale-110 hover:bg-white">
          <Heart className={cn('size-4', wish.has(p.id) ? 'fill-hot text-hot' : 'text-ink-2')} aria-hidden />
        </button>
      )}
      <div className="flex flex-1 flex-col gap-1 p-2.5">
        <Link to={`/san-pham/${p.slug}`} className="line-clamp-2 min-h-[2.5em] text-sm leading-snug hover:text-accent">
          {p.name}
        </Link>
        <p className="truncate text-xs text-ink-2">{p.packLabel}{p.certifications.length > 0 && <span className="ml-1 font-semibold text-accent">· {p.certifications[0].replace(/ \(demo\)/, '')}</span>}</p>
        {showCountdown && p.flashSale && (
          <p className="text-xs font-semibold text-hot">
            Kết thúc sau <Countdown to={p.flashSale.endsAt} /> · còn {p.flashSale.remaining}/{p.flashSale.quota} suất
          </p>
        )}
        <div className="mt-auto flex items-end justify-between gap-1 pt-1">
          <div className="min-w-0">
            <Price value={price} regular={p.flashSale ? p.price : null} size="sm" className="whitespace-nowrap [&>span:first-child]:text-hot" />
            <p className="truncate text-xs text-ink-2">
              {p.soldCount ? `Đã bán ${p.soldCount > 999 ? `${(p.soldCount / 1000).toFixed(1)}k` : p.soldCount}` : 'Hàng mới'} · {p.origin.split(',')[0]}
            </p>
          </div>
          {qty === 0 ? (
            <button ref={plus} type="button" onClick={() => inc(plus.current)} disabled={out} aria-label={`Thêm ${p.name} vào giỏ`} className="grid size-9 shrink-0 place-items-center rounded-md bg-accent text-white hover:scale-110 hover:bg-accent-dark hover:shadow-md disabled:opacity-40">
              <Plus className="size-5" aria-hidden />
            </button>
          ) : (
            <QtyStepper size="sm" name={p.name} value={qty} plusRef={plus} onInc={() => inc(plus.current)} onDec={() => dec(plus.current)} max={out ? 0 : undefined} />
          )}
        </div>
      </div>
    </article>
  );
}

export function ProductGridSkeleton({ n = 8 }: { n?: number }) {
  return (
    <div className="grid grid-cols-2 gap-2 md:grid-cols-3 md:gap-3 lg:grid-cols-4 xl:grid-cols-5">
      {Array.from({ length: n }, (_, i) => (
        <div key={i} className="rounded-md bg-white p-2 ring-1 ring-rule">
          <div className="skeleton aspect-square" />
          <div className="skeleton mt-3 h-5 w-3/4" />
          <div className="skeleton mt-2 h-4 w-1/2" />
        </div>
      ))}
    </div>
  );
}

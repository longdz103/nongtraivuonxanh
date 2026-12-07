/**
 * VIEW — "Phiếu đi chợ" (26.3): dính bên phải trên PC, thành bottom sheet trên điện thoại.
 * Chỉ là bản xem trước; tổng tiền cuối do server tính lại khi checkout (FR-06).
 */
import { useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { ChefHat, ShoppingBasket } from 'lucide-react';
import { Button, EmptyState } from '../common/ui';
import { BottomSheet } from '../common/overlay';
import { cn } from '@/lib/cn';
import { money } from '@/lib/format';
import { useCart } from '@/controllers/useCart';
import { useArea } from '@/controllers/useArea';
import { useCartSuggestions } from '@/controllers/useRecipes';
import { deliveryService } from '@/services/delivery.service';

export function FreeShipMeter({ subtotal, threshold }: { subtotal: number; threshold: number }) {
  const left = Math.max(0, threshold - subtotal);
  const pct = Math.min(100, (subtotal / threshold) * 100);
  return (
    <div className="text-sm">
      {left > 0 ? (
        <p>
          Thêm <b className="tabular">{money(left)}</b> nữa để được miễn phí giao
        </p>
      ) : (
        <p className="font-semibold text-accent">Đơn này được miễn phí giao theo khung giờ.</p>
      )}
      <div className="mt-2 h-2 overflow-hidden rounded-full bg-rule" role="progressbar" aria-valuemin={0} aria-valuemax={threshold} aria-valuenow={Math.min(subtotal, threshold)} aria-label="Tiến độ miễn phí giao">
        <i className="block h-full rounded-full bg-meter transition-[width] duration-500" style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

/** "Với giỏ này bạn nấu được 3 món, chỉ thiếu…" + nút Thêm đủ nguyên liệu (25.1) */
export function CartDishes({ className }: { className?: string }) {
  const q = useCartSuggestions();
  const { add } = useCart();
  if (!q.data || !q.data.suggestions.length) return null;
  const top = q.data.suggestions[0];
  return (
    <div className={cn('rounded-xl bg-amber-50/80 p-3 text-sm ring-1 ring-amber-200', className)}>
      <p className="flex items-center gap-2 font-semibold">
        <ChefHat className="size-4" aria-hidden /> Với giỏ này bạn nấu được {Math.max(1, q.data.dishCount)} món
      </p>
      <p className="mt-1">
        <Link className="font-semibold underline" to={`/cong-thuc/${top.recipe.slug}`}>
          {top.recipe.name}
        </Link>
        {top.missing.length ? <> — chỉ thiếu {top.missing.map((m) => m.name.toLowerCase()).join(', ')}</> : <> — đã đủ nguyên liệu</>}
      </p>
      {top.missing.length > 0 && (
        <Button size="sm" variant="outline" className="mt-2" onClick={() => top.missing.forEach((m) => add(m.productId, 1))}>
          Thêm đủ nguyên liệu
        </Button>
      )}
      {q.data.suggestions.length > 1 && (
        <p className="mt-2 text-xs text-ink-2">
          Hoặc: {q.data.suggestions.slice(1, 3).map((s, i) => (
            <span key={s.recipe.id}>
              {i > 0 && ', '}
              <Link className="underline" to={`/cong-thuc/${s.recipe.slug}`}>{s.recipe.name}</Link>
            </span>
          ))}
        </p>
      )}
    </div>
  );
}

function SlipBody({ onCheckout }: { onCheckout?: () => void }) {
  const { view, count } = useCart();
  const { area } = useArea();
  const nav = useNavigate();
  const opts = useQuery({ queryKey: ['delivery-options', area?.wardCode, view?.subtotal ?? 0], queryFn: () => deliveryService.options(area?.wardCode, view?.subtotal ?? 0), staleTime: 60_000 });
  const slots = (opts.data?.slots ?? []).slice(0, 3);
  const [slotId, setSlotId] = useState<string | null>(null);
  const chosen = slots.find((s) => s.id === slotId) ?? slots[0];
  if (!count || !view) {
    return <EmptyState title="Chưa có món nào" icon={<ShoppingBasket className="size-8" aria-hidden />}>Bấm + ở danh sách hàng để thêm vào phiếu.</EmptyState>;
  }
  const fee = view.shippingFeeEstimate;
  const go = () => {
    onCheckout?.();
    nav(`/thanh-toan${chosen ? `?slot=${encodeURIComponent(chosen.id)}` : ''}`);
  };
  return (
    <div className="flex flex-col gap-4">
      <ul className="max-h-64 space-y-2 overflow-y-auto pr-1 text-sm">
        {view.lines.map((l) => (
          <li key={l.productId} className="flex items-baseline gap-2">
            <span className="tabular">{l.qty} ×</span>
            <span className="min-w-0 flex-1 truncate">
              {l.product.name}
              {l.isFlashSale && <span className="ml-1 text-xs font-semibold text-hot">(giá phiên chợ)</span>}
              {l.warning && <span className="block text-xs text-amber-800">{l.warning}</span>}
            </span>
            <span aria-hidden className="flex-1 translate-y-[-4px] border-b border-dotted border-ink-2/50" />
            <span className="tabular">{money(l.lineTotal)}</span>
          </li>
        ))}
      </ul>
      {view.warnings.map((w) => (
        <p key={w} className="text-xs text-amber-800">{w}</p>
      ))}
      <FreeShipMeter subtotal={view.subtotal} threshold={view.freeShipThreshold} />
      {slots.length > 0 && (
        <fieldset>
          <legend className="mb-2 text-sm font-semibold">Khung giờ giao {chosen?.dayLabel.toLowerCase()}</legend>
          <div className="grid grid-cols-3 gap-1.5">
            {slots.map((s) => (
              <label key={s.id} className={cn('cursor-pointer rounded-xl py-2 text-center text-sm font-semibold ring-1 has-[:focus-visible]:ring-3 has-[:focus-visible]:ring-hot', chosen?.id === s.id ? 'bg-chip-on text-white ring-chip-on' : 'bg-chip ring-rule')}>
                <input type="radio" name="slip-slot" className="sr-only" checked={chosen?.id === s.id} onChange={() => setSlotId(s.id)} />
                {s.label}
              </label>
            ))}
          </div>
        </fieldset>
      )}
      <CartDishes />
      <div className="flex items-end justify-between gap-3 border-t-2 border-ink pt-3">
        <div>
          <p className="font-semibold">Tạm tính</p>
          <p className="text-xs text-ink-2">{fee ? `gồm phí giao ${money(fee)}` : 'đã gồm giao hàng 0 đ'}</p>
        </div>
        <p className="text-3xl font-extrabold tracking-tight tabular">{money(view.subtotal + fee)}</p>
      </div>
      <Button variant="hot" size="lg" block onClick={go}>
        {chosen ? `Đặt giao ${chosen.label}` : 'Đặt hàng'}
      </Button>
      <p className="text-center text-xs text-ink-2">
        Bản demo · không gửi đơn thật · <Link to="/gio-hang" className="underline">Xem giỏ chi tiết</Link>
      </p>
    </div>
  );
}

/** Phiếu dính bên phải (PC ≥ 1024px) */
export function SlipPanel() {
  return (
    <aside aria-label="Phiếu đi chợ" className="sticky hidden rounded-md bg-white p-5 ring-1 ring-rule lg:block" style={{ top: 'calc(var(--header-h) + 12px)' }}>
      <h2 className="font-heading text-2xl font-extrabold">Phiếu đi chợ</h2>
      <p className="mb-4 text-sm text-ink-2">Tự cập nhật khi bạn thêm món</p>
      <SlipBody />
    </aside>
  );
}

/** Thanh phiếu thu gọn + bottom sheet (tablet/điện thoại) — không che nút đặt hàng (NFR-UI-04) */
export function SlipBar() {
  const { count, view } = useCart();
  const [open, setOpen] = useState(false);
  if (!count) return null;
  return (
    <>
      <div className="fixed inset-x-0 bottom-[var(--tabbar-h)] z-40 px-3 pb-2 lg:hidden">
        <div data-cart-target className="flex items-center gap-3 rounded-2xl bg-ink px-4 py-2.5 text-white shadow-xl">
          <ShoppingBasket className="size-5" aria-hidden />
          <div className="min-w-0 flex-1">
            <p className="text-sm">{count} món · <b className="tabular">{money((view?.subtotal ?? 0) + (view?.shippingFeeEstimate ?? 0))}</b></p>
            {view && view.freeShipRemaining > 0 && <p className="truncate text-xs text-white/70">Thêm {money(view.freeShipRemaining)} để miễn phí giao</p>}
          </div>
          <Button variant="hot" size="sm" onClick={() => setOpen(true)} aria-haspopup="dialog">
            Xem phiếu
          </Button>
        </div>
      </div>
      <div className="h-20 lg:hidden" aria-hidden />
      <BottomSheet open={open} onClose={() => setOpen(false)} title="Phiếu đi chợ">
        <SlipBody onCheckout={() => setOpen(false)} />
      </BottomSheet>
    </>
  );
}

/** GIỎ HÀNG (FR-05, US-CART-01): đổi số lượng, giá/tồn xác minh lại từ server, thanh miễn phí giao, gợi ý món */
import { useRef } from 'react';
import { Link, useNavigate } from 'react-router';
import { ShoppingBasket, Trash2, Zap } from 'lucide-react';
import { useCart } from '@/controllers/useCart';
import { Countdown, Price, ProductThumb, QtyStepper } from '../../components/common/misc';
import { Button, EmptyState, IconButton, Skeleton } from '../../components/common/ui';
import { CartDishes, FreeShipMeter } from '../../components/store/Slip';
import { money } from '@/lib/format';
import type { CartLine } from '@/models/cart';

function Line({ l }: { l: CartLine }) {
  const { setQty, remove } = useCart();
  const ref = useRef<HTMLButtonElement>(null);
  return (
    <li className="grid grid-cols-[56px_minmax(0,1fr)] gap-3 py-4 sm:grid-cols-[56px_minmax(0,1fr)_auto_auto] sm:items-center" data-tone={l.product.tone}>
      <ProductThumb tone={l.product.tone} name={l.product.name} size={56} src={l.product.imageUrl} />
      <div className="min-w-0">
        <Link to={`/san-pham/${l.product.slug}`} className="font-semibold hover:underline">{l.product.name}</Link>
        <p className="text-sm text-ink-2">{l.product.packLabel}</p>
        {l.isFlashSale && l.flashEndsAt && (
          <p className="text-xs font-semibold text-hot"><Zap className="inline size-3" aria-hidden /> Giá phiên chợ còn <Countdown to={l.flashEndsAt} /> — hết giờ sẽ về giá thường</p>
        )}
        {l.warning && <p role="alert" className="text-sm text-amber-800">{l.warning}</p>}
      </div>
      <div className="col-start-2 flex items-center gap-2 sm:col-start-auto">
        <QtyStepper name={l.product.name} value={l.qty} max={l.maxQty} plusRef={ref} onDec={() => { setQty(l.productId, l.qty - 1); }} onInc={() => setQty(l.productId, l.qty + 1)} />
        <IconButton label={`Xóa ${l.product.name}`} onClick={() => remove(l.productId)}><Trash2 className="size-5" aria-hidden /></IconButton>
      </div>
      <div className="col-start-2 text-right sm:col-start-auto sm:min-w-28">
        <Price value={l.lineTotal} regular={l.isFlashSale ? l.regularPrice * l.qty : null} size="sm" />
        <p className="text-xs text-ink-2 tabular">{money(l.unitPrice)} / {l.product.sellUnit}</p>
      </div>
    </li>
  );
}

export default function CartPage() {
  const { view, count, loading, clear } = useCart();
  const nav = useNavigate();
  if (!count)
    return (
      <div className="pt-8">
        <EmptyState title="Giỏ hàng đang trống" icon={<ShoppingBasket className="size-8" aria-hidden />} action={<Button onClick={() => nav('/')}>Đi chợ ngay</Button>}>
          Xem <Link to="/flash-sale" className="underline">phiên chợ đang giảm giá</Link> hoặc chọn món ở <Link to="/hom-nay-an-gi" className="underline">Hôm nay ăn gì</Link>.
        </EmptyState>
      </div>
    );
  return (
    <div className="pt-6">
      <h1 className="font-heading text-3xl font-extrabold md:text-4xl">Giỏ hàng</h1>
      <div className="mt-4 grid gap-6 lg:grid-cols-[7fr_5fr]">
        <section className="rounded-3xl bg-white/85 px-4 ring-1 ring-rule sm:px-5" aria-busy={loading}>
          {!view ? <Skeleton className="my-4 h-40" /> : <ul className="divide-y divide-rule">{view.lines.map((l) => <Line key={l.productId} l={l} />)}</ul>}
          <div className="flex justify-between border-t border-rule py-3">
            <Button variant="link" onClick={() => nav('/')}>‹ Mua thêm</Button>
            <Button variant="ghost" size="sm" onClick={clear}>Xóa hết</Button>
          </div>
        </section>
        <aside className="space-y-4 lg:sticky lg:top-32 lg:self-start">
          <div className="space-y-4 rounded-3xl bg-white/85 p-5 ring-1 ring-rule">
            {view && <FreeShipMeter subtotal={view.subtotal} threshold={view.freeShipThreshold} />}
            {view?.warnings.map((w) => <p key={w} className="text-sm text-amber-800">{w}</p>)}
            <dl className="space-y-1 text-sm">
              <div className="flex justify-between"><dt>Tạm tính ({count} món)</dt><dd className="tabular">{money(view?.subtotal ?? 0)}</dd></div>
              <div className="flex justify-between"><dt>Phí giao dự kiến (khung giờ)</dt><dd className="tabular">{money(view?.shippingFeeEstimate ?? 0)}</dd></div>
            </dl>
            <div className="flex items-end justify-between border-t-2 border-ink pt-3">
              <span className="font-semibold">Tổng dự kiến</span>
              <span className="text-3xl font-extrabold tracking-tight tabular">{money((view?.subtotal ?? 0) + (view?.shippingFeeEstimate ?? 0))}</span>
            </div>
            <p className="text-xs text-ink-2">Tổng tiền cuối cùng do hệ thống tính lại ở bước đặt hàng. Không có ô nhập mã giảm giá — khuyến mãi duy nhất là giá phiên chợ.</p>
            <Button variant="hot" size="lg" block onClick={() => nav('/thanh-toan')} disabled={!view?.lines.length}>Đặt hàng</Button>
            <p className="text-center text-xs text-ink-2">Đơn COD không cần tài khoản</p>
          </div>
          <CartDishes />
        </aside>
      </div>
      {/* điện thoại: tổng + nút dính đáy */}
      <div className="fixed inset-x-0 bottom-[var(--tabbar-h)] z-40 flex items-center gap-3 border-t border-rule bg-white/95 px-4 py-2 backdrop-blur lg:hidden">
        <div className="flex-1">
          <p className="text-xs text-ink-2">Tổng dự kiến</p>
          <p className="font-bold tabular">{money((view?.subtotal ?? 0) + (view?.shippingFeeEstimate ?? 0))}</p>
        </div>
        <Button variant="hot" onClick={() => nav('/thanh-toan')}>Đặt hàng</Button>
      </div>
      <div className="h-16 lg:hidden" aria-hidden />
    </div>
  );
}

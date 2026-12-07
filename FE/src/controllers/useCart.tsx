/**
 * CONTROLLER — Giỏ hàng ("phiếu đi chợ").
 *  - Nguồn sự thật phía client: danh sách {productId, qty} (lưu trình duyệt) → badge giỏ cập nhật NGAY (TC-NAV-06)
 *  - Giá/tồn luôn hỏi lại server qua /cart/quote (FR-05); tổng tiền cuối do server tính khi checkout (FR-06)
 *  - Khách đăng nhập: gộp giỏ trình duyệt vào giỏ tài khoản (18.4 bước 5) và đồng bộ thay đổi lên server
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { cartService } from '@/services/cart.service';
import { KEYS, storage } from '@/lib/storage';
import { MAX_QTY_PER_LINE, type CartItemInput, type CartView } from '@/models/cart';
import { useAuth } from './useAuth';
import { track } from './useAnalytics';
import type { ID } from '@/models/common';

interface CartCtx {
  items: CartItemInput[];
  count: number;
  view: CartView | undefined;
  loading: boolean;
  qtyOf: (id: ID) => number;
  setQty: (id: ID, qty: number) => void;
  add: (id: ID, qty?: number) => void;
  addMany: (lines: CartItemInput[]) => void;
  remove: (id: ID) => void;
  clear: () => void;
}
const Ctx = createContext<CartCtx | null>(null);

function clean(list: CartItemInput[]) {
  return list.filter((l) => Number.isInteger(l.qty) && l.qty > 0).map((l) => ({ productId: l.productId, qty: Math.min(MAX_QTY_PER_LINE, l.qty) }));
}

export function CartProvider({ children }: { children: ReactNode }) {
  const { me } = useAuth();
  const [items, setItems] = useState<CartItemInput[]>(() => clean(storage.get<CartItemInput[]>(KEYS.cart, [])));
  const mergedFor = useRef<number | null>(null);

  useEffect(() => storage.set(KEYS.cart, items), [items]);

  // gộp giỏ khi đăng nhập
  useEffect(() => {
    if (!me || mergedFor.current === me.id) return;
    mergedFor.current = me.id;
    cartService
      .merge(items)
      .then((v) => setItems(clean(v.lines.map((l) => ({ productId: l.productId, qty: l.qty })))))
      .catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [me]);

  const sync = useCallback(
    (id: ID, prev: number, next: number) => {
      if (!me) return;
      const p = next === 0 ? cartService.remove(id) : prev === 0 ? cartService.add(id, next) : cartService.update(id, next);
      p.catch(() => {});
    },
    [me],
  );

  const setQty = useCallback(
    (id: ID, qty: number) => {
      setItems((cur) => {
        const prev = cur.find((l) => l.productId === id)?.qty ?? 0;
        const next = Math.max(0, Math.min(MAX_QTY_PER_LINE, Math.floor(qty)));
        sync(id, prev, next);
        if (next === 0) return cur.filter((l) => l.productId !== id);
        return prev ? cur.map((l) => (l.productId === id ? { ...l, qty: next } : l)) : [...cur, { productId: id, qty: next }];
      });
    },
    [sync],
  );
  const qtyOf = useCallback((id: ID) => items.find((l) => l.productId === id)?.qty ?? 0, [items]);
  const add = useCallback(
    (id: ID, qty = 1) => {
      setQty(id, qtyOf(id) + qty);
      track('add_to_cart', { productId: id, value: qty });
    },
    [setQty, qtyOf],
  );
  const addMany = useCallback(
    (lines: CartItemInput[]) => {
      setItems((cur) => {
        const map = new Map(cur.map((l) => [l.productId, l.qty]));
        for (const l of lines) {
          const prev = map.get(l.productId) ?? 0;
          const next = Math.min(MAX_QTY_PER_LINE, prev + l.qty);
          sync(l.productId, prev, next);
          map.set(l.productId, next);
        }
        return [...map.entries()].map(([productId, qty]) => ({ productId, qty }));
      });
    },
    [sync],
  );
  const remove = useCallback((id: ID) => setQty(id, 0), [setQty]);
  const clear = useCallback(() => {
    setItems([]);
    if (me) cartService.clear().catch(() => {});
  }, [me]);

  const quote = useQuery({
    queryKey: ['cart-quote', items, me?.id ?? 0],
    queryFn: () => cartService.quote(items),
    placeholderData: keepPreviousData,
    staleTime: 10_000,
  });

  const value = useMemo<CartCtx>(
    () => ({
      items,
      count: items.reduce((a, l) => a + l.qty, 0),
      view: items.length ? quote.data : { lines: [], itemCount: 0, subtotal: 0, freeShipThreshold: quote.data?.freeShipThreshold ?? 200000, freeShipRemaining: quote.data?.freeShipThreshold ?? 200000, shippingFeeEstimate: 0, warnings: [] },
      loading: quote.isFetching,
      qtyOf,
      setQty,
      add,
      addMany,
      remove,
      clear,
    }),
    [items, quote.data, quote.isFetching, qtyOf, setQty, add, addMany, remove, clear],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useCart() {
  const c = useContext(Ctx);
  if (!c) throw new Error('useCart phải nằm trong CartProvider');
  return c;
}

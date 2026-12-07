/** CONTROLLER — đơn của tôi, tra cứu, hủy, "Đã nhận hàng", trả hàng, đánh giá, mua lại, phiếu */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { orderService } from '@/services/order.service';
import { paymentService } from '@/services/payment.service';
import { useCart } from './useCart';
import type { Order, ReturnForm, ReviewForm } from '@/models/order';
import { KEYS, storage } from '@/lib/storage';

export const useMyOrders = (page: number, status?: string) =>
  useQuery({ queryKey: ['orders', 'mine', page, status], queryFn: () => orderService.myOrders(page, status) });

/** Khách đã đăng nhập xem qua /me/orders; khách vãng lai xem bằng token lưu ở trình duyệt hoặc mã + SĐT */
export function guestAuthFor(code: string): { token?: string } | undefined {
  const t = storage.get<{ code: string; token: string }[]>(KEYS.guestOrders, []).find((x) => x.code === code);
  return t ? { token: t.token } : undefined;
}

export function useOrderDetail(code: string, mode: 'me' | 'guest') {
  return useQuery({
    queryKey: ['orders', 'detail', code, mode],
    queryFn: () => (mode === 'me' ? orderService.myOrder(code) : orderService.byGuestToken(code, guestAuthFor(code)?.token ?? '')),
    enabled: Boolean(code),
    refetchInterval: (q) => (q.state.data && ['PENDING_PAYMENT', 'PENDING_CONFIRMATION', 'SHIPPING'].includes(q.state.data.status) ? 15_000 : false),
  });
}

export function useOrderActions(order: Order | undefined, mode: 'me' | 'guest') {
  const qc = useQueryClient();
  const { addMany } = useCart();
  const guest = order ? guestAuthFor(order.code) : undefined;
  const done = (o?: Order) => {
    if (o) qc.setQueryData(['orders', 'detail', o.code, mode], o);
    qc.invalidateQueries({ queryKey: ['orders'] });
  };
  return {
    cancel: useMutation({ mutationFn: (reason: string) => orderService.cancel(order!.code, reason, guest), onSuccess: done }),
    received: useMutation({ mutationFn: () => orderService.confirmReceived(order!.code, guest), onSuccess: done }),
    requestReturn: useMutation({ mutationFn: (v: ReturnForm) => orderService.requestReturn(order!.code, v), onSuccess: () => done() }),
    review: useMutation({ mutationFn: (v: ReviewForm) => orderService.review(order!.code, v), onSuccess: () => done() }),
    addItems: useMutation({ mutationFn: (items: { productId: number; qty: number }[]) => orderService.addItems(order!.code, items), onSuccess: done }),
    /** Mua lại: thêm món còn bán theo giá hiện tại vào giỏ */
    reorder: () => {
      if (!order) return 0;
      addMany(order.items.map((i) => ({ productId: i.productId, qty: i.qty })));
      return order.items.length;
    },
    retryPayment: useMutation({ mutationFn: () => paymentService.create(order!.code, 'MOCKPAY') }),
  };
}

export const useLookup = () => useMutation({ mutationFn: (v: { code: string; phone: string }) => orderService.lookup(v.code, v.phone) });

export const useReceipt = (code: string, auth?: { phone?: string; token?: string }) =>
  useQuery({ queryKey: ['receipt', code], queryFn: () => orderService.receipt(code, auth), enabled: Boolean(code), retry: false });

export const useMyReturns = () => useQuery({ queryKey: ['orders', 'returns'], queryFn: orderService.myReturns });

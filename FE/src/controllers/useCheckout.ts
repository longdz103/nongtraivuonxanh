/**
 * CONTROLLER — Checkout một trang (UC-06, mục 18.9).
 *  1. Điền sẵn từ đơn trước / sổ địa chỉ  2. Kiểu giao + khung giờ còn chỗ (server)  3. Preview giá ở server
 *  4. Đặt hàng với Idempotency-Key cố định cho một lần bấm (TC-ORD-01)
 *  5. Xử lý 409 (hết hàng, khung đầy, hết suất flash) → tải lại preview, bắt xác nhận lại (A1, A2, A4)
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { checkoutSchema, type CheckoutForm, type CreateOrderResult } from '@/models/order';
import { deliveryService } from '@/services/delivery.service';
import { orderService } from '@/services/order.service';
import { accountService } from '@/services/account.service';
import { ApiError } from '@/services/http';
import { newIdempotencyKey } from '@/lib/id';
import { normalizePhone } from '@/lib/phone';
import { KEYS, storage } from '@/lib/storage';
import { useCart } from './useCart';
import { useArea } from './useArea';
import { useAuth } from './useAuth';

type Saved = Partial<Pick<CheckoutForm, 'receiverName' | 'phone' | 'provinceCode' | 'wardCode' | 'street'>>;

export function useCheckout() {
  const { items, view, clear } = useCart();
  const { area } = useArea();
  const { me } = useAuth();
  const qc = useQueryClient();
  const saved = storage.get<Saved>(KEYS.lastCheckout, {});
  const form = useForm<CheckoutForm>({
    resolver: zodResolver(checkoutSchema),
    mode: 'onTouched',
    defaultValues: {
      receiverName: saved.receiverName ?? me?.fullName ?? '',
      phone: saved.phone ?? me?.phone ?? '',
      provinceCode: saved.provinceCode ?? area?.provinceCode ?? 'HN',
      wardCode: saved.wardCode ?? area?.wardCode ?? '',
      street: saved.street ?? '',
      deliveryType: 'SLOT',
      outOfStockOption: 'REPLACE',
      paymentMethod: 'COD',
      note: '',
      saveAddress: true,
    },
  });

  // khách đã đăng nhập: điền sẵn từ sổ địa chỉ (chỉ khi form còn trống)
  const prefill = useQuery({ queryKey: ['account', 'prefill', me?.id], queryFn: accountService.lastCheckoutInfo, enabled: Boolean(me) });
  useEffect(() => {
    const d = prefill.data;
    if (!d) return;
    (['receiverName', 'phone', 'provinceCode', 'wardCode', 'street'] as const).forEach((k) => {
      if (d[k] && !form.getValues(k)) form.setValue(k, d[k] as string);
    });
  }, [prefill.data, form]);

  const wardCode = form.watch('wardCode');
  const deliveryType = form.watch('deliveryType');
  const phone = form.watch('phone');
  const paymentMethod = form.watch('paymentMethod');

  const options = useQuery({
    queryKey: ['delivery-options', wardCode, view?.subtotal ?? 0],
    queryFn: () => deliveryService.options(wardCode, view?.subtotal ?? 0),
    refetchInterval: 60_000, // khung giờ có thể vừa đầy
  });

  const previewKey = useMemo(() => ({ items, deliveryType, phone: normalizePhone(phone ?? '') }), [items, deliveryType, phone]);
  const preview = useQuery({
    queryKey: ['order-preview', previewKey],
    queryFn: () => orderService.preview({ items, deliveryType, phone: normalizePhone(phone ?? ''), wardCode }),
    enabled: items.length > 0,
    placeholderData: (p) => p,
  });

  const autoSwitched = useRef<string | null>(null); // phường/xã tại thời điểm tự chuyển sang PICKUP
  // chọn sẵn khung giờ sớm nhất còn chỗ; khung đã chọn bị đầy → bỏ chọn
  useEffect(() => {
    const slots = options.data?.slots ?? [];
    const cur = form.getValues('slotId');
    if (deliveryType === 'SLOT' && (!cur || !slots.some((s) => s.id === cur)) && slots[0]) form.setValue('slotId', slots[0].id);
    if (deliveryType === 'PICKUP' && !form.getValues('pickupTime') && options.data?.pickupTimes[0]) form.setValue('pickupTime', options.data.pickupTimes[0]);
    // Chỉ tự đổi hình thức nhận khi đã chọn phường/xã (chưa chọn thì giữ nguyên lựa chọn của khách).
    // Nếu trước đó hệ thống tự chuyển sang PICKUP vì phường không phục vụ, khi khách đổi sang phường có phục vụ thì trả về SLOT.
    if (!options.data || !wardCode) return;
    const avail = (type: string) => options.data!.types.find((x) => x.type === type)?.available;
    if (deliveryType !== 'PICKUP') autoSwitched.current = null;
    if (autoSwitched.current && autoSwitched.current !== wardCode && deliveryType === 'PICKUP' && avail('SLOT')) {
      autoSwitched.current = null;
      form.setValue('deliveryType', 'SLOT');
      return;
    }
    if (avail(deliveryType) === false) {
      const next = deliveryType !== 'SLOT' && avail('SLOT') ? 'SLOT' : 'PICKUP';
      if (next !== deliveryType) {
        autoSwitched.current = next === 'PICKUP' ? wardCode : null;
        form.setValue('deliveryType', next);
      }
    }
  }, [options.data, deliveryType, wardCode, form]);

  const idemKey = useRef(newIdempotencyKey());
  const [banner, setBanner] = useState<string | null>(null);

  const submit = useMutation<CreateOrderResult, ApiError, CheckoutForm>({
    mutationFn: (v) =>
      orderService.create(
        {
          receiverName: v.receiverName,
          phone: normalizePhone(v.phone),
          provinceCode: v.provinceCode,
          wardCode: v.wardCode,
          street: v.street,
          deliveryType: v.deliveryType,
          slotId: v.deliveryType === 'SLOT' ? v.slotId : undefined,
          pickupTime: v.deliveryType === 'PICKUP' ? v.pickupTime : undefined,
          outOfStockOption: v.outOfStockOption,
          note: v.note,
          paymentMethod: v.paymentMethod,
          items,
          saveAddress: Boolean(me && v.saveAddress),
        },
        idemKey.current,
      ),
    onSuccess: (res, v) => {
      storage.set(KEYS.lastCheckout, { receiverName: v.receiverName, phone: normalizePhone(v.phone), provinceCode: v.provinceCode, wardCode: v.wardCode, street: v.street });
      const guest = storage.get<{ code: string; token: string }[]>(KEYS.guestOrders, []);
      if (res.guestToken) storage.set(KEYS.guestOrders, [{ code: res.order.code, token: res.guestToken }, ...guest].slice(0, 10));
      clear();
      idemKey.current = newIdempotencyKey();
      qc.invalidateQueries({ queryKey: ['orders'] });
      qc.invalidateQueries({ queryKey: ['flash'] });
    },
    onError: (err) => {
      if (err.fieldErrors) Object.entries(err.fieldErrors).forEach(([k, m]) => form.setError(k as keyof CheckoutForm, { message: m }));
      if (err.status === 409) {
        // dữ liệu đổi (hết hàng / khung đầy / hết suất) → lấy lại preview + khung giờ, giữ nguyên key để không tạo trùng
        idemKey.current = newIdempotencyKey();
        qc.invalidateQueries({ queryKey: ['order-preview'] });
        qc.invalidateQueries({ queryKey: ['delivery-options'] });
        qc.invalidateQueries({ queryKey: ['cart-quote'] });
      }
      setBanner(err.message);
    },
  });

  return {
    form,
    options,
    preview,
    submit,
    banner,
    setBanner,
    paymentMethod,
    deliveryType,
    canSubmit: items.length > 0 && !submit.isPending,
  };
}

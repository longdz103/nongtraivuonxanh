/**
 * CHECKOUT MỘT TRANG (18.9, UC-06): không bắt đăng nhập với đơn COD · địa chỉ 2 cấp · kiểu giao + khung giờ còn chỗ ·
 * tùy chọn khi hết hàng · ghi chú · phương thức thanh toán. Liquid glass TẮT ở trang này.
 * PC: form 7/12 + tóm tắt đơn dính 5/12; điện thoại: 1 cột, tổng + nút Đặt hàng dính đáy, chừa vùng an toàn iPhone.
 */
import { useEffect, useId } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import { Controller } from 'react-hook-form';
import { AlertTriangle, Lock } from 'lucide-react';
import { useCheckout } from '@/controllers/useCheckout';
import { useCart } from '@/controllers/useCart';
import { useArea } from '@/controllers/useArea';
import { useAuth } from '@/controllers/useAuth';
import { useAddresses } from '@/controllers/useAccount';
import { track } from '@/controllers/useAnalytics';
import { Button, ChoiceCard, EmptyState, Field, Input, Select, Skeleton, Textarea } from '../../components/common/ui';
import { LoginButton } from '../../components/store/bits';
import { cn } from '@/lib/cn';
import { money } from '@/lib/format';
import { OUT_OF_STOCK_LABEL, PAYMENT_METHOD_LABEL, type OutOfStockOption, type PaymentMethod } from '@/models/order';
import type { DeliveryType } from '@/models/delivery';

function Step({ n, title, children }: { n: number; title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-md bg-white p-4 ring-1 ring-rule sm:p-5" aria-labelledby={`step-${n}`}>
      <h2 id={`step-${n}`} className="mb-4 flex items-center gap-3 text-lg font-bold">
        <span className="grid size-8 place-items-center rounded-full bg-ink text-sm text-white">{n}</span>
        {title}
      </h2>
      {children}
    </section>
  );
}

export default function CheckoutPage() {
  const nav = useNavigate();
  const [params] = useSearchParams();
  const { count } = useCart();
  const { provinces } = useArea();
  const { me } = useAuth();
  const addresses = useAddresses();
  const c = useCheckout();
  const { form, options, preview, submit } = c;
  const { register, control, handleSubmit, watch, setValue, formState: { errors } } = form;
  const id = useId();
  const provinceCode = watch('provinceCode');
  const prov = provinces.find((p) => p.code === provinceCode);
  const ward = prov?.wards.find((w) => w.code === watch('wardCode'));

  useEffect(() => track('begin_checkout'), []);
  useEffect(() => {
    const s = params.get('slot');
    if (s) setValue('slotId', s);
  }, [params, setValue]);

  if (!count && !submit.isSuccess)
    return <div className="pt-8"><EmptyState title="Chưa có món nào để đặt" action={<Button onClick={() => nav('/')}>Về cửa hàng</Button>} /></div>;

  const onSubmit = handleSubmit((v) =>
    submit.mutate(v, {
      onSuccess: (res) => {
        track('place_order', { value: res.order.total });
        if (res.paymentRef) nav(`/mockpay/${res.paymentRef}`);
        else nav(`/dat-hang-thanh-cong/${res.order.code}`, { state: res });
      },
    }),
  );
  const pv = preview.data;
  const total = pv?.total ?? 0;
  const slotsByDay = (options.data?.slots ?? []).reduce<Record<string, NonNullable<typeof options.data>['slots']>>((acc, s) => {
    (acc[s.dayLabel] ??= []).push(s);
    return acc;
  }, {});
  const chosenSlot = options.data?.slots.find((s) => s.id === watch('slotId'));
  const ctaLabel = c.deliveryType === 'SLOT' && chosenSlot ? `Đặt giao ${chosenSlot.label}` : c.deliveryType === 'PICKUP' ? 'Đặt và nhận tại cửa hàng' : 'Đặt hàng';

  return (
    <form onSubmit={onSubmit} noValidate className="pt-5">
      <h1 className="font-heading text-3xl font-extrabold md:text-4xl">Đặt hàng</h1>
      {!me && (
        <div className="mt-3 flex flex-wrap items-center gap-3 rounded-md bg-white p-3 text-sm ring-1 ring-rule">
          <span className="flex-1">Đơn COD đặt được ngay, không cần tài khoản. Đăng nhập Google để lưu lịch sử đơn và sổ địa chỉ.</span>
          <LoginButton next="/thanh-toan" />
        </div>
      )}
      {c.banner && (
        <div role="alert" className="mt-3 flex items-start gap-2 rounded-2xl bg-amber-50 p-3 text-amber-950 ring-1 ring-amber-300">
          <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />
          <p className="flex-1">{c.banner} Giá và tổng tiền bên cạnh đã được cập nhật — vui lòng kiểm tra rồi bấm đặt lại.</p>
          <button type="button" className="text-sm underline" onClick={() => c.setBanner(null)}>Đóng</button>
        </div>
      )}

      <div className="mt-4 grid gap-5 lg:grid-cols-[7fr_5fr]">
        <div className="space-y-4">
          <Step n={1} title="Người nhận và địa chỉ">
            {me && addresses.list.data && addresses.list.data.length > 0 && (
              <Field label="Chọn từ sổ địa chỉ" htmlFor={`${id}-book`} className="mb-4">
                <Select
                  id={`${id}-book`}
                  defaultValue=""
                  onChange={(e) => {
                    const a = addresses.list.data!.find((x) => String(x.id) === e.target.value);
                    if (!a) return;
                    setValue('receiverName', a.receiverName, { shouldValidate: true });
                    setValue('phone', a.phone, { shouldValidate: true });
                    setValue('provinceCode', a.provinceCode);
                    setValue('wardCode', a.wardCode, { shouldValidate: true });
                    setValue('street', a.street, { shouldValidate: true });
                  }}
                >
                  <option value="">— Địa chỉ đã lưu —</option>
                  {addresses.list.data.map((a) => <option key={a.id} value={a.id}>{a.receiverName} · {a.street}, {a.wardName}</option>)}
                </Select>
              </Field>
            )}
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Tên người nhận" htmlFor={`${id}-name`} error={errors.receiverName?.message} required>
                <Input id={`${id}-name`} autoComplete="name" aria-invalid={!!errors.receiverName} {...register('receiverName')} />
              </Field>
              <Field label="Số điện thoại" htmlFor={`${id}-phone`} error={errors.phone?.message} hint="Không cần xác thực OTP; dùng để giao hàng và tra cứu đơn" required>
                <Input id={`${id}-phone`} type="tel" inputMode="numeric" autoComplete="tel" placeholder="0912 345 678" aria-invalid={!!errors.phone} {...register('phone')} />
              </Field>
              <Field label="Tỉnh/thành" htmlFor={`${id}-prov`} error={errors.provinceCode?.message} required>
                <Select id={`${id}-prov`} {...register('provinceCode', { onChange: () => setValue('wardCode', '') })}>
                  {provinces.map((p) => <option key={p.code} value={p.code}>{p.name}</option>)}
                </Select>
              </Field>
              <Field label="Phường/xã" htmlFor={`${id}-ward`} error={errors.wardCode?.message} hint="Địa chỉ 2 cấp (từ 01/07/2025) — không có quận/huyện" required>
                <Select id={`${id}-ward`} aria-invalid={!!errors.wardCode} {...register('wardCode')}>
                  <option value="">— Chọn phường/xã —</option>
                  {prov?.wards.map((w) => <option key={w.code} value={w.code}>{w.name}{w.served ? '' : ' (ngoài vùng giao)'}</option>)}
                </Select>
              </Field>
              <Field label="Số nhà, tên đường" htmlFor={`${id}-street`} error={errors.street?.message} className="sm:col-span-2" required={c.deliveryType !== 'PICKUP'}>
                <Input id={`${id}-street`} autoComplete="street-address" aria-invalid={!!errors.street} {...register('street')} />
              </Field>
            </div>
            {ward && !ward.served && <p className="mt-3 rounded-xl bg-amber-50 p-3 text-sm text-amber-900">Phường/xã này ngoài vùng giao. Bạn có thể chọn “Nhận tại cửa hàng”.</p>}
            {me && (
              <label className="mt-3 flex min-h-11 items-center gap-3 text-sm">
                <input type="checkbox" className="size-5 accent-[var(--accent)]" {...register('saveAddress')} /> Lưu vào sổ địa chỉ
              </label>
            )}
          </Step>

          <Step n={2} title="Kiểu giao và thời gian">
            {options.isLoading ? (
              <Skeleton className="h-32" />
            ) : (
              <Controller
                control={control}
                name="deliveryType"
                render={({ field }) => (
                  <div className="grid gap-2 md:grid-cols-3" role="radiogroup" aria-label="Kiểu giao">
                    {options.data?.types.map((t) => (
                      <ChoiceCard key={t.type} name="deliveryType" value={t.type} checked={field.value === t.type} disabled={!t.available} onChange={(v) => field.onChange(v as DeliveryType)} title={t.label} hint={t.available ? (t.type === 'SLOT' ? `Miễn phí từ ${money(options.data!.freeThreshold)}` : t.type === 'PICKUP' ? 'Chọn giờ nhận' : 'Khu vực gần cửa hàng') : t.reason} right={t.fee ? money(t.fee) : '0 đ'} />
                    ))}
                  </div>
                )}
              />
            )}
            {c.deliveryType === 'SLOT' && (
              <fieldset className="mt-4">
                <legend className="mb-2 text-sm font-semibold">Khung giờ còn chỗ {options.data?.cutoffPassed && <span className="font-normal text-ink-2">· đã qua {options.data.cutoffHour}:00, khung sớm nhất là sáng mai</span>}</legend>
                {errors.slotId && <p role="alert" className="mb-2 text-sm text-red-700">{errors.slotId.message}</p>}
                {Object.entries(slotsByDay).map(([day, slots]) => (
                  <div key={day} className="mb-3">
                    <p className="mb-1.5 text-sm text-ink-2">{day}</p>
                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                      {slots.map((s) => (
                        <label key={s.id} className={cn('flex min-h-12 cursor-pointer flex-col items-center justify-center rounded-xl text-sm ring-1 has-[:focus-visible]:ring-3 has-[:focus-visible]:ring-hot', watch('slotId') === s.id ? 'bg-ink font-semibold text-white ring-ink' : 'bg-white ring-rule hover:ring-ink/40')}>
                          <input type="radio" value={s.id} className="sr-only" {...register('slotId')} />
                          {s.label}
                          <span className="text-xs opacity-75">còn {s.capacity - s.booked} chỗ</span>
                        </label>
                      ))}
                    </div>
                  </div>
                ))}
                {!options.data?.slots.length && <p className="text-sm text-ink-2">Các khung giờ đã đầy. Vui lòng chọn nhận tại cửa hàng hoặc gọi hotline.</p>}
              </fieldset>
            )}
            {c.deliveryType === 'PICKUP' && (
              <Field label="Giờ nhận tại cửa hàng" htmlFor={`${id}-pickup`} error={errors.pickupTime?.message} className="mt-4" hint={options.data?.storeAddress}>
                <Select id={`${id}-pickup`} {...register('pickupTime')}>
                  {options.data?.pickupTimes.map((t) => <option key={t}>{t}</option>)}
                </Select>
              </Field>
            )}
          </Step>

          <Step n={3} title="Khi một món hết lúc đóng gói">
            <Controller
              control={control}
              name="outOfStockOption"
              render={({ field }) => (
                <div className="grid gap-2 md:grid-cols-3" role="radiogroup" aria-label="Tùy chọn khi hết hàng">
                  {(Object.keys(OUT_OF_STOCK_LABEL) as OutOfStockOption[]).map((k) => (
                    <ChoiceCard key={k} name="oos" value={k} checked={field.value === k} onChange={(v) => field.onChange(v)} title={OUT_OF_STOCK_LABEL[k].title} hint={OUT_OF_STOCK_LABEL[k].hint} />
                  ))}
                </div>
              )}
            />
            <Field label="Ghi chú cho người giao" htmlFor={`${id}-note`} error={errors.note?.message} className="mt-4">
              <Textarea id={`${id}-note`} rows={2} maxLength={200} placeholder="Ví dụ: gọi trước 10 phút, để ở bảo vệ" {...register('note')} />
            </Field>
          </Step>

          <Step n={4} title="Thanh toán">
            <Controller
              control={control}
              name="paymentMethod"
              render={({ field }) => (
                <div className="grid gap-2" role="radiogroup" aria-label="Phương thức thanh toán">
                  {(['COD', 'MOCKPAY', 'VIETQR'] as PaymentMethod[]).map((m) => (
                    <ChoiceCard
                      key={m}
                      name="pay"
                      value={m}
                      checked={field.value === m}
                      onChange={(v) => field.onChange(v)}
                      title={PAYMENT_METHOD_LABEL[m]}
                      hint={m === 'COD' ? 'Trả tiền mặt khi nhận hàng' : m === 'MOCKPAY' ? 'Cổng thanh toán giả lập của bản demo — không trừ tiền thật. Giữ hàng 15 phút.' : 'Quét mã QR tài khoản demo (KHÔNG CHUYỂN TIỀN). Nhân viên xác nhận thủ công.'}
                    />
                  ))}
                </div>
              )}
            />
          </Step>
        </div>

        {/* tóm tắt đơn: dính bên phải (PC), accordion trên tablet/điện thoại */}
        <aside className="lg:sticky lg:top-24 lg:self-start" aria-label="Tóm tắt đơn">
          <details open className="group rounded-md bg-white ring-1 ring-rule lg:[&>summary]:hidden">
            <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between px-5 font-bold">Tóm tắt đơn ({count} món) <span className="tabular">{money(total)}</span></summary>
            <div className="p-5 pt-2 lg:pt-5">
              <h2 className="mb-3 hidden text-lg font-bold lg:block">Tóm tắt đơn</h2>
              {preview.isLoading ? <Skeleton className="h-40" /> : (
                <ul className={cn('max-h-80 space-y-2 overflow-y-auto pr-1 text-sm', preview.isFetching && 'opacity-60')}>
                  {pv?.lines.map((l) => (
                    <li key={l.productId} className="flex gap-2">
                      <span className="tabular">{l.qty}×</span>
                      <span className="min-w-0 flex-1">
                        {l.name} <span className="text-ink-2">({l.packLabel})</span>
                        {l.isFlashSale && <span className="block text-xs font-semibold text-hot">Giá phiên chợ (giá thường {money(l.regularPrice)})</span>}
                        {l.warning && <span className="block text-xs text-amber-800">{l.warning}</span>}
                      </span>
                      <span className="tabular">{money(l.lineTotal)}</span>
                    </li>
                  ))}
                </ul>
              )}
              {pv?.warnings.length ? <div className="mt-2 space-y-1">{pv.warnings.map((w) => <p key={w} className="text-xs text-amber-800">{w}</p>)}</div> : null}
              <dl className="mt-4 space-y-1 border-t border-rule pt-3 text-sm">
                <div className="flex justify-between"><dt>Tạm tính</dt><dd className="tabular">{money(pv?.subtotal ?? 0)}</dd></div>
                <div className="flex justify-between"><dt>Phí giao</dt><dd className="tabular">{money(pv?.shippingFee ?? 0)}</dd></div>
                {pv && pv.vatAmount > 0 && <div className="flex justify-between text-ink-2"><dt>Trong đó thuế GTGT</dt><dd className="tabular">{money(pv.vatAmount)}</dd></div>}
                {pv && pv.freeShipRemaining > 0 && c.deliveryType === 'SLOT' && <p className="text-xs text-ink-2">Thêm {money(pv.freeShipRemaining)} để miễn phí giao</p>}
              </dl>
              <div className="mt-3 flex items-end justify-between border-t-2 border-ink pt-3">
                <span className="font-semibold">Tổng thanh toán</span>
                <span className="text-3xl font-extrabold tracking-tight tabular">{money(total)}</span>
              </div>
              <Button type="submit" variant="hot" size="lg" block className="mt-4 hidden lg:flex" loading={submit.isPending} disabled={!c.canSubmit} icon={<Lock className="size-4" aria-hidden />}>
                {ctaLabel}
              </Button>
              <p className="mt-2 text-center text-xs text-ink-2">Bản demo — không giao dịch thật</p>
            </div>
          </details>
        </aside>
      </div>

      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-rule bg-white/95 px-4 pt-2 backdrop-blur safe-bottom lg:hidden">
        <div className="flex items-center gap-3">
          <div className="flex-1">
            <p className="text-xs text-ink-2">Tổng thanh toán</p>
            <p className="text-lg font-bold tabular">{money(total)}</p>
          </div>
          <Button type="submit" variant="hot" loading={submit.isPending} disabled={!c.canSubmit}>{ctaLabel}</Button>
        </div>
      </div>
      <div className="h-24 lg:hidden" aria-hidden />
    </form>
  );
}

/**
 * TRANG ĐƠN HÀNG CỦA KHÁCH: cảm ơn (18.9 bước 4) · MockPay (24.1) · tra cứu (18.10) · theo dõi đơn có dòng thời gian,
 * hủy, "Đã nhận hàng", trả hàng có ảnh, đánh giá, mua lại · phiếu bán hàng in A5/80 mm (18.14).
 */
import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useQuery } from '@tanstack/react-query';
import { CheckCircle2, Printer, RotateCcw, ShieldAlert, Star } from 'lucide-react';
import { useAuth } from '@/controllers/useAuth';
import { useToast } from '@/controllers/useToast';
import { guestAuthFor, useLookup, useOrderActions, useOrderDetail, useReceipt } from '@/controllers/useOrders';
import { paymentService } from '@/services/payment.service';
import { Badge, Button, ErrorBox, Field, Input, Select, Skeleton, Spinner, Textarea } from '../../components/common/ui';
import { ConfirmDialog, Modal } from '../../components/common/overlay';
import { Countdown, ProductThumb, QrImage } from '../../components/common/misc';
import { ContactBlock, LoginButton, OrderStatusBadge, OrderTimeline } from '../../components/store/bits';
import { cn } from '@/lib/cn';
import { compressImage } from '@/lib/image';
import { dateTime, money } from '@/lib/format';
import { buildVietQr } from '@/lib/vietqr';
import { KEYS, storage } from '@/lib/storage';
import {
  lookupSchema,
  PAYMENT_METHOD_LABEL,
  PAYMENT_STATUS_LABEL,
  RETURN_REASON_LABEL,
  returnSchema,
  reviewSchema,
  type CreateOrderResult,
  type LookupForm,
  type Order,
  type ReturnForm,
  type ReviewForm,
} from '@/models/order';
import type { MockPayScenario } from '@/models/content';

/* =================================================================== cảm ơn */
export function OrderSuccessPage() {
  const { code = '' } = useParams();
  const { state } = useLocation() as { state?: CreateOrderResult };
  const { me } = useAuth();
  const q = useOrderDetail(code, me ? 'me' : 'guest');
  const o = q.data ?? state?.order;
  const qr = state?.vietQr ?? (o?.paymentMethod === 'VIETQR' ? { bankBin: '970436', accountNo: '0000000000', accountName: 'VUON XANH DEMO - KHONG CHUYEN TIEN', amount: o.total, content: o.code, qrPayload: buildVietQr('970436', '0000000000', o.total, o.code) } : null);
  if (!o) return q.isLoading ? <Spinner /> : <ErrorBox error={q.error ?? new Error('Không tìm thấy đơn')} />;
  return (
    <div className="mx-auto max-w-3xl pt-8">
      <div className="rounded-md bg-white p-6 text-center ring-1 ring-rule">
        <CheckCircle2 className="mx-auto size-14 text-accent" aria-hidden />
        <h1 className="mt-3 text-2xl font-bold md:text-3xl">Đã nhận đơn {o.code}</h1>
        <p className="mt-2 text-ink-2">{o.deliveryLabel} · {PAYMENT_METHOD_LABEL[o.paymentMethod]}</p>
        <p className="mt-1 text-sm text-ink-2">Bản demo: đơn được ghi nhận trong hệ thống thử nghiệm, không giao hàng thật.</p>
        <div className="mt-4 flex flex-wrap justify-center gap-2">
          <Link to={me ? `/tai-khoan/don-hang/${o.code}` : `/don-hang/${o.code}`} className="inline-flex h-11 items-center rounded-xl bg-accent px-4 font-semibold text-white">Theo dõi đơn</Link>
          <Link to="/" className="inline-flex h-11 items-center rounded-xl px-4 font-semibold ring-1 ring-rule">Tiếp tục mua</Link>
        </div>
        {!me && <p className="mt-3 text-sm">Lưu lại mã <b>{o.code}</b> và số điện thoại để <Link className="underline" to="/tra-cuu-don">tra cứu đơn</Link>.</p>}
      </div>
      {qr && o.paymentStatus !== 'PAID' && (
        <section className="mt-4 grid items-center gap-4 rounded-md bg-white p-5 ring-1 ring-rule sm:grid-cols-[auto_1fr]">
          <QrImage value={qr.qrPayload} size={180} label={`Mã VietQR chuyển khoản đơn ${o.code}`} />
          <div className="space-y-1 text-sm">
            <p className="text-lg font-bold">Chuyển khoản VietQR</p>
            <p>Số tiền: <b className="tabular">{money(qr.amount)}</b></p>
            <p>Nội dung: <b>{qr.content}</b></p>
            <p>Tài khoản: {qr.accountNo} · {qr.accountName}</p>
            <p className="rounded-lg bg-red-50 p-2 font-semibold text-red-800">TÀI KHOẢN DEMO — KHÔNG CHUYỂN TIỀN. Nhân viên xác nhận thủ công trong back-office.</p>
          </div>
        </section>
      )}
      {!me && (
        <div className="mt-4 flex flex-wrap items-center gap-3 rounded-md bg-white p-4 ring-1 ring-rule">
          <p className="flex-1 text-sm">Đăng nhập Google để lưu lịch sử đơn, mua lại nhanh lần sau.</p>
          <LoginButton next="/tai-khoan/don-hang" />
        </div>
      )}
      <ContactBlock className="mt-4" />
    </div>
  );
}

/* =================================================================== MockPay — cổng giả lập */
const SCENARIOS: { s: MockPayScenario; label: string; hint: string; tone: 'primary' | 'outline' | 'danger' }[] = [
  { s: 'SUCCESS', label: 'Thanh toán thành công', hint: 'Webhook SUCCEEDED có chữ ký HMAC', tone: 'primary' },
  { s: 'FAIL', label: 'Thất bại', hint: 'Webhook FAILED', tone: 'outline' },
  { s: 'CANCEL', label: 'Hủy', hint: 'Khách bấm hủy ở cổng', tone: 'outline' },
  { s: 'LATE', label: 'Gửi webhook trễ', hint: 'Đến sau 8 giây (thử đóng trang)', tone: 'outline' },
  { s: 'DUPLICATE', label: 'Gửi webhook 2 lần', hint: 'Lần 2 phải idempotent', tone: 'outline' },
  { s: 'WRONG_AMOUNT', label: 'Sai số tiền', hint: '→ NEEDS_REVIEW', tone: 'danger' },
  { s: 'BAD_SIGNATURE', label: 'Chữ ký giả', hint: '→ 401, không đổi dữ liệu', tone: 'danger' },
];
export function MockPayPage() {
  const { ref = '' } = useParams();
  const nav = useNavigate();
  const q = useQuery({ queryKey: ['mockpay', ref], queryFn: () => paymentService.session(ref), refetchInterval: 3000 });
  const [busy, setBusy] = useState<string | null>(null);
  const run = async (s: MockPayScenario) => {
    setBusy(s);
    try {
      await paymentService.simulate(ref, s);
      await q.refetch();
    } finally {
      setBusy(null);
    }
  };
  const p = q.data;
  return (
    <div className="mx-auto max-w-2xl pt-8">
      <div className="rounded-3xl bg-white p-6 shadow-xl ring-1 ring-rule">
        <p className="flex items-center gap-2 text-sm font-semibold text-red-700"><ShieldAlert className="size-4" aria-hidden /> CỔNG THANH TOÁN GIẢ LẬP — KHÔNG CÓ TIỀN THẬT</p>
        <h1 className="mt-2 text-2xl font-bold">MockPay</h1>
        {!p ? <Skeleton className="mt-4 h-40" /> : (
          <>
            <dl className="mt-4 grid grid-cols-2 gap-2 text-sm">
              <dt className="text-ink-2">Mã thanh toán</dt><dd className="font-mono">{p.paymentRef}</dd>
              <dt className="text-ink-2">Đơn hàng</dt><dd className="font-semibold">{p.orderCode}</dd>
              <dt className="text-ink-2">Số tiền</dt><dd className="text-xl font-bold tabular">{money(p.amount)}</dd>
              <dt className="text-ink-2">Trạng thái</dt><dd><Badge tone={p.status === 'PAID' ? 'ok' : p.status === 'PENDING' ? 'warn' : 'bad'}>{PAYMENT_STATUS_LABEL[p.status]}</Badge></dd>
              {p.status === 'PENDING' && (<><dt className="text-ink-2">Hết hạn sau</dt><dd><Countdown to={p.expiresAt} className="font-semibold" /></dd></>)}
            </dl>
            {p.status === 'PENDING' && (
              <div className="mt-5 grid gap-2 sm:grid-cols-2">
                {SCENARIOS.map((x) => (
                  <Button key={x.s} variant={x.tone} loading={busy === x.s} disabled={Boolean(busy)} onClick={() => run(x.s)} className="h-auto min-h-12 flex-col py-2">
                    <span>{x.label}</span>
                    <span className="text-xs font-normal opacity-80">{x.hint}</span>
                  </Button>
                ))}
              </div>
            )}
            {p.webhookLog.length > 0 && (
              <div className="mt-5">
                <p className="mb-2 text-sm font-semibold">Nhật ký webhook (máy chủ trả về)</p>
                <ol className="space-y-1 rounded-xl bg-ink p-3 font-mono text-xs text-white">
                  {p.webhookLog.map((l, i) => (
                    <li key={i}>[{dateTime(l.at)}] {l.scenario} → HTTP {l.httpStatus || '…'} · {l.result}</li>
                  ))}
                </ol>
              </div>
            )}
            <p className="mt-4 text-xs text-ink-2">Trang “quay về” chỉ để hiển thị; trạng thái thật của đơn luôn lấy từ webhook phía máy chủ (24.2).</p>
            <Button variant="outline" className="mt-4" onClick={() => nav(`/dat-hang-thanh-cong/${p.orderCode}`)}>Quay về cửa hàng</Button>
          </>
        )}
      </div>
    </div>
  );
}

/* =================================================================== tra cứu đơn */
export function LookupPage() {
  const [params] = useSearchParams();
  const nav = useNavigate();
  const lookup = useLookup();
  const { register, handleSubmit, formState: { errors } } = useForm<LookupForm>({ resolver: zodResolver(lookupSchema), defaultValues: { code: params.get('code') ?? '', phone: '' } });
  const onSubmit = handleSubmit((v) =>
    lookup.mutate(v, {
      onSuccess: (o) => {
        const token = (o as Order & { guestToken?: string }).guestToken;
        if (token) {
          const list = storage.get<{ code: string; token: string }[]>(KEYS.guestOrders, []);
          storage.set(KEYS.guestOrders, [{ code: o.code, token }, ...list.filter((x) => x.code !== o.code)].slice(0, 10));
        }
        nav(`/don-hang/${o.code}`);
      },
    }),
  );
  return (
    <div className="mx-auto max-w-lg pt-8">
      <h1 className="font-heading text-3xl font-extrabold uppercase">Tra cứu đơn</h1>
      <p className="mt-1 text-ink-2">Không cần đăng nhập. Nhập mã đơn và số điện thoại đã dùng khi đặt.</p>
      <form onSubmit={onSubmit} className="mt-4 space-y-4 rounded-md bg-white p-5 ring-1 ring-rule" noValidate>
        <Field label="Mã đơn" htmlFor="lk-code" error={errors.code?.message} required>
          <Input id="lk-code" placeholder="DH0001" autoCapitalize="characters" {...register('code')} />
        </Field>
        <Field label="Số điện thoại" htmlFor="lk-phone" error={errors.phone?.message} required>
          <Input id="lk-phone" type="tel" inputMode="numeric" {...register('phone')} />
        </Field>
        {lookup.error && <ErrorBox error={lookup.error} />}
        <Button type="submit" block loading={lookup.isPending}>Tra cứu</Button>
        <p className="text-xs text-ink-2">Giới hạn 10 lần/giờ. Kết quả chỉ hiện số điện thoại và địa chỉ đã che.</p>
      </form>
    </div>
  );
}

/* =================================================================== theo dõi đơn */
function ReturnModal({ order, open, onClose }: { order: Order; open: boolean; onClose: () => void }) {
  const a = useOrderActions(order, 'me');
  const toast = useToast();
  const { register, control, handleSubmit, formState: { errors } } = useForm<ReturnForm>({ resolver: zodResolver(returnSchema), defaultValues: { reason: 'DAMAGED', resolution: 'REPLACE', description: '', photos: [] } });
  const [err, setErr] = useState<string | null>(null);
  return (
    <Modal open={open} onClose={onClose} title={`Trả hàng đơn ${order.code}`} footer={<Button loading={a.requestReturn.isPending} onClick={handleSubmit((v) => a.requestReturn.mutate(v, { onSuccess: () => { toast.ok('Đã gửi yêu cầu trả hàng'); onClose(); }, onError: (e) => setErr(e.message) }))}>Gửi yêu cầu</Button>}>
      <div className="space-y-4">
        <p className="text-sm text-ink-2">Trong 24 giờ sau khi giao; bắt buộc kèm ảnh (tối đa 3 ảnh, tự nén WebP ≤ 300 KB).</p>
        <Field label="Lý do" htmlFor="rt-reason" required>
          <Select id="rt-reason" {...register('reason')}>
            {Object.entries(RETURN_REASON_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </Select>
        </Field>
        <Field label="Mô tả" htmlFor="rt-desc" error={errors.description?.message} required>
          <Textarea id="rt-desc" rows={3} {...register('description')} />
        </Field>
        <Controller
          control={control}
          name="photos"
          render={({ field }) => (
            <Field label="Ảnh hàng hóa" htmlFor="rt-photo" error={errors.photos?.message} required>
              <input
                id="rt-photo"
                type="file"
                accept="image/jpeg,image/png,image/webp"
                multiple
                className="text-sm"
                onChange={async (e) => {
                  setErr(null);
                  try {
                    const files = [...(e.target.files ?? [])].slice(0, 3);
                    field.onChange(await Promise.all(files.map((f) => compressImage(f))));
                  } catch (x) {
                    setErr((x as Error).message);
                  }
                }}
              />
              {field.value.length > 0 && <div className="flex gap-2">{field.value.map((src, i) => <img key={i} src={src} alt={`Ảnh ${i + 1}`} className="size-16 rounded-lg object-cover" />)}</div>}
            </Field>
          )}
        />
        <Field label="Bạn muốn" htmlFor="rt-res">
          <Select id="rt-res" {...register('resolution')}>
            <option value="REPLACE">Đổi hàng mới</option>
            <option value="REFUND">Hoàn tiền</option>
          </Select>
        </Field>
        {err && <ErrorBox error={new Error(err)} />}
      </div>
    </Modal>
  );
}

function ReviewModal({ order, open, onClose }: { order: Order; open: boolean; onClose: () => void }) {
  const a = useOrderActions(order, 'me');
  const toast = useToast();
  const remaining = order.items.filter((i) => !order.reviewedProductIds?.includes(i.productId));
  const { register, control, handleSubmit, formState: { errors } } = useForm<ReviewForm>({ resolver: zodResolver(reviewSchema), defaultValues: { productId: remaining[0]?.productId, rating: 5, content: '' } });
  return (
    <Modal open={open} onClose={onClose} title="Đánh giá sản phẩm" footer={<Button loading={a.review.isPending} onClick={handleSubmit((v) => a.review.mutate(v, { onSuccess: () => { toast.ok('Cảm ơn bạn! Đánh giá sẽ hiện sau khi được duyệt.'); onClose(); }, onError: (e) => toast.err(e.message) }))}>Gửi đánh giá</Button>}>
      <div className="space-y-4">
        <Field label="Sản phẩm" htmlFor="rv-p">
          <Select id="rv-p" {...register('productId', { valueAsNumber: true })}>
            {remaining.map((i) => <option key={i.productId} value={i.productId}>{i.name}</option>)}
          </Select>
        </Field>
        <Controller control={control} name="rating" render={({ field }) => (
          <fieldset>
            <legend className="mb-1 text-sm font-semibold">Số sao</legend>
            <div className="flex gap-1">
              {[1, 2, 3, 4, 5].map((n) => (
                <button key={n} type="button" aria-label={`${n} sao`} aria-pressed={field.value === n} onClick={() => field.onChange(n)} className="grid size-11 place-items-center rounded-xl hover:bg-rule">
                  <Star className={cn('size-7', n <= field.value ? 'fill-amber-400 text-amber-500' : 'text-ink/25')} aria-hidden />
                </button>
              ))}
            </div>
          </fieldset>
        )} />
        <Field label="Nhận xét" htmlFor="rv-c" error={errors.content?.message} required>
          <Textarea id="rv-c" rows={3} maxLength={500} {...register('content')} />
        </Field>
      </div>
    </Modal>
  );
}

export function OrderTrackPage({ mode }: { mode: 'me' | 'guest' }) {
  const { code = '' } = useParams();
  const nav = useNavigate();
  const toast = useToast();
  const q = useOrderDetail(code, mode);
  const o = q.data;
  const a = useOrderActions(o, mode);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [cancelReason, setCancelReason] = useState('Đổi ý, không cần nữa');
  const [retOpen, setRetOpen] = useState(false);
  const [revOpen, setRevOpen] = useState(false);
  const [confirmReceived, setConfirmReceived] = useState(false);
  useEffect(() => {
    if (mode === 'guest' && !guestAuthFor(code)) nav(`/tra-cuu-don?code=${code}`, { replace: true });
  }, [mode, code, nav]);
  if (q.isLoading) return <Spinner />;
  if (q.error || !o) return <div className="pt-6"><ErrorBox error={q.error ?? new Error('Không tìm thấy đơn')} onRetry={() => q.refetch()} /></div>;
  const receiptPath = mode === 'me' ? `/tai-khoan/don-hang/${o.code}/phieu` : `/don-hang/${o.code}/phieu`;
  return (
    <div className="pt-5">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-2xl font-bold md:text-3xl">Đơn {o.code}</h1>
        <OrderStatusBadge status={o.status} />
        <span className="text-sm text-ink-2">Đặt lúc {dateTime(o.createdAt)}</span>
      </div>
      <div className="mt-5 grid gap-5 lg:grid-cols-[5fr_7fr]">
        <section className="rounded-md bg-white p-5 ring-1 ring-rule" aria-labelledby="tl-h">
          <h2 id="tl-h" className="mb-4 text-lg font-bold">Dòng thời gian</h2>
          <OrderTimeline entries={o.timeline} />
          {o.cancelReason && <p className="mt-3 text-sm text-red-700">Lý do hủy: {o.cancelReason}</p>}
          {o.returnRequest && (
            <p className="mt-3 rounded-xl bg-amber-50 p-3 text-sm">Yêu cầu trả hàng ({RETURN_REASON_LABEL[o.returnRequest.reason]}): <b>{o.returnRequest.status === 'REQUESTED' ? 'Đang chờ duyệt' : o.returnRequest.status === 'APPROVED' ? 'Đã duyệt' : 'Bị từ chối'}</b>{o.returnRequest.decisionNote ? ` — ${o.returnRequest.decisionNote}` : ''}</p>
          )}
        </section>
        <section className="space-y-4">
          <div className="rounded-md bg-white p-5 ring-1 ring-rule">
            <dl className="grid gap-2 text-sm sm:grid-cols-2">
              <div><dt className="text-ink-2">Người nhận</dt><dd className="font-semibold">{o.receiverName} · {o.phoneMasked}</dd></div>
              <div><dt className="text-ink-2">Giao</dt><dd className="font-semibold">{o.deliveryLabel}</dd></div>
              <div className="sm:col-span-2"><dt className="text-ink-2">Địa chỉ</dt><dd>{o.address}</dd></div>
              <div><dt className="text-ink-2">Thanh toán</dt><dd>{PAYMENT_METHOD_LABEL[o.paymentMethod]} · <b>{PAYMENT_STATUS_LABEL[o.paymentStatus]}</b></dd></div>
              {o.note && <div><dt className="text-ink-2">Ghi chú</dt><dd>{o.note}</dd></div>}
            </dl>
            <ul className="mt-4 divide-y divide-rule border-t border-rule">
              {o.items.map((i) => (
                <li key={i.productId} className="flex items-center gap-3 py-2.5 text-sm">
                  <ProductThumb tone={i.tone ?? '#9bc53d'} name={i.name} size={36} />
                  <span className="min-w-0 flex-1">
                    {i.slug ? <Link to={`/san-pham/${i.slug}`} className="font-semibold hover:underline">{i.name}</Link> : <b>{i.name}</b>} <span className="text-ink-2">({i.packLabel})</span>
                    {i.isFlashSale && <span className="block text-xs text-hot">Giá phiên chợ</span>}
                    {i.replacedBy && <span className="block text-xs text-amber-800">{i.replacedBy}</span>}
                  </span>
                  <span className="tabular">{i.qty} × {money(i.unitPrice)}</span>
                </li>
              ))}
            </ul>
            <dl className="space-y-1 border-t border-rule pt-3 text-sm">
              <div className="flex justify-between"><dt>Tạm tính</dt><dd className="tabular">{money(o.subtotal)}</dd></div>
              <div className="flex justify-between"><dt>Phí giao</dt><dd className="tabular">{money(o.shippingFee)}</dd></div>
              {o.vatAmount > 0 && <div className="flex justify-between text-ink-2"><dt>Trong đó thuế</dt><dd className="tabular">{money(o.vatAmount)}</dd></div>}
              <div className="flex justify-between text-lg font-bold"><dt>Tổng</dt><dd className="tabular">{money(o.total)}</dd></div>
            </dl>
          </div>
          <div className="flex flex-wrap gap-2">
            {o.actions.canPay && (
              <Button variant="hot" loading={a.retryPayment.isPending} onClick={() => a.retryPayment.mutate(undefined, { onSuccess: (r) => r.paymentRef && nav(`/mockpay/${r.paymentRef}`), onError: (e) => toast.err(e.message) })}>Thanh toán lại</Button>
            )}
            {o.actions.canConfirmReceived && <Button onClick={() => setConfirmReceived(true)}>Đã nhận hàng</Button>}
            {o.actions.canReturn && mode === 'me' && <Button variant="outline" onClick={() => setRetOpen(true)}>Trả hàng</Button>}
            {o.actions.canReview && mode === 'me' && <Button variant="outline" onClick={() => setRevOpen(true)}>Đánh giá</Button>}
            {o.actions.canReorder && (
              <Button variant="outline" icon={<RotateCcw className="size-4" aria-hidden />} onClick={() => { const n = a.reorder(); toast.ok(`Đã thêm ${n} món vào giỏ theo giá hiện tại`); nav('/gio-hang'); }}>Mua lại</Button>
            )}
            {o.receiptNo && <Link to={receiptPath} className="inline-flex h-11 items-center gap-2 rounded-xl px-4 font-semibold ring-1 ring-rule"><Printer className="size-4" aria-hidden /> Phiếu bán hàng</Link>}
            {o.actions.canCancel && <Button variant="danger" onClick={() => setConfirmCancel(true)}>Hủy đơn</Button>}
          </div>
          <ContactBlock />
        </section>
      </div>
      <ConfirmDialog open={confirmCancel} onClose={() => setConfirmCancel(false)} title={`Hủy đơn ${o.code}?`} danger confirmLabel="Hủy đơn" loading={a.cancel.isPending}
        onConfirm={() => a.cancel.mutate(cancelReason, { onSuccess: () => { setConfirmCancel(false); toast.ok('Đã hủy đơn. Hàng giữ cho bạn đã được nhả.'); }, onError: (e) => toast.err(e.message) })}>
        <Field label="Lý do" htmlFor="cc-r">
          <Select id="cc-r" value={cancelReason} onChange={(e) => setCancelReason(e.target.value)}>
            {['Đổi ý, không cần nữa', 'Đặt nhầm món/số lượng', 'Muốn đổi khung giờ giao', 'Lý do khác'].map((r) => <option key={r}>{r}</option>)}
          </Select>
        </Field>
      </ConfirmDialog>
      <ConfirmDialog open={confirmReceived} onClose={() => setConfirmReceived(false)} title="Xác nhận đã nhận hàng?" loading={a.received.isPending}
        onConfirm={() => a.received.mutate(undefined, { onSuccess: () => { setConfirmReceived(false); toast.ok('Cảm ơn bạn! Đơn đã hoàn tất.'); } })}>
        Sau khi xác nhận, đơn chuyển Hoàn tất và bạn có thể đánh giá sản phẩm. Nếu hàng có vấn đề, hãy chọn “Trả hàng” thay vì xác nhận.
      </ConfirmDialog>
      {retOpen && <ReturnModal order={o} open={retOpen} onClose={() => setRetOpen(false)} />}
      {revOpen && <ReviewModal order={o} open={revOpen} onClose={() => setRevOpen(false)} />}
    </div>
  );
}

/* =================================================================== phiếu bán hàng (in A5 / 80 mm) */
export function ReceiptPage({ mode }: { mode: 'me' | 'guest' }) {
  const { code = '' } = useParams();
  const auth = useMemo(() => (mode === 'guest' ? guestAuthFor(code) : undefined), [mode, code]);
  const q = useReceipt(code, auth);
  const [thermal, setThermal] = useState(false);
  useEffect(() => {
    const st = document.createElement('style');
    st.textContent = thermal ? '@page{size:80mm auto;margin:3mm}' : '';
    document.head.appendChild(st);
    document.documentElement.classList.toggle('print-80mm', thermal);
    return () => {
      st.remove();
      document.documentElement.classList.remove('print-80mm');
    };
  }, [thermal]);
  if (q.isLoading) return <Spinner />;
  if (q.error || !q.data) return <div className="pt-6"><ErrorBox error={q.error ?? new Error('Chưa có phiếu')} /></div>;
  const r = q.data;
  return (
    <div className="pt-6">
      <div className="no-print mb-4 flex flex-wrap items-center gap-2">
        <Button icon={<Printer className="size-4" aria-hidden />} onClick={() => { setThermal(false); setTimeout(() => window.print(), 50); }}>In / Lưu PDF (A5)</Button>
        <Button variant="outline" onClick={() => { setThermal(true); setTimeout(() => window.print(), 50); }}>In giấy nhiệt 80 mm</Button>
        <span className="text-sm text-ink-2">Đã in {r.printCount} lần</span>
      </div>
      <article className={cn('print-sheet mx-auto max-w-[560px] rounded-2xl bg-white p-6 text-sm shadow-lg ring-1 ring-rule', thermal && 'max-w-[320px] text-xs')}>
        <header className="text-center">
          <p className="font-heading text-2xl font-extrabold uppercase">{r.store.name}</p>
          <p>{r.store.address}</p>
          <p>Hotline {r.store.hotline} · Zalo</p>
          <h1 className="mt-3 text-lg font-bold">PHIẾU BÁN HÀNG</h1>
          <p className="font-bold text-red-700">DEMO — KHÔNG PHẢI HÓA ĐƠN GTGT</p>
          <p className="mt-1 tabular">Số: {r.receiptNo} · Đơn: {r.orderCode} · {dateTime(r.issuedAt)}</p>
          {r.status === 'VOIDED' && <p className="font-bold text-red-700">ĐÃ HỦY — {r.voidReason}</p>}
        </header>
        <p className="mt-3">Người nhận: <b>{r.receiverName}</b> · {r.phoneMasked}</p>
        <p>Địa chỉ: {r.address}</p>
        <table className="mt-3 w-full tabular">
          <thead className="border-y border-ink text-left">
            <tr><th className="py-1">Hàng</th><th className="py-1 text-right">SL</th><th className="py-1 text-right">Đơn giá</th><th className="py-1 text-right">T.Tiền</th></tr>
          </thead>
          <tbody>
            {r.lines.map((l, i) => (
              <tr key={i} className="border-b border-dotted border-ink/30 align-top">
                <td className="py-1">{l.name}<span className="block text-xs text-ink-2">{l.packLabel}{l.isFlashSale ? ' · giá phiên chợ' : ''}{l.replacedNote ? ` · ${l.replacedNote}` : ''}</span></td>
                <td className="py-1 text-right">{l.qty}</td>
                <td className="py-1 text-right">{l.unitPrice.toLocaleString('vi-VN')}</td>
                <td className="py-1 text-right">{l.lineTotal.toLocaleString('vi-VN')}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <dl className="mt-2 space-y-0.5 tabular">
          <div className="flex justify-between"><dt>Tạm tính</dt><dd>{money(r.subtotal)}</dd></div>
          <div className="flex justify-between"><dt>Phí giao</dt><dd>{money(r.shippingFee)}</dd></div>
          {r.vatAmount > 0 && <div className="flex justify-between"><dt>Thuế GTGT (đã gồm)</dt><dd>{money(r.vatAmount)}</dd></div>}
          <div className="flex justify-between border-t border-ink pt-1 text-base font-bold"><dt>TỔNG</dt><dd>{money(r.grandTotal)}</dd></div>
          <div className="flex justify-between"><dt>Thanh toán</dt><dd>{PAYMENT_METHOD_LABEL[r.paymentMethod]} — {r.paymentMethod === 'COD' && r.paymentStatus !== 'PAID' ? 'COD còn thu' : PAYMENT_STATUS_LABEL[r.paymentStatus]}</dd></div>
        </dl>
        <footer className="mt-4 flex items-center gap-3 border-t border-ink pt-3">
          <QrImage value={r.lookupUrl} size={84} label="QR tra cứu đơn" />
          <p className="text-xs">Quét QR để tra cứu đơn. Đổi trả hàng tươi trong 24 giờ, kèm ảnh. Cảm ơn quý khách!</p>
        </footer>
      </article>
    </div>
  );
}

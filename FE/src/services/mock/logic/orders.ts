/**
 * Đơn hàng, thanh toán, phiếu bán hàng, sổ quỹ (mục 5, 18.9–18.14, 20, 24).
 * Mỗi hàm tương ứng 1 service của BE; tất cả thay đổi trạng thái đều đi qua changeStatus().
 */
import { db, fail, nextId, nowIso, save, vnParts } from '../db';
import { issueForOrder, release, reserve } from './inventory';
import { findWard, flashFor, linePrice, runningSessions, shippingFee, slotBooked, slotList, vatOf, vatRate } from './pricing';
import { normalizePhone, isValidPhone } from '@/lib/phone';
import { ORDER_TRANSITIONS, type OrderStatus } from '@/models/order';
import type { TCashTx, TOrder, TOrderItem, TPayment, TUser } from '../types';

/* ------------------------------------------------------------- audit (BR11) */
export function audit(actor: TUser | null, action: string, objectType: string, objectId: string | number, before?: unknown, after?: unknown) {
  const s = db();
  s.audit.unshift({
    id: nextId('audit'),
    at: nowIso(),
    actor: actor?.email ?? 'system',
    role: actor?.role ?? 'admin',
    action,
    objectType,
    objectId: String(objectId),
    before,
    after,
    traceId: Math.random().toString(16).slice(2, 10),
  });
  if (s.audit.length > 1500) s.audit.length = 1500;
}

/* ------------------------------------------------------------- sổ quỹ (append-only, BR-FIN-02/03) */
export function postCash(tx: Omit<TCashTx, 'id' | 'createdAt' | 'reversalOf' | 'status' | 'note'> & { createdAt?: string; status?: TCashTx['status']; note?: string }) {
  const row: TCashTx = { reversalOf: null, status: 'POSTED', note: '', ...tx, id: nextId('cash'), createdAt: tx.createdAt ?? nowIso() };
  if (row.amount <= 0) return row;
  db().cash.push(row);
  return row;
}

export function accountBalance(acc: TCashTx['account']) {
  return db()
    .cash.filter((c) => c.account === acc && (c.status ?? 'POSTED') === 'POSTED')
    .reduce((a, c) => a + (c.direction === 'IN' ? c.amount : -c.amount), 0);
}

/* ------------------------------------------------------------- tính đơn (preview + create dùng chung) */
export interface DraftInput {
  items: { productId: number; qty: number }[];
  deliveryType?: 'SLOT' | 'PICKUP' | 'EXPRESS';
  phone?: string;
  wardCode?: string;
}

export function priceDraft(input: DraftInput, userId: number | null) {
  const s = db();
  const phone = input.phone ? normalizePhone(input.phone) : undefined;
  const warnings: string[] = [];
  const lines: (TOrderItem & { warning?: string | null; tone?: string; slug?: string })[] = [];
  for (const it of input.items) {
    const p = s.products.find((x) => x.id === it.productId);
    if (!p || p.status !== 'ACTIVE') {
      warnings.push('Có món đã ngừng bán và được bỏ khỏi đơn.');
      continue;
    }
    if (!Number.isInteger(it.qty) || it.qty < 1) fail(422, 'VALIDATION', 'Số lượng phải là số nguyên ≥ 1', { qty: 'Số lượng phải là số nguyên' });
    const lp = linePrice(p, it.qty, phone, userId);
    const lineTotal = lp.unitPrice * it.qty;
    const rate = vatRate(p);
    if (lp.note) warnings.push(`${p.name}: ${lp.note}`);
    lines.push({
      productId: p.id,
      name: p.name,
      packLabel: p.packLabel,
      sellUnit: p.sellUnit,
      qty: it.qty,
      regularPrice: p.price,
      unitPrice: lp.unitPrice,
      isFlashSale: lp.isFlashSale,
      flashSessionId: lp.sessionId,
      lineTotal,
      vatRate: rate,
      vatAmount: vatOf(lineTotal, rate),
      cogsAmount: 0,
      warning: lp.note,
      tone: p.tone,
      slug: p.slug,
    });
  }
  const subtotal = lines.reduce((a, l) => a + l.lineTotal, 0);
  const type = input.deliveryType ?? 'SLOT';
  const fee = lines.length ? shippingFee(type, subtotal) : 0;
  const vat = lines.reduce((a, l) => a + l.vatAmount, 0);
  return {
    lines,
    subtotal,
    shippingFee: fee,
    vatAmount: vat,
    total: subtotal + fee,
    freeShipRemaining: Math.max(0, s.delivery.freeThreshold - subtotal),
    warnings,
  };
}

/* ------------------------------------------------------------- tạo đơn (UC-06) */
export interface CreateInput extends DraftInput {
  receiverName: string;
  phone: string;
  provinceCode: string;
  wardCode: string;
  street: string;
  deliveryType: 'SLOT' | 'PICKUP' | 'EXPRESS';
  slotId?: string;
  pickupTime?: string;
  outOfStockOption: 'REPLACE' | 'CALL' | 'REMOVE';
  note?: string;
  paymentMethod: 'COD' | 'MOCKPAY' | 'VIETQR';
  saveAddress?: boolean;
}

export function createOrder(input: CreateInput, user: TUser | null, idemKey: string | undefined, channel: 'WEB' | 'GUEST' | 'PHONE', actor?: TUser) {
  const s = db();
  if (!idemKey) fail(400, 'IDEMPOTENCY_KEY_REQUIRED', 'Thiếu Idempotency-Key');
  // E2: request lặp cùng key → trả lại đơn đã tạo (TC-ORD-01)
  const prev = s.idempotency[idemKey!];
  if (prev) return { order: s.orders.find((o) => o.id === prev.orderId)!, replay: true };

  const fe: Record<string, string> = {};
  const phone = normalizePhone(input.phone ?? '');
  if (!isValidPhone(phone)) fe.phone = 'Số điện thoại chưa đúng định dạng';
  if (!input.receiverName || input.receiverName.trim().length < 2) fe.receiverName = 'Nhập tên người nhận';
  if (input.deliveryType !== 'PICKUP' && (!input.street || input.street.trim().length < 4)) fe.street = 'Nhập số nhà, tên đường';
  if (!input.items?.length) fe.items = 'Giỏ hàng trống';
  if (Object.keys(fe).length) fail(422, 'VALIDATION', 'Thông tin đặt hàng chưa hợp lệ', fe);

  const area = findWard(input.wardCode);
  if (input.deliveryType !== 'PICKUP') {
    if (!area || !area.ward.served) fail(422, 'OUT_OF_SERVICE_AREA', 'Địa chỉ ngoài vùng phục vụ (A3)', { wardCode: 'Phường/xã này chưa được giao' });
    if (input.deliveryType === 'EXPRESS' && (!area!.ward.express || !s.delivery.expressEnabled))
      fail(422, 'EXPRESS_UNAVAILABLE', 'Khu vực này chưa có giao nhanh 2 giờ');
  }
  // Chống đơn ảo (18.9, 23.5)
  if (s.blockedPhones.some((b) => b.phone === phone)) fail(403, 'PHONE_BLOCKED', 'Số điện thoại này tạm thời không đặt được đơn online. Vui lòng gọi hotline 0900 000 000.');
  if (input.paymentMethod === 'COD') {
    const pending = s.orders.filter((o) => o.phone === phone && o.paymentMethod === 'COD' && o.status === 'PENDING_CONFIRMATION').length;
    if (pending >= 3) fail(409, 'TOO_MANY_PENDING_COD', 'Số điện thoại này đang có 3 đơn COD chờ xác nhận. Vui lòng chờ cửa hàng gọi xác nhận hoặc liên hệ hotline.');
  }
  if (user?.status === 'blocked') fail(403, 'ACCOUNT_BLOCKED', 'Tài khoản đang bị khóa');

  // Khung giờ (A4, TC-CO-02, TC-CO-03)
  let slotCode: string | null = null;
  let deliveryDate = vnParts().date;
  if (input.deliveryType === 'SLOT') {
    const { slots } = slotList();
    const sl = slots.find((x) => x.id === input.slotId);
    if (!sl) fail(409, 'SLOT_UNAVAILABLE', 'Khung giờ này không còn nhận đơn, vui lòng chọn khung khác.');
    if (slotBooked(sl!.date, sl!.code) >= sl!.capacity) fail(409, 'SLOT_FULL', 'Khung giờ vừa đầy, vui lòng chọn khung kế tiếp.');
    slotCode = sl!.code;
    deliveryDate = sl!.date;
  }

  const priced = priceDraft(input, user?.id ?? null);
  if (!priced.lines.length) fail(409, 'EMPTY_CART', 'Không còn món nào có thể đặt');

  // Trừ suất flash sale có điều kiện (BR-FS-03): kiểm tra lại ngay trước khi ghi
  for (const l of priced.lines.filter((x) => x.isFlashSale)) {
    const fs = flashFor(l.productId);
    if (!fs || fs.item.sold + l.qty > fs.item.quota) fail(409, 'FLASH_SOLD_OUT', `Suất giá phiên chợ của ${l.name} vừa hết. Giá đã về giá thường, vui lòng xác nhận lại.`);
  }

  const id = nextId('orders');
  const now = nowIso();
  const payOnline = input.paymentMethod !== 'COD';
  const holdMs = payOnline ? 15 * 60_000 : 24 * 3_600_000;
  // Giữ hàng (BR-INV-04) — lỗi ở đây ném 409 và chưa có gì được ghi (E1, E3)
  reserve(id, priced.lines.map((l) => ({ productId: l.productId, qty: l.qty })), new Date(Date.now() + holdMs).toISOString());
  for (const l of priced.lines.filter((x) => x.isFlashSale)) flashFor(l.productId)!.item.sold += l.qty;

  const status: OrderStatus = payOnline ? 'PENDING_PAYMENT' : 'PENDING_CONFIRMATION';
  const order: TOrder = {
    id,
    code: `DH${String(id).padStart(4, '0')}`,
    customerId: user?.role === 'customer' ? user.id : null,
    channel,
    status,
    paymentMethod: input.paymentMethod,
    paymentStatus: payOnline ? 'PENDING' : 'UNPAID',
    paymentRef: null,
    receiverName: input.receiverName.trim(),
    phone,
    provinceCode: input.provinceCode,
    wardCode: input.wardCode,
    wardName: area?.ward.name ?? '',
    street: input.street?.trim() ?? '',
    deliveryType: input.deliveryType,
    slotCode,
    deliveryDate,
    pickupTime: input.pickupTime ?? null,
    outOfStockOption: input.outOfStockOption,
    note: (input.note ?? '').slice(0, 200),
    items: priced.lines.map(({ warning: _w, tone: _t, slug: _s, ...rest }) => rest),
    subtotal: priced.subtotal,
    shippingFee: priced.shippingFee,
    vatAmount: priced.vatAmount,
    total: priced.total,
    createdAt: now,
    deliveredAt: null,
    cancelReason: null,
    timeline: [{ status, at: now, by: actor?.email ?? (user ? 'khách' : 'khách vãng lai') }],
    guestToken: Math.random().toString(36).slice(2, 14),
    addCount: 0,
  };
  s.orders.push(order);
  s.idempotency[idemKey!] = { orderId: id, at: now };
  if (payOnline) order.paymentRef = createPayment(order).paymentRef;
  if (user && input.saveAddress && input.deliveryType !== 'PICKUP') {
    const exists = s.addresses.some((a) => a.userId === user.id && a.street === order.street && a.wardCode === order.wardCode);
    if (!exists)
      s.addresses.push({ id: nextId('addresses'), userId: user.id, receiverName: order.receiverName, phone, provinceCode: order.provinceCode, wardCode: order.wardCode, street: order.street, isDefault: !s.addresses.some((a) => a.userId === user.id) });
  }
  if (actor) audit(actor, 'order.create_phone', 'order', order.code, undefined, { total: order.total });
  return { order, replay: false };
}

/* ------------------------------------------------------------- thanh toán MockPay (chương 24) */
export function createPayment(o: TOrder): TPayment {
  const s = db();
  for (const p of s.payments) if (p.orderId === o.id && p.status === 'PENDING') p.status = 'CANCELLED';
  const d = vnParts().date.replace(/-/g, '');
  const pay: TPayment = {
    paymentRef: `MP-${d}-${String(nextId('payments')).padStart(6, '0')}`,
    orderId: o.id,
    amount: o.total,
    status: 'PENDING',
    createdAt: nowIso(),
    expiresAt: new Date(Date.now() + 15 * 60_000).toISOString(),
    webhookLog: [],
  };
  s.payments.push(pay);
  o.paymentRef = pay.paymentRef;
  return pay;
}

const enc = new TextEncoder();
const MOCKPAY_SECRET = 'mockpay-demo-secret-chi-dung-cho-mock-fe';
async function hmacHex(body: string) {
  const key = await crypto.subtle.importKey('raw', enc.encode(MOCKPAY_SECRET), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign('HMAC', key, enc.encode(body));
  return [...new Uint8Array(sig)].map((b) => b.toString(16).padStart(2, '0')).join('');
}
function safeEqual(a: string, b: string) {
  if (a.length !== b.length) return false;
  let r = 0;
  for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return r === 0;
}

/**
 * Xử lý webhook (24.2): HMAC trên raw body → timestamp ±5 phút + nonce → idempotent theo paymentRef
 * → so khớp orderCode/amount → cập nhật payment + đơn + sổ quỹ trong "một transaction".
 */
export async function handleWebhook(raw: string, signature: string): Promise<{ status: number; result: string }> {
  const s = db();
  const expected = await hmacHex(raw);
  if (!safeEqual(expected, signature)) return { status: 401, result: 'Sai chữ ký — bỏ qua, không đổi dữ liệu (TC-PAY-01)' };
  const body = JSON.parse(raw) as { paymentRef: string; orderCode: string; amount: number; status: string; timestamp: string; nonce: string };
  if (Math.abs(Date.now() - Date.parse(body.timestamp)) > 5 * 60_000) return { status: 401, result: 'Timestamp lệch quá 5 phút (TC-PAY-05)' };
  if (s.usedNonces.includes(body.nonce)) return { status: 401, result: 'Nonce đã dùng — chặn replay' };
  s.usedNonces.push(body.nonce);
  const pay = s.payments.find((p) => p.paymentRef === body.paymentRef);
  if (!pay) return { status: 404, result: 'Không tìm thấy paymentRef' };
  if (!['PENDING'].includes(pay.status)) return { status: 200, result: `Đã ở trạng thái cuối ${pay.status} — idempotent, không xử lý lại (TC-PAY-02)` };
  const o = s.orders.find((x) => x.id === pay.orderId)!;
  if (body.orderCode !== o.code || body.amount !== pay.amount) {
    pay.status = 'NEEDS_REVIEW';
    o.paymentStatus = 'NEEDS_REVIEW';
    audit(null, 'payment.mismatch', 'payment', pay.paymentRef, { amount: pay.amount }, { amount: body.amount });
    return { status: 200, result: 'Lệch số tiền/mã đơn → NEEDS_REVIEW, không xác nhận thanh toán (TC-PAY-03)' };
  }
  if (body.status === 'SUCCEEDED') {
    if (o.status === 'CANCELLED') {
      pay.status = 'NEEDS_REVIEW';
      o.paymentStatus = 'NEEDS_REVIEW';
      return { status: 200, result: 'Webhook đến sau khi đơn đã hết hạn → NEEDS_REVIEW (TC-PAY-04)' };
    }
    pay.status = 'PAID';
    o.paymentStatus = 'PAID';
    postCash({ account: 'EWALLET_MOCK', direction: 'IN', category: 'THU_BAN_HANG', amount: o.subtotal, refType: 'order', refId: o.id, createdBy: 'mockpay', note: pay.paymentRef });
    postCash({ account: 'EWALLET_MOCK', direction: 'IN', category: 'THU_PHI_GIAO', amount: o.shippingFee, refType: 'order', refId: o.id, createdBy: 'mockpay', note: pay.paymentRef });
    postCash({ account: 'EWALLET_MOCK', direction: 'OUT', category: 'CHI_PHI_CONG_TT', amount: Math.round(o.total * 0.011), refType: 'order', refId: o.id, createdBy: 'mockpay', note: 'Phí cổng 1,1% (mô phỏng)' });
    pushStatus(o, 'CONFIRMED', 'Thanh toán MockPay thành công', 'mockpay');
    for (const r of s.reservations) if (r.orderId === o.id && r.status === 'ACTIVE') r.expiresAt = new Date(Date.now() + 24 * 3_600_000).toISOString();
    return { status: 200, result: 'Thanh toán thành công → đơn CONFIRMED, ghi sổ quỹ EWALLET_MOCK' };
  }
  pay.status = body.status === 'FAILED' ? 'FAILED' : 'CANCELLED';
  o.paymentStatus = pay.status;
  return { status: 200, result: `Thanh toán ${pay.status} — đơn vẫn giữ hàng tới khi hết 15 phút, khách có thể thử lại` };
}

export async function simulateMockPay(ref: string, scenario: string) {
  const s = db();
  const pay = s.payments.find((p) => p.paymentRef === ref) ?? fail(404, 'NOT_FOUND', 'Không tìm thấy phiên thanh toán');
  const o = s.orders.find((x) => x.id === pay.orderId)!;
  const send = async (status: string, opts: { amount?: number; badSig?: boolean; ts?: string; label: string }) => {
    const raw = JSON.stringify({
      paymentRef: pay.paymentRef,
      orderCode: o.code,
      amount: opts.amount ?? pay.amount,
      currency: 'VND',
      status,
      timestamp: opts.ts ?? new Date().toISOString(),
      nonce: Math.random().toString(16).slice(2) + Date.now().toString(16),
    });
    const sig = opts.badSig ? 'deadbeef'.repeat(8) : await hmacHex(raw);
    const r = await handleWebhook(raw, sig);
    pay.webhookLog.push({ at: nowIso(), scenario: opts.label, httpStatus: r.status, result: r.result });
  };
  switch (scenario) {
    case 'SUCCESS':
      await send('SUCCEEDED', { label: 'Thành công' });
      break;
    case 'FAIL':
      await send('FAILED', { label: 'Thất bại' });
      break;
    case 'CANCEL':
      await send('CANCELLED', { label: 'Khách hủy' });
      break;
    case 'DUPLICATE':
      await send('SUCCEEDED', { label: 'Webhook lần 1' });
      await send('SUCCEEDED', { label: 'Webhook lần 2 (lặp)' });
      break;
    case 'WRONG_AMOUNT':
      await send('SUCCEEDED', { amount: pay.amount + 1000, label: 'Sai số tiền' });
      break;
    case 'BAD_SIGNATURE':
      await send('SUCCEEDED', { badSig: true, label: 'Chữ ký giả' });
      break;
    case 'LATE':
      pay.webhookLog.push({ at: nowIso(), scenario: 'Webhook trễ', httpStatus: 0, result: 'Sẽ gửi sau 8 giây — đóng trang thử xem đơn vẫn PAID (TC-PAY-06)' });
      setTimeout(() => {
        void send('SUCCEEDED', { label: 'Webhook trễ (đến sau 8 giây)' }).then(() => save(true));
      }, 8000);
      break;
    case 'REPLAY_OLD':
      await send('SUCCEEDED', { ts: new Date(Date.now() - 10 * 60_000).toISOString(), label: 'Replay webhook cũ' });
      break;
    default:
      fail(422, 'VALIDATION', 'Kịch bản không hợp lệ');
  }
  return pay;
}

/* ------------------------------------------------------------- state machine */
function pushStatus(o: TOrder, to: OrderStatus, note?: string, by?: string) {
  o.status = to;
  (o.timeline ??= []).push({ status: to, at: nowIso(), note: note ?? null, by: by ?? null });
}

export function issueReceipt(o: TOrder, by: string) {
  const s = db();
  const d = vnParts().date.replace(/-/g, '');
  s.receiptCounters[d] = (s.receiptCounters[d] ?? 0) + 1; // đếm theo ngày trong cùng transaction → không nhảy số (TC-RC-01)
  const version = s.receipts.filter((r) => r.orderId === o.id).length + 1;
  const r = {
    id: nextId('receipts'),
    receiptNo: `PBH-${d}-${String(s.receiptCounters[d]).padStart(4, '0')}`,
    orderId: o.id,
    version,
    issuedAt: nowIso(),
    issuedBy: by,
    status: 'ISSUED' as const,
    snapshot: {
      lines: structuredClone(o.items),
      subtotal: o.subtotal,
      shippingFee: o.shippingFee,
      vatAmount: o.vatAmount,
      grandTotal: o.total,
      paymentMethod: o.paymentMethod,
      paymentStatus: o.paymentStatus,
    },
    printCount: 0,
    lastPrintedAt: null,
    voidReason: null,
    printLogs: [],
  };
  s.receipts.push(r);
  return r;
}

export function voidReceipt(orderId: number, reason: string, by: string) {
  for (const r of db().receipts)
    if (r.orderId === orderId && r.status === 'ISSUED') {
      r.status = 'VOIDED';
      r.voidReason = `${reason} — ${by}`;
    }
}

function refundIfPaid(o: TOrder, by: string, reason: string) {
  if (o.paymentStatus !== 'PAID') return;
  const acc = o.paymentMethod === 'MOCKPAY' ? 'EWALLET_MOCK' : 'BANK';
  postCash({ account: acc, direction: 'OUT', category: 'CHI_HOAN_TIEN', amount: o.total, refType: 'order', refId: o.id, createdBy: by, note: reason });
  o.paymentStatus = 'REFUNDED';
  const pay = db().payments.find((p) => p.paymentRef === o.paymentRef);
  if (pay) pay.status = 'REFUNDED';
}

/** Trả suất flash sale nếu phiên còn chạy (BR-FS-03) */
function returnFlashQuota(o: TOrder) {
  for (const it of o.items.filter((i) => i.isFlashSale && i.flashSessionId)) {
    const f = runningSessions().find((x) => x.id === it.flashSessionId);
    const fi = f?.items.find((x) => x.productId === it.productId);
    if (fi) fi.sold = Math.max(0, fi.sold - it.qty);
  }
}

export function changeStatus(o: TOrder, to: OrderStatus, actor: { email: string; role: string } | null, reason?: string) {
  const from = o.status;
  if (!ORDER_TRANSITIONS[from].includes(to)) fail(409, 'INVALID_TRANSITION', `Không thể chuyển từ ${from} sang ${to}`);
  if (to === 'READY_FOR_PICKUP' && o.deliveryType !== 'PICKUP') fail(409, 'INVALID_TRANSITION', 'Chỉ đơn nhận tại cửa hàng mới chuyển READY_FOR_PICKUP');
  if (to === 'SHIPPING' && o.deliveryType === 'PICKUP') fail(409, 'INVALID_TRANSITION', 'Đơn nhận tại cửa hàng không giao vận chuyển');
  if (to === 'CONFIRMED' && o.status === 'PENDING_PAYMENT' && o.paymentStatus !== 'PAID')
    fail(409, 'PAYMENT_REQUIRED', 'Đơn thanh toán online chỉ xác nhận khi đã nhận tiền (webhook hoặc xác nhận chuyển khoản)');
  const by = actor?.email ?? 'system';
  if (to === 'PREPARING') {
    const cogs = issueForOrder(o.id, o.items.map((i) => ({ productId: i.productId, qty: i.qty })), by);
    o.items.forEach((i) => (i.cogsAmount = cogs[i.productId] ?? 0));
    pushStatus(o, to, reason, by);
    issueReceipt(o, by);
    return o;
  }
  if (to === 'CANCELLED') {
    if (!o.stockReleased) {
      release(o.id); // nhả đúng một lần (TC-INV-04)
      returnFlashQuota(o);
      o.stockReleased = true;
    }
    o.cancelReason = reason ?? 'Hủy đơn';
    if (from === 'PREPARING' || from === 'READY_FOR_PICKUP') {
      // hàng đã xuất → nhập lại
      for (const i of o.items) {
        db().movements.push({ id: nextId('movements'), productId: i.productId, batchId: null, type: 'TRA_HANG_NHAP_LAI', qty: i.qty, unitCost: Math.round(i.cogsAmount / i.qty) || null, refType: 'order', refId: o.id, createdAt: nowIso(), createdBy: by, note: 'Hủy đơn đã xuất kho' });
      }
      voidReceipt(o.id, 'Hủy đơn', by);
    }
    refundIfPaid(o, by, 'Hoàn tiền do hủy đơn');
    if (o.paymentStatus === 'PENDING') o.paymentStatus = 'CANCELLED';
    pushStatus(o, to, o.cancelReason, by);
    return o;
  }
  if (to === 'DELIVERED' || (to === 'COMPLETED' && from === 'READY_FOR_PICKUP')) {
    o.deliveredAt = nowIso();
    if (o.paymentMethod === 'COD' && o.paymentStatus !== 'PAID') {
      const acc = o.deliveryType === 'PICKUP' ? 'CASH' : 'COD_CLEARING';
      postCash({ account: acc, direction: 'IN', category: 'THU_BAN_HANG', amount: o.subtotal, refType: 'order', refId: o.id, createdBy: by });
      postCash({ account: acc, direction: 'IN', category: 'THU_PHI_GIAO', amount: o.shippingFee, refType: 'order', refId: o.id, createdBy: by });
      o.paymentStatus = 'PAID';
    }
  }
  if (to === 'RETURN_APPROVED') refundIfPaid(o, by, 'Hoàn tiền trả hàng');
  pushStatus(o, to, reason, by);
  return o;
}

/* ------------------------------------------------------------- job định kỳ (mô phỏng cron của BE) */
export function runJobs() {
  const s = db();
  const now = Date.now();
  for (const o of s.orders) {
    // MockPay/VietQR quá 15 phút → nhả hàng, CANCELLED (BR-INV-03, TC-INV-03)
    if (o.status === 'PENDING_PAYMENT') {
      const pay = s.payments.find((p) => p.paymentRef === o.paymentRef);
      const exp = pay ? Date.parse(pay.expiresAt) : Date.parse(o.createdAt) + 15 * 60_000;
      if (now > exp && o.paymentStatus !== 'PAID') {
        if (pay && pay.status === 'PENDING') pay.status = 'EXPIRED';
        o.paymentStatus = 'EXPIRED';
        changeStatus(o, 'CANCELLED', null, 'Hết hạn thanh toán');
      }
    }
    // DELIVERED quá 72 giờ, không có yêu cầu trả hàng → COMPLETED (TC-ST-01)
    if (o.status === 'DELIVERED' && o.deliveredAt && now - Date.parse(o.deliveredAt) > 72 * 3_600_000) {
      pushStatus(o, 'COMPLETED', 'Tự hoàn tất sau 3 ngày', 'system');
    }
  }
}

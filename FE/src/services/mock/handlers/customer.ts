/** Mock API của khách: tài khoản, giỏ server, đặt hàng, theo dõi/hủy/trả hàng, đánh giá, thanh toán */
import { db, fail, nextId, nowIso } from '../db';
import { paginate, rateLimit, requireUser, route, type Ctx } from '../router';
import { audit, changeStatus, createOrder, createPayment, simulateMockPay } from '../logic/orders';
import { toOrder, toOrderSummary, toProduct, toReceipt } from '../logic/present';
import { cartView } from './public';
import { balance } from '../logic/inventory';
import { maskPhone, normalizePhone, isValidPhone } from '@/lib/phone';
import { buildVietQr } from '@/lib/vietqr';
import type { TOrder } from '../types';

/* ------------------------------------------------------------ hồ sơ */
route('GET', '/api/v1/me', (c) => {
  const u = requireUser(c);
  return { id: u.id, username: u.username ?? null, email: u.email || null, fullName: u.fullName, avatarUrl: null, role: u.role, status: u.status, phone: u.phone ?? null, createdAt: u.createdAt ?? nowIso(), analyticsConsent: Boolean(u.analyticsConsent), hasPassword: Boolean(u.passwordHash) };
});

route('PATCH', '/api/v1/me', (c) => {
  const u = requireUser(c);
  const fe: Record<string, string> = {};
  if (!c.body.fullName || String(c.body.fullName).trim().length < 2) fe.fullName = 'Nhập họ tên';
  const phone = normalizePhone(String(c.body.phone ?? ''));
  if (phone && !isValidPhone(phone)) fe.phone = 'Số điện thoại chưa đúng';
  if (Object.keys(fe).length) fail(422, 'VALIDATION', 'Thông tin chưa hợp lệ', fe);
  // KHÔNG cho sửa role/status qua API này (TC-AUTH-S04)
  u.fullName = String(c.body.fullName).trim();
  u.phone = phone || undefined;
  u.analyticsConsent = Boolean(c.body.analyticsConsent);
  return { id: u.id, email: u.email, fullName: u.fullName, role: u.role, status: u.status, phone: u.phone ?? null, createdAt: u.createdAt ?? nowIso(), analyticsConsent: u.analyticsConsent };
});

/* ------------------------------------------------------------ sổ địa chỉ (ownership) */
function addrOut(a: (ReturnType<typeof db>)['addresses'][number], full = false) {
  const prov = db().delivery.areas.find((p) => p.code === a.provinceCode);
  const ward = prov?.wards.find((w) => w.code === a.wardCode);
  return { id: a.id, receiverName: a.receiverName, phone: full ? a.phone : maskPhone(a.phone), provinceCode: a.provinceCode, provinceName: prov?.name ?? '', wardCode: a.wardCode, wardName: ward?.name ?? '', street: a.street, isDefault: a.isDefault };
}
function validateAddress(b: Record<string, unknown>) {
  const fe: Record<string, string> = {};
  if (!b.receiverName || String(b.receiverName).trim().length < 2) fe.receiverName = 'Nhập tên người nhận';
  if (!isValidPhone(normalizePhone(String(b.phone ?? '')))) fe.phone = 'Số điện thoại chưa đúng (TC-ADDR-02)';
  if (!b.wardCode) fe.wardCode = 'Chọn phường/xã';
  if (!b.street || String(b.street).trim().length < 4) fe.street = 'Nhập số nhà, tên đường';
  if (Object.keys(fe).length) fail(422, 'VALIDATION', 'Địa chỉ chưa hợp lệ', fe);
}
route('GET', '/api/v1/me/addresses', (c) => {
  const u = requireUser(c);
  return db().addresses.filter((a) => a.userId === u.id).map((a) => addrOut(a, true));
});
route('POST', '/api/v1/me/addresses', (c) => {
  const u = requireUser(c);
  validateAddress(c.body);
  const s = db();
  if (c.body.isDefault) s.addresses.forEach((a) => a.userId === u.id && (a.isDefault = false));
  const a = { id: nextId('addresses'), userId: u.id, receiverName: String(c.body.receiverName).trim(), phone: normalizePhone(c.body.phone), provinceCode: c.body.provinceCode, wardCode: c.body.wardCode, street: String(c.body.street).trim(), isDefault: Boolean(c.body.isDefault) || !s.addresses.some((x) => x.userId === u.id) };
  s.addresses.push(a);
  return addrOut(a, true);
});
function ownAddress(c: Ctx) {
  const u = requireUser(c);
  const a = db().addresses.find((x) => x.id === Number(c.params.id));
  if (!a || a.userId !== u.id) fail(404, 'NOT_FOUND', 'Không tìm thấy địa chỉ'); // không lộ địa chỉ người khác (IDOR)
  return { u, a: a! };
}
route('PATCH', '/api/v1/me/addresses/:id', (c) => {
  const { u, a } = ownAddress(c);
  validateAddress(c.body);
  if (c.body.isDefault) db().addresses.forEach((x) => x.userId === u.id && (x.isDefault = false));
  Object.assign(a, { receiverName: String(c.body.receiverName).trim(), phone: normalizePhone(c.body.phone), provinceCode: c.body.provinceCode, wardCode: c.body.wardCode, street: String(c.body.street).trim(), isDefault: Boolean(c.body.isDefault) });
  return addrOut(a, true);
});
route('DELETE', '/api/v1/me/addresses/:id', (c) => {
  const { a } = ownAddress(c);
  const s = db();
  s.addresses = s.addresses.filter((x) => x.id !== a.id);
  return undefined;
});
route('GET', '/api/v1/me/checkout-prefill', (c) => {
  const u = requireUser(c);
  const s = db();
  const def = s.addresses.find((a) => a.userId === u.id && a.isDefault) ?? s.addresses.find((a) => a.userId === u.id);
  if (def) return { receiverName: def.receiverName, phone: def.phone, provinceCode: def.provinceCode, wardCode: def.wardCode, street: def.street };
  const last = [...s.orders].reverse().find((o) => o.customerId === u.id);
  return last ? { receiverName: last.receiverName, phone: last.phone, provinceCode: last.provinceCode, wardCode: last.wardCode, street: last.street } : null;
});

/* ------------------------------------------------------------ yêu thích */
route('GET', '/api/v1/me/wishlist', (c) => {
  const u = requireUser(c);
  const ids = db().wishlists[u.id] ?? [];
  return ids.map((id) => db().products.find((p) => p.id === id)).filter(Boolean).map((p) => toProduct(p!));
});
route('POST', '/api/v1/me/wishlist/:pid', (c) => {
  const u = requireUser(c);
  const s = db();
  const list = (s.wishlists[u.id] ??= []);
  if (!list.includes(Number(c.params.pid))) list.push(Number(c.params.pid));
  return undefined;
});
route('DELETE', '/api/v1/me/wishlist/:pid', (c) => {
  const u = requireUser(c);
  const s = db();
  s.wishlists[u.id] = (s.wishlists[u.id] ?? []).filter((x) => x !== Number(c.params.pid));
  return undefined;
});

/* ------------------------------------------------------------ giỏ server (khách đã đăng nhập) */
function myCart(c: Ctx) {
  const u = requireUser(c);
  return { u, cart: (db().carts[u.id] ??= []) };
}
route('GET', '/api/v1/cart/items', (c) => {
  const { u, cart } = myCart(c);
  return cartView(cart, u);
});
route('POST', '/api/v1/cart/items', (c) => {
  const { u, cart } = myCart(c);
  const pid = Number(c.body.productId);
  const qty = Number(c.body.qty ?? 1);
  if (!Number.isInteger(qty) || qty < 1) fail(422, 'VALIDATION', 'Số lượng phải là số nguyên', { qty: 'Số lượng phải là số nguyên' });
  const p = db().products.find((x) => x.id === pid);
  if (!p || p.status !== 'ACTIVE') fail(409, 'NOT_SELLABLE', 'Sản phẩm không còn bán (BR02)');
  const line = cart.find((l) => l.productId === pid);
  if (line) line.qty += qty;
  else cart.push({ productId: pid, qty });
  return cartView(cart, u);
});
route('PATCH', '/api/v1/cart/items/:pid', (c) => {
  const { u, cart } = myCart(c);
  const qty = Number(c.body.qty);
  if (!Number.isInteger(qty) || qty < 0) fail(422, 'VALIDATION', 'Số lượng phải là số nguyên', { qty: 'Số lượng phải là số nguyên' });
  const i = cart.findIndex((l) => l.productId === Number(c.params.pid));
  if (i >= 0) {
    if (qty === 0) cart.splice(i, 1);
    else cart[i].qty = qty;
  }
  return cartView(cart, u);
});
route('DELETE', '/api/v1/cart/items/:pid', (c) => {
  const { u, cart } = myCart(c);
  const i = cart.findIndex((l) => l.productId === Number(c.params.pid));
  if (i >= 0) cart.splice(i, 1);
  return cartView(cart, u);
});
route('DELETE', '/api/v1/cart/items', (c) => {
  const { u } = myCart(c);
  db().carts[u.id] = [];
  return cartView([], u);
});
/** Gộp giỏ trình duyệt vào giỏ tài khoản khi đăng nhập (18.4 bước 5) */
route('POST', '/api/v1/cart/merge', (c) => {
  const { u, cart } = myCart(c);
  for (const it of c.body.items ?? []) {
    const line = cart.find((l) => l.productId === it.productId);
    if (line) line.qty = Math.max(line.qty, it.qty);
    else cart.push({ productId: it.productId, qty: it.qty });
  }
  return cartView(cart, u);
});

/* ------------------------------------------------------------ đặt hàng */
route('POST', '/api/v1/orders', (c) => {
  const u = c.user && c.user.role === 'customer' ? requireUser(c) : null;
  const { order } = createOrder(c.body, u, c.headers['Idempotency-Key'], u ? 'WEB' : 'GUEST');
  if (u) db().carts[u.id] = [];
  const s = db();
  const vietQr =
    order.paymentMethod === 'VIETQR'
      ? (() => {
          const bank = s.settings.bank as { bin: string; accountNo: string; accountName: string };
          return { bankBin: bank.bin, accountNo: bank.accountNo, accountName: bank.accountName, amount: order.total, content: order.code, qrPayload: buildVietQr(bank.bin, bank.accountNo, order.total, order.code) };
        })()
      : null;
  return { order: toOrder(order), paymentRef: order.paymentMethod === 'MOCKPAY' ? order.paymentRef : null, vietQr, guestToken: order.guestToken };
});

route('GET', '/api/v1/me/orders', (c) => {
  const u = requireUser(c);
  let list = db().orders.filter((o) => o.customerId === u.id);
  if (c.query.status) list = list.filter((o) => o.status === c.query.status);
  const pg = paginate([...list].reverse(), Number(c.query.page ?? 1), Number(c.query.pageSize ?? 10));
  return { ...pg, items: pg.items.map(toOrderSummary) };
});

/** Chỉ chủ đơn xem được — đổi mã đơn trên URL → 404, không lộ dữ liệu (TC-SEC-01) */
function ownOrder(c: Ctx): TOrder {
  const s = db();
  const o = s.orders.find((x) => x.code === String(c.params.code).toUpperCase());
  if (!o) fail(404, 'NOT_FOUND', 'Không tìm thấy đơn hàng');
  if (c.user && c.user.role === 'customer' && o!.customerId === c.user.id) return o!;
  const phone = c.body?.phone ?? c.query.phone;
  const token = c.body?.token ?? c.query.token;
  if (token && token === o!.guestToken) return o!;
  if (phone && normalizePhone(String(phone)) === o!.phone) return o!;
  return fail(404, 'NOT_FOUND', 'Không tìm thấy đơn hàng');
}

route('GET', '/api/v1/me/orders/:code', (c) => {
  requireUser(c);
  return toOrder(ownOrder(c));
});
route('GET', '/api/v1/orders/:code', (c) => toOrder(ownOrder(c), { mask: true }));

/** Tra cứu không cần đăng nhập — 10 lần/giờ mỗi IP (18.10) */
route('POST', '/api/v1/orders/lookup', (c) => {
  rateLimit('lookup', 10, 3_600_000);
  const code = String(c.body.code ?? '').trim().toUpperCase();
  const phone = normalizePhone(String(c.body.phone ?? ''));
  const o = db().orders.find((x) => x.code === code && x.phone === phone);
  if (!o) fail(404, 'NOT_FOUND', 'Không tìm thấy đơn với mã và số điện thoại này');
  return { ...toOrder(o!, { mask: true }), guestToken: o!.guestToken };
});

route('POST', '/api/v1/orders/:code/cancel', (c) => {
  const o = ownOrder(c);
  if (!['PENDING_CONFIRMATION', 'PENDING_PAYMENT', 'CONFIRMED'].includes(o.status))
    fail(409, 'CANNOT_CANCEL', 'Đơn đã chuyển sang khâu chuẩn bị/giao, không thể tự hủy. Vui lòng gọi hotline.');
  changeStatus(o, 'CANCELLED', { email: c.user?.email ?? 'khách', role: 'customer' }, String(c.body.reason || 'Khách hủy'));
  return toOrder(o, { mask: !c.user });
});

route('POST', '/api/v1/orders/:code/received', (c) => {
  const o = ownOrder(c);
  if (o.status !== 'DELIVERED') fail(409, 'INVALID_TRANSITION', 'Chỉ xác nhận khi đơn ở trạng thái Đã giao');
  changeStatus(o, 'COMPLETED', { email: c.user?.email ?? 'khách', role: 'customer' }, 'Khách bấm "Đã nhận hàng"');
  return toOrder(o, { mask: !c.user });
});

route('POST', '/api/v1/orders/:code/returns', (c) => {
  const o = ownOrder(c);
  const s = db();
  if (!['DELIVERED', 'COMPLETED'].includes(o.status) || !o.deliveredAt || Date.now() - Date.parse(o.deliveredAt) > 24 * 3_600_000)
    fail(409, 'RETURN_WINDOW_CLOSED', 'Chỉ nhận yêu cầu trả hàng trong 24 giờ sau khi giao (BR09)');
  if (s.returns.some((r) => r.orderId === o.id)) fail(409, 'DUPLICATE', 'Đơn này đã có yêu cầu trả hàng');
  if (!Array.isArray(c.body.photos) || !c.body.photos.length) fail(422, 'VALIDATION', 'Bắt buộc kèm ảnh', { photos: 'Bắt buộc ít nhất 1 ảnh' });
  const r = { id: nextId('returns'), orderId: o.id, reason: c.body.reason, description: String(c.body.description ?? ''), resolution: c.body.resolution, photos: c.body.photos.slice(0, 3), status: 'REQUESTED' as const, createdAt: nowIso(), decidedAt: null, decisionNote: null };
  s.returns.push(r);
  if (o.status === 'DELIVERED' || o.status === 'COMPLETED') changeStatus(o, 'RETURN_REQUESTED', { email: c.user?.email ?? 'khách', role: 'customer' }, 'Khách yêu cầu trả hàng');
  return { ...r, orderCode: o.code };
});

route('GET', '/api/v1/me/returns', (c) => {
  const u = requireUser(c);
  const s = db();
  return s.returns
    .filter((r) => s.orders.find((o) => o.id === r.orderId)?.customerId === u.id)
    .map((r) => ({ ...r, orderCode: s.orders.find((o) => o.id === r.orderId)!.code }));
});

route('POST', '/api/v1/orders/:code/reviews', (c) => {
  const u = requireUser(c);
  const o = ownOrder(c);
  const s = db();
  if (o.status !== 'COMPLETED') fail(409, 'NOT_ALLOWED', 'Chỉ đơn Hoàn tất mới được đánh giá (BR10)');
  const pid = Number(c.body.productId);
  if (!o.items.some((i) => i.productId === pid)) fail(422, 'VALIDATION', 'Sản phẩm không thuộc đơn này');
  if (s.reviews.some((r) => r.orderId === o.id && r.productId === pid)) fail(409, 'DUPLICATE', 'Bạn đã đánh giá sản phẩm này');
  const rating = Number(c.body.rating);
  if (!(rating >= 1 && rating <= 5)) fail(422, 'VALIDATION', 'Chọn từ 1 đến 5 sao', { rating: 'Chọn số sao' });
  // Nội dung lưu nguyên văn; FE hiển thị dạng text (không innerHTML) để chống XSS (TC-SEC-02)
  s.reviews.push({ id: nextId('reviews'), orderId: o.id, productId: pid, customerId: u.id, rating, content: String(c.body.content ?? '').slice(0, 500), status: 'PENDING', reply: null, createdAt: nowIso() });
  return { ok: true };
});

/** Thêm món vào đơn chưa đóng gói, tối đa 2 lần, không tính thêm phí giao (Should, 18.10) */
route('POST', '/api/v1/orders/:code/add-items', (c) => {
  const o = ownOrder(c);
  if (!['PENDING_CONFIRMATION', 'CONFIRMED'].includes(o.status)) fail(409, 'INVALID_STATE', 'Đơn đã đóng gói, không thể thêm món (TC-ST-02)');
  if ((o.addCount ?? 0) >= 2) fail(409, 'LIMIT', 'Mỗi đơn chỉ được thêm món tối đa 2 lần');
  if (o.paymentStatus === 'PAID') fail(409, 'PAID_ORDER', 'Đơn đã thanh toán trước: phần thêm cần thanh toán riêng (bản demo chưa hỗ trợ)');
  const s = db();
  const add = (c.body.items ?? []) as { productId: number; qty: number }[];
  for (const it of add) {
    const p = s.products.find((x) => x.id === it.productId);
    if (!p || p.status !== 'ACTIVE') continue;
    if (balance(p.id).available < it.qty) fail(409, 'OUT_OF_STOCK', `${p.name} không đủ hàng`);
    s.reservations.push({ orderId: o.id, productId: p.id, qty: it.qty, expiresAt: new Date(Date.now() + 86_400_000).toISOString(), status: 'ACTIVE' });
    const ex = o.items.find((i) => i.productId === p.id && !i.isFlashSale);
    if (ex) {
      ex.qty += it.qty;
      ex.lineTotal = ex.unitPrice * ex.qty;
    } else o.items.push({ productId: p.id, name: p.name, packLabel: p.packLabel, sellUnit: p.sellUnit, qty: it.qty, regularPrice: p.price, unitPrice: p.price, isFlashSale: false, lineTotal: p.price * it.qty, vatRate: 0, vatAmount: 0, cogsAmount: 0 });
  }
  o.subtotal = o.items.reduce((a, i) => a + i.lineTotal, 0);
  o.total = o.subtotal + o.shippingFee;
  o.addCount = (o.addCount ?? 0) + 1;
  (o.timeline ??= []).push({ status: o.status, at: nowIso(), note: 'Khách thêm món vào đơn', by: c.user?.email ?? 'khách' });
  return toOrder(o, { mask: !c.user });
});

/** Mua lại: thêm món còn bán vào giỏ theo giá hiện tại (18.12) */
route('POST', '/api/v1/orders/:code/reorder', (c) => {
  const u = requireUser(c);
  const o = ownOrder(c);
  const s = db();
  const cart = (s.carts[u.id] ??= []);
  const skipped: string[] = [];
  let added = 0;
  for (const i of o.items) {
    const p = s.products.find((x) => x.id === i.productId);
    if (!p || p.status !== 'ACTIVE') {
      skipped.push(i.name);
      continue;
    }
    const line = cart.find((l) => l.productId === p.id);
    if (line) line.qty += i.qty;
    else cart.push({ productId: p.id, qty: i.qty });
    added++;
  }
  return { added, skipped };
});

route('GET', '/api/v1/orders/:code/receipt', (c) => {
  const o = ownOrder(c);
  const s = db();
  const r = s.receipts.filter((x) => x.orderId === o.id && x.status === 'ISSUED').at(-1);
  if (!r) fail(404, 'NO_RECEIPT', 'Phiếu bán hàng được phát hành khi đơn chuyển sang Đang chuẩn bị hàng');
  r!.printCount += 1;
  r!.lastPrintedAt = nowIso();
  r!.printLogs.push({ at: nowIso(), by: 'khách', channel: 'KHACH' });
  return toReceipt(r!);
});

/* ------------------------------------------------------------ thanh toán */
route('POST', '/api/v1/payments', (c) => {
  const s = db();
  const o = s.orders.find((x) => x.code === String(c.body.orderCode).toUpperCase()) ?? fail(404, 'NOT_FOUND', 'Không tìm thấy đơn');
  if (o.status !== 'PENDING_PAYMENT') fail(409, 'INVALID_STATE', 'Đơn không ở trạng thái chờ thanh toán');
  const pay = createPayment(o);
  o.paymentStatus = 'PENDING';
  return { order: toOrder(o), paymentRef: pay.paymentRef, vietQr: null, guestToken: o.guestToken };
});
route('GET', '/api/v1/mockpay/:ref', (c) => {
  const s = db();
  const p = s.payments.find((x) => x.paymentRef === c.params.ref) ?? fail(404, 'NOT_FOUND', 'Không tìm thấy phiên thanh toán');
  const o = s.orders.find((x) => x.id === p.orderId)!;
  return { paymentRef: p.paymentRef, orderCode: o.code, amount: p.amount, currency: 'VND', status: p.status, expiresAt: p.expiresAt, webhookLog: p.webhookLog };
});
route('POST', '/api/v1/mockpay/:ref/simulate', async (c) => {
  const p = await simulateMockPay(c.params.ref, String(c.body.scenario));
  const o = db().orders.find((x) => x.id === p.orderId)!;
  return { paymentRef: p.paymentRef, orderCode: o.code, amount: p.amount, currency: 'VND', status: p.status, expiresAt: p.expiresAt, webhookLog: p.webhookLog };
});

/* ------------------------------------------------------------ dữ liệu cá nhân (Luật 91/2025) */
route('POST', '/api/v1/me/data-export', (c) => {
  const u = requireUser(c);
  const s = db();
  audit(u, 'privacy.export', 'user', u.id);
  return {
    exportedAt: nowIso(),
    profile: { email: u.email, fullName: u.fullName, phone: u.phone ?? null, createdAt: u.createdAt },
    addresses: s.addresses.filter((a) => a.userId === u.id).map((a) => addrOut(a, true)),
    orders: s.orders.filter((o) => o.customerId === u.id).map((o) => ({ code: o.code, createdAt: o.createdAt, status: o.status, total: o.total, items: o.items.map((i) => ({ name: i.name, qty: i.qty, unitPrice: i.unitPrice })) })),
    reviews: s.reviews.filter((r) => r.customerId === u.id).map((r) => ({ productId: r.productId, rating: r.rating, content: r.content })),
  };
});
route('POST', '/api/v1/me/deletion-request', (c) => {
  const u = requireUser(c);
  const s = db();
  const due = new Date(Date.now() + 72 * 3_600_000).toISOString();
  s.dataRequests.push({ id: nextId('dataReq'), customerId: u.id, kind: 'DELETE', status: 'OPEN', createdAt: nowIso(), dueAt: due });
  audit(u, 'privacy.deletion_request', 'user', u.id, undefined, { reason: c.body.reason });
  return { dueAt: due };
});


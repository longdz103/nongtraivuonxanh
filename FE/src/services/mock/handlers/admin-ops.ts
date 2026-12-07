/** Mock API back-office — vận hành: dashboard, đơn, trả hàng, phiếu, giao hàng, sản phẩm, kho */
import { db, fail, nextId, nowIso, vnParts, addDays } from '../db';
import { paginate, requireRole, route, type Ctx } from '../router';
import { addMovement, avgDailySales, balance, batchRemaining, daysLeft, ledger, liveBatches, stockStatus } from '../logic/inventory';
import { deliveryLabel, slotBooked, runningSessions } from '../logic/pricing';
import { accountBalance, audit, changeStatus, createOrder, issueReceipt, postCash, voidReceipt } from '../logic/orders';
import { toOrder, toReceipt } from '../logic/present';
import { maskPhone } from '@/lib/phone';
import { toCsv } from '@/lib/csv';
import type { DashboardAlert } from '@/models/admin';
import type { TOrder, TProduct } from '../types';

const ALL = ['admin', 'sales', 'warehouse'] as const;
const inRange = (iso: string | null | undefined, from?: string, to?: string) => {
  if (!iso) return false;
  const d = vnParts(Date.parse(iso)).date;
  return (!from || d >= from) && (!to || d <= to);
};
const productName = (id: number) => db().products.find((p) => p.id === id)?.name ?? `#${id}`;
const recognized = (o: TOrder) => ['DELIVERED', 'COMPLETED', 'RETURN_REQUESTED', 'RETURN_REJECTED'].includes(o.status) && o.deliveredAt;

/* ------------------------------------------------------------ dashboard (18.15 nhóm 1) */
route('GET', '/api/v1/admin/dashboard', (c) => {
  requireRole(c, [...ALL]);
  const s = db();
  const days = Number(c.query.days ?? 14);
  const to = vnParts().date;
  const from = addDays(to, -(days - 1));
  const rec = s.orders.filter((o) => recognized(o) && inRange(o.deliveredAt, from, to));
  const created = s.orders.filter((o) => inRange(o.createdAt, from, to));
  const revenue = rec.reduce((a, o) => a + o.subtotal, 0);
  const cogs = rec.reduce((a, o) => a + o.items.reduce((x, i) => x + i.cogsAmount, 0), 0);
  const shrink = s.movements.filter((m) => m.type === 'HUY_HONG' || m.type === 'KIEM_KE_GIAM').filter((m) => inRange(m.createdAt, from, to)).reduce((a, m) => a - m.qty * (balance(m.productId).avgCost || 0), 0);
  const byDay = [];
  for (let i = 0; i < days; i++) {
    const d = addDays(from, i);
    const os = rec.filter((o) => vnParts(Date.parse(o.deliveredAt!)).date === d);
    const rv = os.reduce((a, o) => a + o.subtotal, 0);
    const cg = os.reduce((a, o) => a + o.items.reduce((x, it) => x + it.cogsAmount, 0), 0);
    byDay.push({ date: d, revenue: rv, grossProfit: rv - cg, orders: os.length });
  }
  const alerts: DashboardAlert[] = [];
  const low = s.products.filter((p) => p.status === 'ACTIVE' && balance(p.id).available <= p.reorderPoint);
  if (low.length) alerts.push({ kind: 'LOW_STOCK', level: 'warn', title: `${low.length} sản phẩm sắp hết hàng`, detail: low.slice(0, 4).map((p) => p.name).join(', '), link: '/admin/kho?filter=low' });
  const near = s.batches.filter((b) => batchRemaining(b.id) > 0 && daysLeft(b.expiryDate) <= 2 && daysLeft(b.expiryDate) >= 0);
  if (near.length) alerts.push({ kind: 'NEAR_EXPIRY', level: 'danger', title: `${near.length} lô còn ≤ 2 ngày hạn`, detail: 'Gợi ý đưa vào phiên chợ tối muộn', link: '/admin/flash-sale' });
  const today = vnParts().date;
  for (const sl of s.delivery.slots) {
    const b = slotBooked(today, sl.code);
    if (b >= sl.capacity * 0.8) alerts.push({ kind: 'SLOT_FULL', level: 'info', title: `Khung ${sl.label} hôm nay gần đầy`, detail: `${b}/${sl.capacity} đơn`, link: '/admin/giao-hang' });
  }
  const codOld = s.cash.filter((t) => t.account === 'COD_CLEARING' && t.direction === 'IN' && Date.now() - Date.parse(t.createdAt) > 7 * 86_400_000);
  const settled = new Set(s.codSettlements.flatMap((x) => x.lines.map((l) => l.orderId)));
  const unsettled = codOld.filter((t) => !settled.has(t.refId)).reduce((a, t) => a + t.amount, 0);
  if (unsettled > 0) alerts.push({ kind: 'COD_UNSETTLED', level: 'warn', title: 'COD chưa đối soát quá 7 ngày', detail: `${unsettled.toLocaleString('vi-VN')} đ`, link: '/admin/tien/doi-soat-cod' });
  const pendingApprovals = s.goodsReceipts.filter((g) => g.status === 'PENDING_APPROVAL').length + s.disposals.filter((d) => d.status === 'PENDING_APPROVAL').length + s.stocktakes.filter((t) => t.status === 'PENDING_APPROVAL').length + s.cash.filter((t) => t.status === 'PENDING_APPROVAL').length;
  if (pendingApprovals) alerts.push({ kind: 'PENDING_APPROVAL', level: 'warn', title: `${pendingApprovals} chứng từ chờ duyệt`, detail: 'Phiếu nhập, phiếu hủy, kiểm kê, phiếu chi', link: '/admin/kho/phieu-nhap' });
  const fakes = s.orders.filter((o) => o.isFake && inRange(o.createdAt, from, to)).length;
  if (fakes) alerts.push({ kind: 'FAKE_COD', level: 'warn', title: `${fakes} đơn COD ảo trong kỳ`, detail: 'Xem danh sách SĐT bị chặn', link: '/admin/khach-hang/chan-sdt' });
  const ai = s.aiLogs.filter((l) => l.entryPoint === 'ask');
  if (ai.length >= 5 && ai.filter((l) => l.fallback).length / ai.length > 0.2) alerts.push({ kind: 'AI_FALLBACK', level: 'info', title: 'AI quay về quy tắc > 20%', detail: 'Bản demo chưa nối Gemini nên tỉ lệ này luôn cao', link: '/admin/cong-thuc/ai' });
  const year = to.slice(0, 4);
  const cumulative = s.orders.filter((o) => recognized(o) && o.deliveredAt!.startsWith(year)).reduce((a, o) => a + o.subtotal, 0);
  const ratio = cumulative / s.tax.threshold;
  if (ratio >= s.tax.warnAt) alerts.push({ kind: 'TAX_THRESHOLD', level: 'danger', title: 'Doanh thu lũy kế đạt 80% ngưỡng 500 triệu', detail: 'Xem báo cáo thuế', link: '/admin/bao-cao/thue' });
  const run = runningSessions()[0];
  const debt = s.goodsReceipts.reduce((a, g) => a + (g.status === 'RECEIVED' ? g.totalAmount - g.paidAmount : 0), 0);
  return {
    range: { from, to },
    revenue,
    orders: rec.length,
    aov: rec.length ? Math.round(revenue / rec.length) : 0,
    cancelRate: created.length ? created.filter((o) => o.status === 'CANCELLED').length / created.length : 0,
    grossMargin: revenue ? (revenue - cogs) / revenue : 0,
    shrinkageRate: cogs ? shrink / cogs : 0,
    revenueByDay: byDay,
    alerts,
    runningFlashSale: run ? { id: run.id, name: run.name, endsAt: run.endAt, items: run.items.map((i) => ({ name: productName(i.productId), sold: i.sold, quota: i.quota })) } : null,
    taxThreshold: { cumulative, threshold: s.tax.threshold, ratio },
    supplierDebt: debt,
  };
});

/* ------------------------------------------------------------ đơn hàng (18.15 nhóm 3) */
function filterOrders(q: Ctx['query']) {
  const s = db();
  let list = [...s.orders].reverse();
  if (q.q) {
    const t = String(q.q).toUpperCase();
    list = list.filter((o) => o.code.includes(t) || o.receiverName.toUpperCase().includes(t) || o.phone.endsWith(String(q.q)));
  }
  if (q.status) list = list.filter((o) => o.status === q.status);
  if (q.channel) list = list.filter((o) => o.channel === q.channel);
  if (q.deliveryType) list = list.filter((o) => o.deliveryType === q.deliveryType);
  if (q.paymentMethod) list = list.filter((o) => o.paymentMethod === q.paymentMethod);
  if (q.from || q.to) list = list.filter((o) => inRange(o.createdAt, q.from as string, q.to as string));
  return list;
}
const orderRow = (o: TOrder) => {
  const s = db();
  return {
    id: o.id,
    code: o.code,
    createdAt: o.createdAt,
    receiverName: o.receiverName,
    phoneMasked: maskPhone(o.phone),
    status: o.status,
    channel: o.channel,
    deliveryType: o.deliveryType,
    deliveryLabel: deliveryLabel(o),
    paymentMethod: o.paymentMethod,
    paymentStatus: o.paymentStatus,
    total: o.total,
    itemCount: o.items.reduce((a, i) => a + i.qty, 0),
    isFirstOrderOfPhone: s.orders.filter((x) => x.phone === o.phone).every((x) => x.id >= o.id),
  };
};
route('GET', '/api/v1/admin/orders', (c) => {
  requireRole(c, [...ALL]);
  const pg = paginate(filterOrders(c.query), Number(c.query.page ?? 1), Number(c.query.pageSize ?? 20));
  return { ...pg, items: pg.items.map(orderRow) };
});
route('GET', '/api/v1/admin/orders/export', (c) => {
  const u = requireRole(c, ['admin']);
  const rows = filterOrders(c.query).map((o) => ({ ...orderRow(o), createdAt: o.createdAt }));
  audit(u, 'export.orders_csv', 'export', 'orders', undefined, { rows: rows.length, filter: c.query }); // TC-AD-03
  return { filename: `don-hang-${vnParts().date}.csv`, csv: toCsv(rows as unknown as Record<string, unknown>[]) };
});
function findOrder(code: string) {
  return db().orders.find((o) => o.code === code.toUpperCase()) ?? fail(404, 'NOT_FOUND', 'Không tìm thấy đơn');
}
route('GET', '/api/v1/admin/orders/:code', (c) => {
  requireRole(c, [...ALL]);
  const o = findOrder(c.params.code);
  return { ...toOrder(o), customerId: o.customerId };
});
route('POST', '/api/v1/admin/orders/:code/status', (c) => {
  const u = requireRole(c, [...ALL]);
  const o = findOrder(c.params.code);
  const to = c.body.to;
  // Nhân viên kho chỉ thao tác khâu chuẩn bị/giao; bán hàng không đổi trạng thái hoàn tiền (ma trận 3.1)
  if (u.role === 'warehouse' && !['PREPARING', 'READY_FOR_PICKUP', 'SHIPPING'].includes(to)) fail(403, 'FORBIDDEN', 'Nhân viên kho chỉ chuyển Đang chuẩn bị / Chờ nhận / Đang giao');
  if (['CANCELLED', 'RETURN_APPROVED', 'RETURN_REJECTED'].includes(to) && !c.body.reason) fail(422, 'VALIDATION', 'Nhập lý do', { reason: 'Bắt buộc lý do' });
  const before = o.status;
  changeStatus(o, to, u, c.body.reason);
  audit(u, 'order.status', 'order', o.code, { status: before }, { status: to, reason: c.body.reason });
  return toOrder(o);
});
route('POST', '/api/v1/admin/orders/:code/reveal-phone', (c) => {
  const u = requireRole(c, ['admin', 'sales']);
  const o = findOrder(c.params.code);
  audit(u, 'pii.reveal_phone', 'order', o.code); // TC-AD-02
  return { phone: o.phone };
});
route('POST', '/api/v1/admin/orders/:code/mark-fake', (c) => {
  const u = requireRole(c, ['admin', 'sales']);
  const o = findOrder(c.params.code);
  const s = db();
  o.isFake = true;
  if (!s.blockedPhones.some((b) => b.phone === o.phone)) s.blockedPhones.push({ phone: o.phone, reason: c.body.reason || 'Đơn ảo', createdAt: nowIso(), createdBy: u.email });
  if (['PENDING_CONFIRMATION', 'CONFIRMED'].includes(o.status)) changeStatus(o, 'CANCELLED', u, 'Đơn ảo');
  audit(u, 'order.mark_fake', 'order', o.code, undefined, { reason: c.body.reason });
  return toOrder(o);
});
route('POST', '/api/v1/admin/orders/:code/replace-item', (c) => {
  const u = requireRole(c, ['admin', 'sales', 'warehouse']);
  const o = findOrder(c.params.code);
  if (!['CONFIRMED', 'PENDING_CONFIRMATION'].includes(o.status)) fail(409, 'INVALID_STATE', 'Chỉ thay món trước khi đóng gói');
  const s = db();
  const it = o.items.find((i) => i.productId === Number(c.body.productId)) ?? fail(404, 'NOT_FOUND', 'Không có món này trong đơn');
  const before = { ...it };
  if (c.body.replacementId == null) {
    o.items = o.items.filter((i) => i !== it);
    s.reservations.forEach((r) => r.orderId === o.id && r.productId === it.productId && r.status === 'ACTIVE' && (r.status = 'RELEASED'));
  } else {
    const p = s.products.find((x) => x.id === Number(c.body.replacementId)) ?? fail(404, 'NOT_FOUND', 'Không có sản phẩm thay thế');
    if (p.price > it.unitPrice * 1.1) fail(422, 'PRICE_RULE', 'Sản phẩm thay thế phải có giá ≤ giá cũ + 10%');
    if (balance(p.id).available < it.qty) fail(409, 'OUT_OF_STOCK', 'Sản phẩm thay thế không đủ hàng');
    s.reservations.forEach((r) => r.orderId === o.id && r.productId === it.productId && r.status === 'ACTIVE' && (r.status = 'RELEASED'));
    s.reservations.push({ orderId: o.id, productId: p.id, qty: it.qty, expiresAt: new Date(Date.now() + 86_400_000).toISOString(), status: 'ACTIVE' });
    const unit = Math.min(p.price, it.unitPrice);
    Object.assign(it, { productId: p.id, name: p.name, packLabel: p.packLabel, sellUnit: p.sellUnit, unitPrice: unit, regularPrice: p.price, lineTotal: unit * it.qty, isFlashSale: false, replacedBy: `Thay cho ${before.name}` });
  }
  o.subtotal = o.items.reduce((a, i) => a + i.lineTotal, 0);
  o.total = o.subtotal + o.shippingFee;
  (o.timeline ??= []).push({ status: o.status, at: nowIso(), note: c.body.replacementId == null ? `Bỏ món ${before.name}` : `Thay ${before.name}`, by: u.email });
  audit(u, 'order.replace_item', 'order', o.code, before, it);
  return toOrder(o);
});
route('POST', '/api/v1/admin/orders', (c) => {
  const u = requireRole(c, ['admin', 'sales']);
  const { order } = createOrder({ ...c.body }, null, c.headers['Idempotency-Key'], 'PHONE', u);
  return toOrder(order);
});

/* ------------------------------------------------------------ trả hàng */
route('GET', '/api/v1/admin/returns', (c) => {
  requireRole(c, ['admin', 'sales']);
  const s = db();
  return s.returns
    .filter((r) => !c.query.status || r.status === c.query.status)
    .map((r) => {
      const o = s.orders.find((x) => x.id === r.orderId)!;
      return { ...r, orderCode: o.code, orderTotal: o.total, customerName: o.receiverName };
    })
    .reverse();
});
route('POST', '/api/v1/admin/returns/:id/:decision', (c) => {
  const u = requireRole(c, ['admin']);
  const s = db();
  const r = s.returns.find((x) => x.id === Number(c.params.id)) ?? fail(404, 'NOT_FOUND', 'Không tìm thấy yêu cầu');
  if (r.status !== 'REQUESTED') fail(409, 'ALREADY_DECIDED', 'Yêu cầu đã được xử lý');
  const o = s.orders.find((x) => x.id === r.orderId)!;
  const approve = c.params.decision === 'approve';
  r.status = approve ? 'APPROVED' : 'REJECTED';
  r.decidedAt = nowIso();
  r.decisionNote = String(c.body.note ?? '');
  changeStatus(o, approve ? 'RETURN_APPROVED' : 'RETURN_REJECTED', u, r.decisionNote || (approve ? 'Duyệt trả hàng' : 'Từ chối trả hàng'));
  if (approve) {
    // Hàng tươi trả về: hủy, ghi hao hụt; phiếu cũ hủy, phát hành lại (TC-RC-03)
    voidReceipt(o.id, 'Trả hàng', u.email);
    issueReceipt(o, u.email);
  }
  audit(u, `return.${c.params.decision}`, 'return', r.id, undefined, { note: r.decisionNote });
  return { ...r, orderCode: o.code, orderTotal: o.total, customerName: o.receiverName };
});

/* ------------------------------------------------------------ phiếu bán hàng (18.14) */
const receiptRow = (r: ReturnType<typeof db>['receipts'][number]) => ({
  id: r.id,
  receiptNo: r.receiptNo,
  orderCode: db().orders.find((o) => o.id === r.orderId)?.code ?? '',
  version: r.version,
  status: r.status,
  issuedAt: r.issuedAt,
  issuedBy: r.issuedBy,
  grandTotal: r.snapshot.grandTotal,
  printCount: r.printCount,
  lastPrintedAt: r.lastPrintedAt,
  voidReason: r.voidReason,
});
route('GET', '/api/v1/admin/receipts', (c) => {
  requireRole(c, [...ALL]);
  return db()
    .receipts.filter((r) => (!c.query.status || r.status === c.query.status) && (!c.query.minPrints || r.printCount >= Number(c.query.minPrints)) && (!c.query.from || inRange(r.issuedAt, c.query.from as string, c.query.to as string)))
    .map(receiptRow)
    .reverse();
});
route('GET', '/api/v1/admin/orders/:code/receipt', (c) => {
  requireRole(c, [...ALL]);
  const o = findOrder(c.params.code);
  const r = db().receipts.filter((x) => x.orderId === o.id && x.status === 'ISSUED').at(-1) ?? fail(404, 'NO_RECEIPT', 'Đơn chưa có phiếu (phát hành khi chuyển Đang chuẩn bị hàng)');
  return toReceipt(r);
});
route('POST', '/api/v1/admin/receipts/:id/print', (c) => {
  const u = requireRole(c, [...ALL]);
  const r = db().receipts.find((x) => x.id === Number(c.params.id)) ?? fail(404, 'NOT_FOUND', 'Không tìm thấy phiếu');
  if (r.status !== 'ISSUED') fail(409, 'VOIDED', 'Phiếu đã hủy, không in được');
  r.printCount += 1;
  r.lastPrintedAt = nowIso();
  r.printLogs.push({ at: nowIso(), by: u.email, channel: c.body.channel ?? 'KHO' });
  return receiptRow(r);
});
route('POST', '/api/v1/admin/receipts/:id/void', (c) => {
  const u = requireRole(c, ['admin']);
  const r = db().receipts.find((x) => x.id === Number(c.params.id)) ?? fail(404, 'NOT_FOUND', 'Không tìm thấy phiếu');
  if (!c.body.reason) fail(422, 'VALIDATION', 'Nhập lý do hủy', { reason: 'Bắt buộc' });
  if (r.status !== 'ISSUED') fail(409, 'VOIDED', 'Phiếu đã hủy');
  const o = db().orders.find((x) => x.id === r.orderId)!;
  voidReceipt(o.id, c.body.reason, u.email);
  const n = issueReceipt(o, u.email);
  audit(u, 'receipt.void_reissue', 'receipt', r.receiptNo, { receiptNo: r.receiptNo }, { receiptNo: n.receiptNo, reason: c.body.reason });
  return receiptRow(n);
});
/** Không có API sửa tổng tiền phiếu (TC-RC-04) */
route('PATCH', '/api/v1/admin/receipts/:id', () => fail(405, 'METHOD_NOT_ALLOWED', 'Phiếu bán hàng không sửa được; hãy hủy và phát hành lại'));

/* ------------------------------------------------------------ giao hàng (nhóm 4) */
route('GET', '/api/v1/admin/delivery/config', (c) => {
  requireRole(c, ['admin']);
  return db().delivery;
});
route('PUT', '/api/v1/admin/delivery/config', (c) => {
  const u = requireRole(c, ['admin']);
  const s = db();
  const before = structuredClone(s.delivery);
  s.delivery = { ...s.delivery, ...c.body };
  audit(u, 'delivery.config', 'settings', 'delivery', before, s.delivery);
  return s.delivery;
});
route('GET', '/api/v1/admin/delivery/slots', (c) => {
  requireRole(c, [...ALL]);
  const s = db();
  const days = c.query.date ? [String(c.query.date)] : [vnParts().date, addDays(vnParts().date, 1)];
  return days.flatMap((d) => s.delivery.slots.map((sl) => ({ date: d, code: sl.code, label: sl.label, capacity: sl.capacity, booked: slotBooked(d, sl.code) })));
});

/* ------------------------------------------------------------ sản phẩm & danh mục (nhóm 2) */
const adminProductRow = (p: TProduct) => {
  const s = db();
  const b = balance(p.id);
  return {
    id: p.id,
    sku: p.sku,
    name: p.name,
    slug: p.slug,
    categoryName: s.categories.find((x) => x.id === p.categoryId)?.name ?? '',
    supplierName: s.suppliers.find((x) => x.id === p.supplierId)?.name ?? '',
    packLabel: p.packLabel,
    price: p.price,
    avgCost: b.avgCost,
    available: b.available,
    stockStatus: stockStatus(b.available),
    status: p.status,
    tone: p.tone,
    imageUrl: p.imageUrls?.[0] ?? null,
  };
};
route('GET', '/api/v1/admin/products', (c) => {
  requireRole(c, ['admin', 'warehouse', 'sales']);
  let list = db().products;
  if (c.query.q) {
    const t = String(c.query.q).toLowerCase();
    list = list.filter((p) => p.name.toLowerCase().includes(t) || p.sku.toLowerCase().includes(t));
  }
  if (c.query.categoryId) list = list.filter((p) => p.categoryId === Number(c.query.categoryId));
  if (c.query.status) list = list.filter((p) => p.status === c.query.status);
  const pg = paginate(list, Number(c.query.page ?? 1), Number(c.query.pageSize ?? 25));
  return { ...pg, items: pg.items.map(adminProductRow) };
});
route('GET', '/api/v1/admin/products/:id', (c) => {
  requireRole(c, ['admin']);
  const p = db().products.find((x) => x.id === Number(c.params.id)) ?? fail(404, 'NOT_FOUND', 'Không tìm thấy sản phẩm');
  return { ...p, certifications: p.certifications.join(', '), importer: p.importer ?? '' };
});
function productFromBody(b: Record<string, unknown>, existing?: TProduct): TProduct {
  const s = db();
  const fe: Record<string, string> = {};
  if (!b.name || String(b.name).trim().length < 2) fe.name = 'Nhập tên';
  if (!b.sku) fe.sku = 'Nhập SKU';
  if (s.products.some((p) => p.sku === b.sku && p.id !== existing?.id)) fe.sku = 'SKU đã tồn tại (FR-09)';
  if (!Number.isInteger(Number(b.price)) || Number(b.price) <= 0) fe.price = 'Giá là số nguyên > 0';
  // Đủ trường bắt buộc mới được "Đang bán" (22.3)
  if (b.status === 'ACTIVE') {
    for (const k of ['origin', 'shelfLifeText', 'storage'] as const) if (!b[k]) fe[k] = 'Bắt buộc trước khi mở bán (mục 22.3)';
    const sup = s.suppliers.find((x) => x.id === Number(b.supplierId));
    if (sup?.isImporter && !b.importer) fe.importer = 'Hàng nhập khẩu phải ghi nhà nhập khẩu';
  }
  if (Object.keys(fe).length) fail(422, 'VALIDATION', 'Thông tin sản phẩm chưa hợp lệ', fe);
  const unit = String(b.packUnit);
  const size = Number(b.packSize);
  const base = unit === 'kg' ? { baseUnit: 'g', basePerPack: size * 1000 } : unit === 'l' ? { baseUnit: 'ml', basePerPack: size * 1000 } : { baseUnit: unit, basePerPack: size };
  const slugBase = String(b.name).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  return {
    ...(existing ?? ({} as TProduct)),
    id: existing?.id ?? nextId('products'),
    key: existing?.key ?? slugBase,
    barcode: existing?.barcode ?? '',
    slug: existing?.slug ?? (s.products.some((p) => p.slug === slugBase) ? `${slugBase}-${Date.now() % 1000}` : slugBase),
    sku: String(b.sku),
    name: String(b.name).trim(),
    shortDescription: String(b.shortDescription ?? ''),
    categoryId: Number(b.categoryId),
    supplierId: Number(b.supplierId),
    packSize: size,
    packUnit: unit,
    sellUnit: String(b.sellUnit),
    packLabel: `${b.sellUnit} ${size} ${unit}`,
    ...base,
    price: Number(b.price),
    tone: String(b.tone ?? '#4fae34'),
    origin: String(b.origin ?? ''),
    importer: b.importer ? String(b.importer) : null,
    shelfLifeText: String(b.shelfLifeText ?? ''),
    storage: String(b.storage ?? ''),
    certifications: String(b.certifications ?? '').split(',').map((x) => x.trim()).filter(Boolean),
    taxCategory: String(b.taxCategory ?? 'NONG_SAN_TUOI'),
    attributes: existing?.attributes ?? {},
    reorderPoint: Number(b.reorderPoint ?? 6),
    status: b.status as TProduct['status'],
    createdAt: existing?.createdAt ?? nowIso(),
  };
}
route('POST', '/api/v1/admin/products', (c) => {
  const u = requireRole(c, ['admin']);
  const p = productFromBody(c.body);
  db().products.push(p);
  audit(u, 'product.create', 'product', p.id, undefined, { name: p.name, price: p.price });
  return adminProductRow(p);
});
route('PATCH', '/api/v1/admin/products/:id', (c) => {
  const u = requireRole(c, ['admin']);
  const s = db();
  const i = s.products.findIndex((x) => x.id === Number(c.params.id));
  if (i < 0) fail(404, 'NOT_FOUND', 'Không tìm thấy sản phẩm');
  const before = s.products[i];
  const p = productFromBody(c.body, before);
  s.products[i] = p;
  // Giá trước/sau vào audit; đơn cũ giữ giá snapshot (TC-AD-04)
  audit(u, 'product.update', 'product', p.id, { price: before.price, status: before.status, name: before.name }, { price: p.price, status: p.status, name: p.name });
  return adminProductRow(p);
});
route('DELETE', '/api/v1/admin/products/:id', () => fail(409, 'HAS_HISTORY', 'Không xóa sản phẩm đã có đơn hoặc sổ kho; hãy chuyển "Ngừng bán" (BR-INV-11)'));

route('GET', '/api/v1/admin/categories', (c) => {
  requireRole(c, [...ALL]);
  const s = db();
  const all = [...s.categories].sort((a, b) => a.sortOrder - b.sortOrder);
  return all.filter((x) => x.parentId === null).map((x) => ({ ...x, children: all.filter((y) => y.parentId === x.id) }));
});
route('POST', '/api/v1/admin/categories', (c) => {
  const u = requireRole(c, ['admin']);
  const s = db();
  if (!c.body.name) fail(422, 'VALIDATION', 'Nhập tên quầy', { name: 'Bắt buộc' });
  const slug = String(c.body.slug || c.body.name).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  if (s.categories.some((x) => x.slug === slug)) fail(422, 'VALIDATION', 'Slug đã tồn tại', { slug: 'Trùng' });
  const cat = { id: nextId('categories'), slug, name: String(c.body.name), parentId: c.body.parentId ?? null, note: String(c.body.note ?? ''), trackExpiry: c.body.trackExpiry ?? true, minDaysLeft: Number(c.body.minDaysLeft ?? 1), taxCategory: String(c.body.taxCategory ?? 'NONG_SAN_TUOI'), sortOrder: s.categories.length + 1, status: 'ACTIVE' as const };
  s.categories.push(cat);
  audit(u, 'category.create', 'category', cat.id, undefined, cat);
  return cat;
});
route('PATCH', '/api/v1/admin/categories/:id', (c) => {
  const u = requireRole(c, ['admin']);
  const cat = db().categories.find((x) => x.id === Number(c.params.id)) ?? fail(404, 'NOT_FOUND', 'Không tìm thấy quầy');
  const before = { ...cat };
  Object.assign(cat, { name: c.body.name ?? cat.name, note: c.body.note ?? cat.note, status: c.body.status ?? cat.status, trackExpiry: c.body.trackExpiry ?? cat.trackExpiry, minDaysLeft: c.body.minDaysLeft ?? cat.minDaysLeft, sortOrder: c.body.sortOrder ?? cat.sortOrder });
  audit(u, 'category.update', 'category', cat.id, before, cat);
  return cat;
});
route('GET', '/api/v1/admin/suppliers', (c) => {
  requireRole(c, [...ALL]);
  const s = db();
  return s.suppliers.map((x) => ({ ...x, debt: s.goodsReceipts.filter((g) => g.supplierId === x.id && g.status === 'RECEIVED').reduce((a, g) => a + g.totalAmount - g.paidAmount, 0) }));
});
route('POST', '/api/v1/admin/suppliers', (c) => {
  const u = requireRole(c, ['admin']);
  const s = db();
  const sup = { id: nextId('suppliers'), code: `S${s.suppliers.length + 1}`, name: String(c.body.name), address: String(c.body.address ?? ''), isImporter: Boolean(c.body.isImporter), leadTimeDays: Number(c.body.leadTimeDays ?? 2), phone: String(c.body.phone ?? ''), status: 'ACTIVE' as const };
  s.suppliers.push(sup);
  audit(u, 'supplier.create', 'supplier', sup.id, undefined, sup);
  return sup;
});
route('PATCH', '/api/v1/admin/suppliers/:id', (c) => {
  const u = requireRole(c, ['admin']);
  const sup = db().suppliers.find((x) => x.id === Number(c.params.id)) ?? fail(404, 'NOT_FOUND', 'Không tìm thấy NCC');
  const before = { ...sup };
  Object.assign(sup, c.body, { id: sup.id });
  audit(u, 'supplier.update', 'supplier', sup.id, before, sup);
  return sup;
});

/* ------------------------------------------------------------ kho (nhóm 5, chương 19) */
route('GET', '/api/v1/admin/inventory/balances', (c) => {
  requireRole(c, ['admin', 'warehouse']);
  const s = db();
  let rows = s.products.map((p) => {
    const b = balance(p.id);
    const lots = liveBatches(p.id);
    const sales = avgDailySales(p.id);
    return {
      productId: p.id,
      sku: p.sku,
      name: p.name,
      categoryName: s.categories.find((x) => x.id === p.categoryId)?.name ?? '',
      packLabel: p.packLabel,
      onHand: b.onHand,
      reserved: b.reserved,
      damaged: b.damaged,
      available: b.available,
      avgCost: b.avgCost,
      stockValue: b.onHand * b.avgCost,
      reorderPoint: p.reorderPoint,
      daysOfCover: sales > 0 ? Math.round((b.onHand / sales) * 10) / 10 : null,
      nearestExpiry: lots[0]?.expiryDate ?? null,
      nearExpiryQty: lots.filter((l) => l.daysLeft <= 2).reduce((a, l) => a + l.qtyRemaining, 0),
    };
  });
  if (c.query.q) rows = rows.filter((r) => r.name.toLowerCase().includes(String(c.query.q).toLowerCase()) || r.sku.toLowerCase().includes(String(c.query.q).toLowerCase()));
  if (c.query.filter === 'low') rows = rows.filter((r) => r.available <= r.reorderPoint);
  if (c.query.filter === 'out') rows = rows.filter((r) => r.available <= 0);
  if (c.query.filter === 'near-expiry') rows = rows.filter((r) => r.nearExpiryQty > 0);
  return rows;
});
route('GET', '/api/v1/admin/inventory/batches', (c) => {
  requireRole(c, ['admin', 'warehouse']);
  const s = db();
  return s.batches
    .filter((b) => !c.query.productId || b.productId === Number(c.query.productId))
    .map((b) => ({ id: b.id, productId: b.productId, productName: productName(b.productId), batchCode: b.batchCode, receivedAt: b.receivedAt, expiryDate: b.expiryDate, qtyReceived: b.qtyReceived, qtyRemaining: batchRemaining(b.id), unitCost: b.unitCost, daysLeft: daysLeft(b.expiryDate) }))
    .filter((b) => b.qtyRemaining > 0)
    .sort((a, b) => a.expiryDate.localeCompare(b.expiryDate));
});
route('GET', '/api/v1/admin/inventory/:pid/ledger', (c) => {
  requireRole(c, ['admin', 'warehouse']);
  const p = db().products.find((x) => x.id === Number(c.params.pid)) ?? fail(404, 'NOT_FOUND', 'Không tìm thấy sản phẩm');
  let rows = ledger(p.id);
  if (c.query.from || c.query.to) rows = rows.filter((r) => inRange(r.createdAt, c.query.from as string, c.query.to as string));
  return { product: { id: p.id, name: p.name, sku: p.sku }, rows: rows.reverse() };
});
/** Sổ kho chỉ ghi thêm: không có API sửa/xóa dòng sổ (BR-INV-01, TC-INV-06) */
route('PATCH', '/api/v1/admin/stock-movements/:id', () => fail(405, 'APPEND_ONLY', 'Sổ kho chỉ ghi thêm. Hãy tạo bút toán điều chỉnh (kiểm kê) có lý do.'));
route('DELETE', '/api/v1/admin/stock-movements/:id', () => fail(405, 'APPEND_ONLY', 'Sổ kho chỉ ghi thêm. Hãy tạo bút toán điều chỉnh (kiểm kê) có lý do.'));

const grOut = (g: ReturnType<typeof db>['goodsReceipts'][number]) => ({
  ...g,
  createdBy: g.createdBy ?? 'kho@demo',
  supplierName: db().suppliers.find((x) => x.id === g.supplierId)?.name ?? '',
  items: g.items.map((i) => ({ ...i, productName: productName(i.productId) })),
});
route('GET', '/api/v1/admin/goods-receipts', (c) => {
  requireRole(c, ['admin', 'warehouse']);
  return [...db().goodsReceipts].reverse().slice(0, 120).map(grOut);
});
route('POST', '/api/v1/admin/goods-receipts', (c) => {
  const u = requireRole(c, ['admin', 'warehouse']);
  const s = db();
  const key = c.headers['Idempotency-Key'];
  if (key && s.idempotency[`gr:${key}`]) return grOut(s.goodsReceipts.find((g) => g.id === s.idempotency[`gr:${key}`].orderId)!);
  const items = (c.body.items ?? []) as { productId: number; batchCode: string; qty: number; unitCost: number; expiryDate: string }[];
  const fe: Record<string, string> = {};
  items.forEach((it, i) => {
    if (!Number.isInteger(it.qty) || it.qty <= 0) fe[`items.${i}.qty`] = 'Số lượng phải là số nguyên (BR-INV-08)';
    const p = s.products.find((x) => x.id === it.productId);
    const cat = s.categories.find((x) => x.id === p?.categoryId);
    if (cat?.trackExpiry && !it.expiryDate) fe[`items.${i}.expiryDate`] = 'Hàng tươi bắt buộc HSD';
  });
  if (!items.length) fe.items = 'Thêm ít nhất 1 dòng';
  if (Object.keys(fe).length) fail(422, 'VALIDATION', 'Phiếu nhập chưa hợp lệ', fe);
  const total = items.reduce((a, i) => a + i.qty * i.unitCost, 0);
  const g = { id: nextId('goodsReceipts'), code: `PN${String(s.seq.goodsReceipts).padStart(4, '0')}`, supplierId: Number(c.body.supplierId), status: 'PENDING_APPROVAL' as const, createdAt: nowIso(), createdBy: u.email, approvedBy: null, items, totalAmount: total, paidAmount: c.body.payNow ? total : 0 };
  s.goodsReceipts.push(g);
  if (key) s.idempotency[`gr:${key}`] = { orderId: g.id, at: nowIso() };
  audit(u, 'goods_receipt.create', 'goods_receipt', g.code, undefined, { total });
  return grOut(g);
});
/** Chỉ khi duyệt mới ghi sổ kho (19.6) */
route('POST', '/api/v1/admin/goods-receipts/:id/approve', (c) => {
  const u = requireRole(c, ['admin']);
  const s = db();
  const g = s.goodsReceipts.find((x) => x.id === Number(c.params.id)) ?? fail(404, 'NOT_FOUND', 'Không tìm thấy phiếu nhập');
  if (g.status !== 'PENDING_APPROVAL') fail(409, 'INVALID_STATE', 'Phiếu không ở trạng thái chờ duyệt');
  for (const it of g.items) {
    const b = { id: nextId('batches'), productId: it.productId, batchCode: it.batchCode, receivedAt: nowIso(), expiryDate: it.expiryDate, qtyReceived: it.qty, unitCost: it.unitCost, goodsReceiptId: g.id };
    s.batches.push(b);
    addMovement({ productId: it.productId, batchId: b.id, type: 'NHAP_MUA', qty: it.qty, unitCost: it.unitCost, refType: 'goods_receipt', refId: g.id, createdBy: u.email, note: '' });
  }
  if (g.paidAmount > 0) {
    if (accountBalance('BANK') < g.paidAmount) fail(409, 'INSUFFICIENT_FUNDS', 'Số dư ngân hàng không đủ để trả ngay');
    postCash({ account: 'BANK', direction: 'OUT', category: 'CHI_NHAP_HANG', amount: g.paidAmount, refType: 'goods_receipt', refId: g.id, createdBy: u.email, note: g.code });
  }
  g.status = 'RECEIVED';
  g.approvedBy = u.email;
  audit(u, 'goods_receipt.approve', 'goods_receipt', g.code);
  return grOut(g);
});

const dispOut = (d: ReturnType<typeof db>['disposals'][number]) => ({ ...d, productName: productName(d.productId), batchCode: db().batches.find((b) => b.id === d.batchId)?.batchCode ?? '' });
route('GET', '/api/v1/admin/stock-disposals', (c) => {
  requireRole(c, ['admin', 'warehouse']);
  return [...db().disposals].reverse().map(dispOut);
});
route('POST', '/api/v1/admin/stock-disposals', (c) => {
  const u = requireRole(c, ['admin', 'warehouse']);
  const s = db();
  const fe: Record<string, string> = {};
  if (!c.body.reason || String(c.body.reason).length < 5) fe.reason = 'Bắt buộc lý do';
  if (!c.body.photo) fe.photo = 'Bắt buộc ảnh (BR-INV-07)';
  if (!Number.isInteger(c.body.qty) || c.body.qty <= 0) fe.qty = 'Số nguyên > 0';
  if (Object.keys(fe).length) fail(422, 'VALIDATION', 'Phiếu hủy chưa hợp lệ', fe);
  const left = batchRemaining(Number(c.body.batchId));
  if (left < c.body.qty) fail(409, 'NOT_ENOUGH', `Lô chỉ còn ${left}`);
  const avg = balance(Number(c.body.productId)).avgCost;
  const value = avg * c.body.qty;
  const d = { id: nextId('disposals'), code: `PH${String(s.disposals.length + 1).padStart(4, '0')}`, productId: Number(c.body.productId), batchId: Number(c.body.batchId), qty: c.body.qty, value, reason: String(c.body.reason), photo: String(c.body.photo).slice(0, 200), status: 'PENDING_APPROVAL' as const, createdAt: nowIso(), createdBy: u.email, approvedBy: null };
  s.disposals.push(d);
  // ≤ 500.000đ và người tạo là admin → duyệt luôn; > 500.000đ cần Admin duyệt (TC: 600.000đ → chờ duyệt)
  if (value <= 500_000 && u.role === 'admin') approveDisposal(d.id, u.email);
  audit(u, 'disposal.create', 'disposal', d.code, undefined, { value });
  return dispOut(d);
});
function approveDisposal(id: number, by: string) {
  const d = db().disposals.find((x) => x.id === id)!;
  addMovement({ productId: d.productId, batchId: d.batchId, type: 'HUY_HONG', qty: -d.qty, unitCost: Math.round(d.value / d.qty), refType: 'disposal', refId: d.id, createdBy: by, note: d.reason });
  (d as { status: string }).status = 'APPROVED';
  d.approvedBy = by;
}
route('POST', '/api/v1/admin/stock-disposals/:id/:decision', (c) => {
  const u = requireRole(c, ['admin']);
  const d = db().disposals.find((x) => x.id === Number(c.params.id)) ?? fail(404, 'NOT_FOUND', 'Không tìm thấy phiếu hủy');
  if (d.status !== 'PENDING_APPROVAL') fail(409, 'INVALID_STATE', 'Phiếu đã xử lý');
  if (c.params.decision === 'approve') approveDisposal(d.id, u.email);
  else (d as { status: string }).status = 'REJECTED';
  audit(u, `disposal.${c.params.decision}`, 'disposal', d.code);
  return dispOut(d);
});

const stOut = (t: ReturnType<typeof db>['stocktakes'][number]) => ({
  ...t,
  lines: t.lines.map((l) => {
    const avg = balance(l.productId).avgCost;
    const diff = l.countedQty - l.systemQty;
    return { ...l, productName: productName(l.productId), diff, diffValue: diff * avg, diffPct: l.systemQty ? Math.abs(diff) / l.systemQty : diff ? 1 : 0 };
  }),
});
route('GET', '/api/v1/admin/stocktakes', (c) => {
  requireRole(c, ['admin', 'warehouse']);
  return [...db().stocktakes].reverse().map(stOut);
});
route('POST', '/api/v1/admin/stocktakes', (c) => {
  const u = requireRole(c, ['admin', 'warehouse']);
  const s = db();
  const lines = (c.body.lines ?? []).map((l: { productId: number; countedQty: number }) => ({ productId: l.productId, systemQty: balance(l.productId).onHand, countedQty: Number(l.countedQty) }));
  if (!lines.length) fail(422, 'VALIDATION', 'Nhập ít nhất 1 dòng kiểm kê');
  const t = { id: nextId('stocktakes'), code: `KK${String(s.stocktakes.length + 1).padStart(4, '0')}`, status: 'PENDING_APPROVAL' as const, createdAt: nowIso(), createdBy: u.email, note: String(c.body.note ?? ''), lines };
  s.stocktakes.push(t);
  // Lệch ≤ 5% thì tự ghi sổ; > 5% chờ Admin duyệt (BR-INV-10, TC-INV-09)
  const big = stOut(t).lines.some((l) => l.diffPct > 0.05);
  if (!big) postStocktake(t.id, u.email);
  audit(u, 'stocktake.submit', 'stocktake', t.code, undefined, { needApproval: big });
  return stOut(t);
});
function postStocktake(id: number, by: string) {
  const t = db().stocktakes.find((x) => x.id === id)!;
  for (const l of t.lines) {
    const diff = l.countedQty - l.systemQty;
    if (!diff) continue;
    addMovement({ productId: l.productId, batchId: liveBatches(l.productId)[0]?.id ?? null, type: diff > 0 ? 'KIEM_KE_TANG' : 'KIEM_KE_GIAM', qty: diff, unitCost: balance(l.productId).avgCost, refType: 'stocktake', refId: t.id, createdBy: by, note: t.note });
  }
  (t as { status: string }).status = 'APPROVED';
}
route('POST', '/api/v1/admin/stocktakes/:id/approve', (c) => {
  const u = requireRole(c, ['admin']);
  const t = db().stocktakes.find((x) => x.id === Number(c.params.id)) ?? fail(404, 'NOT_FOUND', 'Không tìm thấy phiếu kiểm kê');
  if (t.status !== 'PENDING_APPROVAL') fail(409, 'INVALID_STATE', 'Phiếu đã duyệt');
  postStocktake(t.id, u.email);
  audit(u, 'stocktake.approve', 'stocktake', t.code);
  return stOut(t);
});


/** Mock API back-office — tiền, flash sale, công thức & AI, khách hàng & nội dung, báo cáo, hệ thống */
import { addDays, db, fail, nextId, nowIso, resetDb, vnIso, vnParts } from '../db';
import { paginate, requireRole, route } from '../router';
import { balance, batchRemaining, daysLeft } from '../logic/inventory';
import { ensureFlashSessions } from '../logic/pricing';
import { accountBalance, audit, changeStatus, postCash } from '../logic/orders';
import { recipeDetail, recipeStats } from '../logic/recipes';
import { maskPhone, normalizePhone, isValidPhone } from '@/lib/phone';
import { PASSWORD_RE, USERNAME_RE } from '@/models/user';
import { ACCOUNT_LABEL, CASH_CATEGORY_LABEL, type FinanceAccountCode, type KpiRow } from '@/models/admin';
import type { TOrder } from '../types';

const inRange = (iso: string | null | undefined, from?: string, to?: string) => {
  if (!iso) return false;
  const d = vnParts(Date.parse(iso)).date;
  return (!from || d >= from) && (!to || d <= to);
};
const recognized = (o: TOrder) => ['DELIVERED', 'COMPLETED', 'RETURN_REQUESTED', 'RETURN_REJECTED'].includes(o.status) && Boolean(o.deliveredAt);
const pname = (id: number) => db().products.find((p) => p.id === id)?.name ?? `#${id}`;
const ACCS: FinanceAccountCode[] = ['CASH', 'BANK', 'EWALLET_MOCK', 'COD_CLEARING'];

/* ------------------------------------------------------------ tiền (nhóm 6, chương 20) */
route('GET', '/api/v1/admin/finance/accounts', (c) => {
  requireRole(c, ['admin']);
  return ACCS.map((code) => ({ code, name: ACCOUNT_LABEL[code], balance: accountBalance(code) }));
});
function refLabel(t: { refType: string; refId: number }) {
  const s = db();
  if (t.refType === 'order') return s.orders.find((o) => o.id === t.refId)?.code ?? `Đơn #${t.refId}`;
  if (t.refType === 'goods_receipt') return s.goodsReceipts.find((g) => g.id === t.refId)?.code ?? `PN #${t.refId}`;
  if (t.refType === 'cod_settlement') return s.codSettlements.find((x) => x.id === t.refId)?.code ?? `ĐS #${t.refId}`;
  if (t.refType === 'opening') return 'Số dư đầu kỳ';
  return `Phiếu chi #${t.refId}`;
}
route('GET', '/api/v1/admin/finance/transactions', (c) => {
  requireRole(c, ['admin']);
  let list = [...db().cash].reverse();
  if (c.query.account) list = list.filter((t) => t.account === c.query.account);
  if (c.query.category) list = list.filter((t) => t.category === c.query.category);
  if (c.query.from || c.query.to) list = list.filter((t) => inRange(t.createdAt, c.query.from as string, c.query.to as string));
  const pg = paginate(list, Number(c.query.page ?? 1), 30);
  return { ...pg, items: pg.items.map((t) => ({ ...t, status: t.status ?? 'POSTED', refLabel: refLabel(t) })) };
});
/** Phiếu chi thủ công: > 2.000.000đ cần người khác duyệt (maker–checker, BR-FIN-05); CASH không âm (BR-FIN-04) */
route('POST', '/api/v1/admin/finance/vouchers', (c) => {
  const u = requireRole(c, ['admin']);
  const amount = Number(c.body.amount);
  if (!Number.isInteger(amount) || amount <= 0) fail(422, 'VALIDATION', 'Số tiền là số nguyên > 0', { amount: 'Số nguyên > 0' });
  if (c.body.account === 'CASH' && accountBalance('CASH') < amount) fail(409, 'CASH_NEGATIVE', 'Số dư tiền mặt không đủ (BR-FIN-04)');
  const id = nextId('voucher');
  const t = postCash({ account: c.body.account, direction: 'OUT', category: c.body.category, amount, refType: 'manual', refId: id, createdBy: u.email, note: String(c.body.note ?? ''), status: amount > 2_000_000 ? 'PENDING_APPROVAL' : 'POSTED' });
  audit(u, 'cash.voucher', 'cash_transaction', t.id, undefined, { amount, status: t.status });
  return { ...t, refLabel: `Phiếu chi #${id}` };
});
route('POST', '/api/v1/admin/finance/vouchers/:id/:decision', (c) => {
  const u = requireRole(c, ['admin']);
  const t = db().cash.find((x) => x.id === Number(c.params.id)) ?? fail(404, 'NOT_FOUND', 'Không tìm thấy phiếu');
  if (t.status !== 'PENDING_APPROVAL') fail(409, 'INVALID_STATE', 'Phiếu không chờ duyệt');
  if (t.createdBy === u.email) fail(403, 'MAKER_CHECKER', 'Người tạo không được tự duyệt phiếu chi (BR-FIN-05). Đăng nhập admin khác để duyệt.');
  if (c.params.decision === 'approve' && t.account === 'CASH' && accountBalance('CASH') < t.amount) fail(409, 'CASH_NEGATIVE', 'Số dư tiền mặt không đủ');
  t.status = c.params.decision === 'approve' ? 'POSTED' : 'REJECTED';
  audit(u, `cash.voucher_${c.params.decision}`, 'cash_transaction', t.id);
  return { ...t, refLabel: refLabel(t) };
});
/** Không sửa giao dịch: hủy bằng bút toán đảo (BR-FIN-02); kỳ đã khóa thì chặn (BR-FIN-07) */
route('POST', '/api/v1/admin/finance/transactions/:id/reverse', (c) => {
  const u = requireRole(c, ['admin']);
  const s = db();
  const t = s.cash.find((x) => x.id === Number(c.params.id)) ?? fail(404, 'NOT_FOUND', 'Không tìm thấy giao dịch');
  const label = vnParts(Date.parse(t.createdAt)).date.slice(0, 7);
  if (s.periods.some((p) => p.label === label && p.status === 'CLOSED')) fail(409, 'PERIOD_CLOSED', 'Kỳ đã khóa sổ, chỉ điều chỉnh ở kỳ sau');
  if (s.cash.some((x) => x.reversalOf === t.id)) fail(409, 'ALREADY_REVERSED', 'Giao dịch đã được đảo');
  if (!c.body.reason) fail(422, 'VALIDATION', 'Nhập lý do', { reason: 'Bắt buộc' });
  const r = postCash({ account: t.account, direction: t.direction === 'IN' ? 'OUT' : 'IN', category: t.category, amount: t.amount, refType: t.refType, refId: t.refId, createdBy: u.email, note: `Đảo #${t.id}: ${c.body.reason}` });
  r.reversalOf = t.id;
  audit(u, 'cash.reverse', 'cash_transaction', t.id, undefined, { reason: c.body.reason });
  return { ...r, refLabel: refLabel(r) };
});
route('PATCH', '/api/v1/admin/finance/transactions/:id', () => fail(405, 'APPEND_ONLY', 'Sổ quỹ chỉ ghi thêm; dùng bút toán đảo (BR-FIN-02)'));

route('GET', '/api/v1/admin/finance/supplier-debts', (c) => {
  requireRole(c, ['admin']);
  const s = db();
  return s.suppliers
    .map((sp) => {
      const grs = s.goodsReceipts.filter((g) => g.supplierId === sp.id && g.status === 'RECEIVED');
      const total = grs.reduce((a, g) => a + g.totalAmount, 0);
      const paid = grs.reduce((a, g) => a + g.paidAmount, 0);
      return { supplierId: sp.id, supplierName: sp.name, totalAmount: total, paidAmount: paid, debt: total - paid, receipts: grs.filter((g) => g.totalAmount > g.paidAmount).map((g) => ({ id: g.id, code: g.code, createdAt: g.createdAt, total: g.totalAmount, paid: g.paidAmount })) };
    })
    .sort((a, b) => b.debt - a.debt);
});
route('POST', '/api/v1/admin/finance/supplier-payments', (c) => {
  const u = requireRole(c, ['admin']);
  const s = db();
  const g = s.goodsReceipts.find((x) => x.id === Number(c.body.goodsReceiptId)) ?? fail(404, 'NOT_FOUND', 'Không tìm thấy phiếu nhập');
  const amount = Number(c.body.amount);
  if (amount <= 0 || amount > g.totalAmount - g.paidAmount) fail(422, 'VALIDATION', 'Số tiền vượt công nợ còn lại', { amount: 'Không hợp lệ' });
  if (accountBalance(c.body.account) < amount) fail(409, 'INSUFFICIENT_FUNDS', 'Số dư tài khoản không đủ');
  postCash({ account: c.body.account, direction: 'OUT', category: 'CHI_NHAP_HANG', amount, refType: 'goods_receipt', refId: g.id, createdBy: u.email, note: `Trả nợ ${g.code}` });
  g.paidAmount += amount;
  audit(u, 'supplier.pay', 'goods_receipt', g.code, undefined, { amount });
  return { ok: true };
});

route('GET', '/api/v1/admin/cod-settlements', (c) => {
  requireRole(c, ['admin']);
  return [...db().codSettlements].reverse();
});
/** Đối soát COD từ CSV (mã đơn, tiền thu hộ, cước, phí COD, thực chuyển) → MATCHED/SHORT/OVER/MISSING (20.6, US-FIN-02) */
route('POST', '/api/v1/admin/cod-settlements', (c) => {
  const u = requireRole(c, ['admin']);
  const s = db();
  const rows = (c.body.rows ?? []) as Record<string, string>[];
  if (!rows.length) fail(422, 'VALIDATION', 'File rỗng hoặc sai mẫu');
  const settled = new Set(s.codSettlements.flatMap((x) => x.lines.map((l) => l.orderId)));
  const expectedOrders = s.orders.filter((o) => o.paymentMethod === 'COD' && o.deliveryType !== 'PICKUP' && recognized(o) && !settled.has(o.id));
  const lines = [];
  for (const o of expectedOrders) {
    const r = rows.find((x) => (x.ma_don ?? x.orderCode ?? '').toUpperCase() === o.code);
    const freight = Number(r?.cuoc ?? 18000);
    const codFee = Number(r?.phi_cod ?? Math.round(o.total * 0.01));
    const expectedNet = o.total - freight - codFee;
    const actualNet = r ? Number(r.thuc_chuyen ?? r.actualNet ?? 0) : 0;
    if (!r && !rows.length) continue;
    lines.push({ orderId: o.id, orderCode: o.code, codAmount: o.total, freight, codFee, expectedNet, actualNet, status: (!r ? 'MISSING' : actualNet === expectedNet ? 'MATCHED' : actualNet < expectedNet ? 'SHORT' : 'OVER') as 'MISSING' | 'MATCHED' | 'SHORT' | 'OVER' });
  }
  const filtered = lines.filter((l) => l.status !== 'MISSING' || rows.length >= 1);
  const exp = filtered.reduce((a, l) => a + l.expectedNet, 0);
  const act = filtered.reduce((a, l) => a + l.actualNet, 0);
  const st = { id: nextId('codSettlements'), code: `DS${String(s.codSettlements.length + 1).padStart(3, '0')}`, carrier: String(c.body.carrier || 'Hãng giao demo'), periodLabel: vnParts().date, createdAt: nowIso(), status: 'OPEN' as const, expectedTotal: exp, actualTotal: act, note: '', lines: filtered };
  s.codSettlements.push(st);
  audit(u, 'cod.upload', 'cod_settlement', st.code, undefined, { lines: filtered.length, diff: act - exp });
  return st;
});
route('POST', '/api/v1/admin/cod-settlements/:id/close', (c) => {
  const u = requireRole(c, ['admin']);
  const st = db().codSettlements.find((x) => x.id === Number(c.params.id)) ?? fail(404, 'NOT_FOUND', 'Không tìm thấy phiên đối soát');
  if (st.status === 'CLOSED') fail(409, 'CLOSED', 'Phiên đã đóng');
  const diff = st.actualTotal !== st.expectedTotal || st.lines.some((l) => l.status !== 'MATCHED');
  if (diff && !String(c.body.note ?? '').trim()) fail(422, 'NOTE_REQUIRED', 'Có chênh lệch: phải ghi chú trước khi đóng phiên', { note: 'Bắt buộc khi có chênh lệch' });
  for (const l of st.lines.filter((x) => x.status !== 'MISSING')) {
    postCash({ account: 'COD_CLEARING', direction: 'OUT', category: 'DOI_SOAT_COD', amount: l.codAmount, refType: 'cod_settlement', refId: st.id, createdBy: u.email, note: l.orderCode });
    postCash({ account: 'BANK', direction: 'IN', category: 'DOI_SOAT_COD', amount: l.actualNet, refType: 'cod_settlement', refId: st.id, createdBy: u.email, note: l.orderCode });
    postCash({ account: 'BANK', direction: 'OUT', category: 'CHI_VAN_CHUYEN', amount: l.freight, refType: 'cod_settlement', refId: st.id, createdBy: u.email, note: l.orderCode });
    postCash({ account: 'BANK', direction: 'OUT', category: 'CHI_PHI_COD', amount: l.codFee, refType: 'cod_settlement', refId: st.id, createdBy: u.email, note: l.orderCode });
  }
  st.status = 'CLOSED';
  st.note = String(c.body.note ?? '');
  audit(u, 'cod.close', 'cod_settlement', st.code, undefined, { note: st.note });
  return st;
});

route('GET', '/api/v1/admin/payments/pending-transfers', (c) => {
  requireRole(c, ['admin', 'sales']);
  return db()
    .orders.filter((o) => o.paymentMethod === 'VIETQR' && o.status === 'PENDING_PAYMENT')
    .map((o) => ({ orderCode: o.code, total: o.total, createdAt: o.createdAt, receiverName: o.receiverName }));
});
route('POST', '/api/v1/admin/payments/:code/confirm-transfer', (c) => {
  const u = requireRole(c, ['admin', 'sales']);
  const s = db();
  const o = s.orders.find((x) => x.code === c.params.code.toUpperCase()) ?? fail(404, 'NOT_FOUND', 'Không tìm thấy đơn');
  const txn = String(c.body.bankTxnId ?? '').trim();
  if (txn.length < 4) fail(422, 'VALIDATION', 'Nhập mã giao dịch ngân hàng', { bankTxnId: 'Bắt buộc' });
  if (s.usedBankTxn.includes(txn)) fail(409, 'DUPLICATE_TXN', 'Mã giao dịch đã được dùng cho đơn khác — không ghi thu lần hai (TC-PAY-07)');
  if (o.paymentStatus === 'PAID') fail(409, 'ALREADY_PAID', 'Đơn đã thanh toán');
  s.usedBankTxn.push(txn);
  o.bankTxnId = txn;
  o.paymentStatus = 'PAID';
  postCash({ account: 'BANK', direction: 'IN', category: 'THU_BAN_HANG', amount: o.subtotal, refType: 'order', refId: o.id, createdBy: u.email, note: `VietQR ${txn}` });
  postCash({ account: 'BANK', direction: 'IN', category: 'THU_PHI_GIAO', amount: o.shippingFee, refType: 'order', refId: o.id, createdBy: u.email, note: `VietQR ${txn}` });
  if (o.status === 'PENDING_PAYMENT') changeStatus(o, 'CONFIRMED', u, `Đã nhận chuyển khoản ${txn}`);
  audit(u, 'payment.vietqr_confirm', 'order', o.code, undefined, { bankTxnId: txn });
  return o;
});

route('GET', '/api/v1/admin/finance/periods', (c) => {
  requireRole(c, ['admin']);
  const s = db();
  const months = new Set(s.cash.map((t) => vnParts(Date.parse(t.createdAt)).date.slice(0, 7)));
  for (const m of months) if (!s.periods.some((p) => p.label === m)) s.periods.push({ id: nextId('periods'), label: m, status: 'OPEN' });
  return [...s.periods].sort((a, b) => b.label.localeCompare(a.label));
});
route('POST', '/api/v1/admin/finance/periods/:id/close', (c) => {
  const u = requireRole(c, ['admin']);
  const p = db().periods.find((x) => x.id === Number(c.params.id)) ?? fail(404, 'NOT_FOUND', 'Không tìm thấy kỳ');
  if (p.label >= vnParts().date.slice(0, 7)) fail(409, 'CURRENT_PERIOD', 'Không khóa kỳ hiện tại');
  p.status = 'CLOSED';
  p.closedAt = nowIso();
  audit(u, 'period.close', 'period', p.label);
  return undefined;
});

/* ------------------------------------------------------------ flash sale (nhóm 7, 18.11) */
const flashOut = (f: ReturnType<typeof db>['flashSessions'][number]) => ({
  ...f,
  items: f.items.map((i) => {
    const p = db().products.find((x) => x.id === i.productId)!;
    return { ...i, productName: p.name, regularPrice: p.price, avgCost: balance(p.id).avgCost };
  }),
});
route('GET', '/api/v1/admin/flash-sales', (c) => {
  requireRole(c, ['admin']);
  ensureFlashSessions();
  return [...db().flashSessions].sort((a, b) => b.startAt.localeCompare(a.startAt)).slice(0, 30).map(flashOut);
});
route('POST', '/api/v1/admin/flash-sales', (c) => {
  const u = requireRole(c, ['admin']);
  const s = db();
  const tpl = s.flashTemplate.sessions.find((x) => x.slot === c.body.slot) ?? fail(422, 'VALIDATION', 'Phiên không hợp lệ');
  const startAt = vnIso(c.body.date, tpl.start);
  const endAt = vnIso(c.body.date, tpl.end);
  const fe: Record<string, string> = {};
  const items = (c.body.items ?? []) as { productId: number; salePrice: number; quota: number; perCustomerLimit: number }[];
  items.forEach((it, i) => {
    const p = s.products.find((x) => x.id === it.productId);
    if (!p) return;
    const disc = 1 - it.salePrice / p.price;
    // Mức giảm ≤ 50% ngoài chợ tối muộn (BR-FS-04, TC-FS-05)
    if (disc > 0.5 && c.body.slot !== 'LATE') fe[`items.${i}.salePrice`] = 'Giảm quá 50% chỉ cho phép ở chợ tối muộn (BR-FS-04)';
    if (it.salePrice >= p.price) fe[`items.${i}.salePrice`] = 'Giá sale phải thấp hơn giá thường';
    // Một sản phẩm chỉ thuộc tối đa một phiên đang chạy cùng giờ (BR-FS-01)
    const clash = s.flashSessions.some((f) => f.status !== 'STOPPED' && f.startAt < endAt && f.endAt > startAt && f.items.some((x) => x.productId === it.productId));
    if (clash) fe[`items.${i}.productId`] = 'Sản phẩm đã thuộc một phiên khác trùng giờ';
  });
  if (Object.keys(fe).length) fail(422, 'VALIDATION', 'Phiên flash sale chưa hợp lệ', fe);
  const f = { id: nextId('flash'), name: tpl.name, slot: tpl.slot, startAt, endAt, status: 'SCHEDULED' as const, items: items.map((i) => ({ ...i, sold: 0, belowCostApproved: false })) };
  s.flashSessions.push(f);
  ensureFlashSessions();
  audit(u, 'flash.create', 'flash_session', f.id, undefined, { items: items.length });
  return flashOut(f);
});
route('POST', '/api/v1/admin/flash-sales/:id/stop', (c) => {
  const u = requireRole(c, ['admin']);
  const f = db().flashSessions.find((x) => x.id === Number(c.params.id)) ?? fail(404, 'NOT_FOUND', 'Không tìm thấy phiên');
  f.status = 'STOPPED';
  audit(u, 'flash.stop', 'flash_session', f.id);
  return flashOut(f);
});
route('POST', '/api/v1/admin/flash-sales/:id/approve-below-cost', (c) => {
  const u = requireRole(c, ['admin']);
  const f = db().flashSessions.find((x) => x.id === Number(c.params.id)) ?? fail(404, 'NOT_FOUND', 'Không tìm thấy phiên');
  if (f.slot !== 'LATE') fail(409, 'NOT_ALLOWED', 'Chỉ chợ tối muộn được bán dưới giá vốn (BR-FS-06)');
  const it = f.items.find((x) => x.productId === Number(c.body.productId)) ?? fail(404, 'NOT_FOUND', 'Không có sản phẩm này');
  it.belowCostApproved = true;
  audit(u, 'flash.approve_below_cost', 'flash_session', f.id, undefined, { productId: it.productId });
  return flashOut(f);
});
route('GET', '/api/v1/admin/flash-sales/near-expiry', (c) => {
  requireRole(c, ['admin']);
  return db()
    .batches.map((b) => ({ id: b.id, productId: b.productId, productName: pname(b.productId), batchCode: b.batchCode, receivedAt: b.receivedAt, expiryDate: b.expiryDate, qtyReceived: b.qtyReceived, qtyRemaining: batchRemaining(b.id), unitCost: b.unitCost, daysLeft: daysLeft(b.expiryDate) }))
    .filter((b) => b.qtyRemaining > 0 && b.daysLeft >= 0 && b.daysLeft <= 2);
});

/* ------------------------------------------------------------ công thức & AI (nhóm 8) */
route('GET', '/api/v1/admin/recipes', (c) => {
  requireRole(c, ['admin']);
  return db().recipes.map((r) => {
    const st = recipeStats(r);
    return { id: r.id, slug: r.slug, name: r.name, dishType: r.dishType, isVegetarian: r.isVegetarian, ingredientCount: r.ingredients.length, soldRatio: Math.round(st.soldRatio * 100) / 100, status: r.status, autoHidden: r.status === 'PUBLISHED' && st.soldRatio < 0.7 };
  });
});
route('GET', '/api/v1/admin/recipes/coverage', (c) => {
  requireRole(c, ['admin']);
  const s = db();
  const pub = s.recipes.filter((r) => r.status === 'PUBLISHED');
  const freshCats = new Set(s.categories.filter((x) => ['rau-la', 'cu-qua', 'trong-nuoc', 'nhap-khau', 'trung-dau-phu', 'so-che'].includes(x.slug)).map((x) => x.id));
  const fresh = s.products.filter((p) => p.status === 'ACTIVE' && freshCats.has(p.categoryId));
  const count = (pid: number) => pub.filter((r) => r.ingredients.some((i) => i.productId === pid)).length;
  return {
    recipeCount: pub.length,
    vegetarianRatio: pub.length ? pub.filter((r) => r.isVegetarian).length / pub.length : 0,
    freshProducts: fresh.length,
    freshCovered: fresh.filter((p) => count(p.id) >= 2).length,
    uncoveredProducts: fresh.filter((p) => count(p.id) < 2).map((p) => ({ id: p.id, name: p.name, recipeCount: count(p.id) })),
    lowSoldRatio: pub.map((r) => ({ id: r.id, name: r.name, soldRatio: Math.round(recipeStats(r).soldRatio * 100) / 100 })).filter((x) => x.soldRatio < 0.7),
  };
});
route('GET', '/api/v1/admin/recipes/:id', (c) => {
  requireRole(c, ['admin']);
  const r = db().recipes.find((x) => x.id === Number(c.params.id)) ?? fail(404, 'NOT_FOUND', 'Không tìm thấy công thức');
  return { ...recipeDetail(r, r.defaultServings), status: r.status, rawIngredients: r.ingredients };
});
route('PATCH', '/api/v1/admin/recipes/:id', (c) => {
  const u = requireRole(c, ['admin']);
  const r = db().recipes.find((x) => x.id === Number(c.params.id)) ?? fail(404, 'NOT_FOUND', 'Không tìm thấy công thức');
  const before = { name: r.name, steps: r.steps.length };
  for (const k of ['name', 'description', 'dishType', 'isVegetarian', 'cookMinutes', 'difficulty', 'defaultServings', 'tags', 'steps', 'tone'] as const)
    if (c.body[k] !== undefined) (r as unknown as Record<string, unknown>)[k] = c.body[k];
  if (Array.isArray(c.body.ingredients)) r.ingredients = c.body.ingredients;
  audit(u, 'recipe.update', 'recipe', r.id, before, { name: r.name, steps: r.steps.length });
  return recipeDetail(r, r.defaultServings);
});
route('POST', '/api/v1/admin/recipes', (c) => {
  const u = requireRole(c, ['admin']);
  const s = db();
  if (!c.body.name) fail(422, 'VALIDATION', 'Nhập tên món', { name: 'Bắt buộc' });
  const slug = String(c.body.name).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const r = { id: nextId('recipes'), slug, name: c.body.name, description: c.body.description ?? '', dishType: c.body.dishType ?? 'khac', isVegetarian: Boolean(c.body.isVegetarian), region: 'Khác', cookMinutes: Number(c.body.cookMinutes ?? 20), difficulty: c.body.difficulty ?? 'Dễ', defaultServings: Number(c.body.defaultServings ?? 2), tags: c.body.tags ?? [], tone: c.body.tone ?? '#4fae34', steps: c.body.steps ?? [], ingredients: c.body.ingredients ?? [], status: 'DRAFT' as const, sourceNote: 'Nhóm tự viết' };
  s.recipes.push(r);
  audit(u, 'recipe.create', 'recipe', r.id);
  return recipeDetail(r, r.defaultServings);
});
route('POST', '/api/v1/admin/recipes/:id/status', (c) => {
  const u = requireRole(c, ['admin']);
  const r = db().recipes.find((x) => x.id === Number(c.params.id)) ?? fail(404, 'NOT_FOUND', 'Không tìm thấy công thức');
  r.status = c.body.status;
  audit(u, 'recipe.status', 'recipe', r.id, undefined, { status: r.status });
  return undefined;
});
route('GET', '/api/v1/admin/ai/logs', (c) => {
  requireRole(c, ['admin']);
  const s = db();
  const asks = s.aiLogs.filter((l) => l.entryPoint === 'ask');
  return { logs: s.aiLogs.slice(0, 100), fallbackRate: asks.length ? asks.filter((l) => l.fallback).length / asks.length : 0, enabled: Boolean(s.settings.aiFreeAskEnabled) };
});
route('POST', '/api/v1/admin/ai/toggle', (c) => {
  const u = requireRole(c, ['admin']);
  db().settings.aiFreeAskEnabled = Boolean(c.body.enabled);
  audit(u, 'ai.toggle', 'settings', 'ai', undefined, { enabled: Boolean(c.body.enabled) });
  return undefined;
});

/* ------------------------------------------------------------ khách hàng & nội dung (nhóm 9) */
route('GET', '/api/v1/admin/customers', (c) => {
  requireRole(c, ['admin', 'sales']);
  const s = db();
  let list = s.users.filter((u) => u.role === 'customer');
  if (c.query.q) {
    const t = String(c.query.q).toLowerCase();
    list = list.filter((u) => u.email.toLowerCase().includes(t) || u.fullName.toLowerCase().includes(t));
  }
  const rows = list.map((u) => {
    const os = s.orders.filter((o) => o.customerId === u.id);
    return { id: u.id, email: u.email, fullName: u.fullName, phoneMasked: u.phone ? maskPhone(u.phone) : '—', status: u.status, orderCount: os.length, totalSpent: os.filter((o) => o.status !== 'CANCELLED').reduce((a, o) => a + o.total, 0), lastOrderAt: os.at(-1)?.createdAt ?? null };
  });
  return paginate(rows, Number(c.query.page ?? 1), 25);
});
route('POST', '/api/v1/admin/customers/:id/status', (c) => {
  const u = requireRole(c, ['admin']);
  const t = db().users.find((x) => x.id === Number(c.params.id)) ?? fail(404, 'NOT_FOUND', 'Không tìm thấy khách');
  const before = t.status;
  t.status = c.body.status;
  audit(u, 'user.status', 'user', t.id, { status: before }, { status: t.status });
  return undefined;
});
const hash = (p: string) => btoa(p).replace(/=/g, '');
route('GET', '/api/v1/admin/blocked-phones', (c) => {
  requireRole(c, ['admin', 'sales']);
  return db().blockedPhones.map((b) => ({ phoneMasked: maskPhone(b.phone), phoneHash: hash(b.phone), reason: b.reason, createdAt: b.createdAt, createdBy: b.createdBy }));
});
route('POST', '/api/v1/admin/blocked-phones', (c) => {
  const u = requireRole(c, ['admin', 'sales']);
  const phone = normalizePhone(String(c.body.phone ?? ''));
  if (!isValidPhone(phone)) fail(422, 'VALIDATION', 'Số điện thoại chưa đúng', { phone: 'Sai định dạng' });
  const s = db();
  if (!s.blockedPhones.some((b) => b.phone === phone)) s.blockedPhones.push({ phone, reason: String(c.body.reason || 'Đơn ảo'), createdAt: nowIso(), createdBy: u.email });
  audit(u, 'phone.block', 'phone', maskPhone(phone), undefined, { reason: c.body.reason });
  return undefined;
});
route('DELETE', '/api/v1/admin/blocked-phones/:hash', (c) => {
  const u = requireRole(c, ['admin']);
  const s = db();
  s.blockedPhones = s.blockedPhones.filter((b) => hash(b.phone) !== c.params.hash);
  audit(u, 'phone.unblock', 'phone', c.params.hash);
  return undefined;
});
route('GET', '/api/v1/admin/data-requests', (c) => {
  requireRole(c, ['admin']);
  const s = db();
  return [...s.dataRequests].reverse().map((r) => ({ ...r, customerEmail: s.users.find((u) => u.id === r.customerId)?.email ?? '' }));
});
route('POST', '/api/v1/admin/data-requests/:id/resolve', (c) => {
  const u = requireRole(c, ['admin']);
  const s = db();
  const r = s.dataRequests.find((x) => x.id === Number(c.params.id)) ?? fail(404, 'NOT_FOUND', 'Không tìm thấy yêu cầu');
  r.status = 'DONE';
  if (r.kind === 'DELETE') {
    const user = s.users.find((x) => x.id === r.customerId);
    if (user) {
      // Ẩn danh hóa, giữ đơn hàng cho nghĩa vụ lưu giao dịch (22.1)
      user.email = `deleted-${user.id}@anon.local`;
      user.fullName = 'Đã xóa';
      user.phone = undefined;
      user.status = 'blocked';
      s.addresses = s.addresses.filter((a) => a.userId !== user.id);
    }
  }
  audit(u, 'privacy.resolve', 'data_request', r.id, undefined, { kind: r.kind });
  return undefined;
});
route('GET', '/api/v1/admin/reviews', (c) => {
  requireRole(c, ['admin', 'sales']);
  const s = db();
  return [...s.reviews]
    .reverse()
    .filter((r) => !c.query.status || r.status === c.query.status)
    .map((r) => ({ id: r.id, productName: pname(r.productId), authorName: s.users.find((u) => u.id === r.customerId)?.fullName ?? 'Khách', rating: r.rating, content: r.content, status: r.status, reply: r.reply, createdAt: r.createdAt }));
});
route('POST', '/api/v1/admin/reviews/:id', (c) => {
  const u = requireRole(c, ['admin', 'sales']);
  const s = db();
  const r = s.reviews.find((x) => x.id === Number(c.params.id)) ?? fail(404, 'NOT_FOUND', 'Không tìm thấy đánh giá');
  if (c.body.status) r.status = c.body.status;
  if (c.body.reply !== undefined) r.reply = String(c.body.reply).slice(0, 500) || null;
  audit(u, 'review.moderate', 'review', r.id, undefined, { status: r.status });
  return { id: r.id, productName: pname(r.productId), authorName: 'Khách', rating: r.rating, content: r.content, status: r.status, reply: r.reply, createdAt: r.createdAt };
});
route('GET', '/api/v1/admin/contact-messages', (c) => {
  requireRole(c, ['admin', 'sales']);
  return db().contactMessages;
});
route('POST', '/api/v1/admin/contact-messages/:id', (c) => {
  requireRole(c, ['admin', 'sales']);
  const m = db().contactMessages.find((x) => x.id === Number(c.params.id)) ?? fail(404, 'NOT_FOUND', 'Không tìm thấy');
  m.status = c.body.status;
  return undefined;
});
route('GET', '/api/v1/admin/content/pages', (c) => {
  requireRole(c, ['admin']);
  return Object.values(db().pages);
});
route('PUT', '/api/v1/admin/content/pages/:slug', (c) => {
  const u = requireRole(c, ['admin']);
  const s = db();
  const p = s.pages[c.params.slug] ?? fail(404, 'NOT_FOUND', 'Không tìm thấy trang');
  const before = { title: p.title, length: p.markdown.length };
  p.title = String(c.body.title ?? p.title);
  p.markdown = String(c.body.markdown ?? p.markdown);
  p.updatedAt = nowIso();
  audit(u, 'content.update', 'page', p.slug, before, { title: p.title, length: p.markdown.length });
  return p;
});
route('GET', '/api/v1/admin/content/faq', (c) => {
  requireRole(c, ['admin']);
  return db().faq;
});
route('PUT', '/api/v1/admin/content/faq', (c) => {
  const u = requireRole(c, ['admin']);
  db().faq = (c.body as { question: string; answer: string }[]).map((x, i) => ({ id: i + 1, question: x.question, answer: x.answer }));
  audit(u, 'content.faq', 'faq', 'all');
  return db().faq;
});

/* ------------------------------------------------------------ báo cáo (nhóm 10, 20.4, 30) */
function grossProfit(from: string, to: string) {
  const s = db();
  const rec = s.orders.filter((o) => recognized(o) && inRange(o.deliveredAt, from, to));
  const rows: { date: string; revenue: number; cogs: number; grossProfit: number; orders: number }[] = [];
  for (let d = from; d <= to; d = addDays(d, 1)) {
    const os = rec.filter((o) => vnParts(Date.parse(o.deliveredAt!)).date === d);
    const revenue = os.reduce((a, o) => a + o.subtotal, 0);
    const cogs = os.reduce((a, o) => a + o.items.reduce((x, i) => x + i.cogsAmount, 0), 0);
    rows.push({ date: d, revenue, cogs, grossProfit: revenue - cogs, orders: os.length });
    if (rows.length > 400) break;
  }
  const refunds = s.cash.filter((t) => t.category === 'CHI_HOAN_TIEN' && inRange(t.createdAt, from, to)).reduce((a, t) => a + t.amount, 0);
  const revenue = rows.reduce((a, r) => a + r.revenue, 0) - refunds;
  const cogs = rows.reduce((a, r) => a + r.cogs, 0);
  const opex = s.cash.filter((t) => (t.status ?? 'POSTED') === 'POSTED' && ['CHI_VAN_CHUYEN', 'CHI_PHI_COD', 'CHI_PHI_CONG_TT', 'CHI_BAO_BI', 'CHI_MARKETING', 'CHI_HA_TANG', 'CHI_NHAN_CONG'].includes(t.category) && inRange(t.createdAt, from, to)).reduce((a, t) => a + t.amount, 0);
  const shrink = s.movements.filter((m) => (m.type === 'HUY_HONG' || m.type === 'KIEM_KE_GIAM') && inRange(m.createdAt, from, to)).reduce((a, m) => a - m.qty * (m.unitCost ?? balance(m.productId).avgCost), 0);
  const ship = rec.reduce((a, o) => a + o.shippingFee, 0);
  const flashDisc = rec.flatMap((o) => o.items).filter((i) => i.isFlashSale).reduce((a, i) => a + (i.regularPrice - i.unitPrice) * i.qty, 0);
  return { from, to, rows, totals: { netRevenue: revenue, shippingIncome: ship, cogs, grossProfit: revenue - cogs, grossMargin: revenue ? (revenue - cogs) / revenue : 0, operatingExpenses: opex + shrink, shrinkage: shrink, profitBeforeTax: revenue - cogs + ship - opex - shrink, refunds, flashSaleDiscount: flashDisc } };
}
route('GET', '/api/v1/admin/reports/gross-profit', (c) => {
  requireRole(c, ['admin']);
  return grossProfit(String(c.query.from), String(c.query.to));
});
route('GET', '/api/v1/admin/reports/cashflow', (c) => {
  requireRole(c, ['admin']);
  const s = db();
  const from = String(c.query.from);
  const to = String(c.query.to);
  const posted = s.cash.filter((t) => (t.status ?? 'POSTED') === 'POSTED');
  const accounts = ACCS.map((code) => {
    const sign = (t: (typeof posted)[0]) => (t.direction === 'IN' ? t.amount : -t.amount);
    const opening = posted.filter((t) => t.account === code && vnParts(Date.parse(t.createdAt)).date < from).reduce((a, t) => a + sign(t), 0);
    const inK = posted.filter((t) => t.account === code && inRange(t.createdAt, from, to));
    const inflow = inK.filter((t) => t.direction === 'IN').reduce((a, t) => a + t.amount, 0);
    const outflow = inK.filter((t) => t.direction === 'OUT').reduce((a, t) => a + t.amount, 0);
    return { code, name: ACCOUNT_LABEL[code], opening, inflow, outflow, closing: opening + inflow - outflow };
  });
  const cat = new Map<string, { category: string; label: string; direction: 'IN' | 'OUT'; amount: number }>();
  for (const t of posted.filter((t) => inRange(t.createdAt, from, to) && t.account !== 'COD_CLEARING' && t.category !== 'DOI_SOAT_COD')) {
    const k = `${t.category}:${t.direction}`;
    const e = cat.get(k) ?? { category: t.category, label: CASH_CATEGORY_LABEL[t.category] ?? t.category, direction: t.direction, amount: 0 };
    e.amount += t.amount;
    cat.set(k, e);
  }
  const net = accounts.filter((a) => a.code !== 'COD_CLEARING').reduce((a, x) => a + x.inflow - x.outflow, 0);
  return { from, to, accounts, netCashflow: net, byCategory: [...cat.values()].sort((a, b) => b.amount - a.amount) };
});
/** Đối chiếu Đơn ↔ Phiếu ↔ Tiền ↔ Kho (18.14) — chỉ liệt kê bản ghi lệch */
route('GET', '/api/v1/admin/reports/reconciliation', (c) => {
  requireRole(c, ['admin']);
  const s = db();
  const issues: { check: string; orderCode?: string; receiptNo?: string; productName?: string; detail: string }[] = [];
  const postPrep = ['PREPARING', 'READY_FOR_PICKUP', 'SHIPPING', 'DELIVERED', 'COMPLETED'];
  const recent = s.orders.filter((o) => Date.now() - Date.parse(o.createdAt) < 10 * 86_400_000 || s.receipts.some((r) => r.orderId === o.id));
  for (const o of recent) {
    const issued = s.receipts.filter((r) => r.orderId === o.id && r.status === 'ISSUED');
    if (postPrep.includes(o.status) && s.receipts.some((r) => r.orderId === o.id) && !issued.length) issues.push({ check: 'ORDER_RECEIPT', orderCode: o.code, detail: 'Đơn đã chuẩn bị nhưng không có phiếu ISSUED' });
    if (issued.length > 1) issues.push({ check: 'ORDER_RECEIPT', orderCode: o.code, detail: `Có ${issued.length} phiếu ISSUED` });
    if (issued[0] && issued[0].snapshot.grandTotal !== o.total) issues.push({ check: 'ORDER_RECEIPT', orderCode: o.code, receiptNo: issued[0].receiptNo, detail: 'Tổng tiền phiếu khác tổng đơn' });
    if (o.paymentStatus === 'PAID' || o.paymentStatus === 'REFUNDED') {
      const cin = s.cash.filter((t) => t.refType === 'order' && t.refId === o.id && t.direction === 'IN' && (t.category === 'THU_BAN_HANG' || t.category === 'THU_PHI_GIAO')).reduce((a, t) => a + t.amount, 0);
      if (cin !== o.total) issues.push({ check: 'ORDER_CASH', orderCode: o.code, detail: `Sổ quỹ ghi thu ${cin.toLocaleString('vi-VN')} đ ≠ tổng đơn ${o.total.toLocaleString('vi-VN')} đ` });
    }
    if (o.paymentStatus === 'REFUNDED' && !s.cash.some((t) => t.refId === o.id && t.category === 'CHI_HOAN_TIEN')) issues.push({ check: 'ORDER_CASH', orderCode: o.code, detail: 'Đã hoàn tiền nhưng không có dòng CHI_HOAN_TIEN' });
    if (postPrep.includes(o.status) && s.receipts.some((r) => r.orderId === o.id)) {
      for (const it of o.items) {
        const out = -s.movements.filter((m) => m.refType === 'order' && m.refId === o.id && m.productId === it.productId && m.type === 'XUAT_BAN').reduce((a, m) => a + m.qty, 0);
        if (out !== it.qty) issues.push({ check: 'ORDER_STOCK', orderCode: o.code, productName: it.name, detail: `Sổ kho xuất ${out} ≠ số lượng đơn ${it.qty}` });
      }
    }
  }
  for (const r of s.receipts) {
    if (r.printCount > 3) issues.push({ check: 'RECEIPT_ANOMALY', receiptNo: r.receiptNo, detail: `In lại ${r.printCount} lần (> 3)` });
  }
  // dãy số phiếu không được thiếu
  const byDay = new Map<string, number[]>();
  for (const r of s.receipts) {
    const [, d, n] = r.receiptNo.split('-');
    byDay.set(d, [...(byDay.get(d) ?? []), Number(n)]);
  }
  for (const [d, ns] of byDay) {
    const max = Math.max(...ns);
    for (let i = 1; i <= max; i++) if (!ns.includes(i)) issues.push({ check: 'RECEIPT_ANOMALY', receiptNo: `PBH-${d}-${String(i).padStart(4, '0')}`, detail: 'Thiếu số phiếu trong dãy' });
  }
  return issues;
});
route('GET', '/api/v1/admin/reports/tax', (c) => {
  requireRole(c, ['admin']);
  const s = db();
  const today = vnParts().date;
  const q = String(c.query.quarter || `${today.slice(0, 4)}-Q${Math.ceil(Number(today.slice(5, 7)) / 3)}`);
  const [y, qq] = q.split('-Q');
  const m0 = (Number(qq) - 1) * 3 + 1;
  const from = `${y}-${String(m0).padStart(2, '0')}-01`;
  const to = `${y}-${String(m0 + 2).padStart(2, '0')}-31`;
  const map = new Map<string, { taxCategory: string; revenue: number; rate: number; vat: number }>();
  for (const o of s.orders.filter((o) => recognized(o) && inRange(o.deliveredAt, from, to))) {
    for (const i of o.items) {
      const tc = s.products.find((p) => p.id === i.productId)?.taxCategory ?? 'KHAC';
      const e = map.get(tc) ?? { taxCategory: tc, revenue: 0, rate: i.vatRate, vat: 0 };
      e.revenue += i.lineTotal;
      e.vat += i.vatAmount; // đọc snapshot, không đọc cấu hình hiện tại (21.2)
      map.set(tc, e);
    }
  }
  const cumulative = s.orders.filter((o) => recognized(o) && o.deliveredAt!.startsWith(y)).reduce((a, o) => a + o.subtotal, 0);
  return { profile: String(s.settings.taxProfile), quarter: q, byCategory: [...map.values()], cumulativeYear: cumulative, threshold: s.tax.threshold, ratio: cumulative / s.tax.threshold };
});
route('GET', '/api/v1/admin/reports/kpi', (c) => {
  requireRole(c, ['admin']);
  const s = db();
  const days = Number(c.query.days ?? 7);
  const to = vnParts().date;
  const from = addDays(to, -(days - 1));
  const gp = grossProfit(from, to).totals;
  const created = s.orders.filter((o) => inRange(o.createdAt, from, to));
  const rec = s.orders.filter((o) => recognized(o) && inRange(o.deliveredAt, from, to));
  const begin = s.analytics.filter((e) => e.eventName === 'begin_checkout' && inRange(e.at, from, to)).length;
  const conv = begin ? created.length / begin : null;
  const cancel = created.length ? created.filter((o) => o.status === 'CANCELLED').length / created.length : 0;
  const shrinkRate = gp.cogs ? gp.shrinkage / gp.cogs : 0;
  const guest = created.length ? created.filter((o) => o.channel === 'GUEST').length / created.length : 0;
  const fake = created.length ? created.filter((o) => o.isFake).length / created.length : 0;
  const near = s.batches.filter((b) => batchRemaining(b.id) > 0 && daysLeft(b.expiryDate) <= 2 && daysLeft(b.expiryDate) >= 0);
  const custs = new Map<number, number>();
  s.orders.filter((o) => o.customerId && Date.now() - Date.parse(o.createdAt) < 30 * 86_400_000).forEach((o) => custs.set(o.customerId!, (custs.get(o.customerId!) ?? 0) + 1));
  const ret = custs.size ? [...custs.values()].filter((n) => n >= 2).length / custs.size : 0;
  const asks = s.aiLogs.filter((l) => l.entryPoint === 'ask');
  const fb = asks.length ? asks.filter((l) => l.fallback).length / asks.length : 0;
  const fl = s.flashSessions.filter((f) => f.status === 'ENDED' && inRange(f.startAt, from, to));
  const quota = fl.flatMap((f) => f.items).reduce((a, i) => a + i.quota, 0);
  const sold = fl.flatMap((f) => f.items).reduce((a, i) => a + i.sold, 0);
  const pct = (v: number) => `${(v * 100).toFixed(1).replace('.', ',')}%`;
  const vnd = (v: number) => `${Math.round(v).toLocaleString('vi-VN')} đ`;
  const rows: KpiRow[] = [
    { key: 'revenue', label: 'Doanh thu thuần', value: vnd(gp.netRevenue), formula: 'Σ dòng hàng đơn đã giao − hoàn tiền (20.4)', status: 'ok' },
    { key: 'orders', label: 'Số đơn đã giao · AOV', value: `${rec.length} đơn · ${vnd(rec.length ? gp.netRevenue / rec.length : 0)}`, formula: 'AOV = doanh thu thuần ÷ số đơn đã giao', status: 'ok' },
    { key: 'conversion', label: 'Tỷ lệ chuyển đổi checkout', value: conv == null ? 'Chưa đủ dữ liệu' : pct(conv), formula: 'Đơn tạo ÷ sự kiện begin_checkout', status: conv != null && conv < 0.3 ? 'warn' : 'ok', threshold: '< 30%' },
    { key: 'cancel', label: 'Tỷ lệ hủy', value: pct(cancel), formula: 'Đơn CANCELLED ÷ đơn tạo', status: cancel > 0.15 ? 'danger' : 'ok', threshold: '> 15%' },
    { key: 'margin', label: 'Biên lãi gộp', value: pct(gp.grossMargin), formula: 'Lãi gộp ÷ doanh thu thuần', status: gp.grossMargin < 0.15 ? 'warn' : 'ok', threshold: '< 15%' },
    { key: 'shrink', label: 'Tỷ lệ hao hụt', value: pct(shrinkRate), formula: 'Giá trị hủy + thiếu kiểm kê ÷ giá vốn', status: shrinkRate > 0.05 ? 'warn' : 'ok', threshold: '> 5%' },
    { key: 'near', label: 'Lô sắp hết hạn (≤ 2 ngày)', value: `${near.length} lô`, formula: 'Số lô còn hàng, hạn ≤ 2 ngày', status: near.length ? 'warn' : 'ok', threshold: 'Có bất kỳ lô nào' },
    { key: 'return', label: 'Khách quay lại (30 ngày)', value: pct(ret), formula: 'Khách ≥ 2 đơn ÷ khách có đơn', status: 'ok' },
    { key: 'flash', label: 'Flash sale: tỷ lệ bán hết suất', value: quota ? pct(sold / quota) : '—', formula: 'Suất đã bán ÷ tổng suất các phiên đã kết thúc', status: quota && sold / quota < 0.5 ? 'warn' : 'ok', threshold: '< 50%' },
    { key: 'guest', label: 'Đơn khách vãng lai · đơn ảo', value: `${pct(guest)} · ${pct(fake)}`, formula: 'Đơn không tài khoản ÷ tổng; đơn bị đánh dấu ảo ÷ tổng', status: fake > 0.05 ? 'warn' : 'ok', threshold: 'Đơn ảo > 5%' },
    { key: 'ai', label: 'Tỷ lệ AI quay về quy tắc', value: asks.length ? pct(fb) : '—', formula: 'Lượt fallback ÷ lượt hỏi tự do', status: fb > 0.2 ? 'warn' : 'ok', threshold: '> 20%' },
  ];
  return rows;
});
route('GET', '/api/v1/admin/reports/stock-summary', (c) => {
  requireRole(c, ['admin', 'warehouse']);
  const s = db();
  const from = String(c.query.from);
  const to = String(c.query.to);
  return s.products.map((p) => {
    const mv = s.movements.filter((m) => m.productId === p.id);
    const day = (m: (typeof mv)[0]) => vnParts(Date.parse(m.createdAt)).date;
    const avg = balance(p.id).avgCost;
    const openingQty = mv.filter((m) => day(m) < from).reduce((a, m) => a + m.qty, 0);
    const k = mv.filter((m) => day(m) >= from && day(m) <= to);
    const inQty = k.filter((m) => m.qty > 0).reduce((a, m) => a + m.qty, 0);
    const outQty = -k.filter((m) => m.qty < 0).reduce((a, m) => a + m.qty, 0);
    const inValue = k.filter((m) => m.qty > 0).reduce((a, m) => a + m.qty * (m.unitCost ?? avg), 0);
    const outValue = -k.filter((m) => m.qty < 0).reduce((a, m) => a + m.qty * (m.unitCost ?? avg), 0);
    const closingQty = openingQty + inQty - outQty;
    return { productId: p.id, name: p.name, openingQty, inQty, outQty, closingQty, openingValue: openingQty * avg, inValue, outValue, closingValue: closingQty * avg };
  });
});
route('GET', '/api/v1/admin/reports/flash-sales', (c) => {
  requireRole(c, ['admin']);
  ensureFlashSessions();
  return db()
    .flashSessions.filter((f) => f.status !== 'SCHEDULED')
    .map((f) => {
      const quota = f.items.reduce((a, i) => a + i.quota, 0);
      const sold = f.items.reduce((a, i) => a + i.sold, 0);
      return { session: f.name, date: vnParts(Date.parse(f.startAt)).date, quota, sold, revenue: f.items.reduce((a, i) => a + i.sold * i.salePrice, 0), sellThrough: quota ? sold / quota : 0 };
    })
    .reverse();
});
route('POST', '/api/v1/admin/exports/log', (c) => {
  const u = requireRole(c, ['admin']);
  audit(u, 'export.csv', 'export', String(c.body.report), undefined, { rows: c.body.rowCount });
  return undefined;
});

/* ------------------------------------------------------------ hệ thống (nhóm 11) */
route('GET', '/api/v1/admin/staff', (c) => {
  requireRole(c, ['admin']);
  return db().users.filter((u) => u.role !== 'customer').map((u) => ({ id: u.id, username: u.username ?? null, phone: u.phone ?? null, email: u.email || null, fullName: u.fullName, role: u.role, status: u.status, createdAt: u.createdAt ?? nowIso() }));
});
route('POST', '/api/v1/admin/staff', (c) => {
  const u = requireRole(c, ['admin']);
  const s = db();
  const username = String(c.body.username ?? '').trim().toLowerCase();
  const phone = normalizePhone(String(c.body.phone ?? ''));
  const fe: Record<string, string> = {};
  if (String(c.body.fullName ?? '').trim().length < 2) fe.fullName = 'Nhập họ tên';
  if (!USERNAME_RE.test(username)) fe.username = 'Tên tài khoản chưa đúng';
  if (!isValidPhone(phone)) fe.phone = 'Số điện thoại chưa đúng';
  if (!['admin', 'sales', 'warehouse'].includes(c.body.role)) fe.role = 'Chọn vai trò: quản trị, bán hàng hoặc kho';
  if (!PASSWORD_RE.test(String(c.body.tempPassword ?? ''))) fe.tempPassword = 'Mật khẩu tạm tối thiểu 8 ký tự, có chữ và số';
  if (Object.keys(fe).length) fail(422, 'VALIDATION_ERROR', 'Dữ liệu chưa hợp lệ', fe);
  const cf: Record<string, string> = {};
  if (s.users.some((x) => x.username?.toLowerCase() === username)) cf.username = 'Tên tài khoản đã được dùng';
  if (s.users.some((x) => x.phone === phone)) cf.phone = 'Số điện thoại đã được đăng ký';
  if (Object.keys(cf).length) fail(409, 'CONFLICT', 'Thông tin đã được dùng cho tài khoản khác', cf);
  const st = {
    id: nextId('users'), username, phone, email: '', fullName: String(c.body.fullName).trim(), role: c.body.role, status: 'active' as const,
    createdAt: nowIso(), passwordHash: `plain:${String(c.body.tempPassword)}`, failedLogins: 0,
  };
  s.users.push(st);
  audit(u, 'staff.create', 'user', st.id, undefined, { username, role: st.role });
  return { created: true, id: st.id, username, phone, email: null, fullName: st.fullName, role: st.role, status: st.status, createdAt: st.createdAt };
});
route('PATCH', '/api/v1/admin/users/:id/status', (c) => {
  const u = requireRole(c, ['admin']);
  const t = db().users.find((x) => x.id === Number(c.params.id)) ?? fail(404, 'NOT_FOUND', 'Không tìm thấy');
  if (t.id === u.id) fail(409, 'SELF', 'Không tự khóa chính mình');
  const before = t.status;
  t.status = c.body.status;
  audit(u, 'user.status', 'user', t.id, { status: before }, { status: t.status });
  return undefined;
});
route('PATCH', '/api/v1/admin/users/:id/role', (c) => {
  const u = requireRole(c, ['admin']);
  const t = db().users.find((x) => x.id === Number(c.params.id)) ?? fail(404, 'NOT_FOUND', 'Không tìm thấy');
  const before = t.role;
  t.role = c.body.role;
  audit(u, 'user.role', 'user', t.id, { role: before }, { role: t.role });
  return undefined;
});
route('GET', '/api/v1/admin/audit-logs', (c) => {
  requireRole(c, ['admin']);
  let list = db().audit;
  if (c.query.actor) list = list.filter((a) => a.actor.includes(String(c.query.actor)));
  if (c.query.action) list = list.filter((a) => a.action.includes(String(c.query.action)));
  return paginate(list, Number(c.query.page ?? 1), 30);
});
route('GET', '/api/v1/admin/settings', (c) => {
  requireRole(c, ['admin']);
  return db().settings;
});
route('PUT', '/api/v1/admin/settings', (c) => {
  const u = requireRole(c, ['admin']);
  const s = db();
  const before = { ...s.settings };
  // Đổi tax profile chỉ ảnh hưởng đơn tạo sau thời điểm đổi (TC-TAX-03) — đơn cũ giữ snapshot
  s.settings = { ...s.settings, ...c.body };
  audit(u, 'settings.update', 'settings', 'store', { taxProfile: before.taxProfile, storeName: before.storeName }, { taxProfile: s.settings.taxProfile, storeName: s.settings.storeName });
  return s.settings;
});
route('GET', '/api/v1/admin/tax-profiles', (c) => {
  requireRole(c, ['admin']);
  return db().tax.profiles;
});
/** Chỉ có ở mock: dựng lại dữ liệu demo (checklist 27.6 "reset dữ liệu demo") */
route('POST', '/api/v1/admin/demo/reset', (c) => {
  requireRole(c, ['admin']);
  resetDb();
  return { ok: true };
});

/** Mock API công khai: catalog, storefront, flash sale, giao hàng, giỏ (quote), công thức, AI, nội dung */
import { db, fail, nextId, nowIso, vnParts } from '../db';
import { paginate, rateLimit, route } from '../router';
import { balance } from '../logic/inventory';
import { findWard, flashFor, linePrice, pickupTimes, runningSessions, shippingFee, slotList } from '../logic/pricing';
import { toProduct } from '../logic/present';
import { menusFor, parseQuestion, recipeDetail, recipeStats, scrubPii, suggestForCart, suggestForProduct, toSummary, visibleRecipes } from '../logic/recipes';
import { priceDraft } from '../logic/orders';
import { MAX_QTY_PER_LINE, type CartLine, type CartView } from '@/models/cart';
import type { Category } from '@/models/catalog';
import type { TUser } from '../types';

const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd');

/* ------------------------------------------------------------ danh mục */
route('GET', '/api/v1/categories', () => {
  const s = db();
  const all = s.categories.filter((c) => c.status === 'ACTIVE').sort((a, b) => a.sortOrder - b.sortOrder);
  return all
    .filter((c) => c.parentId === null)
    .map<Category>((c) => ({ ...c, children: all.filter((x) => x.parentId === c.id) }));
});

function categoryIds(slug?: string) {
  if (!slug) return null;
  const s = db();
  const c = s.categories.find((x) => x.slug === slug);
  if (!c) return new Set<number>();
  return new Set([c.id, ...s.categories.filter((x) => x.parentId === c.id).map((x) => x.id)]);
}

/* ------------------------------------------------------------ sản phẩm */
route('GET', '/api/v1/products', ({ query: q }) => {
  const s = db();
  const cats = categoryIds(q.category as string | undefined);
  const term = q.q ? norm(String(q.q)) : '';
  let list = s.products.filter((p) => p.status === 'ACTIVE');
  if (cats) list = list.filter((p) => cats.has(p.categoryId));
  if (term) list = list.filter((p) => norm(`${p.name} ${p.shortDescription} ${p.origin}`).includes(term));
  if (q.origin) list = list.filter((p) => norm(p.origin).includes(norm(String(q.origin))));
  if (String(q.certified) === 'true') list = list.filter((p) => p.certifications.length > 0);
  if (String(q.onSale) === 'true') list = list.filter((p) => flashFor(p.id));
  if (String(q.inStock) === 'true') list = list.filter((p) => balance(p.id).available > 0);
  if (q.minPrice) list = list.filter((p) => p.price >= Number(q.minPrice));
  if (q.maxPrice) list = list.filter((p) => p.price <= Number(q.maxPrice));
  const sold = (id: number) => s.movements.filter((m) => m.productId === id && m.type === 'XUAT_BAN').reduce((a, m) => a - m.qty, 0);
  const sorters: Record<string, (a: (typeof list)[0], b: (typeof list)[0]) => number> = {
    price_asc: (a, b) => a.price - b.price || a.id - b.id,
    price_desc: (a, b) => b.price - a.price || a.id - b.id,
    newest: (a, b) => b.createdAt.localeCompare(a.createdAt) || a.id - b.id,
    name: (a, b) => a.name.localeCompare(b.name, 'vi'),
    popular: (a, b) => sold(b.id) - sold(a.id) || a.id - b.id,
  };
  list = [...list].sort(sorters[String(q.sort ?? 'popular')] ?? sorters.popular);
  // hàng hết hiện mờ, xếp cuối (18.4)
  list.sort((a, b) => Number(balance(a.id).available <= 0) - Number(balance(b.id).available <= 0));
  const pg = paginate(list, Number(q.page ?? 1), Number(q.pageSize ?? 24));
  return { ...pg, items: pg.items.map((p) => toProduct(p, true)) };
});

route('GET', '/api/v1/products/:slug', ({ params }) => {
  const p = db().products.find((x) => x.slug === params.slug && x.status !== 'DRAFT');
  if (!p || p.status === 'HIDDEN') fail(404, 'NOT_FOUND', 'Không tìm thấy sản phẩm');
  return toProduct(p!, true);
});

route('GET', '/api/v1/products/:slug/related', ({ params }) => {
  const s = db();
  const p = s.products.find((x) => x.slug === params.slug) ?? fail(404, 'NOT_FOUND', 'Không tìm thấy sản phẩm');
  // "Thường được mua cùng": từ công thức chung nguyên liệu (18.12)
  const ids = new Map<number, number>();
  for (const r of s.recipes.filter((r) => r.ingredients.some((i) => i.productId === p.id)))
    for (const i of r.ingredients) if (i.productId && i.productId !== p.id && !i.isPantry) ids.set(i.productId, (ids.get(i.productId) ?? 0) + 1);
  return [...ids.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([id]) => s.products.find((x) => x.id === id)!)
    .filter((x) => x && x.status === 'ACTIVE')
    .slice(0, 8)
    .map((x) => toProduct(x));
});

route('GET', '/api/v1/products/:slug/reviews', ({ params, query }) => {
  const s = db();
  const p = s.products.find((x) => x.slug === params.slug) ?? fail(404, 'NOT_FOUND', 'Không tìm thấy sản phẩm');
  const list = s.reviews
    .filter((r) => r.productId === p.id && r.status === 'APPROVED')
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .map((r) => {
      const u = s.users.find((x) => x.id === r.customerId);
      const nm = u?.fullName ?? 'Khách';
      return { id: r.id, productId: r.productId, authorName: nm.split(' ').slice(-1)[0] + ' ' + nm[0] + '.', rating: r.rating, content: r.content, reply: r.reply, createdAt: r.createdAt };
    });
  return paginate(list, Number(query.page ?? 1), Number(query.pageSize ?? 10));
});

route('GET', '/api/v1/search/suggest', ({ query }) => {
  const term = norm(String(query.q ?? ''));
  if (term.length < 2) return { products: [], recipes: [] };
  const s = db();
  return {
    products: s.products.filter((p) => p.status === 'ACTIVE' && norm(p.name).includes(term)).slice(0, 6).map((p) => toProduct(p)),
    recipes: visibleRecipes().filter((r) => norm(r.name).includes(term)).slice(0, 3).map((r) => ({ slug: r.slug, name: r.name })),
  };
});

/* ------------------------------------------------------------ storefront hôm nay + flash sale */
route('GET', '/api/v1/storefront/today', () => {
  const s = db();
  const today = vnParts().date;
  const fresh = s.batches.filter((b) => vnParts(Date.parse(b.receivedAt)).date >= today || Date.now() - Date.parse(b.receivedAt) < 36 * 3_600_000);
  const sup = new Set(fresh.map((b) => s.products.find((p) => p.id === b.productId)?.supplierId));
  const running = runningSessions()[0];
  const next = s.flashSessions.filter((f) => f.status === 'SCHEDULED').sort((a, b) => a.startAt.localeCompare(b.startAt))[0];
  const onSale = running ? running.items.filter((i) => i.sold < i.quota).length : 0;
  const { hour } = vnParts();
  const cutoff = s.delivery.cutoffHour;
  const n = new Set(fresh.map((b) => b.productId)).size;
  const when = hour < cutoff ? `Đặt trước ${cutoff}:00 giao trong chiều nay.` : 'Đơn đặt bây giờ giao từ sáng mai.';
  return {
    date: nowIso(),
    newArrivals: n,
    supplierCount: sup.size,
    onSaleCount: onSale,
    freeShipThreshold: s.delivery.freeThreshold,
    cutoffHour: cutoff,
    headline: `Sáng nay quầy về ${n} mặt hàng mới từ ${sup.size} nhà cung cấp${running ? `, ${running.name.toLowerCase()} đang giảm giá ${onSale} món` : ''}. ${when}`,
    runningSession: running ? { id: running.id, name: running.name, slot: running.slot, endsAt: running.endAt } : null,
    nextSession: next ? { id: next.id, name: next.name, slot: next.slot, startsAt: next.startAt } : null,
  };
});

route('GET', '/api/v1/flash-sales/current', () => {
  const s = db();
  const running = runningSessions();
  const upcoming = s.flashSessions.filter((f) => f.status === 'SCHEDULED').sort((a, b) => a.startAt.localeCompare(b.startAt)).slice(0, 2);
  return [...running, ...upcoming].map((f) => ({
    id: f.id,
    name: f.name,
    slot: f.slot,
    startAt: f.startAt,
    endAt: f.endAt,
    status: f.status,
    items: f.items.map((i) => {
      const p = s.products.find((x) => x.id === i.productId)!;
      return { productId: i.productId, product: toProduct(p), salePrice: i.salePrice, regularPrice: p.price, quota: i.quota, sold: i.sold, perCustomerLimit: i.perCustomerLimit };
    }),
  }));
});

/* ------------------------------------------------------------ giao hàng */
route('GET', '/api/v1/delivery/areas', () => db().delivery.areas);

route('GET', '/api/v1/delivery/options', ({ query }) => {
  const s = db();
  const found = findWard(String(query.wardCode ?? ''));
  const subtotal = Number(query.subtotal ?? 0);
  const { slots, cutoffPassed } = slotList();
  const served = Boolean(found?.ward.served);
  const { hour } = vnParts();
  const open = hour >= 7 && hour < 19;
  return {
    area: found ? { provinceCode: found.province.code, provinceName: found.province.name, wardCode: found.ward.code, wardName: found.ward.name } : null,
    served,
    types: [
      { type: 'SLOT', label: 'Giao theo khung giờ', fee: shippingFee('SLOT', subtotal), available: served, reason: served ? undefined : 'Ngoài vùng phục vụ' },
      { type: 'PICKUP', label: 'Nhận tại cửa hàng', fee: 0, available: true },
      {
        type: 'EXPRESS',
        label: 'Giao nhanh 2 giờ',
        fee: s.delivery.expressFee,
        available: served && Boolean(found?.ward.express) && s.delivery.expressEnabled && open,
        reason: !found?.ward.express ? 'Chỉ khu vực gần cửa hàng' : !open ? 'Ngoài giờ mở cửa' : undefined,
      },
    ],
    slots: slots.filter((x) => x.available),
    pickupTimes: pickupTimes(),
    freeThreshold: s.delivery.freeThreshold,
    cutoffHour: s.delivery.cutoffHour,
    cutoffPassed,
    storeAddress: String(s.settings.address),
  };
});

/* ------------------------------------------------------------ giỏ: server xác minh giá/tồn (FR-05) */
export function cartView(items: { productId: number; qty: number }[], user: TUser | null): CartView {
  const s = db();
  const warnings: string[] = [];
  const lines: CartLine[] = [];
  for (const it of items) {
    const p = s.products.find((x) => x.id === it.productId);
    if (!p || p.status !== 'ACTIVE') {
      warnings.push('Một món trong giỏ đã ngừng bán và được bỏ ra.');
      continue;
    }
    const avail = balance(p.id).available;
    const maxQty = Math.min(MAX_QTY_PER_LINE, avail);
    let qty = it.qty;
    let warning: string | null = null;
    if (avail <= 0) warning = 'Tạm hết hàng';
    else if (qty > avail) {
      warning = `Chỉ còn ${avail} ${p.sellUnit}`;
      qty = avail;
    }
    const lp = linePrice(p, Math.max(1, qty), user?.phone, user?.id ?? null);
    if (lp.note) warning = warning ?? lp.note;
    lines.push({
      productId: p.id,
      product: toProduct(p),
      qty,
      unitPrice: lp.unitPrice,
      regularPrice: p.price,
      isFlashSale: lp.isFlashSale,
      flashEndsAt: lp.endsAt,
      lineTotal: lp.unitPrice * qty,
      maxQty,
      warning,
    });
  }
  const subtotal = lines.reduce((a, l) => a + l.lineTotal, 0);
  return {
    lines,
    itemCount: lines.reduce((a, l) => a + l.qty, 0),
    subtotal,
    freeShipThreshold: s.delivery.freeThreshold,
    freeShipRemaining: Math.max(0, s.delivery.freeThreshold - subtotal),
    shippingFeeEstimate: subtotal ? shippingFee('SLOT', subtotal) : 0,
    warnings,
  };
}

route('POST', '/api/v1/cart/quote', ({ body, user }) => cartView((body.items ?? []).slice(0, 60), user));

/* ------------------------------------------------------------ preview đơn (cả khách vãng lai) */
route('POST', '/api/v1/orders/preview', ({ body, user }) => {
  const d = priceDraft({ items: body.items ?? [], deliveryType: body.deliveryType, phone: body.phone, wardCode: body.wardCode }, user?.id ?? null);
  const changed = (body.knownTotal != null && body.knownTotal !== d.total) || d.lines.some((l) => l.warning);
  return { ...d, requiresReconfirm: Boolean(changed) };
});

/* ------------------------------------------------------------ công thức */
route('GET', '/api/v1/recipes', ({ query: q }) => {
  let list = visibleRecipes();
  if (q.q) list = list.filter((r) => norm(r.name + ' ' + r.description).includes(norm(String(q.q))));
  if (q.dishType) list = list.filter((r) => r.dishType === q.dishType);
  if (String(q.vegetarian) === 'true') list = list.filter((r) => r.isVegetarian);
  if (String(q.quick) === 'true') list = list.filter((r) => r.cookMinutes <= 20);
  if (String(q.fullBuyOnly) === 'true') list = list.filter((r) => recipeStats(r).fullBuy);
  if (q.productId) list = list.filter((r) => r.ingredients.some((i) => i.productId === Number(q.productId)));
  if (q.tag) list = list.filter((r) => r.tags.includes(String(q.tag)));
  return list.sort((a, b) => recipeStats(b).score - recipeStats(a).score).map(toSummary);
});

route('GET', '/api/v1/recipes/suggest', ({ query }) => suggestForProduct(Number(query.productId)));
route('POST', '/api/v1/recipes/suggest-for-cart', ({ body }) => suggestForCart((body.items ?? []).map((i: { productId: number }) => i.productId)));

route('GET', '/api/v1/recipes/:slug', ({ params, query }) => {
  const r = db().recipes.find((x) => x.slug === params.slug && x.status === 'PUBLISHED') ?? fail(404, 'NOT_FOUND', 'Không tìm thấy công thức');
  const servings = Math.min(10, Math.max(1, Number(query.servings ?? r.defaultServings)));
  return recipeDetail(r, servings);
});

route('POST', '/api/v1/recipes/track-add', ({ body }) => {
  const s = db();
  s.aiLogs.unshift({ id: nextId('ailog'), createdAt: nowIso(), entryPoint: 'recipe_add_all', latencyMs: 0, usedLlm: false, fallback: false, recipeIdsShown: [Number(body.recipeId)], addedToCart: true });
  return { ok: true };
});

/** /ai/suggest — bản mock dùng bộ quy tắc; BE thật gọi Gemini (timeout 5s, fallback quy tắc) */
route('POST', '/api/v1/ai/suggest', ({ body, headers }) => {
  const s = db();
  if (!s.settings.aiFreeAskEnabled) fail(503, 'AI_DISABLED', 'Tính năng hỏi tự do đang tạm tắt. Bạn vẫn xem được gợi ý theo nguyên liệu.');
  const q = String(body.question ?? '').trim();
  if (q.length < 3) fail(422, 'VALIDATION', 'Hãy mô tả bữa ăn bạn muốn nấu', { question: 'Ít nhất 3 ký tự' });
  rateLimit(`ai:${headers.Authorization ?? 'anon'}`, 10, 3_600_000); // 10 câu/giờ (TC-AI-04)
  const t0 = performance.now();
  const clean = scrubPii(q);
  const c = parseQuestion(clean);
  const { servings, menus } = menusFor(c);
  s.aiLogs.unshift({ id: nextId('ailog'), createdAt: nowIso(), entryPoint: 'ask', latencyMs: Math.round(performance.now() - t0), usedLlm: false, fallback: true, recipeIdsShown: menus.flatMap((m) => m.recipes.map((r) => r.recipe.id)), addedToCart: false });
  return {
    criteria: { servings, budget_vnd: c.budget_vnd, exclude: c.exclude, dish_types: c.dish_types, max_minutes: c.max_minutes },
    menus,
    usedLlm: false,
    fallback: true,
    notice: clean !== q ? 'Thông tin cá nhân trong câu hỏi đã được ẩn trước khi xử lý.' : 'Gợi ý theo bộ quy tắc của cửa hàng (bản demo chưa nối Gemini).',
  };
});

/* ------------------------------------------------------------ nội dung */
route('GET', '/api/v1/content/pages/:slug', ({ params }) => {
  const p = db().pages[params.slug];
  if (!p || p.status !== 'PUBLISHED') fail(404, 'NOT_FOUND', 'Không tìm thấy trang');
  return p;
});
route('GET', '/api/v1/content/faq', () => db().faq);
route('GET', '/api/v1/content/store', () => {
  const st = db().settings;
  return { storeName: st.storeName, brand: st.brand, hotline: st.hotline, zaloUrl: st.zaloUrl, messengerUrl: st.messengerUrl, email: st.email, address: st.address, supportHours: st.supportHours, map: st.map };
});
route('POST', '/api/v1/contact-messages', ({ body }) => {
  const s = db();
  const errs: Record<string, string> = {};
  if (!body.name || String(body.name).trim().length < 2) errs.name = 'Nhập họ tên';
  if (!body.message || String(body.message).trim().length < 10) errs.message = 'Nội dung ít nhất 10 ký tự';
  if (Object.keys(errs).length) fail(422, 'VALIDATION', 'Thông tin chưa hợp lệ', errs);
  const id = nextId('contact');
  const code = `${body.kind === 'COMPLAINT' ? 'KN' : 'LH'}-${vnParts().date.replace(/-/g, '')}-${String(id).padStart(4, '0')}`;
  s.contactMessages.unshift({ id, trackingCode: code, name: String(body.name), contact: String(body.contact), kind: body.kind, orderCode: body.orderCode, message: String(body.message).slice(0, 1000), status: 'NEW', createdAt: nowIso() });
  return { trackingCode: code };
});
route('POST', '/api/v1/analytics/events', ({ body }) => {
  const s = db();
  s.analytics.push({ eventName: String(body.eventName), productId: body.productId, value: body.value, sessionId: String(body.sessionId), at: nowIso() });
  if (s.analytics.length > 3000) s.analytics.splice(0, 500);
  return undefined;
});

/* health (giống BE) */
route('GET', '/health/live', () => ({ status: 'ok' }));
route('GET', '/health/ready', () => ({ status: 'ok', db: 'mock' }));

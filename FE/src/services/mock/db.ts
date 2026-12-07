/**
 * Mock DB — nạp dữ liệu mẫu từ DA (src/services/mock/data/*.json, đồng bộ bằng `npm run sync-seed`),
 * dời toàn bộ mốc thời gian về "hôm nay", lưu trạng thái vào localStorage để các tab cửa hàng và
 * back-office thấy cùng một dữ liệu. Chỉ dùng khi VITE_USE_MOCK=true.
 */
import categories from './data/categories.json';
import suppliers from './data/suppliers.json';
import products from './data/products.json';
import recipes from './data/recipes.json';
import customers from './data/customers.json';
import staff from './data/staff.json';
import orders from './data/orders.json';
import batches from './data/batches.json';
import goodsReceipts from './data/goods_receipts.json';
import movements from './data/stock_movements.json';
import cash from './data/cash_transactions.json';
import cod from './data/cod_settlements.json';
import reviews from './data/reviews.json';
import settings from './data/settings.json';
import delivery from './data/delivery.json';
import tax from './data/tax.json';
import flashTemplate from './data/flash_sale_template.json';
import content from './data/content.json';
import type { TOrder, TState } from './types';

const STORE_KEY = 'cs.mock.db.v5';
/** Mật khẩu chung của tài khoản demo (nhân viên + khach@demo) — trùng BE scripts/seed.py */
export const DEMO_PASSWORD = 'Demo@1234';
const ANCHOR = Date.parse('2026-10-18T07:00:00+07:00');
const DAY = 86_400_000;

/* --------------------------------------------------------- thời gian theo giờ Việt Nam */
export function vnParts(ts = Date.now()) {
  const p = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Ho_Chi_Minh', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false,
  }).formatToParts(new Date(ts));
  const g = (t: string) => p.find((x) => x.type === t)?.value ?? '00';
  const hour = Number(g('hour')) % 24;
  return { date: `${g('year')}-${g('month')}-${g('day')}`, hour, minute: Number(g('minute')) };
}
/** "yyyy-mm-dd" + "HH:MM" giờ VN → ISO */
export function vnIso(dateStr: string, hhmm: string) {
  return new Date(`${dateStr}T${hhmm}:00+07:00`).toISOString();
}
export function addDays(dateStr: string, n: number) {
  const d = new Date(`${dateStr}T00:00:00+07:00`).getTime() + n * DAY;
  return vnParts(d).date;
}
export const nowIso = () => new Date().toISOString();

/* --------------------------------------------------------- dời mốc thời gian của seed */
const ISO_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
function shiftDeep<T>(v: T, ms: number): T {
  if (typeof v === 'string') {
    if (ISO_RE.test(v)) return new Date(Date.parse(v) + ms).toISOString() as T;
    if (DATE_RE.test(v)) return vnParts(Date.parse(`${v}T12:00:00+07:00`) + ms).date as T;
    return v;
  }
  if (Array.isArray(v)) return v.map((x) => shiftDeep(x, ms)) as T;
  if (v && typeof v === 'object') {
    const o: Record<string, unknown> = {};
    for (const [k, x] of Object.entries(v)) o[k] = shiftDeep(x, ms);
    return o as T;
  }
  return v;
}

function fresh(): TState {
  const todayAt7 = Date.parse(`${vnParts().date}T07:00:00+07:00`);
  const shiftMs = Math.round((todayAt7 - ANCHOR) / DAY) * DAY;
  const S = <T>(x: T) => shiftDeep(structuredClone(x), shiftMs);
  const ords = S(orders) as unknown as TOrder[];
  // dựng lịch sử trạng thái cho đơn mẫu
  for (const o of ords) {
    const t0 = Date.parse(o.createdAt);
    const tl: TOrder['timeline'] = [{ status: o.paymentMethod === 'COD' ? 'PENDING_CONFIRMATION' : 'PENDING_PAYMENT', at: o.createdAt }];
    const step = (status: TOrder['status'], h: number) => tl.push({ status, at: new Date(t0 + h * 3_600_000).toISOString() });
    const path: Record<string, TOrder['status'][]> = {
      CONFIRMED: ['CONFIRMED'],
      PREPARING: ['CONFIRMED', 'PREPARING'],
      DELIVERED: ['CONFIRMED', 'PREPARING', 'SHIPPING', 'DELIVERED'],
      COMPLETED: ['CONFIRMED', 'PREPARING', 'SHIPPING', 'DELIVERED', 'COMPLETED'],
      RETURN_REQUESTED: ['CONFIRMED', 'PREPARING', 'SHIPPING', 'DELIVERED', 'RETURN_REQUESTED'],
      RETURN_APPROVED: ['CONFIRMED', 'PREPARING', 'SHIPPING', 'DELIVERED', 'RETURN_REQUESTED', 'RETURN_APPROVED'],
      CANCELLED: ['CANCELLED'],
    };
    (path[o.status] ?? []).forEach((s, i) => step(s, i === 0 ? 0.5 : i + 1));
    if (o.deliveryType === 'PICKUP' && tl.some((x) => x.status === 'SHIPPING')) {
      tl.forEach((x) => { if (x.status === 'SHIPPING') x.status = 'READY_FOR_PICKUP'; });
      const di = tl.findIndex((x) => x.status === 'DELIVERED');
      if (di >= 0) tl.splice(di, 1);
    }
    o.timeline = tl;
    o.guestToken = Math.random().toString(36).slice(2, 12);
    o.stockReleased = o.status === 'CANCELLED';
  }
  const users = [
    ...(S(staff) as TState['users']),
    ...(S(customers) as TState['users']).map((c) => ({ ...c, analyticsConsent: false })),
  ].map((u) =>
    u.role !== 'customer' || u.email === 'khach@demo' ? { ...u, username: u.email.split('@')[0], passwordHash: `plain:${DEMO_PASSWORD}` } : u,
  );
  const state: TState = {
    version: 4,
    shiftMs,
    seq: {},
    categories: S(categories) as TState['categories'],
    suppliers: S(suppliers) as TState['suppliers'],
    products: S(products) as TState['products'],
    batches: S(batches) as TState['batches'],
    movements: S(movements) as TState['movements'],
    reservations: [],
    orders: ords,
    payments: [],
    receipts: [],
    receiptCounters: {},
    cash: (S(cash) as TState['cash']).map((c) => ({ ...c, status: 'POSTED' as const })),
    codSettlements: S(cod) as TState['codSettlements'],
    reviews: S(reviews) as TState['reviews'],
    returns: [],
    flashSessions: [],
    goodsReceipts: S(goodsReceipts) as TState['goodsReceipts'],
    disposals: [],
    stocktakes: [],
    users,
    addresses: [],
    wishlists: {},
    carts: {},
    blockedPhones: [{ phone: '0399999999', reason: 'Đơn ảo nhiều lần (dữ liệu mẫu)', createdAt: nowIso(), createdBy: 'banhang@demo' }],
    dataRequests: [],
    contactMessages: [],
    audit: [],
    aiLogs: [],
    analytics: [],
    recipes: S(recipes) as TState['recipes'],
    settings: { ...(settings as Record<string, unknown>), aiFreeAskEnabled: true },
    delivery: delivery as TState['delivery'],
    tax: tax as TState['tax'],
    flashTemplate: flashTemplate as TState['flashTemplate'],
    pages: (content as { pages: TState['pages'] }).pages,
    faq: (content as { faq: TState['faq'] }).faq,
    idempotency: {},
    usedNonces: [],
    usedBankTxn: [],
    periods: [],
    rate: {},
    refreshTokens: [],
  };
  // đơn có thanh toán đang chờ → tạo payment + giữ hàng
  for (const o of state.orders) {
    if (o.status === 'PENDING_PAYMENT') {
      o.status = 'CANCELLED';
      o.paymentStatus = 'EXPIRED';
      o.cancelReason = 'Hết hạn thanh toán';
      o.timeline!.push({ status: 'CANCELLED', at: new Date(Date.parse(o.createdAt) + 15 * 60_000).toISOString(), note: 'Hết hạn thanh toán' });
      o.stockReleased = true;
    }
    if (['PENDING_CONFIRMATION', 'CONFIRMED'].includes(o.status)) {
      for (const it of o.items)
        state.reservations.push({ orderId: o.id, productId: it.productId, qty: it.qty, expiresAt: new Date(Date.parse(o.createdAt) + DAY).toISOString(), status: 'ACTIVE' });
    }
  }
  // địa chỉ mẫu cho khách demo
  const demo = state.users.find((u) => u.email === 'khach@demo');
  if (demo) {
    state.addresses.push({ id: 1, userId: demo.id, receiverName: demo.fullName, phone: demo.phone ?? '0912345678', provinceCode: 'HN', wardCode: 'cau-giay', street: '12 Trần Thái Tông', isDefault: true });
  }
  const seq = (k: string, list: { id: number }[]) => (state.seq[k] = list.reduce((m, x) => Math.max(m, x.id), 0));
  seq('orders', state.orders);
  seq('movements', state.movements);
  seq('cash', state.cash);
  seq('batches', state.batches);
  seq('goodsReceipts', state.goodsReceipts);
  seq('reviews', state.reviews);
  seq('users', state.users);
  seq('recipes', state.recipes);
  seq('products', state.products);
  seq('categories', state.categories);
  seq('suppliers', state.suppliers);
  seq('codSettlements', state.codSettlements);
  state.seq.addresses = 1;
  return state;
}

/* --------------------------------------------------------- lưu / nạp */
let state: TState | null = null;
let saveTimer: ReturnType<typeof setTimeout> | null = null;

function load(): TState {
  try {
    const raw = window.localStorage.getItem(STORE_KEY);
    if (raw) {
      const s = JSON.parse(raw) as TState;
      if (s.version === 4) return s;
    }
  } catch {
    /* hỏng hoặc bị chặn → dựng lại */
  }
  return fresh();
}

export function db(): TState {
  if (!state) {
    state = load();
    window.addEventListener('pagehide', flush);
    window.addEventListener('storage', (e) => {
      if (e.key === STORE_KEY && e.newValue) {
        try {
          state = JSON.parse(e.newValue) as TState;
        } catch {
          /* noop */
        }
      }
    });
  }
  return state;
}

function flush() {
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = null;
  if (!state) return;
  try {
    window.localStorage.setItem(STORE_KEY, JSON.stringify(state));
  } catch {
    /* hết dung lượng: dữ liệu chỉ sống trong phiên */
  }
}

/** Ghi trạng thái. `immediate` dùng cho request ghi (POST/PATCH/…) để tải lại trang ngay sau đó không mất dữ liệu. */
export function save(immediate = false) {
  if (immediate) return flush();
  if (saveTimer) clearTimeout(saveTimer);
  saveTimer = setTimeout(flush, 250);
}

export function resetDb() {
  state = fresh();
  try {
    window.localStorage.setItem(STORE_KEY, JSON.stringify(state));
  } catch {
    /* noop */
  }
}

export function nextId(key: string): number {
  const s = db();
  s.seq[key] = (s.seq[key] ?? 0) + 1;
  return s.seq[key];
}

/* --------------------------------------------------------- lỗi chuẩn hóa */
export class MockHttpError extends Error {
  status: number;
  code: string;
  fieldErrors?: Record<string, string>;
  extra?: Record<string, unknown>;
  constructor(status: number, code: string, message: string, fieldErrors?: Record<string, string>, extra?: Record<string, unknown>) {
    super(message);
    this.status = status;
    this.code = code;
    this.fieldErrors = fieldErrors;
    this.extra = extra;
  }
}
export const fail = (status: number, code: string, message: string, fieldErrors?: Record<string, string>, extra?: Record<string, unknown>): never => {
  throw new MockHttpError(status, code, message, fieldErrors, extra);
};

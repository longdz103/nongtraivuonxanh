/**
 * Giá, flash sale phiên chợ, thuế, phí giao, khung giờ (mục 18.9, 18.11, 21.2).
 * Mọi tính toán tiền ở đây là nguồn đúng; FE chỉ hiển thị (FR-06).
 */
import { addDays, db, nextId, vnIso, vnParts } from '../db';
import { balance } from './inventory';
import type { TFlashSession, TProduct } from '../types';

const r100 = (x: number) => Math.floor(x / 100 + 0.5) * 100;

/* ------------------------------------------------------------- flash sale */
/** Sinh lịch 3 phiên/ngày cho hôm qua → ngày mai từ template (mục 30.3) — giống job lập lịch của BE */
export function ensureFlashSessions() {
  const s = db();
  const today = vnParts().date;
  for (const d of [addDays(today, -1), today, addDays(today, 1)]) {
    for (const t of s.flashTemplate.sessions) {
      const startAt = vnIso(d, t.start);
      if (s.flashSessions.some((x) => x.startAt === startAt && x.slot === t.slot)) continue;
      s.flashSessions.push({
        id: nextId('flash'),
        name: t.name,
        slot: t.slot,
        startAt,
        endAt: vnIso(d, t.end),
        status: 'SCHEDULED',
        items: t.productIds.map((pid) => {
          const p = s.products.find((x) => x.id === pid)!;
          return {
            productId: pid,
            salePrice: r100(p.price * (1 - t.discount)),
            quota: s.flashTemplate.quota,
            sold: 0,
            perCustomerLimit: s.flashTemplate.perCustomerLimit,
            belowCostApproved: t.slot === 'LATE',
          };
        }),
      });
    }
  }
  const now = Date.now();
  for (const f of s.flashSessions) {
    if (f.status === 'STOPPED') continue;
    f.status = now < Date.parse(f.startAt) ? 'SCHEDULED' : now < Date.parse(f.endAt) ? 'RUNNING' : 'ENDED';
  }
}

export function runningSessions(): TFlashSession[] {
  ensureFlashSessions();
  return db().flashSessions.filter((f) => f.status === 'RUNNING');
}

export function flashFor(productId: number) {
  for (const f of runningSessions()) {
    const it = f.items.find((i) => i.productId === productId);
    if (it && it.sold < it.quota) return { session: f, item: it };
  }
  return null;
}

/** Số suất khách (theo SĐT hoặc tài khoản) đã mua trong phiên (BR-FS-01) */
export function usedByCustomer(sessionId: number, productId: number, phone?: string, userId?: number | null) {
  return db()
    .orders.filter((o) => o.status !== 'CANCELLED' && ((phone && o.phone === phone) || (userId && o.customerId === userId)))
    .flatMap((o) => o.items)
    .filter((i) => i.flashSessionId === sessionId && i.productId === productId)
    .reduce((a, i) => a + i.qty, 0);
}

/** Giá áp dụng cho 1 dòng — không cộng dồn: một dòng một giá (BR-FS-05) */
export function linePrice(p: TProduct, qty: number, phone?: string, userId?: number | null) {
  const fs = flashFor(p.id);
  if (!fs) return { unitPrice: p.price, isFlashSale: false, sessionId: null as number | null, endsAt: null as string | null, note: null as string | null };
  const used = usedByCustomer(fs.session.id, p.id, phone, userId);
  const allowed = Math.min(fs.item.perCustomerLimit - used, fs.item.quota - fs.item.sold);
  if (allowed >= qty)
    return { unitPrice: fs.item.salePrice, isFlashSale: true, sessionId: fs.session.id, endsAt: fs.session.endAt, note: null };
  return {
    unitPrice: p.price,
    isFlashSale: false,
    sessionId: null,
    endsAt: null,
    note: allowed > 0 ? `Giá phiên chợ chỉ áp dụng tối đa ${allowed} ${p.sellUnit}; dòng này tính giá thường` : 'Đã hết suất giá phiên chợ cho bạn; tính giá thường',
  };
}

/* ------------------------------------------------------------- thuế (21.2) */
export function vatRate(p: TProduct): number {
  const s = db();
  const prof = s.tax.profiles.find((x) => x.code === s.settings.taxProfile) ?? s.tax.profiles[0];
  return prof.rates[p.taxCategory] ?? 0;
}
/** Giá đã gồm thuế: thuế = round(thành_tiền × r ÷ (100 + r)) */
export const vatOf = (lineTotal: number, rate: number) => (rate ? Math.round((lineTotal * rate) / (100 + rate)) : 0);

/* ------------------------------------------------------------- giao hàng */
export function shippingFee(type: 'SLOT' | 'PICKUP' | 'EXPRESS', subtotal: number) {
  const d = db().delivery;
  if (type === 'PICKUP') return d.pickupFee;
  if (type === 'EXPRESS') return d.expressFee;
  return subtotal >= d.freeThreshold ? 0 : d.slotFee;
}

export function findWard(wardCode?: string | null) {
  for (const p of db().delivery.areas) {
    const w = p.wards.find((x) => x.code === wardCode);
    if (w) return { province: p, ward: w };
  }
  return null;
}

export function slotBooked(date: string, code: string) {
  return db().orders.filter((o) => o.deliveryType === 'SLOT' && o.deliveryDate === date && o.slotCode === code && o.status !== 'CANCELLED').length;
}

/** Khung giờ còn chỗ: giờ chốt 15:00 — sau đó khung sớm nhất là sáng mai (TC-CO-03); khung đầy bị ẩn (TC-CO-02) */
export function slotList() {
  const s = db();
  const { date: today, hour, minute } = vnParts();
  const nowH = hour + minute / 60;
  const cutoffPassed = nowH >= s.delivery.cutoffHour;
  const out = [];
  for (const [i, d] of [today, addDays(today, 1)].entries()) {
    for (const sl of s.delivery.slots) {
      if (i === 0 && (cutoffPassed || sl.startHour < nowH + 1.5)) continue;
      const booked = slotBooked(d, sl.code);
      out.push({
        id: `${d}_${sl.code}`,
        code: sl.code,
        date: d,
        label: sl.label,
        dayLabel: i === 0 ? 'Hôm nay' : 'Ngày mai',
        capacity: sl.capacity,
        booked,
        available: booked < sl.capacity,
      });
    }
  }
  return { slots: out, cutoffPassed };
}

export function pickupTimes() {
  const { hour } = vnParts();
  const out: string[] = [];
  for (let h = Math.max(hour + 2, 8); h <= 20; h++) out.push(`Hôm nay ${h}:00`);
  for (let h = 8; h <= 12; h++) out.push(`Ngày mai ${h}:00`);
  return out;
}

export function deliveryLabel(o: { deliveryType: string; slotCode: string | null; deliveryDate: string; pickupTime?: string | null }) {
  const [, m, d] = o.deliveryDate.split('-');
  const s = db();
  if (o.deliveryType === 'PICKUP') return `Nhận tại cửa hàng · ${o.pickupTime ?? `${d}/${m}`}`;
  if (o.deliveryType === 'EXPRESS') return `Giao nhanh 2 giờ · ${d}/${m}`;
  const sl = s.delivery.slots.find((x) => x.code === o.slotCode);
  return `${sl?.label ?? ''} · ${d}/${m}`;
}

export function publicAvailable(productId: number) {
  return balance(productId).available;
}

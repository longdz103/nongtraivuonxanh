/**
 * Nghiệp vụ KHO (chương 19) — bản mô phỏng để FE chạy độc lập và làm đặc tả cho BE.
 *  - Sổ kho chỉ ghi thêm (BR-INV-01); số dư = tổng sổ (BR-INV-02)
 *  - available = on_hand − reserved − damaged (19.1)
 *  - Giá vốn bình quân gia quyền di động (BR-INV-09)
 *  - Xuất kho FEFO, bỏ lô hết hạn (BR-INV-05)
 */
import { db, nextId, nowIso, vnParts, addDays, fail } from '../db';
import type { TMovement } from '../types';

export interface Balance {
  onHand: number;
  reserved: number;
  damaged: number;
  available: number;
  avgCost: number;
}

const IN_TYPES = new Set(['NHAP_MUA', 'TRA_HANG_NHAP_LAI', 'KIEM_KE_TANG']);

export function balance(productId: number): Balance {
  const s = db();
  let onHand = 0;
  let avg = 0;
  const mv = s.movements.filter((m) => m.productId === productId).sort((a, b) => a.createdAt.localeCompare(b.createdAt) || a.id - b.id);
  for (const m of mv) {
    if (m.qty > 0 && IN_TYPES.has(m.type) && m.unitCost != null) {
      avg = onHand + m.qty > 0 ? Math.round((onHand * avg + m.qty * m.unitCost) / (onHand + m.qty)) : m.unitCost;
    }
    onHand += m.qty;
  }
  const reserved = s.reservations.filter((r) => r.productId === productId && r.status === 'ACTIVE').reduce((a, r) => a + r.qty, 0);
  const damaged = s.disposals.filter((d) => d.productId === productId && d.status === 'PENDING_APPROVAL').reduce((a, d) => a + d.qty, 0);
  return { onHand, reserved, damaged, available: Math.max(0, onHand - reserved - damaged), avgCost: avg };
}

export function stockStatus(available: number): 'IN_STOCK' | 'LOW' | 'OUT' {
  if (available <= 0) return 'OUT';
  return available <= 5 ? 'LOW' : 'IN_STOCK';
}

export function batchRemaining(batchId: number): number {
  const s = db();
  const b = s.batches.find((x) => x.id === batchId);
  if (!b) return 0;
  return s.movements.filter((m) => m.batchId === batchId).reduce((a, m) => a + m.qty, 0);
}

export function daysLeft(expiryDate: string): number {
  const today = vnParts().date;
  return Math.round((Date.parse(`${expiryDate}T00:00:00+07:00`) - Date.parse(`${today}T00:00:00+07:00`)) / 86_400_000);
}

export function liveBatches(productId: number) {
  return db()
    .batches.filter((b) => b.productId === productId)
    .map((b) => ({ ...b, qtyRemaining: batchRemaining(b.id), daysLeft: daysLeft(b.expiryDate) }))
    .filter((b) => b.qtyRemaining > 0)
    .sort((a, b) => a.expiryDate.localeCompare(b.expiryDate));
}

export function isNearExpiry(productId: number): boolean {
  return liveBatches(productId).some((b) => b.daysLeft >= 0 && b.daysLeft <= 2);
}

export function addMovement(m: Omit<TMovement, 'id' | 'createdAt'> & { createdAt?: string }): TMovement {
  const row: TMovement = { ...m, id: nextId('movements'), createdAt: m.createdAt ?? nowIso() };
  db().movements.push(row);
  return row;
}

/**
 * Giữ hàng có điều kiện (BR-INV-04): chỉ giữ được khi available ≥ q; kiểm tra TẤT CẢ dòng trước rồi mới ghi
 * (mô phỏng transaction: hoặc giữ hết, hoặc không giữ gì).
 */
export function reserve(orderId: number, lines: { productId: number; qty: number }[], expiresAt: string) {
  const short = lines.filter((l) => balance(l.productId).available < l.qty);
  if (short.length) {
    const s = db();
    fail(409, 'OUT_OF_STOCK', 'Một số món vừa hết hàng, vui lòng xem lại giỏ.', undefined, {
      products: short.map((l) => ({ productId: l.productId, name: s.products.find((p) => p.id === l.productId)?.name, available: balance(l.productId).available })),
    });
  }
  for (const l of lines) db().reservations.push({ orderId, productId: l.productId, qty: l.qty, expiresAt, status: 'ACTIVE' });
}

/** Nhả hàng đúng MỘT lần (BR08, TC-INV-04) */
export function release(orderId: number): number {
  let n = 0;
  for (const r of db().reservations) {
    if (r.orderId === orderId && r.status === 'ACTIVE') {
      r.status = 'RELEASED';
      n++;
    }
  }
  return n;
}

/** Xuất kho FEFO khi đơn chuyển PREPARING; trả về giá vốn từng dòng (snapshot) */
export function issueForOrder(orderId: number, lines: { productId: number; qty: number }[], by: string): Record<number, number> {
  const s = db();
  const cogs: Record<number, number> = {};
  for (const l of lines) {
    const p = s.products.find((x) => x.id === l.productId)!;
    const cat = s.categories.find((c) => c.id === p.categoryId);
    const minDays = cat?.minDaysLeft ?? 0;
    const avg = balance(l.productId).avgCost;
    let need = l.qty;
    const usable = liveBatches(l.productId).filter((b) => b.daysLeft >= Math.min(minDays, 1));
    const total = usable.reduce((a, b) => a + b.qtyRemaining, 0);
    if (total < need) fail(409, 'NO_VALID_BATCH', `Không đủ hàng còn hạn để xuất: ${p.name} (TC-INV-05)`);
    for (const b of usable) {
      if (need <= 0) break;
      const take = Math.min(need, b.qtyRemaining);
      addMovement({ productId: l.productId, batchId: b.id, type: 'XUAT_BAN', qty: -take, unitCost: avg, refType: 'order', refId: orderId, createdBy: by, note: `FEFO lô ${b.batchCode}` });
      need -= take;
    }
    cogs[l.productId] = avg * l.qty;
  }
  for (const r of s.reservations) if (r.orderId === orderId && r.status === 'ACTIVE') r.status = 'CONSUMED';
  return cogs;
}

export function ledger(productId: number) {
  const s = db();
  let bal = 0;
  return s.movements
    .filter((m) => m.productId === productId)
    .sort((a, b) => a.createdAt.localeCompare(b.createdAt) || a.id - b.id)
    .map((m) => {
      bal += m.qty;
      const b = s.batches.find((x) => x.id === m.batchId);
      const ref =
        m.refType === 'order'
          ? s.orders.find((o) => o.id === m.refId)?.code ?? `Đơn #${m.refId}`
          : m.refType === 'goods_receipt'
            ? s.goodsReceipts.find((g) => g.id === m.refId)?.code ?? `PN #${m.refId}`
            : m.refType === 'disposal'
              ? `Phiếu hủy #${m.refId}`
              : m.refType === 'stocktake'
                ? `Kiểm kê #${m.refId}`
                : m.refType;
      return {
        id: m.id,
        createdAt: m.createdAt,
        type: m.type,
        refLabel: ref,
        batchCode: b?.batchCode ?? null,
        qtyIn: m.qty > 0 ? m.qty : 0,
        qtyOut: m.qty < 0 ? -m.qty : 0,
        balanceAfter: bal,
        unitCost: m.unitCost,
        createdBy: m.createdBy,
        note: m.note,
      };
    });
}

/** Bán bình quân/ngày 14 ngày gần nhất → số ngày đủ bán */
export function avgDailySales(productId: number): number {
  const since = Date.now() - 14 * 86_400_000;
  const sold = db()
    .movements.filter((m) => m.productId === productId && m.type === 'XUAT_BAN' && Date.parse(m.createdAt) >= since)
    .reduce((a, m) => a - m.qty, 0);
  return sold / 14;
}

export function nextBatchCode(productId: number) {
  const n = db().batches.filter((b) => b.productId === productId).length;
  return `L${String(productId).padStart(3, '0')}${String.fromCharCode(65 + n)}`;
}

export { addDays };

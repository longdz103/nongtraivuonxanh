"""
Nghiệp vụ KHO (chương 19) — viết lại từ FE mock logic/inventory.ts, chạy trên MySQL.
  - Sổ kho chỉ ghi thêm; tồn thực tế = SUM(qty) theo sản phẩm
  - khả dụng = thực tế − giữ chỗ ACTIVE − chờ huỷ (PENDING)
  - Giá vốn bình quân gia quyền di động theo sổ kho
  - Xuất kho FEFO, bỏ lô hết hạn; giữ hàng "tất cả hoặc không" trong một transaction (khoá dòng sản phẩm trên MySQL)
"""

from __future__ import annotations

from dataclasses import dataclass
from datetime import date, datetime, timedelta

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.errors import ApiError
from app.models import Batch, Category, GoodsReceipt, Order, Product, StockDisposal, StockMovement, StockReservation
from app.services.common import iso, now, today

IN_TYPES = {"NHAP_MUA", "TRA_HANG", "KIEM_KE_THUA"}


@dataclass
class Balance:
    on_hand: int = 0
    reserved: int = 0
    damaged: int = 0
    avg_cost: int = 0

    @property
    def available(self) -> int:
        return max(0, self.on_hand - self.reserved - self.damaged)


def _where_ids(stmt, col, ids):
    return stmt.where(col.in_(ids)) if ids is not None else stmt


def balances(db: Session, ids: list[int] | None = None, with_cost: bool = False) -> dict[int, Balance]:
    out: dict[int, Balance] = {}
    q = _where_ids(
        select(StockMovement.product_id, func.sum(StockMovement.qty)).group_by(StockMovement.product_id), StockMovement.product_id, ids
    )
    for pid, s in db.execute(q):
        out.setdefault(pid, Balance()).on_hand = int(s or 0)
    q = _where_ids(
        select(StockReservation.product_id, func.sum(StockReservation.qty))
        .where(StockReservation.status == "ACTIVE")
        .group_by(StockReservation.product_id),
        StockReservation.product_id,
        ids,
    )
    for pid, s in db.execute(q):
        out.setdefault(pid, Balance()).reserved = int(s or 0)
    q = _where_ids(
        select(StockDisposal.product_id, func.sum(StockDisposal.qty))
        .where(StockDisposal.status == "PENDING")
        .group_by(StockDisposal.product_id),
        StockDisposal.product_id,
        ids,
    )
    for pid, s in db.execute(q):
        out.setdefault(pid, Balance()).damaged = int(s or 0)
    if with_cost:
        for pid, cost in avg_costs(db, ids).items():
            out.setdefault(pid, Balance()).avg_cost = cost
    return out


def balance(db: Session, product_id: int, with_cost: bool = False) -> Balance:
    return balances(db, [product_id], with_cost).get(product_id, Balance())


def available(db: Session, product_id: int) -> int:
    return balance(db, product_id).available


def avg_costs(db: Session, ids: list[int] | None = None) -> dict[int, int]:
    """Giá vốn bình quân gia quyền di động: duyệt sổ kho theo thời gian."""
    q = _where_ids(
        select(StockMovement.product_id, StockMovement.type, StockMovement.qty, StockMovement.unit_cost).order_by(
            StockMovement.product_id, StockMovement.created_at, StockMovement.id
        ),
        StockMovement.product_id,
        ids,
    )
    state: dict[int, tuple[int, int]] = {}  # pid → (tồn, giá vốn)
    for pid, typ, qty, cost in db.execute(q):
        on_hand, avg = state.get(pid, (0, 0))
        if qty > 0 and typ in IN_TYPES and cost:
            avg = round((on_hand * avg + qty * cost) / (on_hand + qty)) if on_hand + qty > 0 else cost
        state[pid] = (on_hand + qty, avg)
    return {pid: avg for pid, (_, avg) in state.items()}


def sold_counts(db: Session, ids: list[int] | None = None, since: datetime | None = None) -> dict[int, int]:
    q = select(StockMovement.product_id, func.sum(StockMovement.qty)).where(StockMovement.type == "XUAT_BAN")
    if since is not None:
        q = q.where(StockMovement.created_at >= since)
    q = _where_ids(q.group_by(StockMovement.product_id), StockMovement.product_id, ids)
    return {pid: -int(s or 0) for pid, s in db.execute(q)}


def stock_status(avail: int) -> str:
    if avail <= 0:
        return "OUT"
    return "LOW" if avail <= 5 else "IN_STOCK"


def days_left(expiry: date | None) -> int:
    return 9999 if expiry is None else (expiry - today()).days


def live_batches(db: Session, product_id: int) -> list[dict]:
    rem = dict(
        db.execute(
            select(StockMovement.batch_id, func.sum(StockMovement.qty))
            .where(StockMovement.product_id == product_id, StockMovement.batch_id.is_not(None))
            .group_by(StockMovement.batch_id)
        ).all()
    )
    out = []
    for b in db.scalars(select(Batch).where(Batch.product_id == product_id)):
        q = int(rem.get(b.id) or 0)
        if q > 0:
            out.append(
                {
                    "batch": b,
                    "id": b.id,
                    "batchCode": b.batch_code,
                    "qtyRemaining": q,
                    "expiryDate": b.expiry_date,
                    "daysLeft": days_left(b.expiry_date),
                    "receivedAt": b.received_at,
                    "unitCost": b.unit_cost,
                }
            )
    return sorted(out, key=lambda x: (x["expiryDate"] or date.max, x["id"]))


def near_expiry_ids(db: Session, within_days: int = 2) -> set[int]:
    """Sản phẩm còn lô (còn hàng) sắp hết hạn trong N ngày."""
    rem = db.execute(
        select(StockMovement.batch_id, func.sum(StockMovement.qty))
        .where(StockMovement.batch_id.is_not(None))
        .group_by(StockMovement.batch_id)
    ).all()
    alive = {bid for bid, q in rem if (q or 0) > 0}
    limit = today() + timedelta(days=within_days)
    out = set()
    for b in db.scalars(select(Batch).where(Batch.expiry_date.is_not(None), Batch.expiry_date <= limit, Batch.expiry_date >= today())):
        if b.id in alive:
            out.add(b.product_id)
    return out


def add_movement(
    db: Session,
    *,
    product_id: int,
    type: str,
    qty: int,
    ref_type: str,
    ref_id: int,
    unit_cost: int | None = None,
    batch_id: int | None = None,
    created_by: int | None = None,
    note: str | None = None,
    reversal_of: int | None = None,
    at: datetime | None = None,
) -> StockMovement:
    m = StockMovement(
        product_id=product_id,
        batch_id=batch_id,
        type=type,
        qty=qty,
        unit_cost=unit_cost or 0,
        ref_type=ref_type,
        ref_id=ref_id,
        created_by=created_by,
        note=note,
        reversal_of=reversal_of,
        created_at=at or now(),
    )
    db.add(m)
    db.flush()
    return m


def lock_products(db: Session, ids: list[int]) -> None:
    """MySQL: khoá dòng sản phẩm để hai đơn đồng thời không cùng giữ món cuối (TC-INV-01). SQLite tự tuần tự hoá."""
    if ids and db.get_bind().dialect.name == "mysql":
        db.execute(select(Product.id).where(Product.id.in_(sorted(set(ids)))).with_for_update())


def reserve(db: Session, order_id: int, lines: list[dict], expires_at: datetime) -> None:
    """Giữ hàng có điều kiện: kiểm tra TẤT CẢ dòng trước rồi mới ghi."""
    ids = [l["productId"] for l in lines]
    lock_products(db, ids)
    bal = balances(db, ids)
    need: dict[int, int] = {}
    for l in lines:
        need[l["productId"]] = need.get(l["productId"], 0) + l["qty"]
    short = [pid for pid, q in need.items() if bal.get(pid, Balance()).available < q]
    if short:
        names = dict(db.execute(select(Product.id, Product.name).where(Product.id.in_(short))).all())
        raise ApiError(
            409,
            "OUT_OF_STOCK",
            "Một số món vừa hết hàng, vui lòng xem lại giỏ.",
            products=[{"productId": pid, "name": names.get(pid), "available": bal.get(pid, Balance()).available} for pid in short],
        )
    for pid, q in need.items():
        db.add(StockReservation(order_id=order_id, product_id=pid, qty=q, expires_at=expires_at, status="ACTIVE"))
    db.flush()


def release(db: Session, order_id: int) -> int:
    """Nhả hàng đúng MỘT lần (TC-INV-04)."""
    n = 0
    for r in db.scalars(select(StockReservation).where(StockReservation.order_id == order_id, StockReservation.status == "ACTIVE")):
        r.status = "RELEASED"
        n += 1
    db.flush()
    return n


def issue_for_order(db: Session, order_id: int, lines: list[dict], by: int | None) -> dict[int, int]:
    """Xuất kho FEFO khi đơn chuyển PREPARING; trả giá vốn từng sản phẩm (snapshot)."""
    cogs: dict[int, int] = {}
    costs = avg_costs(db, [l["productId"] for l in lines])
    for l in lines:
        p = db.get(Product, l["productId"])
        cat = db.get(Category, p.category_id) if p else None
        min_days = min(cat.min_days_left if cat else 0, 1)
        avg = costs.get(l["productId"], 0)
        usable = [b for b in live_batches(db, l["productId"]) if b["daysLeft"] >= min_days]
        need = l["qty"]
        if sum(b["qtyRemaining"] for b in usable) < need:
            raise ApiError(409, "NO_VALID_BATCH", f"Không đủ hàng còn hạn để xuất: {p.name if p else l['productId']} (TC-INV-05)")
        for b in usable:
            if need <= 0:
                break
            take = min(need, b["qtyRemaining"])
            add_movement(
                db,
                product_id=l["productId"],
                batch_id=b["id"],
                type="XUAT_BAN",
                qty=-take,
                unit_cost=avg,
                ref_type="order",
                ref_id=order_id,
                created_by=by,
                note=f"FEFO lô {b['batchCode']}",
            )
            need -= take
        cogs[l["productId"]] = avg * l["qty"]
    for r in db.scalars(select(StockReservation).where(StockReservation.order_id == order_id, StockReservation.status == "ACTIVE")):
        r.status = "CONSUMED"
    db.flush()
    return cogs


def ledger(db: Session, product_id: int) -> list[dict]:
    rows = db.scalars(
        select(StockMovement).where(StockMovement.product_id == product_id).order_by(StockMovement.created_at, StockMovement.id)
    ).all()
    batches = {b.id: b.batch_code for b in db.scalars(select(Batch).where(Batch.product_id == product_id))}
    order_ids = {m.ref_id for m in rows if m.ref_type == "order"}
    gr_ids = {m.ref_id for m in rows if m.ref_type == "goods_receipt"}
    codes = dict(db.execute(select(Order.id, Order.code).where(Order.id.in_(order_ids))).all()) if order_ids else {}
    grs = dict(db.execute(select(GoodsReceipt.id, GoodsReceipt.code).where(GoodsReceipt.id.in_(gr_ids))).all()) if gr_ids else {}
    from app.models import User  # tránh vòng import

    users = dict(db.execute(select(User.id, User.email)).all())
    bal, out = 0, []
    for m in rows:
        bal += m.qty
        label = {
            "order": codes.get(m.ref_id, f"Đơn #{m.ref_id}"),
            "goods_receipt": grs.get(m.ref_id, f"PN #{m.ref_id}"),
            "disposal": f"Phiếu hủy #{m.ref_id}",
            "stocktake": f"Kiểm kê #{m.ref_id}",
        }.get(m.ref_type, m.ref_type)
        out.append(
            {
                "id": m.id,
                "createdAt": iso(m.created_at),
                "type": m.type,
                "refLabel": label,
                "batchCode": batches.get(m.batch_id),
                "qtyIn": max(m.qty, 0),
                "qtyOut": max(-m.qty, 0),
                "balanceAfter": bal,
                "unitCost": m.unit_cost,
                "createdBy": users.get(m.created_by, "system"),
                "note": m.note,
            }
        )
    return out


def avg_daily_sales(db: Session, product_id: int, days: int = 14) -> float:
    return sold_counts(db, [product_id], since=now() - timedelta(days=days)).get(product_id, 0) / days


def next_batch_code(db: Session, product_id: int) -> str:
    n = db.scalar(select(func.count()).select_from(Batch).where(Batch.product_id == product_id)) or 0
    return f"L{product_id:03d}{chr(65 + n % 26)}{n // 26 or ''}"

"""
Giá, flash sale phiên chợ, thuế, phí giao, khung giờ (mục 18.9, 18.11, 21.2) — viết lại từ FE mock logic/pricing.ts.
Mọi tính toán tiền ở BE là nguồn đúng; FE chỉ hiển thị.
"""

from __future__ import annotations

from datetime import date, timedelta

from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from app.models import DeliverySlot, FlashSale, FlashSaleItem, Order, OrderItem, Product, Province, TaxProfile, Ward
from app.services.common import get_setting, iso, now, r100, today, vn_at

DEFAULT_DELIVERY = {
    "cutoffHour": 15,
    "slotFee": 20000,
    "freeThreshold": 200000,
    "expressFee": 35000,
    "pickupFee": 0,
    "expressEnabled": True,
    "pickupHoldHours": 24,
}


# ------------------------------------------------------------------ flash sale
def ensure_flash_sessions(db: Session) -> None:
    """Sinh lịch 3 phiên/ngày cho hôm qua → ngày mai từ mẫu (cài đặt flashSaleTemplate) và cập nhật trạng thái."""
    tpl = get_setting(db, "flashSaleTemplate") or {}
    t0 = today()
    days = [t0 - timedelta(days=1), t0, t0 + timedelta(days=1)]
    existing = {(f.starts_at, f.slot) for f in db.scalars(select(FlashSale).where(FlashSale.starts_at >= vn_at(days[0], "00:00")))}
    prices = None
    for d in days:
        for t in tpl.get("sessions", []):
            start = vn_at(d, t["start"])
            if (start, t["slot"]) in existing:
                continue
            if prices is None:
                prices = dict(db.execute(select(Product.id, Product.price)).all())
            f = FlashSale(name=t["name"], slot=t["slot"], starts_at=start, ends_at=vn_at(d, t["end"]), status="SCHEDULED")
            db.add(f)
            db.flush()
            for pid in t.get("productIds", []):
                if pid in prices:
                    db.add(
                        FlashSaleItem(
                            flash_sale_id=f.id,
                            product_id=pid,
                            sale_price=r100(prices[pid] * (1 - t["discount"])),
                            quota=tpl.get("quota", 20),
                            sold=0,
                            per_customer_limit=tpl.get("perCustomerLimit", 2),
                        )
                    )
            existing.add((start, t["slot"]))
    n = now()
    for f in db.scalars(select(FlashSale).where(FlashSale.status.in_(("SCHEDULED", "RUNNING")))):
        st = "SCHEDULED" if n < f.starts_at else ("RUNNING" if n < f.ends_at else "ENDED")
        if st != f.status:
            f.status = st
    db.flush()


def running_sessions(db: Session) -> list[FlashSale]:
    ensure_flash_sessions(db)
    return list(db.scalars(select(FlashSale).where(FlashSale.status == "RUNNING").order_by(FlashSale.starts_at)))


def session_items(db: Session, session_ids: list[int]) -> dict[int, list[FlashSaleItem]]:
    out: dict[int, list[FlashSaleItem]] = {sid: [] for sid in session_ids}
    if session_ids:
        for it in db.scalars(select(FlashSaleItem).where(FlashSaleItem.flash_sale_id.in_(session_ids)).order_by(FlashSaleItem.id)):
            out[it.flash_sale_id].append(it)
    return out


def flash_map(db: Session) -> dict[int, tuple[FlashSale, FlashSaleItem]]:
    """Sản phẩm → (phiên đang chạy, dòng flash còn suất)."""
    out: dict[int, tuple[FlashSale, FlashSaleItem]] = {}
    sessions = running_sessions(db)
    items = session_items(db, [s.id for s in sessions])
    for s in sessions:
        for it in items[s.id]:
            if it.sold < it.quota and it.product_id not in out:
                out[it.product_id] = (s, it)
    return out


def used_by_customer(db: Session, item_id: int, phone: str | None, user_id: int | None) -> int:
    conds = []
    if phone:
        conds.append(Order.phone == phone)
    if user_id:
        conds.append(Order.customer_id == user_id)
    if not conds:
        return 0
    q = (
        select(func.coalesce(func.sum(OrderItem.qty), 0))
        .join(Order, Order.id == OrderItem.order_id)
        .where(OrderItem.flash_sale_item_id == item_id, Order.status != "CANCELLED", or_(*conds))
    )
    return int(db.scalar(q) or 0)


def line_price(db: Session, p: Product, qty: int, phone: str | None = None, user_id: int | None = None, fmap: dict | None = None) -> dict:
    """Giá áp dụng cho 1 dòng — không cộng dồn: một dòng một giá (BR-FS-05)."""
    fs = (fmap if fmap is not None else flash_map(db)).get(p.id)
    if not fs:
        return {"unitPrice": p.price, "isFlashSale": False, "item": None, "sessionId": None, "endsAt": None, "note": None}
    session, item = fs
    used = used_by_customer(db, item.id, phone, user_id)
    allowed = min(item.per_customer_limit - used, item.quota - item.sold)
    if allowed >= qty:
        return {
            "unitPrice": item.sale_price,
            "isFlashSale": True,
            "item": item,
            "sessionId": session.id,
            "endsAt": iso(session.ends_at),
            "note": None,
        }
    note = (
        f"Giá phiên chợ chỉ áp dụng tối đa {allowed} {p.sell_unit}; dòng này tính giá thường"
        if allowed > 0
        else "Đã hết suất giá phiên chợ cho bạn; tính giá thường"
    )
    return {"unitPrice": p.price, "isFlashSale": False, "item": None, "sessionId": None, "endsAt": None, "note": note}


# ------------------------------------------------------------------ thuế (21.2)
def active_tax_rates(db: Session) -> dict[str, int]:
    prof = db.scalar(select(TaxProfile).where(TaxProfile.is_active.is_(True))) or db.scalar(select(TaxProfile).order_by(TaxProfile.id))
    return dict(prof.rates) if prof else {}


def vat_rate(rates: dict[str, int], p: Product) -> int:
    return int(rates.get(p.tax_category, 0) or 0)


def vat_of(line_total: int, rate: int) -> int:
    """Giá đã gồm thuế: thuế = round(thành_tiền × r ÷ (100 + r))."""
    return round(line_total * rate / (100 + rate)) if rate else 0


# ------------------------------------------------------------------ giao hàng
def delivery_cfg(db: Session) -> dict:
    return DEFAULT_DELIVERY | (get_setting(db, "delivery") or {})


def shipping_fee(cfg: dict, dtype: str, subtotal: int) -> int:
    if dtype == "PICKUP":
        return int(cfg["pickupFee"])
    if dtype == "EXPRESS":
        return int(cfg["expressFee"])
    return 0 if subtotal >= cfg["freeThreshold"] else int(cfg["slotFee"])


def find_ward(db: Session, ward_code: str | None) -> tuple[Province, Ward] | None:
    if not ward_code:
        return None
    w = db.get(Ward, ward_code)
    if not w:
        return None
    return db.get(Province, w.province_code), w


def areas(db: Session) -> list[dict]:
    wards = db.scalars(select(Ward).order_by(Ward.province_code, Ward.name)).all()
    out = []
    for p in db.scalars(select(Province).order_by(Province.code)):
        out.append(
            {
                "code": p.code,
                "name": p.name,
                "wards": [
                    {"code": w.code, "name": w.name, "served": w.served, "express": w.express} for w in wards if w.province_code == p.code
                ],
            }
        )
    return out


def active_slots(db: Session) -> list[DeliverySlot]:
    return list(db.scalars(select(DeliverySlot).where(DeliverySlot.is_active.is_(True)).order_by(DeliverySlot.start_hour)))


def slot_booked(db: Session, d: date, code: str) -> int:
    return int(
        db.scalar(
            select(func.count())
            .select_from(Order)
            .where(Order.delivery_type == "SLOT", Order.delivery_date == d, Order.slot_code == code, Order.status != "CANCELLED")
        )
        or 0
    )


def slot_list(db: Session) -> tuple[list[dict], bool]:
    """Khung giờ còn chỗ: sau giờ chốt khung sớm nhất là sáng mai (TC-CO-03); khung đầy bị đánh dấu (TC-CO-02)."""
    cfg = delivery_cfg(db)
    n = now()
    now_h = n.hour + n.minute / 60
    cutoff_passed = now_h >= cfg["cutoffHour"]
    out = []
    for i, d in enumerate([n.date(), n.date() + timedelta(days=1)]):
        for sl in active_slots(db):
            if i == 0 and (cutoff_passed or sl.start_hour < now_h + 1.5):
                continue
            booked = slot_booked(db, d, sl.code)
            out.append(
                {
                    "id": f"{d.isoformat()}_{sl.code}",
                    "code": sl.code,
                    "date": d.isoformat(),
                    "label": sl.label,
                    "dayLabel": "Hôm nay" if i == 0 else "Ngày mai",
                    "capacity": sl.capacity,
                    "booked": booked,
                    "available": booked < sl.capacity,
                }
            )
    return out, cutoff_passed


def pickup_times() -> list[str]:
    h0 = now().hour
    return [f"Hôm nay {h}:00" for h in range(max(h0 + 2, 8), 21)] + [f"Ngày mai {h}:00" for h in range(8, 13)]


def delivery_label(db: Session, o: Order, slots: dict[str, str] | None = None) -> str:
    d = o.delivery_date or (o.created_at.date() if o.created_at else today())
    dm = f"{d.day:02d}/{d.month:02d}"
    if o.delivery_type == "PICKUP":
        return f"Nhận tại cửa hàng · {o.pickup_time or dm}"
    if o.delivery_type == "EXPRESS":
        return f"Giao nhanh 2 giờ · {dm}"
    if slots is None:
        slots = {s.code: s.label for s in db.scalars(select(DeliverySlot))}
    return f"{slots.get(o.slot_code or '', '')} · {dm}"

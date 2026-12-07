"""
Service · Giỏ hàng — báo giá giỏ do server xác minh (giá, flash sale, tồn khả dụng; FR-05) và giỏ đã lưu của khách.
Giỏ của khách đăng nhập lưu ở bảng cart_items (đồng bộ nhiều thiết bị).
"""

from typing import Any

from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from app.core.errors import ApiError
from app.models import CartItem, Product, User
from app.services import pricing
from app.services.common import data
from app.services.present import CatalogCtx, to_product

MAX_QTY_PER_LINE = 20


def cart_view(db: Session, items: list[dict], user: User | None = None) -> dict:
    ids = [int(i["productId"]) for i in items]
    prods = {p.id: p for p in db.scalars(select(Product).where(Product.id.in_(ids)))} if ids else {}
    ctx = CatalogCtx(db, list(prods.values()))
    cfg = pricing.delivery_cfg(db)
    warnings: list[str] = []
    lines = []
    for it in items:
        p = prods.get(int(it["productId"]))
        if not p or p.status != "ACTIVE":
            warnings.append("Một món trong giỏ đã ngừng bán và được bỏ ra.")
            continue
        avail = ctx.available(p.id)
        qty, warning = int(it["qty"]), None
        if avail <= 0:
            warning = "Tạm hết hàng"
        elif qty > avail:
            warning, qty = f"Chỉ còn {avail} {p.sell_unit}", avail
        lp = pricing.line_price(db, p, max(1, qty), user.phone if user else None, user.id if user else None, ctx.flash)
        warning = warning or lp["note"]
        lines.append(
            {
                "productId": p.id,
                "product": to_product(p, ctx),
                "qty": qty,
                "unitPrice": lp["unitPrice"],
                "regularPrice": p.price,
                "isFlashSale": lp["isFlashSale"],
                "flashEndsAt": lp["endsAt"],
                "lineTotal": lp["unitPrice"] * qty,
                "maxQty": min(MAX_QTY_PER_LINE, avail),
                "warning": warning,
            }
        )
    subtotal = sum(line["lineTotal"] for line in lines)
    return {
        "lines": lines,
        "itemCount": sum(line["qty"] for line in lines),
        "subtotal": subtotal,
        "freeShipThreshold": cfg["freeThreshold"],
        "freeShipRemaining": max(0, cfg["freeThreshold"] - subtotal),
        "shippingFeeEstimate": pricing.shipping_fee(cfg, "SLOT", subtotal) if subtotal else 0,
        "warnings": warnings,
    }


def quote_cart(db: Session, payload: Any) -> Any:
    """POST /cart/quote — Báo giá giỏ (giá hiện hành, flash sale, tồn khả dụng) — không cần đăng nhập"""
    view = cart_view(db, data(payload).get("items", [])[:60])
    db.commit()
    return view


def _rows(db: Session, user_id: int) -> list[CartItem]:
    return list(db.scalars(select(CartItem).where(CartItem.user_id == user_id).order_by(CartItem.id)))


def _view(db: Session, user: Any) -> dict:
    u = db.get(User, user.id)
    v = cart_view(db, [{"productId": r.product_id, "qty": r.qty} for r in _rows(db, user.id)], u)
    db.commit()
    return v


def _qty(v: Any, allow_zero: bool = False) -> int:
    if not isinstance(v, int) or isinstance(v, bool) or v < (0 if allow_zero else 1):
        raise ApiError(422, "VALIDATION", "Số lượng phải là số nguyên", {"qty": "Số lượng phải là số nguyên"})
    return min(v, MAX_QTY_PER_LINE)


def get_cart(db: Session, query: dict[str, str], user: Any) -> Any:
    """GET /cart/items — Giỏ đã lưu của khách đăng nhập"""
    return _view(db, user)


def add_cart_item(db: Session, payload: Any, user: Any) -> Any:
    """POST /cart/items — Thêm món vào giỏ đã lưu"""
    b = data(payload)
    pid, qty = int(b.get("productId") or 0), _qty(b.get("qty", 1))
    p = db.get(Product, pid)
    if not p or p.status != "ACTIVE":
        raise ApiError(409, "NOT_SELLABLE", "Sản phẩm không còn bán (BR02)")
    row = db.scalar(select(CartItem).where(CartItem.user_id == user.id, CartItem.product_id == pid))
    if row:
        row.qty = min(MAX_QTY_PER_LINE, row.qty + qty)
    else:
        db.add(CartItem(user_id=user.id, product_id=pid, qty=qty))
    db.flush()
    return _view(db, user)


def update_cart_item(db: Session, pid: int, payload: Any, user: Any) -> Any:
    """PATCH /cart/items/{pid} — Đổi số lượng món (0 = bỏ)"""
    qty = _qty(data(payload).get("qty"), allow_zero=True)
    row = db.scalar(select(CartItem).where(CartItem.user_id == user.id, CartItem.product_id == pid))
    if row:
        if qty == 0:
            db.delete(row)
        else:
            row.qty = qty
        db.flush()
    return _view(db, user)


def remove_cart_item(db: Session, pid: int, user: Any) -> Any:
    """DELETE /cart/items/{pid} — Bỏ món khỏi giỏ"""
    db.execute(delete(CartItem).where(CartItem.user_id == user.id, CartItem.product_id == pid))
    return _view(db, user)


def clear_cart(db: Session, user: Any) -> Any:
    """DELETE /cart/items — Xóa giỏ"""
    db.execute(delete(CartItem).where(CartItem.user_id == user.id))
    return _view(db, user)


def merge_cart(db: Session, payload: Any, user: Any) -> Any:
    """POST /cart/merge — Gộp giỏ trên máy vào giỏ tài khoản sau đăng nhập (giữ số lớn hơn)"""
    current = {r.product_id: r for r in _rows(db, user.id)}
    for it in data(payload).get("items", [])[:60]:
        pid, qty = int(it.get("productId") or 0), int(it.get("qty") or 0)
        if pid <= 0 or qty <= 0 or not db.get(Product, pid):
            continue
        if pid in current:
            current[pid].qty = min(MAX_QTY_PER_LINE, max(current[pid].qty, qty))
        else:
            db.add(CartItem(user_id=user.id, product_id=pid, qty=min(MAX_QTY_PER_LINE, qty)))
    db.flush()
    return _view(db, user)

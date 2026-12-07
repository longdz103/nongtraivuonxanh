"""
Service · Đặt hàng & đơn của khách — chạy thật trên MySQL.

Bắt buộc header Idempotency-Key (bảng idempotency_keys). SĐT bị chặn → 403 PHONE_BLOCKED. Chỉ chủ đơn (tài khoản,
SĐT đặt hàng hoặc guest token) xem được đơn — sai → 404, không lộ dữ liệu (TC-SEC-01).
"""

from datetime import timedelta
from typing import Any

from sqlalchemy import delete, func, select
from sqlalchemy.orm import Session

from app.core import phone as phone_util
from app.core import ratelimit
from app.core.errors import ApiError
from app.models import CartItem, Order, Product, Receipt, ReturnRequest, Review, StockReservation, User
from app.services import order_logic as ol
from app.services import stock
from app.services.common import data, now, paginate


def _user(db: Session, user: Any) -> User | None:
    return db.get(User, user.id) if user is not None else None


def preview_order(db: Session, payload: Any) -> Any:
    """POST /orders/preview — Tính thử đơn: tạm tính, phí giao, miễn phí giao, cảnh báo"""
    b = data(payload)
    d = ol.price_draft(db, b.get("items", []), b.get("deliveryType"), b.get("phone"), None)
    changed = (b.get("knownTotal") is not None and b.get("knownTotal") != d["total"]) or any(line["warning"] for line in d["lines"])
    db.commit()
    return d | {"lines": [ol.public_line(line) for line in d["lines"]], "requiresReconfirm": bool(changed)}


def create_order(db: Session, payload: Any, user: Any = None, idempotency_key: str = "") -> Any:
    """POST /orders — Tạo đơn (khách vãng lai hoặc đăng nhập). Bắt buộc Idempotency-Key"""
    ol.run_jobs(db)
    u = _user(db, user)
    customer = u if u is not None and u.role == "customer" else None
    o, _replay = ol.create_order(db, data(payload), customer, idempotency_key, "WEB" if customer else "GUEST")
    if customer:
        db.execute(delete(CartItem).where(CartItem.user_id == customer.id))
    db.commit()
    pay = ol.latest_payment(db, o.id) if o.payment_method == "MOCKPAY" else None
    return {
        "order": ol.to_order(db, o),
        "paymentRef": pay.payment_ref if pay else None,
        "vietQr": ol.vietqr_info(db, o),
        "guestToken": ol.guest_token(o),
    }


def _own(db: Session, code: str, user: Any, phone: Any = None, token: Any = None) -> Order:
    o = db.scalar(select(Order).where(Order.code == str(code).upper()))
    if o is None:
        raise ApiError(404, "NOT_FOUND", "Không tìm thấy đơn hàng")
    if user is not None and getattr(user, "role", None) == "customer" and o.customer_id == user.id:
        return o
    if token and ol.check_guest_token(o, token):
        return o
    if phone and phone_util.normalize(str(phone)) == o.phone:
        return o
    raise ApiError(404, "NOT_FOUND", "Không tìm thấy đơn hàng")


def lookup_order(db: Session, payload: Any, ip: str | None = None) -> Any:
    """POST /orders/lookup — Tra cứu đơn bằng mã đơn + SĐT (10 lần/giờ mỗi IP)"""
    ratelimit.hit(f"lookup:{ip or '-'}", limit=10, window_s=3600)
    b = data(payload)
    o = db.scalar(
        select(Order).where(
            Order.code == str(b.get("code") or "").strip().upper(), Order.phone == phone_util.normalize(str(b.get("phone") or ""))
        )
    )
    if o is None:
        raise ApiError(404, "NOT_FOUND", "Không tìm thấy đơn với mã và số điện thoại này")
    ol.run_jobs(db)
    db.commit()
    return ol.to_order(db, o, mask=True) | {"guestToken": ol.guest_token(o)}


def get_order(db: Session, code: str, query: dict[str, str], user: Any = None) -> Any:
    """GET /orders/{code} — Chi tiết đơn (khách vãng lai dùng guest token hoặc SĐT)"""
    ol.run_jobs(db)
    o = _own(db, code, user, query.get("phone"), query.get("token"))
    db.commit()
    return ol.to_order(db, o, mask=user is None)


def _actor(user: Any) -> str:
    return getattr(user, "email", None) or "khách"


def cancel_order(db: Session, code: str, payload: Any, user: Any = None) -> Any:
    """POST /orders/{code}/cancel — Khách hủy đơn khi còn Chờ xác nhận / Chờ thanh toán / Đã xác nhận"""
    b = data(payload)
    o = _own(db, code, user, b.get("phone"), b.get("token"))
    if o.status not in ("PENDING_CONFIRMATION", "PENDING_PAYMENT", "CONFIRMED"):
        raise ApiError(409, "CANNOT_CANCEL", "Đơn đã chuyển sang khâu chuẩn bị/giao, không thể tự hủy. Vui lòng gọi hotline.")
    ol.change_status(db, o, "CANCELLED", _actor(user), str(b.get("reason") or "Khách hủy"))
    db.commit()
    return ol.to_order(db, o, mask=user is None)


def confirm_received(db: Session, code: str, payload: Any, user: Any = None) -> Any:
    """POST /orders/{code}/received — Khách xác nhận đã nhận hàng"""
    b = data(payload)
    o = _own(db, code, user, b.get("phone"), b.get("token"))
    if o.status != "DELIVERED":
        raise ApiError(409, "INVALID_TRANSITION", "Chỉ xác nhận khi đơn ở trạng thái Đã giao")
    ol.change_status(db, o, "COMPLETED", _actor(user), 'Khách bấm "Đã nhận hàng"')
    db.commit()
    return ol.to_order(db, o, mask=user is None)


def request_return(db: Session, code: str, payload: Any, user: Any = None) -> Any:
    """POST /orders/{code}/returns — Yêu cầu đổi trả trong 24 giờ, có ảnh"""
    b = data(payload)
    o = _own(db, code, user, b.get("phone"), b.get("token"))
    if o.status not in ("DELIVERED", "COMPLETED") or not o.delivered_at or now() - o.delivered_at > timedelta(hours=24):
        raise ApiError(409, "RETURN_WINDOW_CLOSED", "Chỉ nhận yêu cầu trả hàng trong 24 giờ sau khi giao (BR09)")
    if db.scalar(select(ReturnRequest).where(ReturnRequest.order_id == o.id)):
        raise ApiError(409, "DUPLICATE", "Đơn này đã có yêu cầu trả hàng")
    photos = b.get("photos")
    if not isinstance(photos, list) or not photos:
        raise ApiError(422, "VALIDATION", "Bắt buộc kèm ảnh", {"photos": "Bắt buộc ít nhất 1 ảnh"})
    r = ReturnRequest(
        order_id=o.id,
        items=[{"description": str(b.get("description") or "")[:500]}],
        reason=str(b.get("reason") or "Khác")[:255],
        photo_urls=[str(x)[:500000] for x in photos[:3]],
        resolution="REPLACE" if b.get("resolution") == "REPLACE" else "REFUND",
        status="REQUESTED",
        refund_amount=0,
        created_at=now(),
    )
    db.add(r)
    db.flush()
    ol.change_status(db, o, "RETURN_REQUESTED", _actor(user), "Khách yêu cầu trả hàng")
    db.commit()
    return ol.return_dict(r, o.code)


def review_order(db: Session, code: str, payload: Any, user: Any) -> Any:
    """POST /orders/{code}/reviews — Đánh giá sản phẩm của đơn đã hoàn tất"""
    b = data(payload)
    o = _own(db, code, user)
    if o.status != "COMPLETED":
        raise ApiError(409, "NOT_ALLOWED", "Chỉ đơn Hoàn tất mới được đánh giá (BR10)")
    pid = int(b.get("productId") or 0)
    if pid not in {i.product_id for i in ol.order_items(db, o.id)}:
        raise ApiError(422, "VALIDATION", "Sản phẩm không thuộc đơn này")
    if db.scalar(select(Review).where(Review.order_id == o.id, Review.product_id == pid)):
        raise ApiError(409, "DUPLICATE", "Bạn đã đánh giá sản phẩm này")
    rating = b.get("rating")
    if not isinstance(rating, int) or not 1 <= rating <= 5:
        raise ApiError(422, "VALIDATION", "Chọn từ 1 đến 5 sao", {"rating": "Chọn số sao"})
    # nội dung lưu nguyên văn; FE hiển thị dạng text (không innerHTML) để chống XSS (TC-SEC-02)
    db.add(
        Review(
            order_id=o.id,
            product_id=pid,
            customer_id=user.id,
            rating=rating,
            content=str(b.get("content") or "")[:500],
            status="PENDING",
            created_at=now(),
        )
    )
    db.commit()
    return {"ok": True}


def add_items_to_order(db: Session, code: str, payload: Any, user: Any = None) -> Any:
    """POST /orders/{code}/add-items — Thêm món vào đơn chưa đóng gói, tối đa 2 lần, không tính thêm phí giao"""
    b = data(payload)
    o = _own(db, code, user, b.get("phone"), b.get("token"))
    if o.status not in ("PENDING_CONFIRMATION", "CONFIRMED"):
        raise ApiError(409, "INVALID_STATE", "Đơn đã đóng gói, không thể thêm món (TC-ST-02)")
    if (o.add_count or 0) >= 2:
        raise ApiError(409, "LIMIT", "Mỗi đơn chỉ được thêm món tối đa 2 lần")
    if o.payment_status == "PAID":
        raise ApiError(409, "PAID_ORDER", "Đơn đã thanh toán trước: phần thêm cần thanh toán riêng")
    items = {i.product_id: i for i in ol.order_items(db, o.id) if not i.is_flash_sale}
    for it in (b.get("items") or [])[:30]:
        p = db.get(Product, int(it.get("productId") or 0))
        qty = int(it.get("qty") or 0)
        if not p or p.status != "ACTIVE" or qty < 1:
            continue
        stock.lock_products(db, [p.id])
        if stock.available(db, p.id) < qty:
            raise ApiError(409, "OUT_OF_STOCK", f"{p.name} không đủ hàng")
        db.add(StockReservation(order_id=o.id, product_id=p.id, qty=qty, expires_at=now() + timedelta(hours=24), status="ACTIVE"))
        if p.id in items:
            items[p.id].qty += qty
            items[p.id].line_total = items[p.id].unit_price * items[p.id].qty
        else:
            from app.models import OrderItem

            db.add(
                OrderItem(
                    order_id=o.id,
                    product_id=p.id,
                    name=p.name,
                    pack_label=p.pack_label,
                    qty=qty,
                    regular_price=p.price,
                    unit_price=p.price,
                    is_flash_sale=False,
                    line_total=p.price * qty,
                    vat_rate=0,
                    vat_amount=0,
                    cogs_amount=0,
                )
            )
        db.flush()
    o.subtotal = sum(i.line_total for i in ol.order_items(db, o.id))
    o.total = o.subtotal + o.shipping_fee
    o.add_count = (o.add_count or 0) + 1
    ol.push_status(db, o, o.status, "Khách thêm món vào đơn", _actor(user))
    db.commit()
    return ol.to_order(db, o, mask=user is None)


def reorder(db: Session, code: str, payload: Any, user: Any = None) -> Any:
    """POST /orders/{code}/reorder — Mua lại: món còn bán vào giỏ tài khoản (khách đăng nhập) hoặc trả danh sách cho giỏ trên máy"""
    b = data(payload)
    o = _own(db, code, user, b.get("phone"), b.get("token"))
    added, skipped, items = 0, [], []
    for i in ol.order_items(db, o.id):
        p = db.get(Product, i.product_id)
        if not p or p.status != "ACTIVE":
            skipped.append(i.name)
            continue
        items.append({"productId": p.id, "qty": i.qty})
        added += 1
        if user is not None and getattr(user, "role", None) == "customer":
            row = db.scalar(select(CartItem).where(CartItem.user_id == user.id, CartItem.product_id == p.id))
            if row:
                row.qty = min(20, row.qty + i.qty)
            else:
                db.add(CartItem(user_id=user.id, product_id=p.id, qty=min(20, i.qty)))
    db.commit()
    return {"added": added, "skipped": skipped, "items": items}


def order_receipt(db: Session, code: str, query: dict[str, str], user: Any = None) -> Any:
    """GET /orders/{code}/receipt — Phiếu bán hàng của đơn (PBH-YYYYMMDD-NNNN)"""
    o = _own(db, code, user, query.get("phone"), query.get("token"))
    r = db.scalar(select(Receipt).where(Receipt.order_id == o.id, Receipt.status == "ISSUED").order_by(Receipt.id.desc()))
    if r is None:
        raise ApiError(404, "NO_RECEIPT", "Phiếu bán hàng được phát hành khi đơn chuyển sang Đang chuẩn bị hàng")
    r.print_count += 1
    db.commit()
    return ol.to_receipt(db, r)


def my_orders(db: Session, query: dict[str, str], user: Any) -> Any:
    """GET /me/orders — Lịch sử đơn của khách"""
    ol.run_jobs(db)
    db.commit()
    q = select(Order).where(Order.customer_id == user.id)
    if query.get("status"):
        q = q.where(Order.status == query["status"])
    rows = list(db.scalars(q.order_by(Order.created_at.desc(), Order.id.desc())))
    pg = paginate(rows, query.get("page", 1), query.get("pageSize", 10))
    slots = ol.slot_labels(db)
    return pg | {"items": [ol.to_order_summary(db, o, slots) for o in pg["items"]]}


def my_order(db: Session, code: str, query: dict[str, str], user: Any) -> Any:
    """GET /me/orders/{code} — Chi tiết đơn của khách"""
    ol.run_jobs(db)
    o = _own(db, code, user)
    db.commit()
    return ol.to_order(db, o)


def my_returns(db: Session, query: dict[str, str], user: Any) -> Any:
    """GET /me/returns — Yêu cầu đổi trả của khách"""
    rows = db.execute(
        select(ReturnRequest, Order.code)
        .join(Order, Order.id == ReturnRequest.order_id)
        .where(Order.customer_id == user.id)
        .order_by(ReturnRequest.id.desc())
    ).all()
    return [ol.return_dict(r, code) for r, code in rows]


def count_pending_cod(db: Session, phone: str) -> int:
    return db.scalar(select(func.count()).select_from(Order).where(Order.phone == phone, Order.status == "PENDING_CONFIRMATION")) or 0

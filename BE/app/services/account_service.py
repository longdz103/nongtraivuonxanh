"""
Service · Tài khoản khách hàng

Vai trò lấy từ MySQL. Xuất dữ liệu / xóa tài khoản tạo data_requests để admin xử lý (NĐ 13/2023).

"""

from datetime import timedelta
from typing import Any

from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from app.core import phone as phone_util
from app.core.errors import ApiError
from app.models import Address, DataRequest, Order, Product, Province, Review, Ward, WishlistItem
from app.models.user import User
from app.services.common import data, iso, now
from app.services.present import CatalogCtx, to_product


def get_me(db: Session, query: dict[str, str], user: Any) -> Any:
    """GET /me — Hồ sơ người dùng hiện tại (role lấy từ MySQL). Mọi vai trò đều gọi được (cửa hàng + back-office)."""
    u = db.get(User, user.id)
    if u is None:  # token demo trỏ tới user chưa nạp vào MySQL
        return {
            "id": user.id,
            "username": user.username,
            "email": user.email,
            "fullName": user.full_name,
            "phone": None,
            "role": user.role,
            "status": "active",
            "createdAt": None,
            "analyticsConsent": False,
            "avatarUrl": None,
            "hasPassword": False,
        }
    return {
        "id": u.id,
        "username": u.username,
        "email": u.email,
        "fullName": u.full_name,
        "phone": u.phone,
        "role": u.role,
        "status": u.status,
        "createdAt": u.created_at.isoformat() if u.created_at else None,
        "analyticsConsent": bool(u.analytics_consent),
        "avatarUrl": None,
        "hasPassword": bool(u.password_hash),
    }


def _me_dict(u: User) -> dict:
    return {
        "id": u.id,
        "username": u.username,
        "email": u.email,
        "fullName": u.full_name,
        "phone": u.phone,
        "role": u.role,
        "status": u.status,
        "createdAt": iso(u.created_at),
        "analyticsConsent": bool(u.analytics_consent),
        "avatarUrl": None,
        "hasPassword": bool(u.password_hash),
    }


def _u(db: Session, user: Any) -> User:
    u = db.get(User, user.id)
    if u is None:
        raise ApiError(401, "UNAUTHORIZED", "Phiên đăng nhập không hợp lệ")
    return u


def update_me(db: Session, payload: Any, user: Any) -> Any:
    """PATCH /me — Sửa họ tên, SĐT, đồng ý analytics (KHÔNG cho sửa role/status — TC-AUTH-S04)"""
    b = data(payload)
    u = _u(db, user)
    fe: dict[str, str] = {}
    name = str(b.get("fullName") or "").strip()
    if len(name) < 2:
        fe["fullName"] = "Nhập họ tên"
    phone = phone_util.normalize(str(b.get("phone") or ""))
    if phone and not phone_util.is_valid(phone):
        fe["phone"] = "Số điện thoại chưa đúng"
    if phone and phone != u.phone and db.scalar(select(User).where(User.phone == phone, User.id != u.id)):
        fe["phone"] = "Số điện thoại đã được dùng cho tài khoản khác"
    if fe:
        raise ApiError(422, "VALIDATION", "Thông tin chưa hợp lệ", fe)
    u.full_name, u.phone = name[:120], phone or None
    u.analytics_consent = bool(b.get("analyticsConsent"))
    db.commit()
    return _me_dict(u)


def _addr(db: Session, a: Address, full: bool = True) -> dict:
    prov, ward = db.get(Province, a.province_code), db.get(Ward, a.ward_code)
    return {
        "id": a.id,
        "receiverName": a.receiver_name,
        "phone": a.phone if full else phone_util.mask(a.phone),
        "provinceCode": a.province_code,
        "provinceName": prov.name if prov else "",
        "wardCode": a.ward_code,
        "wardName": ward.name if ward else "",
        "street": a.street,
        "isDefault": a.is_default,
    }


def _validate_address(b: dict) -> None:
    fe: dict[str, str] = {}
    if len(str(b.get("receiverName") or "").strip()) < 2:
        fe["receiverName"] = "Nhập tên người nhận"
    if not phone_util.is_valid(str(b.get("phone") or "")):
        fe["phone"] = "Số điện thoại chưa đúng (TC-ADDR-02)"
    if not b.get("wardCode"):
        fe["wardCode"] = "Chọn phường/xã"
    if len(str(b.get("street") or "").strip()) < 4:
        fe["street"] = "Nhập số nhà, tên đường"
    if fe:
        raise ApiError(422, "VALIDATION", "Địa chỉ chưa hợp lệ", fe)


def _mine(db: Session, user_id: int) -> list[Address]:
    return list(db.scalars(select(Address).where(Address.user_id == user_id).order_by(Address.id)))


def list_addresses(db: Session, query: dict[str, str], user: Any) -> Any:
    """GET /me/addresses — Sổ địa chỉ"""
    return [_addr(db, a) for a in _mine(db, user.id)]


def create_address(db: Session, payload: Any, user: Any) -> Any:
    """POST /me/addresses — Thêm địa chỉ"""
    b = data(payload)
    _validate_address(b)
    mine = _mine(db, user.id)
    if len(mine) >= 10:
        raise ApiError(409, "LIMIT", "Tối đa 10 địa chỉ")
    if b.get("isDefault"):
        for x in mine:
            x.is_default = False
    a = Address(
        user_id=user.id,
        receiver_name=str(b["receiverName"]).strip(),
        phone=phone_util.normalize(str(b["phone"])),
        province_code=b.get("provinceCode") or "HN",
        ward_code=b["wardCode"],
        street=str(b["street"]).strip(),
        is_default=bool(b.get("isDefault")) or not mine,
    )
    db.add(a)
    db.commit()
    return _addr(db, a)


def _own_addr(db: Session, id: int, user: Any) -> Address:
    a = db.get(Address, id)
    if a is None or a.user_id != user.id:  # không lộ địa chỉ người khác (IDOR)
        raise ApiError(404, "NOT_FOUND", "Không tìm thấy địa chỉ")
    return a


def update_address(db: Session, id: int, payload: Any, user: Any) -> Any:
    """PATCH /me/addresses/{id} — Sửa địa chỉ / đặt mặc định"""
    b = data(payload)
    a = _own_addr(db, id, user)
    _validate_address(b)
    if b.get("isDefault"):
        for x in _mine(db, user.id):
            x.is_default = False
    a.receiver_name, a.phone = str(b["receiverName"]).strip(), phone_util.normalize(str(b["phone"]))
    a.province_code, a.ward_code, a.street = b.get("provinceCode") or a.province_code, b["wardCode"], str(b["street"]).strip()
    a.is_default = bool(b.get("isDefault"))
    db.commit()
    return _addr(db, a)


def delete_address(db: Session, id: int, user: Any) -> Any:
    """DELETE /me/addresses/{id} — Xóa địa chỉ"""
    db.delete(_own_addr(db, id, user))
    db.commit()
    return None


def checkout_prefill(db: Session, query: dict[str, str], user: Any) -> Any:
    """GET /me/checkout-prefill — Thông tin điền sẵn khi thanh toán (địa chỉ mặc định, không có thì đơn gần nhất)"""
    mine = _mine(db, user.id)
    a = next((x for x in mine if x.is_default), mine[0] if mine else None)
    if a:
        return {
            "receiverName": a.receiver_name,
            "phone": a.phone,
            "provinceCode": a.province_code,
            "wardCode": a.ward_code,
            "street": a.street,
        }
    o = db.scalar(select(Order).where(Order.customer_id == user.id).order_by(Order.created_at.desc()))
    return (
        {"receiverName": o.receiver_name, "phone": o.phone, "provinceCode": o.province_code, "wardCode": o.ward_code, "street": o.street}
        if o
        else None
    )


def get_wishlist(db: Session, query: dict[str, str], user: Any) -> Any:
    """GET /me/wishlist — Danh sách yêu thích"""
    prods = list(
        db.scalars(
            select(Product)
            .join(WishlistItem, WishlistItem.product_id == Product.id)
            .where(WishlistItem.user_id == user.id)
            .order_by(WishlistItem.id)
        )
    )
    ctx = CatalogCtx(db, prods)
    db.commit()
    return [to_product(p, ctx) for p in prods]


def add_wishlist(db: Session, pid: int, payload: Any, user: Any) -> Any:
    """POST /me/wishlist/{pid} — Thêm vào yêu thích"""
    if not db.get(Product, pid):
        raise ApiError(404, "NOT_FOUND", "Không tìm thấy sản phẩm")
    if not db.scalar(select(WishlistItem).where(WishlistItem.user_id == user.id, WishlistItem.product_id == pid)):
        db.add(WishlistItem(user_id=user.id, product_id=pid))
        db.commit()
    return None


def remove_wishlist(db: Session, pid: int, user: Any) -> Any:
    """DELETE /me/wishlist/{pid} — Bỏ khỏi yêu thích"""
    db.execute(delete(WishlistItem).where(WishlistItem.user_id == user.id, WishlistItem.product_id == pid))
    db.commit()
    return None


def request_data_export(db: Session, payload: Any, user: Any) -> Any:
    """POST /me/data-export — Xuất dữ liệu cá nhân ngay (Luật 91/2025, NĐ 13/2023)"""
    from app.services import order_logic as ol

    u = _u(db, user)
    orders = list(db.scalars(select(Order).where(Order.customer_id == u.id).order_by(Order.created_at)))
    db.add(DataRequest(user_id=u.id, type="EXPORT", status="DONE", resolved_at=now()))
    ol.audit(db, user, "privacy.export", "user", u.id)
    db.commit()
    return {
        "exportedAt": iso(now()),
        "profile": {"email": u.email, "fullName": u.full_name, "phone": u.phone, "createdAt": iso(u.created_at)},
        "addresses": [_addr(db, a) for a in _mine(db, u.id)],
        "orders": [
            {
                "code": o.code,
                "createdAt": iso(o.created_at),
                "status": o.status,
                "total": o.total,
                "items": [{"name": i.name, "qty": i.qty, "unitPrice": i.unit_price} for i in ol.order_items(db, o.id)],
            }
            for o in orders
        ],
        "reviews": [
            {"productId": r.product_id, "rating": r.rating, "content": r.content}
            for r in db.scalars(select(Review).where(Review.customer_id == u.id))
        ],
    }


def request_deletion(db: Session, payload: Any, user: Any) -> Any:
    """POST /me/deletion-request — Yêu cầu xóa tài khoản (admin xử lý trong 72 giờ)"""
    from app.services import order_logic as ol

    req = DataRequest(user_id=user.id, type="DELETE", status="PENDING", note=str(data(payload).get("reason") or "")[:255] or None)
    db.add(req)
    ol.audit(db, user, "privacy.deletion_request", "user", user.id, None, {"reason": data(payload).get("reason")})
    db.commit()
    return {"dueAt": iso(now() + timedelta(hours=72))}

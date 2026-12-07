"""
Đơn hàng, thanh toán MockPay, phiếu bán hàng, sổ quỹ, nhật ký thao tác (mục 5, 18.9–18.14, 20, 24)
— viết lại từ FE mock logic/orders.ts. Mọi thay đổi trạng thái đi qua change_status().
"""

from __future__ import annotations

import hashlib
import hmac
import json
import secrets
from datetime import datetime, timedelta
from typing import Any

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core import phone as phone_util
from app.core.config import settings
from app.core.errors import ApiError
from app.models import (
    AuditLog,
    BlockedPhone,
    CashTransaction,
    DeliverySlot,
    FlashSale,
    FlashSaleItem,
    IdempotencyKey,
    Order,
    OrderItem,
    OrderStatusHistory,
    Payment,
    PaymentWebhookEvent,
    Product,
    Receipt,
    ReceiptCounter,
    ReturnRequest,
    Review,
    StockReservation,
    User,
    Ward,
)
from app.services import pricing, stock
from app.services.common import get_setting, iso, now, today

ORDER_TRANSITIONS: dict[str, list[str]] = {
    "PENDING_CONFIRMATION": ["CONFIRMED", "CANCELLED"],
    "PENDING_PAYMENT": ["CONFIRMED", "CANCELLED"],
    "CONFIRMED": ["PREPARING", "CANCELLED"],
    "PREPARING": ["SHIPPING", "READY_FOR_PICKUP", "CANCELLED"],
    "READY_FOR_PICKUP": ["COMPLETED", "CANCELLED"],
    "SHIPPING": ["DELIVERED", "DELIVERY_FAILED"],
    "DELIVERED": ["COMPLETED", "RETURN_REQUESTED"],
    "COMPLETED": ["RETURN_REQUESTED"],
    "CANCELLED": [],
    "DELIVERY_FAILED": ["SHIPPING", "CANCELLED"],
    "RETURN_REQUESTED": ["RETURN_APPROVED", "RETURN_REJECTED"],
    "RETURN_APPROVED": [],
    "RETURN_REJECTED": [],
}


# ------------------------------------------------------------------ audit + sổ quỹ
def audit(
    db: Session, actor: Any, action: str, entity: str, entity_id: Any, before: Any = None, after: Any = None, ip: str | None = None
) -> None:
    db.add(
        AuditLog(
            actor_id=getattr(actor, "id", None),
            actor_email=getattr(actor, "email", None) or "system",
            action=action,
            entity=entity,
            entity_id=str(entity_id),
            before=before,
            after=after,
            ip=ip,
            created_at=now(),
        )
    )


def post_cash(
    db: Session,
    *,
    account: str,
    direction: str,
    category: str,
    amount: int,
    ref_type: str,
    ref_id: int,
    created_by: str,
    note: str | None = None,
    status: str = "POSTED",
    reversal_of: int | None = None,
) -> CashTransaction | None:
    if amount <= 0:
        return None
    tx = CashTransaction(
        account=account,
        direction=direction,
        category=category,
        amount=int(amount),
        ref_type=ref_type,
        ref_id=ref_id,
        status=status,
        created_by=created_by,
        note=note,
        reversal_of=reversal_of,
        created_at=now(),
    )
    db.add(tx)
    db.flush()
    return tx


def account_balance(db: Session, account: str) -> int:
    rows = db.execute(
        select(CashTransaction.direction, func.sum(CashTransaction.amount))
        .where(CashTransaction.account == account, CashTransaction.status == "POSTED")
        .group_by(CashTransaction.direction)
    ).all()
    d = {k: int(v or 0) for k, v in rows}
    return d.get("IN", 0) - d.get("OUT", 0)


# ------------------------------------------------------------------ token khách vãng lai (không lưu bản rõ)
def guest_token(o: Order) -> str:
    return hmac.new(settings.jwt_secret.encode(), f"guest:{o.code}".encode(), hashlib.sha256).hexdigest()[:16]


def check_guest_token(o: Order, token: str | None) -> bool:
    return bool(token) and hmac.compare_digest(guest_token(o), str(token))


# ------------------------------------------------------------------ tính đơn (preview + create dùng chung)
def price_draft(db: Session, items: list[dict], delivery_type: str | None, phone: str | None, user_id: int | None) -> dict:
    phone = phone_util.normalize(phone) if phone else None
    warnings: list[str] = []
    lines: list[dict] = []
    ids = [int(it.get("productId") or 0) for it in items]
    prods = {p.id: p for p in db.scalars(select(Product).where(Product.id.in_(ids)))} if ids else {}
    fmap = pricing.flash_map(db)
    rates = pricing.active_tax_rates(db)
    for it in items:
        p = prods.get(int(it.get("productId") or 0))
        if not p or p.status != "ACTIVE":
            warnings.append("Có món đã ngừng bán và được bỏ khỏi đơn.")
            continue
        qty = it.get("qty")
        if not isinstance(qty, int) or isinstance(qty, bool) or qty < 1:
            raise ApiError(422, "VALIDATION", "Số lượng phải là số nguyên ≥ 1", {"qty": "Số lượng phải là số nguyên"})
        lp = pricing.line_price(db, p, qty, phone, user_id, fmap)
        total = lp["unitPrice"] * qty
        rate = pricing.vat_rate(rates, p)
        if lp["note"]:
            warnings.append(f"{p.name}: {lp['note']}")
        lines.append(
            {
                "productId": p.id,
                "name": p.name,
                "packLabel": p.pack_label,
                "sellUnit": p.sell_unit,
                "qty": qty,
                "regularPrice": p.price,
                "unitPrice": lp["unitPrice"],
                "isFlashSale": lp["isFlashSale"],
                "flashSessionId": lp["sessionId"],
                "flashItemId": lp["item"].id if lp["item"] else None,
                "lineTotal": total,
                "vatRate": rate,
                "vatAmount": pricing.vat_of(total, rate),
                "cogsAmount": 0,
                "warning": lp["note"],
                "tone": p.tone,
                "slug": p.slug,
                "imageUrl": p.image_url,
            }
        )
    cfg = pricing.delivery_cfg(db)
    subtotal = sum(l["lineTotal"] for l in lines)
    fee = pricing.shipping_fee(cfg, delivery_type or "SLOT", subtotal) if lines else 0
    return {
        "lines": lines,
        "subtotal": subtotal,
        "shippingFee": fee,
        "vatAmount": sum(l["vatAmount"] for l in lines),
        "total": subtotal + fee,
        "freeShipRemaining": max(0, cfg["freeThreshold"] - subtotal),
        "warnings": warnings,
    }


def public_line(l: dict) -> dict:
    return {k: v for k, v in l.items() if k != "flashItemId"}


# ------------------------------------------------------------------ tạo đơn (UC-06)
def _request_hash(body: dict) -> str:
    return hashlib.sha256(json.dumps(body, sort_keys=True, ensure_ascii=False, default=str).encode()).hexdigest()


def create_order(db: Session, body: dict, user: User | None, idem_key: str | None, channel: str, actor: Any = None) -> tuple[Order, bool]:
    if not idem_key:
        raise ApiError(400, "IDEMPOTENCY_KEY_REQUIRED", "Thiếu Idempotency-Key")
    endpoint = "POST /orders" if channel != "PHONE" else "POST /admin/orders/phone"
    prev = db.scalar(select(IdempotencyKey).where(IdempotencyKey.key == idem_key, IdempotencyKey.endpoint == endpoint))
    if prev:  # E2: request lặp cùng key → trả lại đơn đã tạo (TC-ORD-01)
        o = db.get(Order, prev.response_body.get("orderId"))
        if o:
            return o, True

    fe: dict[str, str] = {}
    phone = phone_util.normalize(str(body.get("phone") or ""))
    if not phone_util.is_valid(phone):
        fe["phone"] = "Số điện thoại chưa đúng định dạng"
    if len(str(body.get("receiverName") or "").strip()) < 2:
        fe["receiverName"] = "Nhập tên người nhận"
    dtype = body.get("deliveryType") or "SLOT"
    if dtype not in ("SLOT", "PICKUP", "EXPRESS"):
        fe["deliveryType"] = "Kiểu giao không hợp lệ"
    if dtype != "PICKUP" and len(str(body.get("street") or "").strip()) < 4:
        fe["street"] = "Nhập số nhà, tên đường"
    if body.get("paymentMethod") not in ("COD", "MOCKPAY", "VIETQR"):
        fe["paymentMethod"] = "Chọn phương thức thanh toán"
    if not body.get("items"):
        fe["items"] = "Giỏ hàng trống"
    if fe:
        raise ApiError(422, "VALIDATION", "Thông tin đặt hàng chưa hợp lệ", fe)

    cfg = pricing.delivery_cfg(db)
    area = pricing.find_ward(db, body.get("wardCode"))
    if dtype != "PICKUP":
        if not area or not area[1].served:
            raise ApiError(422, "OUT_OF_SERVICE_AREA", "Địa chỉ ngoài vùng phục vụ (A3)", {"wardCode": "Phường/xã này chưa được giao"})
        if dtype == "EXPRESS" and (not area[1].express or not cfg["expressEnabled"]):
            raise ApiError(422, "EXPRESS_UNAVAILABLE", "Khu vực này chưa có giao nhanh 2 giờ")
    # chống đơn ảo (18.9, 23.5)
    if db.get(BlockedPhone, phone_util.hash_phone(phone)):
        hotline = get_setting(db, "hotline") or "0900 000 000"
        raise ApiError(403, "PHONE_BLOCKED", f"Số điện thoại này tạm thời không đặt được đơn online. Vui lòng gọi hotline {hotline}.")
    if body["paymentMethod"] == "COD":
        pending = (
            db.scalar(
                select(func.count())
                .select_from(Order)
                .where(Order.phone == phone, Order.payment_method == "COD", Order.status == "PENDING_CONFIRMATION")
            )
            or 0
        )
        if pending >= 3:
            raise ApiError(
                409,
                "TOO_MANY_PENDING_COD",
                "Số điện thoại này đang có 3 đơn COD chờ xác nhận. Vui lòng chờ cửa hàng gọi xác nhận hoặc liên hệ hotline.",
            )
    if user is not None and user.status != "active":
        raise ApiError(403, "ACCOUNT_BLOCKED", "Tài khoản đang bị khóa")

    slot_code, delivery_date = None, today()
    if dtype == "SLOT":
        slots, _ = pricing.slot_list(db)
        sl = next((x for x in slots if x["id"] == body.get("slotId")), None)
        if not sl:
            raise ApiError(409, "SLOT_UNAVAILABLE", "Khung giờ này không còn nhận đơn, vui lòng chọn khung khác.")
        if pricing.slot_booked(db, datetime.fromisoformat(sl["date"]).date(), sl["code"]) >= sl["capacity"]:
            raise ApiError(409, "SLOT_FULL", "Khung giờ vừa đầy, vui lòng chọn khung kế tiếp.")
        slot_code, delivery_date = sl["code"], datetime.fromisoformat(sl["date"]).date()

    user_id = user.id if user is not None and user.role == "customer" else None
    priced = price_draft(db, body["items"][:60], dtype, phone, user_id)
    if not priced["lines"]:
        raise ApiError(409, "EMPTY_CART", "Không còn món nào có thể đặt")
    # trừ suất flash có điều kiện (BR-FS-03): kiểm tra lại ngay trước khi ghi
    for l in priced["lines"]:
        if l["isFlashSale"]:
            it = db.get(FlashSaleItem, l["flashItemId"])
            if not it or it.sold + l["qty"] > it.quota:
                raise ApiError(
                    409, "FLASH_SOLD_OUT", f"Suất giá phiên chợ của {l['name']} vừa hết. Giá đã về giá thường, vui lòng xác nhận lại."
                )

    pay_online = body["paymentMethod"] != "COD"
    status = "PENDING_PAYMENT" if pay_online else "PENDING_CONFIRMATION"
    t = now()
    o = Order(
        code="TMP-" + secrets.token_hex(6),
        customer_id=user_id,
        channel=channel,
        status=status,
        payment_method=body["paymentMethod"],
        payment_status="PENDING" if pay_online else "UNPAID",
        receiver_name=str(body["receiverName"]).strip(),
        phone=phone,
        province_code=body.get("provinceCode") or (area[0].code if area else "HN"),
        ward_code=body.get("wardCode") or "",
        street=str(body.get("street") or "").strip(),
        delivery_type=dtype,
        slot_code=slot_code,
        delivery_date=delivery_date,
        pickup_time=body.get("pickupTime"),
        out_of_stock_option=body.get("outOfStockOption") or "REPLACE",
        note=str(body.get("note") or "")[:200] or None,
        subtotal=priced["subtotal"],
        shipping_fee=priced["shippingFee"],
        vat_amount=priced["vatAmount"],
        total=priced["total"],
        add_count=0,
        created_at=t,
        updated_at=t,
    )
    db.add(o)
    db.flush()
    o.code = f"DH{o.id:04d}"
    # giữ hàng (BR-INV-04) — lỗi ném 409, transaction bị huỷ nên chưa có gì được ghi
    stock.reserve(
        db,
        o.id,
        [{"productId": l["productId"], "qty": l["qty"]} for l in priced["lines"]],
        t + (timedelta(minutes=15) if pay_online else timedelta(hours=24)),
    )
    for l in priced["lines"]:
        if l["isFlashSale"]:
            db.get(FlashSaleItem, l["flashItemId"]).sold += l["qty"]
        db.add(
            OrderItem(
                order_id=o.id,
                product_id=l["productId"],
                name=l["name"],
                pack_label=l["packLabel"],
                qty=l["qty"],
                regular_price=l["regularPrice"],
                unit_price=l["unitPrice"],
                is_flash_sale=l["isFlashSale"],
                flash_sale_item_id=l["flashItemId"],
                line_total=l["lineTotal"],
                vat_rate=l["vatRate"],
                vat_amount=l["vatAmount"],
                cogs_amount=0,
            )
        )
    by = getattr(actor, "email", None) or ("khách" if user else "khách vãng lai")
    db.add(OrderStatusHistory(order_id=o.id, from_status=None, to_status=status, actor=by, created_at=t))
    db.add(
        IdempotencyKey(
            key=idem_key, endpoint=endpoint, request_hash=_request_hash(body), response_status=201, response_body={"orderId": o.id}
        )
    )
    if pay_online:
        create_payment(db, o)
    if user is not None and body.get("saveAddress") and dtype != "PICKUP":
        from app.models import Address

        exists = db.scalar(select(Address).where(Address.user_id == user.id, Address.street == o.street, Address.ward_code == o.ward_code))
        if not exists:
            first = not db.scalar(select(func.count()).select_from(Address).where(Address.user_id == user.id))
            db.add(
                Address(
                    user_id=user.id,
                    receiver_name=o.receiver_name,
                    phone=phone,
                    province_code=o.province_code,
                    ward_code=o.ward_code,
                    street=o.street,
                    is_default=first,
                )
            )
    if actor is not None:
        audit(db, actor, "order.create_phone", "order", o.code, None, {"total": o.total})
    db.flush()
    return o, False


# ------------------------------------------------------------------ thanh toán MockPay (chương 24)
def latest_payment(db: Session, order_id: int) -> Payment | None:
    return db.scalar(select(Payment).where(Payment.order_id == order_id).order_by(Payment.id.desc()))


def create_payment(db: Session, o: Order) -> Payment:
    for p in db.scalars(select(Payment).where(Payment.order_id == o.id, Payment.status == "PENDING")):
        p.status = "CANCELLED"
    n = (db.scalar(select(func.max(Payment.id))) or 0) + 1
    pay = Payment(
        payment_ref=f"MP-{today().strftime('%Y%m%d')}-{n:06d}-{secrets.token_hex(2)}",
        order_id=o.id,
        method=o.payment_method,
        amount=o.total,
        status="PENDING",
        expires_at=now() + timedelta(minutes=15),
        created_at=now(),
    )
    db.add(pay)
    db.flush()
    return pay


def sign(raw: str) -> str:
    return hmac.new(settings.mockpay_webhook_secret.encode(), raw.encode(), hashlib.sha256).hexdigest()


def handle_webhook(db: Session, raw: str, signature: str, label: str = "") -> tuple[int, str]:
    """HMAC trên raw body → timestamp ±5 phút + nonce → idempotent theo paymentRef → so khớp mã đơn/số tiền."""

    def log(status: int, result: str, body: dict | None = None, ok: bool = False) -> tuple[int, str]:
        nonce = (body or {}).get("nonce") or secrets.token_hex(8)
        if body is None or not db.scalar(select(PaymentWebhookEvent).where(PaymentWebhookEvent.nonce == nonce)):
            db.add(
                PaymentWebhookEvent(
                    nonce=nonce if body else f"x-{secrets.token_hex(8)}",
                    payment_ref=(body or {}).get("paymentRef", "?"),
                    signature_ok=ok,
                    http_status=status,
                    result=result[:255],
                    payload={"label": label, **(body or {})},
                    created_at=now(),
                )
            )
        db.flush()
        return status, result

    try:
        body = json.loads(raw)
    except ValueError:
        return log(400, "Body không phải JSON")
    if not hmac.compare_digest(sign(raw), signature or ""):
        return log(401, "Sai chữ ký — bỏ qua, không đổi dữ liệu (TC-PAY-01)", {"paymentRef": body.get("paymentRef"), "nonce": None})
    try:
        ts = datetime.fromisoformat(str(body.get("timestamp")).replace("Z", "+00:00"))
        drift = abs((datetime.now(ts.tzinfo) - ts).total_seconds()) if ts.tzinfo else abs((now() - ts).total_seconds())
    except ValueError:
        drift = 10**9
    if drift > settings.mockpay_tolerance_seconds:
        return log(401, "Timestamp lệch quá 5 phút (TC-PAY-05)", {"paymentRef": body.get("paymentRef"), "nonce": None}, ok=True)
    if db.scalar(select(PaymentWebhookEvent).where(PaymentWebhookEvent.nonce == str(body.get("nonce")))):
        return 401, "Nonce đã dùng — chặn replay"
    pay = db.scalar(select(Payment).where(Payment.payment_ref == body.get("paymentRef")))
    if not pay:
        return log(404, "Không tìm thấy paymentRef", body, ok=True)
    if pay.status != "PENDING":
        return log(200, f"Đã ở trạng thái cuối {pay.status} — idempotent, không xử lý lại (TC-PAY-02)", body, ok=True)
    o = db.get(Order, pay.order_id)
    if body.get("orderCode") != o.code or body.get("amount") != pay.amount:
        pay.status = o.payment_status = "NEEDS_REVIEW"
        audit(db, None, "payment.mismatch", "payment", pay.payment_ref, {"amount": pay.amount}, {"amount": body.get("amount")})
        return log(200, "Lệch số tiền/mã đơn → NEEDS_REVIEW, không xác nhận thanh toán (TC-PAY-03)", body, ok=True)
    if body.get("status") == "SUCCEEDED":
        if o.status == "CANCELLED":
            pay.status = o.payment_status = "NEEDS_REVIEW"
            return log(200, "Webhook đến sau khi đơn đã hết hạn → NEEDS_REVIEW (TC-PAY-04)", body, ok=True)
        pay.status, pay.paid_at = "PAID", now()
        o.payment_status = "PAID"
        post_cash(
            db,
            account="EWALLET_MOCK",
            direction="IN",
            category="THU_BAN_HANG",
            amount=o.subtotal,
            ref_type="order",
            ref_id=o.id,
            created_by="mockpay",
            note=pay.payment_ref,
        )
        post_cash(
            db,
            account="EWALLET_MOCK",
            direction="IN",
            category="THU_PHI_GIAO",
            amount=o.shipping_fee,
            ref_type="order",
            ref_id=o.id,
            created_by="mockpay",
            note=pay.payment_ref,
        )
        post_cash(
            db,
            account="EWALLET_MOCK",
            direction="OUT",
            category="CHI_PHI_CONG_TT",
            amount=round(o.total * 0.011),
            ref_type="order",
            ref_id=o.id,
            created_by="mockpay",
            note="Phí cổng 1,1% (mô phỏng)",
        )
        push_status(db, o, "CONFIRMED", "Thanh toán MockPay thành công", "mockpay")
        for r in db.scalars(select(StockReservation).where(StockReservation.order_id == o.id, StockReservation.status == "ACTIVE")):
            r.expires_at = now() + timedelta(hours=24)
        return log(200, "Thanh toán thành công → đơn CONFIRMED, ghi sổ quỹ EWALLET_MOCK", body, ok=True)
    pay.status = "FAILED" if body.get("status") == "FAILED" else "CANCELLED"
    o.payment_status = pay.status
    return log(200, f"Thanh toán {pay.status} — đơn vẫn giữ hàng tới khi hết 15 phút, khách có thể thử lại", body, ok=True)


def simulate_mockpay(db: Session, ref: str, scenario: str) -> Payment:
    pay = db.scalar(select(Payment).where(Payment.payment_ref == ref))
    if not pay:
        raise ApiError(404, "NOT_FOUND", "Không tìm thấy phiên thanh toán")
    o = db.get(Order, pay.order_id)

    def send(status: str, label: str, amount: int | None = None, bad_sig: bool = False, ts: datetime | None = None) -> None:
        raw = json.dumps(
            {
                "paymentRef": pay.payment_ref,
                "orderCode": o.code,
                "amount": amount if amount is not None else pay.amount,
                "currency": "VND",
                "status": status,
                "timestamp": iso(ts or now()),
                "nonce": secrets.token_hex(12),
            }
        )
        handle_webhook(db, raw, "deadbeef" * 8 if bad_sig else sign(raw), label)

    match scenario:
        case "SUCCESS" | "LATE":
            send("SUCCEEDED", "Thành công" if scenario == "SUCCESS" else "Webhook trễ")
        case "FAIL":
            send("FAILED", "Thất bại")
        case "CANCEL":
            send("CANCELLED", "Khách hủy")
        case "DUPLICATE":
            send("SUCCEEDED", "Webhook lần 1")
            send("SUCCEEDED", "Webhook lần 2 (lặp)")
        case "WRONG_AMOUNT":
            send("SUCCEEDED", "Sai số tiền", amount=pay.amount + 1000)
        case "BAD_SIGNATURE":
            send("SUCCEEDED", "Chữ ký giả", bad_sig=True)
        case "REPLAY_OLD":
            send("SUCCEEDED", "Replay webhook cũ", ts=now() - timedelta(minutes=10))
        case _:
            raise ApiError(422, "VALIDATION", "Kịch bản không hợp lệ")
    return pay


def webhook_log(db: Session, ref: str) -> list[dict]:
    rows = db.scalars(select(PaymentWebhookEvent).where(PaymentWebhookEvent.payment_ref == ref).order_by(PaymentWebhookEvent.id))
    return [
        {"at": iso(e.created_at), "scenario": (e.payload or {}).get("label", ""), "httpStatus": e.http_status, "result": e.result}
        for e in rows
    ]


def mockpay_view(db: Session, pay: Payment) -> dict:
    o = db.get(Order, pay.order_id)
    return {
        "paymentRef": pay.payment_ref,
        "orderCode": o.code,
        "amount": pay.amount,
        "currency": "VND",
        "status": pay.status,
        "expiresAt": iso(pay.expires_at),
        "webhookLog": webhook_log(db, pay.payment_ref),
    }


# ------------------------------------------------------------------ máy trạng thái
def push_status(db: Session, o: Order, to: str, note: str | None = None, by: str | None = None) -> None:
    db.add(OrderStatusHistory(order_id=o.id, from_status=o.status, to_status=to, note=note, actor=by or "system", created_at=now()))
    o.status = to
    o.updated_at = now()
    db.flush()


def issue_receipt(db: Session, o: Order, by: str) -> Receipt:
    d = today()
    q = select(ReceiptCounter).where(ReceiptCounter.day == d)
    if db.get_bind().dialect.name == "mysql":
        q = q.with_for_update()  # cấp số liên tục, không nhảy số khi đồng thời (TC-RC-01)
    ctr = db.scalar(q)
    if ctr is None:
        ctr = ReceiptCounter(day=d, last_no=0)
        db.add(ctr)
    ctr.last_no += 1
    items = order_items(db, o.id)
    r = Receipt(
        code=f"PBH-{d.strftime('%Y%m%d')}-{ctr.last_no:04d}",
        order_id=o.id,
        issued_at=now(),
        status="ISSUED",
        print_count=0,
        snapshot={
            "lines": [item_dict(i) for i in items],
            "subtotal": o.subtotal,
            "shippingFee": o.shipping_fee,
            "vatAmount": o.vat_amount,
            "grandTotal": o.total,
            "paymentMethod": o.payment_method,
            "paymentStatus": o.payment_status,
            "issuedBy": by,
        },
    )
    db.add(r)
    db.flush()
    return r


def void_receipt(db: Session, order_id: int, reason: str, by: str, user_id: int | None = None) -> None:
    for r in db.scalars(select(Receipt).where(Receipt.order_id == order_id, Receipt.status == "ISSUED")):
        r.status, r.void_reason, r.voided_by = "VOID", f"{reason} — {by}"[:255], user_id


def refund_if_paid(db: Session, o: Order, by: str, reason: str) -> None:
    if o.payment_status != "PAID":
        return
    acc = "EWALLET_MOCK" if o.payment_method == "MOCKPAY" else ("BANK" if o.payment_method == "VIETQR" else "CASH")
    post_cash(
        db,
        account=acc,
        direction="OUT",
        category="CHI_HOAN_TIEN",
        amount=o.total,
        ref_type="order",
        ref_id=o.id,
        created_by=by,
        note=reason,
    )
    o.payment_status = "REFUNDED"
    pay = latest_payment(db, o.id)
    if pay:
        pay.status = "REFUNDED"


def return_flash_quota(db: Session, o: Order) -> None:
    """Trả suất flash sale nếu phiên còn chạy (BR-FS-03)."""
    for it in order_items(db, o.id):
        if it.is_flash_sale and it.flash_sale_item_id:
            fi = db.get(FlashSaleItem, it.flash_sale_item_id)
            f = db.get(FlashSale, fi.flash_sale_id) if fi else None
            if fi and f and f.status == "RUNNING":
                fi.sold = max(0, fi.sold - it.qty)


def change_status(db: Session, o: Order, to: str, actor: Any, reason: str | None = None) -> Order:
    frm = o.status
    if to not in ORDER_TRANSITIONS.get(frm, []):
        raise ApiError(409, "INVALID_TRANSITION", f"Không thể chuyển từ {frm} sang {to}")
    if to == "READY_FOR_PICKUP" and o.delivery_type != "PICKUP":
        raise ApiError(409, "INVALID_TRANSITION", "Chỉ đơn nhận tại cửa hàng mới chuyển READY_FOR_PICKUP")
    if to == "SHIPPING" and o.delivery_type == "PICKUP":
        raise ApiError(409, "INVALID_TRANSITION", "Đơn nhận tại cửa hàng không giao vận chuyển")
    if to == "CONFIRMED" and frm == "PENDING_PAYMENT" and o.payment_status != "PAID":
        raise ApiError(409, "PAYMENT_REQUIRED", "Đơn thanh toán online chỉ xác nhận khi đã nhận tiền (webhook hoặc xác nhận chuyển khoản)")
    by = getattr(actor, "email", None) or (actor if isinstance(actor, str) else None) or "system"
    uid = getattr(actor, "id", None)
    items = order_items(db, o.id)
    if to == "PREPARING":
        cogs = stock.issue_for_order(db, o.id, [{"productId": i.product_id, "qty": i.qty} for i in items], uid)
        for i in items:
            i.cogs_amount = cogs.get(i.product_id, 0)
        o.cogs_amount = sum(i.cogs_amount for i in items)
        push_status(db, o, to, reason, by)
        issue_receipt(db, o, by)
        return o
    if to == "CANCELLED":
        if stock.release(db, o.id):  # nhả đúng một lần (TC-INV-04)
            return_flash_quota(db, o)
        o.cancel_reason = (reason or "Hủy đơn")[:255]
        if frm in ("PREPARING", "READY_FOR_PICKUP"):  # hàng đã xuất → nhập lại
            for i in items:
                stock.add_movement(
                    db,
                    product_id=i.product_id,
                    type="TRA_HANG",
                    qty=i.qty,
                    unit_cost=round(i.cogs_amount / i.qty) if i.qty else 0,
                    ref_type="order",
                    ref_id=o.id,
                    created_by=uid,
                    note="Hủy đơn đã xuất kho",
                )
            void_receipt(db, o.id, "Hủy đơn", by, uid)
        refund_if_paid(db, o, by, "Hoàn tiền do hủy đơn")
        if o.payment_status == "PENDING":
            o.payment_status = "CANCELLED"
            pay = latest_payment(db, o.id)
            if pay and pay.status == "PENDING":
                pay.status = "CANCELLED"
        push_status(db, o, to, o.cancel_reason, by)
        return o
    if to == "DELIVERED" or (to == "COMPLETED" and frm == "READY_FOR_PICKUP"):
        o.delivered_at = now()
        if o.payment_method == "COD" and o.payment_status != "PAID":
            acc = "CASH" if o.delivery_type == "PICKUP" else "COD_CLEARING"
            post_cash(
                db, account=acc, direction="IN", category="THU_BAN_HANG", amount=o.subtotal, ref_type="order", ref_id=o.id, created_by=by
            )
            post_cash(
                db,
                account=acc,
                direction="IN",
                category="THU_PHI_GIAO",
                amount=o.shipping_fee,
                ref_type="order",
                ref_id=o.id,
                created_by=by,
            )
            o.payment_status = "PAID"
    if to == "COMPLETED":
        o.completed_at = now()
    if to == "RETURN_APPROVED":
        refund_if_paid(db, o, by, "Hoàn tiền trả hàng")
    push_status(db, o, to, reason, by)
    return o


def run_jobs(db: Session) -> None:
    """Job định kỳ (gọi đầu các API đơn hàng): hết hạn thanh toán → huỷ + nhả hàng; DELIVERED > 72 giờ → COMPLETED."""
    t = now()
    for o in db.scalars(select(Order).where(Order.status == "PENDING_PAYMENT")):
        pay = latest_payment(db, o.id)
        exp = pay.expires_at if pay and pay.expires_at else o.created_at + timedelta(minutes=15)
        if t > exp and o.payment_status != "PAID":
            if pay and pay.status == "PENDING":
                pay.status = "EXPIRED"
            o.payment_status = "EXPIRED"
            change_status(db, o, "CANCELLED", "system", "Hết hạn thanh toán")
    for r in db.scalars(select(StockReservation).where(StockReservation.status == "ACTIVE", StockReservation.expires_at < t)):
        o = db.get(Order, r.order_id)
        if o and o.status in ("PENDING_CONFIRMATION",):
            r.expires_at = t + timedelta(hours=24)  # COD giữ tới khi xác nhận/huỷ
    for o in db.scalars(select(Order).where(Order.status == "DELIVERED", Order.delivered_at < t - timedelta(hours=72))):
        o.completed_at = t
        push_status(db, o, "COMPLETED", "Tự hoàn tất sau 3 ngày", "system")
    db.flush()


# ------------------------------------------------------------------ trình bày đơn
def order_items(db: Session, order_id: int) -> list[OrderItem]:
    return list(db.scalars(select(OrderItem).where(OrderItem.order_id == order_id).order_by(OrderItem.id)))


def item_dict(i: OrderItem, p: Product | None = None) -> dict:
    return {
        "productId": i.product_id,
        "name": i.name,
        "packLabel": i.pack_label,
        "sellUnit": p.sell_unit if p else "",
        "qty": i.qty,
        "regularPrice": i.regular_price,
        "unitPrice": i.unit_price,
        "isFlashSale": i.is_flash_sale,
        "lineTotal": i.line_total,
        "vatRate": i.vat_rate,
        "vatAmount": i.vat_amount,
        "cogsAmount": i.cogs_amount,
        "replacedBy": None,
        "tone": p.tone if p else None,
        "slug": p.slug if p else None,
        "imageUrl": p.image_url if p else None,
    }


def ward_name(db: Session, code: str) -> str:
    w = db.get(Ward, code)
    return w.name if w else ""


def address_text(db: Session, o: Order, mask: bool = False) -> str:
    if o.delivery_type == "PICKUP":
        return f"Nhận tại cửa hàng — {get_setting(db, 'address') or 'cửa hàng'}"
    from app.models import Province

    prov = db.get(Province, o.province_code)
    street = o.street or ""
    if mask:
        import re

        street = re.sub(r"^\d+\s*", "*** ", street)
    return f"{street}, {ward_name(db, o.ward_code)}, {prov.name if prov else ''}"


def timeline(db: Session, o: Order) -> list[dict]:
    rows = db.scalars(
        select(OrderStatusHistory).where(OrderStatusHistory.order_id == o.id).order_by(OrderStatusHistory.created_at, OrderStatusHistory.id)
    )
    return [{"status": h.to_status, "at": iso(h.created_at), "note": h.note, "by": h.actor} for h in rows]


def to_order(db: Session, o: Order, mask: bool = False) -> dict:
    items = order_items(db, o.id)
    prods = {p.id: p for p in db.scalars(select(Product).where(Product.id.in_([i.product_id for i in items])))} if items else {}
    ret = db.scalar(select(ReturnRequest).where(ReturnRequest.order_id == o.id).order_by(ReturnRequest.id.desc()))
    receipt = db.scalar(select(Receipt).where(Receipt.order_id == o.id, Receipt.status == "ISSUED").order_by(Receipt.id.desc()))
    reviewed = list(db.scalars(select(Review.product_id).where(Review.order_id == o.id)))
    pay = latest_payment(db, o.id) if o.payment_method != "COD" else None
    st = o.status
    within24 = bool(o.delivered_at and now() - o.delivered_at < timedelta(hours=24))
    return {
        "id": o.id,
        "code": o.code,
        "status": st,
        "channel": o.channel,
        "paymentMethod": o.payment_method,
        "paymentStatus": o.payment_status,
        "paymentRef": pay.payment_ref if pay else None,
        "items": [item_dict(i, prods.get(i.product_id)) for i in items],
        "subtotal": o.subtotal,
        "shippingFee": o.shipping_fee,
        "vatAmount": o.vat_amount,
        "total": o.total,
        "receiverName": o.receiver_name,
        "phoneMasked": phone_util.mask(o.phone),
        "address": address_text(db, o, mask),
        "deliveryType": o.delivery_type,
        "deliveryLabel": pricing.delivery_label(db, o),
        "outOfStockOption": o.out_of_stock_option,
        "note": o.note or "",
        "createdAt": iso(o.created_at),
        "deliveredAt": iso(o.delivered_at),
        "timeline": timeline(db, o),
        "cancelReason": o.cancel_reason,
        "actions": {
            "canCancel": st in ("PENDING_CONFIRMATION", "PENDING_PAYMENT", "CONFIRMED"),
            "canConfirmReceived": st == "DELIVERED",
            "canReturn": st in ("DELIVERED", "COMPLETED") and within24 and ret is None,
            "canReview": st == "COMPLETED" and bool(o.customer_id) and len(reviewed) < len(items),
            "canAddItems": st in ("PENDING_CONFIRMATION", "CONFIRMED") and (o.add_count or 0) < 2,
            "canPay": st == "PENDING_PAYMENT"
            and o.payment_method != "COD"
            and (not pay or pay.status != "PENDING" or (pay.expires_at or now()) > now()),
            "canReorder": st in ("COMPLETED", "DELIVERED", "CANCELLED"),
        },
        "receiptNo": receipt.code if receipt else None,
        "returnRequest": return_dict(ret, o.code) if ret else None,
        "reviewedProductIds": reviewed,
    }


def return_dict(r: ReturnRequest, order_code: str) -> dict:
    return {
        "id": r.id,
        "orderId": r.order_id,
        "orderCode": order_code,
        "reason": r.reason,
        "description": (r.items or [{}])[0].get("description", "") if r.items else "",
        "resolution": r.resolution,
        "photos": r.photo_urls or [],
        "status": r.status,
        "createdAt": iso(r.created_at),
        "decidedAt": iso(r.updated_at) if r.status != "REQUESTED" else None,
        "decisionNote": r.decision_note,
        "refundAmount": r.refund_amount,
    }


def to_order_summary(db: Session, o: Order, slots: dict[str, str] | None = None) -> dict:
    items = order_items(db, o.id)
    return {
        "id": o.id,
        "code": o.code,
        "status": o.status,
        "total": o.total,
        "createdAt": iso(o.created_at),
        "paymentMethod": o.payment_method,
        "paymentStatus": o.payment_status,
        "deliveryLabel": pricing.delivery_label(db, o, slots),
        "itemCount": sum(i.qty for i in items),
        "firstItems": [i.name for i in items[:3]],
    }


def to_receipt(db: Session, r: Receipt, base_url: str = "") -> dict:
    o = db.get(Order, r.order_id)
    snap = r.snapshot or {}
    version = db.scalar(select(func.count()).select_from(Receipt).where(Receipt.order_id == r.order_id, Receipt.id <= r.id)) or 1
    return {
        "id": r.id,
        "receiptNo": r.code,
        "orderCode": o.code,
        "version": version,
        "status": "VOIDED" if r.status == "VOID" else r.status,
        "issuedAt": iso(r.issued_at),
        "store": {
            "name": str(get_setting(db, "storeName") or "Vườn Xanh"),
            "hotline": str(get_setting(db, "hotline") or ""),
            "zalo": str(get_setting(db, "zaloUrl") or ""),
            "address": str(get_setting(db, "address") or ""),
        },
        "receiverName": o.receiver_name,
        "phoneMasked": phone_util.mask(o.phone),
        "address": address_text(db, o),
        "lines": [
            {
                "name": l["name"],
                "packLabel": l["packLabel"],
                "qty": l["qty"],
                "unitPrice": l["unitPrice"],
                "regularPrice": l["regularPrice"],
                "isFlashSale": l["isFlashSale"],
                "lineTotal": l["lineTotal"],
                "replacedNote": l.get("replacedBy"),
            }
            for l in snap.get("lines", [])
        ],
        "subtotal": snap.get("subtotal", o.subtotal),
        "shippingFee": snap.get("shippingFee", o.shipping_fee),
        "vatAmount": snap.get("vatAmount", 0),
        "grandTotal": snap.get("grandTotal", o.total),
        "paymentMethod": snap.get("paymentMethod", o.payment_method),
        "paymentStatus": o.payment_status,
        "lookupUrl": f"{base_url}/tra-cuu-don?code={o.code}",
        "printCount": r.print_count,
        "voidReason": r.void_reason,
    }


def slot_labels(db: Session) -> dict[str, str]:
    return {s.code: s.label for s in db.scalars(select(DeliverySlot))}


# ------------------------------------------------------------------ VietQR (chuẩn EMVCo / NAPAS)
def _tlv(i: str, v: str) -> str:
    return f"{i}{len(v):02d}{v}"


def _crc16(s: str) -> str:
    crc = 0xFFFF
    for ch in s:
        crc ^= ord(ch) << 8
        for _ in range(8):
            crc = ((crc << 1) ^ 0x1021) if crc & 0x8000 else crc << 1
            crc &= 0xFFFF
    return f"{crc:04X}"


def build_vietqr(bin_: str, account_no: str, amount: int, content: str) -> str:
    merchant = _tlv("00", "A000000727") + _tlv("01", _tlv("00", bin_) + _tlv("01", account_no)) + _tlv("02", "QRIBFTTA")
    body = (
        _tlv("00", "01")
        + _tlv("01", "12")
        + _tlv("38", merchant)
        + _tlv("53", "704")
        + _tlv("54", str(round(amount)))
        + _tlv("58", "VN")
        + _tlv("62", _tlv("08", content[:25]))
    )
    return body + "6304" + _crc16(body + "6304")


def vietqr_info(db: Session, o: Order) -> dict | None:
    if o.payment_method != "VIETQR":
        return None
    bank = get_setting(db, "bank") or {}
    return {
        "bankBin": bank.get("bin", ""),
        "accountNo": bank.get("accountNo", ""),
        "accountName": bank.get("accountName", ""),
        "amount": o.total,
        "content": o.code,
        "qrPayload": build_vietqr(bank.get("bin", ""), bank.get("accountNo", ""), o.total, o.code),
    }

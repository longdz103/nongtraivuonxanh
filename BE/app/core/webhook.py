"""
Kiểm tra webhook MockPay — cùng quy ước với FE mock (FE/src/services/mock/logic/orders.ts → handleWebhook).

    POST /api/v1/payments/mockpay/webhook
    X-MockPay-Signature: hex(HMAC_SHA256(MOCKPAY_WEBHOOK_SECRET, raw_body))
    body: {"paymentRef","orderCode","amount","status":"SUCCEEDED|FAILED|CANCELLED","timestamp":ISO8601,"nonce"}

Thứ tự kiểm tra (đừng đổi):
 1. HMAC trên **raw body** (đọc `await request.body()` trước khi parse JSON)  → sai: 401 BAD_SIGNATURE
 2. timestamp lệch > 5 phút                                                     → 401 STALE_WEBHOOK
 3. nonce đã dùng (bảng payment_webhook_events)                                 → 401 REPLAYED
 4. idempotent theo paymentRef: payment đã ở trạng thái cuối → 200, không xử lý lại
 5. orderCode/amount lệch → payment NEEDS_REVIEW (không xác nhận tiền)
Bước 3–5 nằm ở services/payment_service.py, chạy trong MỘT transaction.
"""

import hashlib
import hmac
import json
from datetime import UTC, datetime
from typing import Any

from app.core.config import settings
from app.core.errors import ApiError


def sign(raw_body: bytes, secret: str | None = None) -> str:
    return hmac.new((secret or settings.mockpay_webhook_secret).encode(), raw_body, hashlib.sha256).hexdigest()


def verify(raw_body: bytes, signature: str | None, now: datetime | None = None) -> dict[str, Any]:
    """Trả về body đã parse nếu chữ ký + timestamp hợp lệ."""
    if not signature or not hmac.compare_digest(sign(raw_body), signature.strip().lower()):
        raise ApiError(401, "BAD_SIGNATURE", "Sai chữ ký webhook — bỏ qua, không đổi dữ liệu")
    try:
        body = json.loads(raw_body)
        ts = datetime.fromisoformat(str(body["timestamp"]).replace("Z", "+00:00"))
    except (ValueError, KeyError, TypeError) as exc:
        raise ApiError(400, "BAD_PAYLOAD", "Payload webhook không hợp lệ") from exc
    if ts.tzinfo is None:
        ts = ts.replace(tzinfo=UTC)
    if abs(((now or datetime.now(UTC)) - ts).total_seconds()) > settings.mockpay_tolerance_seconds:
        raise ApiError(401, "STALE_WEBHOOK", "Timestamp lệch quá 5 phút")
    return body

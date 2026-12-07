import json
from datetime import UTC, datetime, timedelta

import pytest

from app.core import webhook
from app.core.errors import ApiError


def _payload(**kw) -> bytes:
    body = {
        "paymentRef": "MP-1",
        "orderCode": "DH0301",
        "amount": 63000,
        "status": "SUCCEEDED",
        "timestamp": datetime.now(UTC).isoformat(),
        "nonce": "n1",
    } | kw
    return json.dumps(body).encode()


def test_valid_signature_passes():
    raw = _payload()
    assert webhook.verify(raw, webhook.sign(raw))["paymentRef"] == "MP-1"


def test_bad_signature_rejected():  # TC-PAY-01
    with pytest.raises(ApiError) as e:
        webhook.verify(_payload(), "deadbeef" * 8)
    assert e.value.code == "BAD_SIGNATURE"


def test_stale_timestamp_rejected():  # TC-PAY-05
    raw = _payload(timestamp=(datetime.now(UTC) - timedelta(minutes=6)).isoformat())
    with pytest.raises(ApiError) as e:
        webhook.verify(raw, webhook.sign(raw))
    assert e.value.code == "STALE_WEBHOOK"


def test_endpoint_rejects_unsigned(client):
    r = client.post("/api/v1/payments/mockpay/webhook", content=_payload())
    assert r.status_code == 401

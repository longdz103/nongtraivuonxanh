"""Chuẩn hóa / che / băm số điện thoại — khớp FE src/lib/phone.ts."""

import hashlib
import hmac
import re

from app.core.config import settings

_VN_MOBILE = re.compile(r"^0(3|5|7|8|9)\d{8}$")


def normalize(raw: str) -> str:
    digits = re.sub(r"\D", "", raw or "")
    if digits.startswith("84") and len(digits) == 11:
        digits = "0" + digits[2:]
    return digits


def is_valid(raw: str) -> bool:
    return bool(_VN_MOBILE.match(normalize(raw)))


def mask(raw: str) -> str:
    """0912345678 → '09xx xxx 678'"""
    p = normalize(raw)
    return f"{p[:2]}xx xxx {p[-3:]}" if len(p) == 10 else "***"


def hash_phone(raw: str) -> str:
    """Lưu SĐT bị chặn dạng HMAC (không lưu số gốc)."""
    return hmac.new(settings.phone_hash_pepper.encode(), normalize(raw).encode(), hashlib.sha256).hexdigest()

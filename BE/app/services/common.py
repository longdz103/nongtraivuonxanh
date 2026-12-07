"""Tiện ích dùng chung cho các service: giờ cửa hàng (VN), bỏ dấu, phân trang, đọc/ghi cài đặt, đọc query."""

from __future__ import annotations

import unicodedata
from datetime import date, datetime, timedelta, timezone
from typing import Any

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core.errors import ApiError
from app.models import Setting

VN = timezone(timedelta(hours=7))  # Việt Nam không có giờ mùa hè


def now() -> datetime:
    """Giờ cửa hàng dạng naive — MySQL DATETIME lưu giờ VN."""
    return datetime.now(VN).replace(tzinfo=None)


def today() -> date:
    return now().date()


def iso(d: datetime | date | None) -> str | None:
    if d is None:
        return None
    if isinstance(d, datetime):
        return d.replace(tzinfo=VN).isoformat(timespec="seconds")
    return d.isoformat()


def vn_at(d: date, hhmm: str) -> datetime:
    h, m = hhmm.split(":")
    return datetime(d.year, d.month, d.day, int(h), int(m))


def norm(s: str | None) -> str:
    """Chữ thường, bỏ dấu tiếng Việt (đ → d) để tìm kiếm."""
    s = (s or "").lower().replace("đ", "d")
    return "".join(c for c in unicodedata.normalize("NFD", s) if unicodedata.category(c) != "Mn")


def paginate(items: list, page: Any = 1, page_size: Any = 20, cap: int = 100) -> dict:
    p = max(1, _int(page, 1))
    ps = min(cap, max(1, _int(page_size, 20)))
    return {"items": items[(p - 1) * ps : p * ps], "page": p, "pageSize": ps, "total": len(items)}


def _int(v: Any, default: int) -> int:
    try:
        return int(v)
    except (TypeError, ValueError):
        return default


def qint(q: dict, key: str, default: int | None = None) -> int | None:
    return _int(q.get(key), default) if q.get(key) not in (None, "") else default


def qbool(q: dict, key: str) -> bool:
    return str(q.get(key, "")).lower() == "true"


def get_setting(db: Session, key: str, default: Any = None) -> Any:
    row = db.get(Setting, key)
    return default if row is None else row.value


def set_setting(db: Session, key: str, value: Any) -> None:
    row = db.get(Setting, key)
    if row is None:
        db.add(Setting(key=key, value=value))
    else:
        row.value = value


def store_settings(db: Session) -> dict:
    return {r.key: r.value for r in db.scalars(select(Setting))}


def not_found(message: str = "Không tìm thấy") -> ApiError:
    return ApiError(404, "NOT_FOUND", message)


def validation(message: str, fields: dict[str, str]) -> ApiError:
    return ApiError(422, "VALIDATION", message, fields)


def r100(x: float) -> int:
    """Làm tròn tới 100 đồng (half-up)."""
    return int((x / 100 + 0.5) // 1 * 100)


def data(payload: Any) -> dict:
    """Payload pydantic (camelCase alias) hoặc dict → dict camelCase."""
    if payload is None:
        return {}
    if hasattr(payload, "model_dump"):
        return payload.model_dump(by_alias=True)
    return dict(payload)


def ip_hash(ip: str | None) -> str:
    import hashlib

    from app.core.config import settings

    return hashlib.sha256(f"{settings.phone_hash_pepper}:{ip or '-'}".encode()).hexdigest()

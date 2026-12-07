"""
Xác thực & phân quyền.

- Supabase Auth chỉ trả lời "người này là ai" (JWT ký bằng khóa trong JWKS của project).
- Vai trò (admin / sales / warehouse / customer) LUÔN đọc từ bảng `users` trong MySQL — không tin claim trong token.
- Bản demo (allow_demo_tokens=True): chấp nhận "Bearer demo:<email>" giống FE mock, vai trò lấy từ DA/data/seed.

Dùng trong controller:
    user: CurrentUser = Depends(require_customer)
    staff: CurrentUser = Depends(require_roles("admin", "sales"))
    maybe: CurrentUser | None = Depends(get_optional_user)
"""

from __future__ import annotations

import json
from dataclasses import dataclass
from functools import lru_cache
from pathlib import Path
from typing import Literal

from fastapi import Depends, Header
from sqlalchemy.orm import Session

from app.core.auth_tokens import decode_access_token
from app.core.config import settings
from app.core.errors import ApiError
from app.db.session import get_db

Role = Literal["admin", "sales", "warehouse", "customer"]
SEED_DIR = Path(__file__).resolve().parents[3] / "DA" / "data" / "seed"


@dataclass(frozen=True)
class CurrentUser:
    id: int
    email: str
    role: Role
    full_name: str = ""
    username: str | None = None

    @property
    def is_staff(self) -> bool:
        return self.role != "customer"


@lru_cache
def _demo_users() -> dict[str, dict]:
    users: dict[str, dict] = {}
    for name in ("staff.json", "customers.json"):
        f = SEED_DIR / name
        if f.exists():
            for u in json.loads(f.read_text(encoding="utf-8")):
                users[u["email"]] = u
    return users


def _from_demo_token(token: str) -> CurrentUser:
    u = _demo_users().get(token.removeprefix("demo:"))
    if not u or u.get("status") != "active":
        raise ApiError(401, "UNAUTHORIZED", "Tài khoản demo không tồn tại hoặc đã bị khóa")
    return CurrentUser(id=u["id"], email=u["email"], role=u["role"], full_name=u.get("fullName", ""))


def _from_access_token(token: str, db: Session) -> CurrentUser:
    from app.models.user import User  # tránh vòng import models ↔ core

    user = db.get(User, decode_access_token(token))
    if user is None:
        raise ApiError(401, "UNAUTHORIZED", "Phiên đăng nhập không hợp lệ hoặc đã hết hạn")
    if user.status != "active":
        raise ApiError(403, "ACCOUNT_DISABLED", "Tài khoản đã bị khoá. Vui lòng liên hệ cửa hàng.")
    return CurrentUser(id=user.id, email=user.email or "", role=user.role, full_name=user.full_name, username=user.username)


def get_optional_user(authorization: str | None = Header(default=None), db: Session = Depends(get_db)) -> CurrentUser | None:
    if not authorization:
        return None
    scheme, _, token = authorization.partition(" ")
    if scheme.lower() != "bearer" or not token:
        raise ApiError(401, "UNAUTHORIZED", "Header Authorization phải có dạng 'Bearer <token>'")
    if token.startswith("demo:"):
        if not settings.allow_demo_tokens or settings.is_production:
            raise ApiError(401, "UNAUTHORIZED", "Token demo bị tắt ở môi trường này")
        return _from_demo_token(token)
    return _from_access_token(token, db)


def require_user(user: CurrentUser | None = Depends(get_optional_user)) -> CurrentUser:
    if user is None:
        raise ApiError(401, "UNAUTHORIZED", "Vui lòng đăng nhập")
    return user


def require_customer(user: CurrentUser = Depends(require_user)) -> CurrentUser:
    if user.role != "customer":
        raise ApiError(403, "FORBIDDEN", "Chức năng dành cho khách hàng")
    return user


def require_roles(*roles: Role):
    """Dependency factory: chỉ cho phép các vai trò nhân viên được liệt kê (SECTION_ROLES bên FE)."""

    def _dep(user: CurrentUser = Depends(require_user)) -> CurrentUser:
        if user.role not in roles:
            raise ApiError(403, "FORBIDDEN", "Bạn không có quyền với chức năng này", requiredRoles=list(roles))
        return user

    return _dep

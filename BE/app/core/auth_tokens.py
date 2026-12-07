"""
Băm mật khẩu (bcrypt), JWT access token (HS256) và refresh token (chuỗi ngẫu nhiên, lưu SHA-256).
Quy tắc tên tài khoản / mật khẩu dùng chung cho đăng ký, đổi mật khẩu và tạo nhân viên.
"""

import hashlib
import re
import secrets
from datetime import UTC, datetime, timedelta

import bcrypt
import jwt

from app.core.config import settings
from app.core.errors import ApiError

USERNAME_RE = re.compile(r"^[a-z0-9._]{3,32}$")
PASSWORD_RE = re.compile(r"^(?=.*[A-Za-z])(?=.*\d).{8,128}$")
_ALG = "HS256"


def hash_password(raw: str) -> str:
    return bcrypt.hashpw(raw.encode(), bcrypt.gensalt(12)).decode()


def verify_password(raw: str, hashed: str | None) -> bool:
    if not hashed:
        return False
    try:
        return bcrypt.checkpw(raw.encode(), hashed.encode())
    except ValueError:  # hash hỏng
        return False


def validate_password(raw: str) -> str | None:
    return None if PASSWORD_RE.match(raw or "") else "Mật khẩu tối thiểu 8 ký tự, gồm cả chữ và số"


def validate_username(raw: str) -> str | None:
    return None if USERNAME_RE.match(raw or "") else "Tên tài khoản 3–32 ký tự, chỉ gồm chữ thường không dấu, số, dấu chấm, gạch dưới"


def create_access_token(user_id: int) -> tuple[str, int]:
    ttl = settings.access_token_minutes * 60
    exp = datetime.now(UTC) + timedelta(seconds=ttl)
    token = jwt.encode({"sub": str(user_id), "typ": "access", "exp": exp}, settings.jwt_secret, algorithm=_ALG)
    return token, ttl


def decode_access_token(token: str) -> int:
    try:
        claims = jwt.decode(token, settings.jwt_secret, algorithms=[_ALG])
        if claims.get("typ") != "access":
            raise jwt.InvalidTokenError("typ")
        return int(claims["sub"])
    except (jwt.PyJWTError, KeyError, ValueError) as exc:
        raise ApiError(401, "UNAUTHORIZED", "Phiên đăng nhập không hợp lệ hoặc đã hết hạn") from exc


def hash_refresh_token(raw: str) -> str:
    return hashlib.sha256(raw.encode()).hexdigest()


def new_refresh_token() -> tuple[str, str]:
    raw = secrets.token_urlsafe(32)
    return raw, hash_refresh_token(raw)

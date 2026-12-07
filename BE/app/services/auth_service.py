"""
Service · Xác thực tự quản (đăng ký, đăng nhập tên TK/SĐT + mật khẩu, Google, refresh, đăng xuất, đổi mật khẩu).

- Đăng ký luôn tạo role=customer. Nhân viên do admin tạo (admin_system_service.create_staff).
- Lỗi đăng nhập không tiết lộ phần nào sai. Sai 5 lần liên tiếp → khoá 15 phút.
- Refresh token xoay vòng; dùng lại token đã thu hồi → thu hồi mọi phiên của người đó.
"""

import re
from datetime import datetime, timedelta

from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core import google
from app.core import phone as phone_util
from app.core.auth_tokens import (
    create_access_token,
    hash_password,
    hash_refresh_token,
    new_refresh_token,
    validate_password,
    validate_username,
    verify_password,
)
from app.core.config import settings
from app.core.errors import ApiError
from app.models.user import RefreshToken, User
from app.schemas.auth import AuthOut, AuthUser, ChangePasswordIn, GoogleIn, LoginIn, RegisterIn, TokenPair

MAX_FAILED_LOGINS = 5
LOCK_MINUTES = 15
_EMAIL_RE = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
_INVALID = ApiError(401, "INVALID_CREDENTIALS", "Sai tài khoản hoặc mật khẩu")


def _now() -> datetime:
    return datetime.now()


def to_auth_user(u: User) -> AuthUser:
    return AuthUser(id=u.id, username=u.username, full_name=u.full_name, phone=u.phone, email=u.email, role=u.role, status=u.status)


def issue_tokens(db: Session, user: User, user_agent: str | None) -> TokenPair:
    access, ttl = create_access_token(user.id)
    raw, digest = new_refresh_token()
    db.add(
        RefreshToken(
            user_id=user.id,
            token_hash=digest,
            expires_at=_now() + timedelta(days=settings.refresh_token_days),
            user_agent=(user_agent or "")[:255] or None,
        )
    )
    db.commit()
    return TokenPair(access_token=access, refresh_token=raw, expires_in=ttl)


def _auth_out(db: Session, user: User, user_agent: str | None) -> AuthOut:
    return AuthOut(tokens=issue_tokens(db, user, user_agent), user=to_auth_user(user))


def commit_or_conflict(db: Session, *, username: str | None = None, phone: str | None = None, email: str | None = None) -> None:
    """Commit; nếu ràng buộc UNIQUE chặn (hai yêu cầu đăng ký cùng lúc) → 409 thay vì 500."""
    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        errors = find_conflicts(db, username=username, phone=phone, email=email)
        raise ApiError(409, "CONFLICT", "Thông tin đã được dùng cho tài khoản khác", errors or None) from exc


def ensure_active(user: User) -> None:
    if user.status != "active":
        raise ApiError(403, "ACCOUNT_DISABLED", "Tài khoản đã bị khoá. Vui lòng liên hệ cửa hàng.")


def find_conflicts(db: Session, *, username: str | None, phone: str | None, email: str | None) -> dict[str, str]:
    errors: dict[str, str] = {}
    if username and db.scalar(select(User.id).where(func.lower(User.username) == username)):
        errors["username"] = "Tên tài khoản đã được dùng"
    if phone and db.scalar(select(User.id).where(User.phone == phone)):
        errors["phone"] = "Số điện thoại đã được đăng ký"
    if email and db.scalar(select(User.id).where(func.lower(User.email) == email)):
        errors["email"] = "Email đã được đăng ký"
    return errors


def validate_identity(full_name: str, username: str, phone: str, password: str, email: str | None) -> dict[str, str]:
    errors: dict[str, str] = {}
    if len(full_name.strip()) < 2 or len(full_name.strip()) > 80:
        errors["fullName"] = "Nhập họ tên (2–80 ký tự)"
    if msg := validate_username(username):
        errors["username"] = msg
    if not phone_util.is_valid(phone):
        errors["phone"] = "Số điện thoại di động chưa đúng"
    if msg := validate_password(password):
        errors["password"] = msg
    if email and not _EMAIL_RE.match(email):
        errors["email"] = "Email chưa đúng"
    return errors


def register(db: Session, data: RegisterIn, user_agent: str | None) -> AuthOut:
    username = data.username.strip().lower()
    phone = phone_util.normalize(data.phone)
    email = (data.email or "").strip().lower() or None
    if errors := validate_identity(data.full_name, username, data.phone, data.password, email):
        raise ApiError(422, "VALIDATION_ERROR", "Dữ liệu chưa hợp lệ", errors)
    if errors := find_conflicts(db, username=username, phone=phone, email=email):
        raise ApiError(409, "CONFLICT", "Thông tin đã được dùng cho tài khoản khác", errors)
    user = User(
        username=username,
        phone=phone,
        email=email,
        full_name=data.full_name.strip(),
        password_hash=hash_password(data.password),
        role="customer",
        status="active",
        failed_logins=0,
        analytics_consent=False,
        last_login_at=_now(),
    )
    db.add(user)
    commit_or_conflict(db, username=username, phone=phone, email=email)
    return _auth_out(db, user, user_agent)


def _find_by_identifier(db: Session, identifier: str) -> User | None:
    ident = identifier.strip()
    if phone_util.is_valid(ident):
        return db.scalar(select(User).where(User.phone == phone_util.normalize(ident)))
    return db.scalar(select(User).where(func.lower(User.username) == ident.lower()))


def login(db: Session, data: LoginIn, user_agent: str | None) -> AuthOut:
    user = _find_by_identifier(db, data.identifier)
    if user is None or not user.password_hash:
        raise _INVALID
    if user.locked_until and user.locked_until > _now():
        raise ApiError(423, "ACCOUNT_LOCKED", f"Bạn nhập sai quá {MAX_FAILED_LOGINS} lần. Vui lòng thử lại sau {LOCK_MINUTES} phút.")
    if not verify_password(data.password, user.password_hash):
        user.failed_logins = (user.failed_logins or 0) + 1
        if user.failed_logins >= MAX_FAILED_LOGINS:
            user.locked_until = _now() + timedelta(minutes=LOCK_MINUTES)
            user.failed_logins = 0
        db.commit()
        raise _INVALID
    ensure_active(user)
    user.failed_logins = 0
    user.locked_until = None
    user.last_login_at = _now()
    db.commit()
    return _auth_out(db, user, user_agent)


def _revoke_all(db: Session, user_id: int) -> None:
    for row in db.scalars(select(RefreshToken).where(RefreshToken.user_id == user_id, RefreshToken.revoked_at.is_(None))).all():
        row.revoked_at = _now()


def refresh(db: Session, raw: str, user_agent: str | None) -> TokenPair:
    row = db.scalar(select(RefreshToken).where(RefreshToken.token_hash == hash_refresh_token(raw or "")))
    if row is None:
        raise ApiError(401, "INVALID_REFRESH_TOKEN", "Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại")
    if row.revoked_at is not None:
        _revoke_all(db, row.user_id)  # token cũ bị dùng lại → có thể bị đánh cắp
        db.commit()
        raise ApiError(401, "TOKEN_REUSED", "Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại")
    if row.expires_at <= _now():
        raise ApiError(401, "INVALID_REFRESH_TOKEN", "Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại")
    user = db.get(User, row.user_id)
    if user is None:
        raise ApiError(401, "INVALID_REFRESH_TOKEN", "Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại")
    ensure_active(user)
    row.revoked_at = _now()
    return issue_tokens(db, user, user_agent)


def logout(db: Session, raw: str) -> None:
    """Xoá hẳn (không đánh dấu revoked) để lần gửi lại sau đó không bị coi là đánh cắp token."""
    row = db.scalar(select(RefreshToken).where(RefreshToken.token_hash == hash_refresh_token(raw or "")))
    if row is not None:
        db.delete(row)
        db.commit()


def change_password(db: Session, user_id: int, data: ChangePasswordIn) -> None:
    user = db.get(User, user_id)
    if user is None:
        raise ApiError(401, "UNAUTHORIZED", "Vui lòng đăng nhập")
    if not verify_password(data.current_password, user.password_hash):
        raise ApiError(400, "WRONG_PASSWORD", "Mật khẩu hiện tại không đúng")
    if msg := validate_password(data.new_password):
        raise ApiError(422, "VALIDATION_ERROR", "Dữ liệu chưa hợp lệ", {"newPassword": msg})
    user.password_hash = hash_password(data.new_password)
    keep = hash_refresh_token(data.refresh_token) if data.refresh_token else None
    for row in db.scalars(select(RefreshToken).where(RefreshToken.user_id == user.id)).all():
        if row.token_hash != keep:
            db.delete(row)  # xoá phiên khác — không dùng revoked_at (dành cho phát hiện dùng lại khi xoay vòng)
    db.commit()


def _staff_google() -> ApiError:
    return ApiError(403, "STAFF_GOOGLE_FORBIDDEN", "Nhân viên đăng nhập bằng tên tài khoản và mật khẩu, không dùng Google.")


def google_login(db: Session, data: GoogleIn, user_agent: str | None) -> AuthOut:
    claims = google.verify_id_token(data.id_token)
    sub, email = claims["sub"], (claims.get("email") or "").lower() or None
    user = db.scalar(select(User).where(User.google_sub == sub))
    if user is None and email:
        by_email = db.scalar(select(User).where(func.lower(User.email) == email))
        if by_email is not None:
            # Email lúc đăng ký không được xác minh → KHÔNG tự gắn Google vào tài khoản sẵn có
            # (nếu không, người đăng ký trước bằng email của nạn nhân sẽ chiếm được tài khoản).
            if by_email.role != "customer":
                raise _staff_google()
            raise ApiError(
                409,
                "EMAIL_IN_USE",
                "Email này đã dùng cho một tài khoản đăng ký bằng mật khẩu. Vui lòng đăng nhập bằng tên tài khoản hoặc số điện thoại.",
            )
    if user is None:
        user = User(
            google_sub=sub,
            email=email,
            full_name=(claims.get("name") or (email or "Khách").split("@")[0])[:120],
            role="customer",
            status="active",
            failed_logins=0,
            analytics_consent=False,
        )
        db.add(user)
    if user.role != "customer":
        raise _staff_google()
    ensure_active(user)
    user.last_login_at = _now()
    commit_or_conflict(db, email=email)
    return _auth_out(db, user, user_agent)

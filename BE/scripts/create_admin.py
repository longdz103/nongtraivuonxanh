"""
Tạo tài khoản quản trị đầu tiên (khi DB production chưa có admin nào).

    python -m scripts.create_admin --username admin --phone 0900000001 --full-name "Chủ cửa hàng"
    (mật khẩu được hỏi bằng getpass; CI có thể truyền --password)
"""

from __future__ import annotations

import argparse
import getpass
import sys

from sqlalchemy.orm import Session

from app.core import phone as phone_util
from app.core.auth_tokens import hash_password
from app.models.user import User
from app.services import auth_service


def main(argv: list[str] | None = None, session: Session | None = None) -> int:
    ap = argparse.ArgumentParser(description="Tạo tài khoản admin")
    ap.add_argument("--username", required=True)
    ap.add_argument("--phone", required=True)
    ap.add_argument("--full-name", required=True)
    ap.add_argument("--email")
    ap.add_argument("--password", help="bỏ trống để nhập ẩn")
    a = ap.parse_args(argv)
    password = a.password or getpass.getpass("Mật khẩu admin: ")
    username, email = a.username.strip().lower(), (a.email or "").strip().lower() or None

    if session is None:
        from app.db.session import SessionLocal

        session = SessionLocal()
    db = session
    errors = auth_service.validate_identity(a.full_name, username, a.phone, password, email)
    errors |= auth_service.find_conflicts(db, username=username, phone=phone_util.normalize(a.phone), email=email)
    if errors:
        for field, msg in errors.items():
            print(f"✗ {field}: {msg}", file=sys.stderr)
        return 1
    db.add(
        User(
            username=username,
            phone=phone_util.normalize(a.phone),
            email=email,
            full_name=a.full_name.strip(),
            password_hash=hash_password(password),
            role="admin",
            status="active",
            failed_logins=0,
            analytics_consent=False,
        )
    )
    db.commit()
    print(f"✓ Đã tạo admin '{username}'")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

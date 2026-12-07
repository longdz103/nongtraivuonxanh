"""
Chạy mỗi lần container khởi động, sau `alembic upgrade head` (Render free không có Shell để chạy lệnh tay):
  1. DB chưa có user nào → nạp dữ liệu mẫu (scripts.seed). Ở production, tài khoản mẫu KHÔNG có mật khẩu.
  2. Có BOOTSTRAP_ADMIN_USERNAME + BOOTSTRAP_ADMIN_PASSWORD + BOOTSTRAP_ADMIN_PHONE và chưa có user đó → tạo admin.
Chạy lại nhiều lần không đổi gì.

    python -m scripts.bootstrap
"""

from __future__ import annotations

import os
from collections.abc import Mapping

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models.user import User


def run(db: Session, env: Mapping[str, str]) -> None:
    if not db.scalar(select(func.count()).select_from(User)):
        from scripts.seed import seed

        seed(db)
        db.commit()
        print("✓ DB trống → đã nạp dữ liệu mẫu")

    username = env.get("BOOTSTRAP_ADMIN_USERNAME", "").strip().lower()
    password, phone = env.get("BOOTSTRAP_ADMIN_PASSWORD", ""), env.get("BOOTSTRAP_ADMIN_PHONE", "")
    if not (username and password and phone):
        return
    if db.scalar(select(User).where(User.username == username)):
        return
    from scripts import create_admin

    argv = ["--username", username, "--phone", phone, "--password", password]
    argv += ["--full-name", env.get("BOOTSTRAP_ADMIN_NAME", "").strip() or "Chủ cửa hàng"]
    create_admin.main(argv, db)


if __name__ == "__main__":
    from app.db.session import SessionLocal

    with SessionLocal() as session:
        run(session, os.environ)

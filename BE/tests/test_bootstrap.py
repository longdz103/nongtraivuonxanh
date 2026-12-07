"""scripts.bootstrap — chạy mỗi lần container khởi động: seed khi DB trống, tạo admin đầu tiên từ biến môi trường."""

from sqlalchemy import func, select

from app.core.auth_tokens import verify_password
from app.models.user import User
from scripts import bootstrap
from tests.conftest import make_user

ENV = {"BOOTSTRAP_ADMIN_USERNAME": "chucuahang", "BOOTSTRAP_ADMIN_PASSWORD": "MatKhauManh2026", "BOOTSTRAP_ADMIN_PHONE": "0901234567"}


def count(db) -> int:
    return db.scalar(select(func.count()).select_from(User))


def test_seeds_empty_db_and_creates_admin(db):
    bootstrap.run(db, ENV)
    assert count(db) > 1
    admin = db.scalar(select(User).where(User.username == "chucuahang"))
    assert admin.role == "admin" and verify_password("MatKhauManh2026", admin.password_hash)


def test_second_run_changes_nothing(db):
    bootstrap.run(db, ENV)
    n = count(db)
    bootstrap.run(db, ENV)
    assert count(db) == n


def test_existing_data_not_reseeded(db):
    make_user(db, username="ann", phone="0911111111")
    bootstrap.run(db, {})
    assert count(db) == 1


def test_no_admin_env_skips_admin(db):
    bootstrap.run(db, {})
    assert db.scalar(select(User).where(User.username == "chucuahang")) is None

"""Seed chạy được trên SQLite (không cần MySQL) — bảo đảm model khớp dữ liệu mẫu của DA."""

from sqlalchemy import create_engine, func, select
from sqlalchemy.orm import Session

from app.db.base import Base
from app.models import Product, User, Ward
from scripts.seed import seed


def test_seed_into_sqlite():
    engine = create_engine("sqlite://")
    Base.metadata.create_all(engine)
    with Session(engine) as db, db.begin():
        counts = seed(db)
        assert counts["products"] == db.scalar(select(func.count()).select_from(Product)) > 0
        assert db.scalar(select(User.role).where(User.email == "kho@demo")) == "warehouse"
        assert db.scalar(select(Ward.served).where(Ward.code == "cau-giay")) is True


def _staff_hashes(monkeypatch, app_env: str, demo_accounts: bool | None) -> dict[str, str | None]:
    from app.core.config import settings

    monkeypatch.setattr(settings, "app_env", app_env)
    monkeypatch.setattr(settings, "demo_accounts", demo_accounts)
    engine = create_engine("sqlite://")
    Base.metadata.create_all(engine)
    with Session(engine) as db, db.begin():
        seed(db)
        return dict(db.execute(select(User.username, User.password_hash).where(User.role != "customer")).all())


def test_production_demo_accounts_on_gives_staff_passwords(monkeypatch):
    """DEMO_ACCOUNTS=true: admin/banhang/kho đăng nhập được ngay cả khi APP_ENV=production (nút đăng nhập nhanh)."""
    hashes = _staff_hashes(monkeypatch, "production", True)
    assert {"admin", "banhang", "kho"} <= set(hashes)
    assert all(hashes.values())


def test_production_default_has_no_demo_passwords(monkeypatch):
    from app.core.config import settings

    monkeypatch.setattr(settings, "app_env", "production")
    monkeypatch.setattr(settings, "demo_accounts", None)
    engine = create_engine("sqlite://")
    Base.metadata.create_all(engine)
    with Session(engine) as db, db.begin():
        seed(db)
        assert not any(db.scalars(select(User.password_hash)).all())

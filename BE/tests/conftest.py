import pytest
from fastapi.testclient import TestClient

from app.main import app


@pytest.fixture(scope="session")
def client() -> TestClient:
    return TestClient(app, raise_server_exceptions=False)


def bearer(email: str) -> dict[str, str]:
    """Token demo giống FE mock: 'demo:<email>' (chỉ khi ALLOW_DEMO_TOKENS=true)."""
    return {"Authorization": f"Bearer demo:{email}"}


ADMIN = bearer("admin@demo")
SALES = bearer("banhang@demo")
WAREHOUSE = bearer("kho@demo")
CUSTOMER = bearer("khach@demo")


# ------------------------------------------------------------------ DB thật (SQLite in-memory) cho test cần dữ liệu
from collections.abc import Iterator  # noqa: E402

from sqlalchemy import create_engine  # noqa: E402
from sqlalchemy.orm import Session, sessionmaker  # noqa: E402
from sqlalchemy.pool import StaticPool  # noqa: E402

import app.models as _models  # noqa: E402, F401 — nạp đủ bảng (alias để không đè biến `app` FastAPI)
from app.core import ratelimit  # noqa: E402
from app.core.auth_tokens import hash_password  # noqa: E402
from app.core.phone import normalize  # noqa: E402
from app.db.base import Base  # noqa: E402
from app.db.session import get_db  # noqa: E402
from app.models.user import User  # noqa: E402


@pytest.fixture
def db() -> Iterator[Session]:
    engine = create_engine("sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool)
    Base.metadata.create_all(engine)
    session = sessionmaker(bind=engine, autoflush=False, expire_on_commit=False)()
    try:
        yield session
    finally:
        session.close()
        engine.dispose()


@pytest.fixture
def api(db: Session) -> Iterator[TestClient]:
    app.dependency_overrides[get_db] = lambda: db
    ratelimit.reset()
    try:
        yield TestClient(app, raise_server_exceptions=False)
    finally:
        app.dependency_overrides.pop(get_db, None)


def make_user(
    db: Session,
    *,
    username: str | None = "an",
    phone: str | None = "0912345678",
    password: str | None = "matkhau123",
    role: str = "customer",
    status: str = "active",
    email: str | None = None,
    full_name: str = "Nguyễn An",
    google_sub: str | None = None,
) -> User:
    u = User(
        username=username,
        phone=normalize(phone) if phone else None,
        password_hash=hash_password(password) if password else None,
        role=role,
        status=status,
        email=email,
        full_name=full_name,
        google_sub=google_sub,
        failed_logins=0,
        analytics_consent=False,
    )
    db.add(u)
    db.commit()
    return u


# ------------------------------------------------------------------ DB đã nạp dữ liệu mẫu (seed) — dùng cho service nghiệp vụ
import shutil  # noqa: E402

SEED_TOKEN = {e: {"Authorization": f"Bearer demo:{e}"} for e in ("admin@demo", "banhang@demo", "kho@demo", "khach@demo")}


@pytest.fixture(scope="session")
def seed_template(tmp_path_factory) -> str:
    """Seed một lần vào file SQLite; mỗi test chép file ra dùng riêng (nhanh, độc lập)."""
    from scripts.seed import seed

    path = tmp_path_factory.mktemp("seed") / "template.db"
    engine = create_engine(f"sqlite:///{path}")
    Base.metadata.create_all(engine)
    with Session(engine) as s, s.begin():
        seed(s)
    engine.dispose()
    return str(path)


@pytest.fixture
def sdb(seed_template: str, tmp_path) -> Iterator[Session]:
    path = tmp_path / "db.sqlite"
    shutil.copy(seed_template, path)
    engine = create_engine(f"sqlite:///{path}", connect_args={"check_same_thread": False}, poolclass=StaticPool)
    session = sessionmaker(bind=engine, autoflush=False, expire_on_commit=False)()
    try:
        yield session
    finally:
        session.close()
        engine.dispose()


@pytest.fixture
def sapi(sdb: Session) -> Iterator[TestClient]:
    app.dependency_overrides[get_db] = lambda: sdb
    ratelimit.reset()
    try:
        yield TestClient(app, raise_server_exceptions=False)
    finally:
        app.dependency_overrides.pop(get_db, None)

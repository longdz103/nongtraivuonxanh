"""Khởi tạo toàn bộ bảng từ model (bản khung).

TODO(BE): khi model ổn định, xóa file này và chạy
    alembic revision --autogenerate -m "initial"
để có migration op.create_table(...) tường minh, rồi review trước khi deploy.

Revision ID: 0001
Revises:
Create Date: 2026-10-18
"""
from alembic import op

import app.models  # noqa: F401
from app.db.base import Base

revision = "0001"
down_revision = None
branch_labels = None
depends_on = None


def upgrade() -> None:
    Base.metadata.create_all(bind=op.get_bind())


def downgrade() -> None:
    Base.metadata.drop_all(bind=op.get_bind())

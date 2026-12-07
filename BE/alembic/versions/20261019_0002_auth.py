"""Đăng nhập tự quản: users có username/password_hash/google_sub/khoá tạm, bỏ supabase_uid; bảng refresh_tokens.

Revision 0001 tạo bảng bằng create_all từ model HIỆN TẠI, nên trên DB mới tạo các cột dưới đây đã có sẵn.
Mỗi bước kiểm tra trạng thái trước khi đổi để chạy được cả trên DB cũ (đã chạy 0001 bản trước) lẫn DB mới.
Chạy được trên MySQL 8 và MariaDB 10.4.

Revision ID: 0002
Revises: 0001
Create Date: 2026-10-19
"""

import sqlalchemy as sa
from alembic import op

revision = "0002"
down_revision = "0001"
branch_labels = None
depends_on = None


def _columns(table: str) -> set[str]:
    return {c["name"] for c in sa.inspect(op.get_bind()).get_columns(table)}


def _uniques(table: str) -> set[str]:
    insp = sa.inspect(op.get_bind())
    names = {u["name"] for u in insp.get_unique_constraints(table)}
    names |= {i["name"] for i in insp.get_indexes(table) if i.get("unique")}
    return names


def _indexes(table: str) -> set[str]:
    return {i["name"] for i in sa.inspect(op.get_bind()).get_indexes(table)}


def upgrade() -> None:
    cols = _columns("users")
    for name, col in (
        ("username", sa.Column("username", sa.String(32), nullable=True)),
        ("password_hash", sa.Column("password_hash", sa.String(255), nullable=True)),
        ("google_sub", sa.Column("google_sub", sa.String(64), nullable=True)),
        ("failed_logins", sa.Column("failed_logins", sa.Integer(), nullable=False, server_default="0")),
        ("locked_until", sa.Column("locked_until", sa.DateTime(), nullable=True)),
    ):
        if name not in cols:
            op.add_column("users", col)

    op.alter_column("users", "email", existing_type=sa.String(190), nullable=True)

    uniques = _uniques("users")
    for name, column in (("uq_users_username", "username"), ("uq_users_google_sub", "google_sub"), ("uq_users_phone", "phone")):
        if name not in uniques:
            op.create_unique_constraint(name, "users", [column])
    if "ix_users_phone" in _indexes("users"):
        op.drop_index("ix_users_phone", table_name="users")

    if "supabase_uid" in cols:
        if "uq_users_supabase_uid" in _uniques("users"):
            op.drop_constraint("uq_users_supabase_uid", "users", type_="unique")
        op.drop_column("users", "supabase_uid")

    if not sa.inspect(op.get_bind()).has_table("refresh_tokens"):
        op.create_table(
            "refresh_tokens",
            sa.Column("id", sa.BigInteger().with_variant(sa.Integer(), "sqlite"), primary_key=True, autoincrement=True),
            sa.Column("user_id", sa.BigInteger(), sa.ForeignKey("users.id", ondelete="CASCADE", name="fk_refresh_tokens_user_id_users"), nullable=False),
            sa.Column("token_hash", sa.String(64), nullable=False),
            sa.Column("expires_at", sa.DateTime(), nullable=False),
            sa.Column("revoked_at", sa.DateTime(), nullable=True),
            sa.Column("user_agent", sa.String(255), nullable=True),
            sa.Column("created_at", sa.DateTime(), server_default=sa.func.now(), nullable=False),
            sa.PrimaryKeyConstraint("id", name="pk_refresh_tokens"),
            sa.UniqueConstraint("token_hash", name="uq_refresh_tokens_token_hash"),
        )
        op.create_index("ix_refresh_tokens_user_id", "refresh_tokens", ["user_id"])


def downgrade() -> None:
    op.drop_table("refresh_tokens")
    op.add_column("users", sa.Column("supabase_uid", sa.String(64), nullable=True))
    op.create_unique_constraint("uq_users_supabase_uid", "users", ["supabase_uid"])
    op.drop_constraint("uq_users_phone", "users", type_="unique")
    op.create_index("ix_users_phone", "users", ["phone"])
    op.drop_constraint("uq_users_google_sub", "users", type_="unique")
    op.drop_constraint("uq_users_username", "users", type_="unique")
    op.alter_column("users", "email", existing_type=sa.String(190), nullable=False)
    for name in ("locked_until", "failed_logins", "google_sub", "password_hash", "username"):
        op.drop_column("users", name)

"""Set nấu ăn (product_bundle_items), đơn: add_count + kênh GUEST, liên hệ: tracking_code.

Revision 0001 dùng create_all từ model hiện tại → trên DB mới các thay đổi đã có; chỉ thêm phần còn thiếu.

Revision ID: 0004
Revises: 0003
Create Date: 2026-10-19
"""

import sqlalchemy as sa
from alembic import op

revision = "0004"
down_revision = "0003"
branch_labels = None
depends_on = None

PK = sa.BigInteger().with_variant(sa.Integer(), "sqlite")
CHANNELS_OLD = ("WEB", "PHONE", "COUNTER")
CHANNELS_NEW = ("WEB", "GUEST", "PHONE", "COUNTER")


def _cols(table: str) -> set[str]:
    return {c["name"] for c in sa.inspect(op.get_bind()).get_columns(table)}


def upgrade() -> None:
    insp = sa.inspect(op.get_bind())
    if not insp.has_table("product_bundle_items"):
        op.create_table(
            "product_bundle_items",
            sa.Column("id", PK, primary_key=True, autoincrement=True),
            sa.Column("bundle_id", sa.BigInteger(), nullable=False),
            sa.Column("product_id", sa.BigInteger(), nullable=False),
            sa.Column("qty", sa.Integer(), nullable=False),
            sa.PrimaryKeyConstraint("id", name="pk_product_bundle_items"),
            sa.ForeignKeyConstraint(["bundle_id"], ["products.id"], name="fk_product_bundle_items_bundle_id_products", ondelete="CASCADE"),
            sa.ForeignKeyConstraint(["product_id"], ["products.id"], name="fk_product_bundle_items_product_id_products"),
        )
        op.create_index("ix_product_bundle_items_bundle_id", "product_bundle_items", ["bundle_id"])
    if "add_count" not in _cols("orders"):
        op.add_column("orders", sa.Column("add_count", sa.SmallInteger(), server_default="0", nullable=False))
    if op.get_bind().dialect.name == "mysql":
        op.alter_column("orders", "channel", existing_type=sa.Enum(*CHANNELS_OLD, name="order_channel"),
                        type_=sa.Enum(*CHANNELS_NEW, name="order_channel"), existing_nullable=False)
    if "value" not in _cols("stock_disposals"):
        op.add_column("stock_disposals", sa.Column("value", sa.BigInteger(), server_default="0", nullable=False))
    if "note" not in _cols("stocktakes"):
        op.add_column("stocktakes", sa.Column("note", sa.String(255), nullable=True))
    if "tracking_code" not in _cols("contact_messages"):
        op.add_column("contact_messages", sa.Column("tracking_code", sa.String(30), nullable=True))
        op.create_unique_constraint("uq_contact_messages_tracking_code", "contact_messages", ["tracking_code"])


def downgrade() -> None:
    op.drop_column("stocktakes", "note")
    op.drop_column("stock_disposals", "value")
    op.drop_constraint("uq_contact_messages_tracking_code", "contact_messages", type_="unique")
    op.drop_column("contact_messages", "tracking_code")
    if op.get_bind().dialect.name == "mysql":
        op.alter_column("orders", "channel", existing_type=sa.Enum(*CHANNELS_NEW, name="order_channel"),
                        type_=sa.Enum(*CHANNELS_OLD, name="order_channel"), existing_nullable=False)
    op.drop_column("orders", "add_count")
    op.drop_index("ix_product_bundle_items_bundle_id", "product_bundle_items")
    op.drop_table("product_bundle_items")

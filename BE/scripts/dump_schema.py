"""
Xuất DDL MySQL 8 từ các model SQLAlchemy → DA/sql/schema.sql (để DA đọc/vẽ ERD, không phải nguồn migration).
    python -m scripts.dump_schema
"""

import sys
from pathlib import Path

from sqlalchemy.dialects import mysql
from sqlalchemy.schema import CreateIndex, CreateTable

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

import app.models  # noqa: E402,F401
from app.db.base import Base  # noqa: E402

OUT = ROOT.parent / "DA" / "sql" / "schema.sql"


def main() -> None:
    dialect = mysql.dialect()
    parts = [
        "-- Vườn Xanh — lược đồ MySQL 8 (utf8mb4). SINH TỰ ĐỘNG từ BE/app/models bằng `python -m scripts.dump_schema`.",
        "-- Migration thật chạy bằng Alembic (BE/alembic). File này để DA tra cứu, vẽ ERD, viết truy vấn.",
        "SET NAMES utf8mb4;",
        "",
    ]
    for table in Base.metadata.sorted_tables:
        ddl = str(CreateTable(table).compile(dialect=dialect)).strip()
        parts.append(ddl + " ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;\n")
        for idx in sorted(table.indexes, key=lambda i: i.name or ""):
            parts.append(str(CreateIndex(idx).compile(dialect=dialect)).strip() + ";")
        parts.append("")
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text("\n".join(parts), encoding="utf-8")
    print(f"Đã ghi {OUT} ({len(Base.metadata.tables)} bảng)")
    write_erd()


ERD_GROUPS = {
    "Bán hàng": [
        "users",
        "addresses",
        "orders",
        "order_items",
        "order_status_history",
        "payments",
        "receipts",
        "return_requests",
        "reviews",
        "products",
        "categories",
    ],
    "Kho": [
        "products",
        "categories",
        "suppliers",
        "batches",
        "stock_movements",
        "stock_reservations",
        "goods_receipts",
        "goods_receipt_lines",
        "stock_disposals",
        "stocktakes",
        "stocktake_lines",
    ],
    "Tiền": [
        "cash_transactions",
        "accounting_periods",
        "cod_settlements",
        "cod_settlement_lines",
        "supplier_payments",
        "suppliers",
        "goods_receipts",
        "orders",
    ],
    "Flash sale & công thức": ["flash_sales", "flash_sale_items", "products", "recipes", "recipe_ingredients", "order_items"],
}
KEY_COLS = {"status", "code", "slug", "name", "total", "qty", "amount", "type"}


def write_erd() -> None:
    """ERD dạng Mermaid (GitHub hiển thị trực tiếp) → DA/docs/erd.md"""
    out = [
        "# ERD — Vườn Xanh",
        "",
        "> Sinh tự động từ `BE/app/models` (`python -m scripts.dump_schema`). Chỉ hiện khóa và cột chính; đủ cột xem `DA/sql/schema.sql`.",
        "",
    ]
    tables = Base.metadata.tables
    for title, names in ERD_GROUPS.items():
        out += [f"## {title}", "", "```mermaid", "erDiagram"]
        for n in names:
            out.append(f"    {n} {{")
            for c in tables[n].columns:
                if c.primary_key or c.foreign_keys or c.unique or c.name in KEY_COLS:
                    key = "PK" if c.primary_key else ("FK" if c.foreign_keys else ("UK" if c.unique else ""))
                    out.append(f"        {c.type.__class__.__name__.lower()} {c.name} {key}".rstrip())
            out.append("    }")
        seen: set[tuple[str, str, str]] = set()
        for n in names:
            for fk in tables[n].foreign_keys:
                parent = fk.column.table.name
                rel = (parent, n, fk.parent.name)
                if parent in names and parent != n and rel not in seen:
                    seen.add(rel)
                    out.append(f'    {parent} ||--o{{ {n} : "{fk.parent.name}"')
        out += ["```", ""]
    path = ROOT.parent / "DA" / "docs" / "erd.md"
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text("\n".join(out), encoding="utf-8")
    print(f"Đã ghi {path}")


if __name__ == "__main__":
    main()

"""
Nạp dữ liệu mẫu từ DA/data/seed/*.json (sinh bởi DA/scripts/build_seed.py) vào MySQL — XOÁ SẠCH dữ liệu cũ.

    python -m scripts.seed                       # dùng DATABASE_URL
    python -m scripts.seed --url sqlite:///demo.db --create   # thử nhanh không cần MySQL

Nạp đủ: người dùng, danh mục, NCC, sản phẩm + set nấu ăn, phiếu nhập + lô, sổ kho, đơn hàng + lịch sử + thanh toán,
giữ hàng, sổ quỹ, đối soát COD, đánh giá, khu vực/khung giờ giao, cài đặt, nội dung, FAQ, thuế, công thức, bài viết.
Mốc thời gian của bộ mẫu (anchor 18/10/2026) được dời về hôm nay giống FE mock, để lô hàng/đơn hàng luôn "mới".
"""

from __future__ import annotations

import argparse
import json
import re
import sys
from datetime import date, datetime, timedelta, timezone
from pathlib import Path
from typing import Any

from sqlalchemy import create_engine, delete, inspect, text
from sqlalchemy.orm import Session

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))

from app.core.auth_tokens import hash_password  # noqa: E402
from app.core.config import settings  # noqa: E402
from app.core.phone import hash_phone, mask  # noqa: E402
from app.db.base import Base  # noqa: E402
from app.models import (  # noqa: E402
    Address,
    Article,
    Batch,
    BlockedPhone,
    CashTransaction,
    Category,
    CodSettlement,
    CodSettlementLine,
    ContentPage,
    DeliverySlot,
    Faq,
    GoodsReceipt,
    GoodsReceiptLine,
    Order,
    OrderItem,
    OrderStatusHistory,
    Payment,
    Product,
    ProductBundleItem,
    Province,
    Recipe,
    RecipeIngredient,
    Review,
    Setting,
    StockMovement,
    StockReservation,
    Supplier,
    TaxProfile,
    User,
    Ward,
)

SEED = ROOT.parent / "DA" / "data" / "seed"
ISO_DT = re.compile(r"^\d{4}-\d{2}-\d{2}T")
ISO_D = re.compile(r"^\d{4}-\d{2}-\d{2}$")
VN = timezone(timedelta(hours=7))
DEMO_PASSWORD = "Demo@1234"
SHIFT = timedelta(0)  # dời mốc thời gian, đặt trong seed()


def snake(name: str) -> str:
    return re.sub(r"(?<!^)(?=[A-Z])", "_", name).lower()


def load(name: str) -> Any:
    return json.loads((SEED / name).read_text(encoding="utf-8"))


def to_dt(v: str) -> datetime:
    """ISO → giờ VN dạng naive (MySQL DATETIME lưu giờ cửa hàng), đã dời mốc."""
    d = datetime.fromisoformat(v)
    if d.tzinfo:
        d = d.astimezone(VN).replace(tzinfo=None)
    return d + SHIFT


def coerce(v: Any) -> Any:
    if isinstance(v, str) and ISO_DT.match(v):
        return to_dt(v)
    if isinstance(v, str) and ISO_D.match(v):
        return date.fromisoformat(v) + SHIFT
    return v


def rows(model: type[Base], items: list[dict], **fixed: Any) -> list[Base]:
    cols = {c.key for c in inspect(model).column_attrs}
    out = []
    for it in items:
        data = {snake(k): coerce(v) for k, v in it.items()} | fixed
        out.append(model(**{k: v for k, v in data.items() if k in cols}))
    return out


# lộ trình trạng thái của đơn mẫu (giống FE mock db.ts)
PATHS = {
    "CONFIRMED": ["CONFIRMED"],
    "PREPARING": ["CONFIRMED", "PREPARING"],
    "DELIVERED": ["CONFIRMED", "PREPARING", "SHIPPING", "DELIVERED"],
    "COMPLETED": ["CONFIRMED", "PREPARING", "SHIPPING", "DELIVERED", "COMPLETED"],
    "RETURN_REQUESTED": ["CONFIRMED", "PREPARING", "SHIPPING", "DELIVERED", "RETURN_REQUESTED"],
    "RETURN_APPROVED": ["CONFIRMED", "PREPARING", "SHIPPING", "DELIVERED", "RETURN_REQUESTED", "RETURN_APPROVED"],
    "CANCELLED": ["CANCELLED"],
}


def seed(db: Session, today: date | None = None) -> dict[str, int]:
    global SHIFT
    anchor = datetime.fromisoformat(load("_meta.json")["anchor"]).date()
    today = today or datetime.now(VN).date()
    SHIFT = timedelta(days=(today - anchor).days)
    now = datetime.now(VN).replace(tzinfo=None)
    counts: dict[str, int] = {}

    def put(label: str, objs: list[Base]) -> None:
        db.add_all(objs)
        db.flush()
        counts[label] = len(objs)

    mysql = db.get_bind().dialect.name == "mysql"
    if mysql:  # bảng tự tham chiếu (danh mục cha–con, bút toán đảo) → tạm tắt kiểm tra khoá ngoại khi xoá
        db.execute(text("SET FOREIGN_KEY_CHECKS=0"))
    for table in reversed(Base.metadata.sorted_tables):  # xoá theo thứ tự khoá ngoại
        db.execute(delete(table))
    if mysql:
        db.execute(text("SET FOREIGN_KEY_CHECKS=1"))

    staff, customers = load("staff.json"), load("customers.json")
    users = rows(User, staff + customers)
    for u in users:
        u.created_at = u.created_at or now
    if settings.demo_accounts_enabled:  # tài khoản mẫu đăng nhập được: nhân viên + khach@demo, mật khẩu DEMO_PASSWORD
        demo_hash = hash_password(DEMO_PASSWORD)
        for u in users:
            if u.role != "customer" or u.email == "khach@demo":
                u.username, u.password_hash = u.email.split("@")[0], demo_hash
    put("users", users)
    uid = {u["email"]: u["id"] for u in staff + customers}

    cats = load("categories.json")
    put("categories", rows(Category, [c for c in cats if c["parentId"] is None]) + rows(Category, [c for c in cats if c["parentId"]]))
    put("suppliers", rows(Supplier, load("suppliers.json")))
    products = load("products.json")
    put("products", rows(Product, [p | {"imageUrl": (p.get("imageUrls") or [None])[0]} for p in products]))
    put(
        "product_bundle_items",
        [ProductBundleItem(bundle_id=p["id"], product_id=b["productId"], qty=b["qty"]) for p in products for b in p.get("bundleItems", [])],
    )

    grs = load("goods_receipts.json")
    put(
        "goods_receipts",
        [
            GoodsReceipt(
                id=g["id"],
                code=g["code"],
                supplier_id=g["supplierId"],
                status=g["status"],
                total_amount=g["totalAmount"],
                paid_amount=g["paidAmount"],
                approved_by=uid.get(g.get("approvedBy")),
                approved_at=to_dt(g["createdAt"]),
                created_at=to_dt(g["createdAt"]),
            )
            for g in grs
        ],
    )
    put(
        "goods_receipt_lines",
        [
            GoodsReceiptLine(
                goods_receipt_id=g["id"],
                product_id=i["productId"],
                batch_code=i["batchCode"],
                qty=i["qty"],
                unit_cost=i["unitCost"],
                expiry_date=coerce(i["expiryDate"]),
            )
            for g in grs
            for i in g["items"]
        ],
    )
    put("batches", rows(Batch, load("batches.json")))

    # ---------- đơn hàng: dòng đơn, lịch sử, thanh toán, giữ hàng (đơn chờ thanh toán quá hạn → huỷ như mock)
    orders, items, history, payments, reservations = [], [], [], [], []
    for o in load("orders.json"):
        created = to_dt(o["createdAt"])
        status, pay_status, cancel = o["status"], o["paymentStatus"], o.get("cancelReason")
        timeline = [("PENDING_CONFIRMATION" if o["paymentMethod"] == "COD" else "PENDING_PAYMENT", created, None)]
        for i, st in enumerate(PATHS.get(status, [])):
            timeline.append((st, created + timedelta(hours=0.5 if i == 0 else i + 1), None))
        if o["deliveryType"] == "PICKUP":
            timeline = [(("READY_FOR_PICKUP" if st == "SHIPPING" else st), at, n) for st, at, n in timeline if st != "DELIVERED"]
        if status == "PENDING_PAYMENT":
            status, pay_status, cancel = "CANCELLED", "EXPIRED", "Hết hạn thanh toán"
            timeline.append(("CANCELLED", created + timedelta(minutes=15), "Hết hạn thanh toán"))
        orders.append(
            Order(
                id=o["id"],
                code=o["code"],
                customer_id=o["customerId"],
                channel=o["channel"],
                status=status,
                payment_method=o["paymentMethod"],
                payment_status=pay_status,
                receiver_name=o["receiverName"],
                phone=o["phone"],
                province_code=o["provinceCode"],
                ward_code=o["wardCode"],
                street=o["street"],
                delivery_type=o["deliveryType"],
                slot_code=o["slotCode"],
                delivery_date=coerce(o["deliveryDate"]),
                out_of_stock_option=o["outOfStockOption"],
                note=o.get("note") or None,
                subtotal=o["subtotal"],
                shipping_fee=o["shippingFee"],
                vat_amount=o["vatAmount"],
                total=o["total"],
                cogs_amount=sum(i["cogsAmount"] for i in o["items"]),
                cancel_reason=cancel,
                delivered_at=to_dt(o["deliveredAt"]) if o.get("deliveredAt") else None,
                completed_at=timeline[-1][1] if status == "COMPLETED" else None,
                created_at=created,
                updated_at=timeline[-1][1],
            )
        )
        for i in o["items"]:
            items.append(
                OrderItem(
                    order_id=o["id"],
                    product_id=i["productId"],
                    name=i["name"],
                    pack_label=i["packLabel"],
                    qty=i["qty"],
                    regular_price=i["regularPrice"],
                    unit_price=i["unitPrice"],
                    is_flash_sale=i["isFlashSale"],
                    line_total=i["lineTotal"],
                    vat_rate=i["vatRate"],
                    vat_amount=i["vatAmount"],
                    cogs_amount=i["cogsAmount"],
                )
            )
        prev = None
        for st, at, note in timeline:
            history.append(OrderStatusHistory(order_id=o["id"], from_status=prev, to_status=st, note=note, actor="system", created_at=at))
            prev = st
        if o["paymentMethod"] != "COD":
            payments.append(
                Payment(
                    payment_ref=f"MP-{o['code']}",
                    order_id=o["id"],
                    method=o["paymentMethod"],
                    amount=o["total"],
                    status=pay_status if pay_status != "UNPAID" else "PENDING",
                    expires_at=created + timedelta(minutes=15),
                    paid_at=created + timedelta(minutes=3) if pay_status in ("PAID", "REFUNDED") else None,
                    created_at=created,
                )
            )
        if status in ("PENDING_CONFIRMATION", "CONFIRMED"):
            for i in o["items"]:
                reservations.append(
                    StockReservation(
                        order_id=o["id"], product_id=i["productId"], qty=i["qty"], expires_at=created + timedelta(days=1), status="ACTIVE"
                    )
                )
    put("orders", orders)
    put("order_items", items)
    put("order_status_history", history)
    put("payments", payments)
    put("stock_reservations", reservations)

    put(
        "stock_movements",
        [
            StockMovement(
                id=m["id"],
                product_id=m["productId"],
                batch_id=m["batchId"],
                type=m["type"],
                qty=m["qty"],
                unit_cost=m["unitCost"] or 0,
                ref_type=m["refType"],
                ref_id=m["refId"],
                created_by=uid.get(m.get("createdBy")),
                note=m.get("note") or None,
                created_at=to_dt(m["createdAt"]),
            )
            for m in load("stock_movements.json")
        ],
    )
    put(
        "cash_transactions",
        [
            CashTransaction(
                id=t["id"],
                account=t["account"],
                direction=t["direction"],
                category=t["category"],
                amount=t["amount"],
                ref_type=t["refType"],
                ref_id=t["refId"],
                status="POSTED",
                created_by=t["createdBy"],
                note=t.get("note") or None,
                created_at=to_dt(t["createdAt"]),
            )
            for t in load("cash_transactions.json")
        ],
    )
    cods = load("cod_settlements.json")
    put(
        "cod_settlements",
        [
            CodSettlement(
                id=c["id"],
                code=c["code"],
                carrier=c["carrier"],
                period_label=c["periodLabel"],
                status=c["status"],
                expected_total=c["expectedTotal"],
                actual_total=c["actualTotal"],
                created_at=to_dt(c["createdAt"]),
                closed_at=to_dt(c["createdAt"]) if c["status"] == "CLOSED" else None,
            )
            for c in cods
        ],
    )
    put(
        "cod_settlement_lines",
        [
            CodSettlementLine(
                settlement_id=c["id"],
                order_id=l["orderId"],
                cod_amount=l["codAmount"],
                freight=l["freight"],
                cod_fee=l["codFee"],
                expected_net=l["expectedNet"],
                actual_net=l["actualNet"],
                status=l["status"],
            )
            for c in cods
            for l in c["lines"]
        ],
    )
    put("reviews", rows(Review, load("reviews.json")))

    delivery = load("delivery.json")
    put("delivery_slots", rows(DeliverySlot, delivery["slots"], is_active=True))
    put("provinces", [Province(code=a["code"], name=a["name"]) for a in delivery["areas"]])
    put(
        "wards",
        [
            Ward(code=w["code"], province_code=a["code"], name=w["name"], served=w["served"], express=w["express"])
            for a in delivery["areas"]
            for w in a["wards"]
        ],
    )
    cfg = load("settings.json") | {
        "aiFreeAskEnabled": True,
        "delivery": {k: v for k, v in delivery.items() if k not in ("slots", "areas")},
        "flashSaleTemplate": load("flash_sale_template.json"),
        "taxThreshold": {k: v for k, v in load("tax.json").items() if k != "profiles"},
    }
    put("settings", [Setting(key=k, value=v) for k, v in cfg.items()])

    content = load("content.json")
    put("content_pages", [ContentPage(slug=p["slug"], title=p["title"], body_md=p["markdown"]) for p in content["pages"].values()])
    put("faqs", [Faq(question=f["question"], answer_md=f["answer"], sort_order=i) for i, f in enumerate(content["faq"])])
    if (SEED / "articles.json").exists():
        pid = {p["key"]: p["id"] for p in products}
        rid = {r["slug"]: r["id"] for r in load("recipes.json")}
        put(
            "articles",
            [
                Article(
                    slug=a["slug"],
                    title=a["title"],
                    category=a["category"],
                    excerpt=a["excerpt"],
                    body_md=a["bodyMd"],
                    cover_url=a.get("coverUrl"),
                    product_ids=[pid[k] for k in a.get("productKeys", []) if k in pid],
                    recipe_ids=[rid[k] for k in a.get("recipeSlugs", []) if k in rid],
                    published_at=coerce(a["publishedAt"]),
                    status=a.get("status", "PUBLISHED"),
                )
                for a in load("articles.json")
            ],
        )
    tax = load("tax.json")
    active_tax = load("settings.json").get("taxProfile")
    put(
        "tax_profiles",
        [TaxProfile(code=p["code"], name=p["name"], rates=p["rates"], is_active=(p["code"] == active_tax)) for p in tax["profiles"]],
    )

    recipes = load("recipes.json")
    put("recipes", rows(Recipe, recipes, status="PUBLISHED"))
    put("recipe_ingredients", rows(RecipeIngredient, [dict(i, recipeId=r["id"]) for r in recipes for i in r["ingredients"]]))

    demo = next((u for u in customers if u["email"] == "khach@demo"), None)
    if demo:
        put(
            "addresses",
            [
                Address(
                    user_id=demo["id"],
                    receiver_name=demo["fullName"],
                    phone=demo.get("phone") or "0912345678",
                    province_code="HN",
                    ward_code="cau-giay",
                    street="12 Trần Thái Tông",
                    is_default=True,
                )
            ],
        )
    put(
        "blocked_phones",
        [
            BlockedPhone(
                phone_hash=hash_phone("0399999999"),
                phone_masked=mask("0399999999"),
                reason="Đơn ảo nhiều lần (dữ liệu mẫu)",
                created_by=uid.get("banhang@demo"),
            )
        ],
    )
    return counts


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--url", default=settings.database_url)
    ap.add_argument(
        "--create", action="store_true", help="tạo bảng trước (chỉ dùng cho SQLite thử nghiệm; MySQL dùng alembic upgrade head)"
    )
    args = ap.parse_args()
    engine = create_engine(args.url)
    if args.create:
        Base.metadata.create_all(engine)
    with Session(engine) as db, db.begin():
        counts = seed(db)
    for k, v in counts.items():
        print(f"  {k:<22} {v:>6}")
    print("Đã nạp dữ liệu mẫu.")


if __name__ == "__main__":
    main()

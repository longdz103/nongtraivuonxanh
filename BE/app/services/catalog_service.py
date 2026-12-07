"""
Service · Danh mục & sản phẩm (cửa hàng) — chạy thật trên MySQL.

Chỉ trả sản phẩm ACTIVE. Giá hiển thị = giá flash sale nếu món đang trong phiên còn quota, ngược lại giá thường.
Tìm kiếm bỏ dấu tiếng Việt. 'Còn hàng' = tồn khả dụng > 0. Hàng hết xếp cuối (18.4).
"""

from datetime import timedelta
from typing import Any

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import Batch, Category, FlashSale, Product, Recipe, RecipeIngredient, Review, User
from app.services import pricing, recipe_logic
from app.services.common import iso, norm, not_found, now, paginate, qbool, qint, today, vn_at
from app.services.present import CatalogCtx, to_product


def _cat_dict(c: Category, image: str | None = None) -> dict:
    return {
        "id": c.id,
        "slug": c.slug,
        "name": c.name,
        "parentId": c.parent_id,
        "note": c.note,
        "trackExpiry": c.track_expiry,
        "minDaysLeft": c.min_days_left,
        "taxCategory": c.tax_category,
        "sortOrder": c.sort_order,
        "status": c.status,
        "imageUrl": image,
    }


def _category_images(db: Session, cats: list[Category]) -> dict[int, str]:
    """Ảnh đại diện danh mục = ảnh của sản phẩm bán chạy nhất trong nhánh (đổi theo hàng thực tế, không cần upload riêng)."""
    from app.services import stock

    sold = stock.sold_counts(db)
    best: dict[int, tuple[int, str]] = {}
    for pid, cid, img in db.execute(
        select(Product.id, Product.category_id, Product.image_url).where(Product.status == "ACTIVE", Product.image_url.is_not(None))
    ):
        if cid not in best or sold.get(pid, 0) > best[cid][0]:
            best[cid] = (sold.get(pid, 0), img)
    out = {cid: img for cid, (_, img) in best.items()}
    for c in cats:
        if c.parent_id is None and c.id not in out:
            kids = [best[x.id] for x in cats if x.parent_id == c.id and x.id in best]
            if kids:
                out[c.id] = max(kids)[1]
    return out


def list_categories(db: Session, query: dict[str, str]) -> Any:
    """GET /categories — Cây danh mục (quầy → nhóm) cho menu"""
    cats = list(db.scalars(select(Category).where(Category.status == "ACTIVE").order_by(Category.sort_order, Category.id)))
    img = _category_images(db, cats)
    return [
        _cat_dict(c, img.get(c.id)) | {"children": [_cat_dict(x, img.get(x.id)) for x in cats if x.parent_id == c.id]}
        for c in cats
        if c.parent_id is None
    ]


def _category_ids(db: Session, slug: str | None) -> set[int] | None:
    if not slug:
        return None
    c = db.scalar(select(Category).where(Category.slug == slug))
    if not c:
        return set()
    return {c.id, *db.scalars(select(Category.id).where(Category.parent_id == c.id))}


def list_products(db: Session, query: dict[str, str]) -> Any:
    """GET /products — Danh sách sản phẩm: lọc quầy, giá, còn hàng, sắp xếp, phân trang"""
    q = query
    items = list(db.scalars(select(Product).where(Product.status == "ACTIVE")))
    cats = _category_ids(db, q.get("category"))
    if cats is not None:
        items = [p for p in items if p.category_id in cats]
    term = norm(q.get("q"))
    if term:
        items = [p for p in items if term in norm(f"{p.name} {p.short_description or ''} {p.origin or ''}")]
    if q.get("origin"):
        o = norm(q["origin"])
        items = [p for p in items if o in norm(p.origin)]
    if qbool(q, "certified"):
        items = [p for p in items if p.certifications]
    ctx = CatalogCtx(db, all_products=True, hints=True)
    if qbool(q, "onSale"):
        items = [p for p in items if p.id in ctx.flash]
    if qbool(q, "inStock"):
        items = [p for p in items if ctx.available(p.id) > 0]
    if qint(q, "minPrice") is not None:
        items = [p for p in items if p.price >= qint(q, "minPrice")]
    if qint(q, "maxPrice") is not None:
        items = [p for p in items if p.price <= qint(q, "maxPrice")]
    sorters = {
        "price_asc": lambda p: (p.price, p.id),
        "price_desc": lambda p: (-p.price, p.id),
        "newest": lambda p: (-(p.created_at.timestamp() if p.created_at else 0), p.id),
        "name": lambda p: (norm(p.name), p.id),
        "popular": lambda p: (-ctx.sold.get(p.id, 0), p.id),
    }
    items.sort(key=sorters.get(q.get("sort") or "popular", sorters["popular"]))
    items.sort(key=lambda p: ctx.available(p.id) <= 0)  # ổn định: hàng hết xuống cuối
    pg = paginate(items, q.get("page", 1), q.get("pageSize", 24))
    return pg | {"items": [to_product(p, ctx, with_hints=True) for p in pg["items"]]}


def _by_slug(db: Session, slug: str) -> Product:
    p = db.scalar(select(Product).where(Product.slug == slug))
    if not p or p.status == "HIDDEN":
        raise not_found("Không tìm thấy sản phẩm")
    return p


def get_product(db: Session, slug: str, query: dict[str, str]) -> Any:
    """GET /products/{slug} — Chi tiết sản phẩm theo slug"""
    p = _by_slug(db, slug)
    return to_product(p, CatalogCtx(db, [p], hints=True), with_hints=True, with_bundle=True)


def related_products(db: Session, slug: str, query: dict[str, str]) -> Any:
    """GET /products/{slug}/related — "Thường được mua cùng": từ công thức chung nguyên liệu, bù bằng cùng nhóm"""
    p = _by_slug(db, slug)
    rids = list(db.scalars(select(RecipeIngredient.recipe_id).where(RecipeIngredient.product_id == p.id)))
    score: dict[int, int] = {}
    if rids:
        for pid in db.scalars(
            select(RecipeIngredient.product_id).where(
                RecipeIngredient.recipe_id.in_(rids),
                RecipeIngredient.is_pantry.is_(False),
                RecipeIngredient.product_id.is_not(None),
                RecipeIngredient.product_id != p.id,
            )
        ):
            score[pid] = score.get(pid, 0) + 1
    ids = [pid for pid, _ in sorted(score.items(), key=lambda x: -x[1])]
    if len(ids) < 8:  # bù bằng sản phẩm cùng nhóm
        ids += [
            x
            for x in db.scalars(
                select(Product.id).where(Product.category_id == p.category_id, Product.id != p.id, Product.status == "ACTIVE").limit(16)
            )
            if x not in ids
        ]
    prods = {x.id: x for x in db.scalars(select(Product).where(Product.id.in_(ids[:8]), Product.status == "ACTIVE"))}
    lst = [prods[i] for i in ids[:8] if i in prods]
    ctx = CatalogCtx(db, lst)
    return [to_product(x, ctx) for x in lst]


def product_reviews(db: Session, slug: str, query: dict[str, str]) -> Any:
    """GET /products/{slug}/reviews — Đánh giá đã duyệt của sản phẩm"""
    p = _by_slug(db, slug)
    rows = db.execute(
        select(Review, User.full_name)
        .join(User, User.id == Review.customer_id, isouter=True)
        .where(Review.product_id == p.id, Review.status == "APPROVED")
        .order_by(Review.created_at.desc())
    ).all()
    out = []
    for r, name in rows:
        nm = name or "Khách"
        out.append(
            {
                "id": r.id,
                "productId": r.product_id,
                "authorName": f"{nm.split(' ')[-1]} {nm[0]}.",
                "rating": r.rating,
                "content": r.content,
                "reply": r.reply,
                "createdAt": iso(r.created_at),
            }
        )
    return paginate(out, query.get("page", 1), query.get("pageSize", 10))


def search_suggest(db: Session, query: dict[str, str]) -> Any:
    """GET /search/suggest — Gợi ý tìm kiếm (sản phẩm + công thức), bỏ dấu"""
    term = norm(query.get("q"))
    if len(term) < 2:
        return {"products": [], "recipes": []}
    prods = [p for p in db.scalars(select(Product).where(Product.status == "ACTIVE")) if term in norm(p.name)][:6]
    ctx = CatalogCtx(db, prods)
    recipes = [r for r in db.scalars(select(Recipe).where(Recipe.status == "PUBLISHED")) if term in norm(r.name)][:3]
    return {"products": [to_product(p, ctx) for p in prods], "recipes": [{"slug": r.slug, "name": r.name} for r in recipes]}


def storefront_today(db: Session, query: dict[str, str]) -> Any:
    """GET /storefront/today — Dữ liệu trang chủ: hàng về sáng nay, phiên chợ, gợi ý"""
    n = now()
    fresh = db.execute(
        select(Batch.product_id, Product.supplier_id)
        .join(Product, Product.id == Batch.product_id)
        .where(Batch.received_at >= min(vn_at(today(), "00:00"), n - timedelta(hours=36)))
    ).all()
    count, sup = len({pid for pid, _ in fresh}), len({s for _, s in fresh if s})
    running = pricing.running_sessions(db)
    run = running[0] if running else None
    on_sale = len([i for i in pricing.session_items(db, [run.id])[run.id] if i.sold < i.quota]) if run else 0
    nxt = db.scalar(select(FlashSale).where(FlashSale.status == "SCHEDULED").order_by(FlashSale.starts_at))
    cfg = pricing.delivery_cfg(db)
    when = f"Đặt trước {cfg['cutoffHour']}:00 giao trong chiều nay." if n.hour < cfg["cutoffHour"] else "Đơn đặt bây giờ giao từ sáng mai."
    db.commit()  # lưu lịch phiên flash vừa sinh
    sale = f", {run.name.lower()} đang giảm giá {on_sale} món" if run else ""
    return {
        "date": iso(n),
        "newArrivals": count,
        "supplierCount": sup,
        "onSaleCount": on_sale,
        "freeShipThreshold": cfg["freeThreshold"],
        "cutoffHour": cfg["cutoffHour"],
        "headline": f"Sáng nay quầy về {count} mặt hàng mới từ {sup} nhà cung cấp{sale}. {when}",
        "runningSession": {"id": run.id, "name": run.name, "slot": run.slot, "endsAt": iso(run.ends_at)} if run else None,
        "nextSession": {"id": nxt.id, "name": nxt.name, "slot": nxt.slot, "startsAt": iso(nxt.starts_at)} if nxt else None,
    }


def current_flash_sales(db: Session, query: dict[str, str]) -> Any:
    """GET /flash-sales/current — Các phiên flash sale hôm nay (3 phiên chợ)"""
    running = pricing.running_sessions(db)
    upcoming = list(db.scalars(select(FlashSale).where(FlashSale.status == "SCHEDULED").order_by(FlashSale.starts_at).limit(2)))
    sessions = running + upcoming
    items = pricing.session_items(db, [s.id for s in sessions])
    pids = [i.product_id for lst in items.values() for i in lst]
    prods = {p.id: p for p in db.scalars(select(Product).where(Product.id.in_(pids)))} if pids else {}
    ctx = CatalogCtx(db, list(prods.values()))
    db.commit()
    return [
        {
            "id": f.id,
            "name": f.name,
            "slot": f.slot,
            "startAt": iso(f.starts_at),
            "endAt": iso(f.ends_at),
            "status": f.status,
            "items": [
                {
                    "productId": i.product_id,
                    "product": to_product(prods[i.product_id], ctx),
                    "salePrice": i.sale_price,
                    "regularPrice": prods[i.product_id].price,
                    "quota": i.quota,
                    "sold": i.sold,
                    "perCustomerLimit": i.per_customer_limit,
                }
                for i in items[f.id]
                if i.product_id in prods
            ],
        }
        for f in sessions
    ]


# dùng chung cho recipes_service
recipe_ctx = recipe_logic.RecipeCtx

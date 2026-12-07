"""
Chuyển bản ghi → model công khai (giống FE mock logic/present.ts). Dữ liệu phụ (danh mục, NCC, tồn, đã bán, flash,
đánh giá, gợi ý công thức, thành phần set) nạp MỘT lần cho cả danh sách qua CatalogCtx để trang 1000 sản phẩm vẫn nhanh.
"""

from __future__ import annotations

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models import Category, Product, ProductBundleItem, Recipe, RecipeIngredient, Review, Supplier
from app.services import pricing, stock
from app.services.common import iso


class CatalogCtx:
    def __init__(self, db: Session, products: list[Product] | None = None, *, hints: bool = False, all_products: bool = False):
        self.db = db
        ids = None if all_products or products is None else [p.id for p in products]
        self.categories = {c.id: c for c in db.scalars(select(Category))}
        self.suppliers = {s.id: s for s in db.scalars(select(Supplier))}
        self.balances = stock.balances(db, ids)
        self.sold = stock.sold_counts(db, ids)
        self.flash = pricing.flash_map(db)
        q = select(Review.product_id, func.avg(Review.rating), func.count()).where(Review.status == "APPROVED").group_by(Review.product_id)
        if ids is not None:
            q = q.where(Review.product_id.in_(ids))
        self.ratings = {pid: (float(avg), int(n)) for pid, avg, n in db.execute(q)}
        self.bundle_ids = set(db.scalars(select(ProductBundleItem.bundle_id).distinct()))
        self.hints: dict[int, list[dict]] = {}
        if hints:
            q = (
                select(RecipeIngredient.product_id, Recipe.slug, Recipe.name)
                .join(Recipe, Recipe.id == RecipeIngredient.recipe_id)
                .where(Recipe.status == "PUBLISHED", RecipeIngredient.role != "SEASONING", RecipeIngredient.product_id.is_not(None))
                .order_by(Recipe.id)
            )
            if ids is not None:
                q = q.where(RecipeIngredient.product_id.in_(ids))
            for pid, slug, name in db.execute(q):
                lst = self.hints.setdefault(pid, [])
                if len(lst) < 2 and all(h["slug"] != slug for h in lst):
                    lst.append({"slug": slug, "name": name})

    def available(self, pid: int) -> int:
        return self.balances.get(pid, stock.Balance()).available


def bundle_items(db: Session, bundle_id: int) -> list[dict]:
    rows = db.execute(
        select(ProductBundleItem.qty, Product)
        .join(Product, Product.id == ProductBundleItem.product_id)
        .where(ProductBundleItem.bundle_id == bundle_id)
        .order_by(ProductBundleItem.id)
    ).all()
    return [
        {
            "productId": p.id,
            "qty": q,
            "name": p.name,
            "slug": p.slug,
            "packLabel": p.pack_label,
            "price": p.price,
            "imageUrl": p.image_url,
            "tone": p.tone,
        }
        for q, p in rows
    ]


def to_product(p: Product, ctx: CatalogCtx, with_hints: bool = False, with_bundle: bool = False) -> dict:
    cat = ctx.categories.get(p.category_id)
    parent = ctx.categories.get(cat.parent_id) if cat and cat.parent_id else None
    sup = ctx.suppliers.get(p.supplier_id) if p.supplier_id else None
    fs = ctx.flash.get(p.id)
    avail = ctx.available(p.id)
    rating = ctx.ratings.get(p.id)
    out = {
        "id": p.id,
        "slug": p.slug,
        "sku": p.sku,
        "name": p.name,
        "shortDescription": p.short_description,
        "description": p.description,
        "categoryId": p.category_id,
        "categoryName": cat.name if cat else None,
        "categorySlug": cat.slug if cat else None,
        "parentCategoryName": parent.name if parent else None,
        "parentCategorySlug": parent.slug if parent else None,
        "supplierName": sup.name if sup else "",
        "packSize": p.pack_size,
        "packUnit": p.pack_unit,
        "sellUnit": p.sell_unit,
        "packLabel": p.pack_label,
        "baseUnit": p.base_unit,
        "basePerPack": p.base_per_pack,
        "price": p.price,
        "tone": p.tone,
        "imageUrl": p.image_url,
        "soldCount": ctx.sold.get(p.id, 0),
        "origin": p.origin,
        "importer": p.importer,
        "shelfLifeText": p.shelf_life_text,
        "storage": p.storage,
        "certifications": p.certifications or [],
        "attributes": p.attributes or {},
        "stockStatus": stock.stock_status(avail),
        "status": p.status,
        "flashSale": (
            {
                "sessionId": fs[0].id,
                "sessionName": fs[0].name,
                "slot": fs[0].slot,
                "salePrice": fs[1].sale_price,
                "endsAt": iso(fs[0].ends_at),
                "remaining": fs[1].quota - fs[1].sold,
                "quota": fs[1].quota,
                "perCustomerLimit": fs[1].per_customer_limit,
            }
            if fs
            else None
        ),
        "isBundle": p.id in ctx.bundle_ids,
    }
    if with_hints:
        out["recipeHints"] = ctx.hints.get(p.id, [])
    if rating:
        out["rating"] = {"average": round(rating[0], 1), "count": rating[1]}
    if with_bundle and out["isBundle"]:
        out["bundleItems"] = bundle_items(ctx.db, p.id)
    return out

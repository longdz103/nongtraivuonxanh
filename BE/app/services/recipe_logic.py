"""
Gợi ý món theo QUY TẮC (mục 25.5) — viết lại từ FE mock logic/recipes.ts.
score = 0,45·sold_ratio + 0,25·cart_ratio + 0,15·near_expiry + 0,15·full_buy − 1·penalty
"""

from __future__ import annotations

import math
import re

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import Product, Recipe, RecipeIngredient
from app.services import stock
from app.services.present import CatalogCtx, to_product


class RecipeCtx:
    """Nạp công thức + nguyên liệu + tồn một lần."""

    def __init__(self, db: Session, recipes: list[Recipe] | None = None):
        self.db = db
        self.recipes = (
            recipes if recipes is not None else list(db.scalars(select(Recipe).where(Recipe.status == "PUBLISHED").order_by(Recipe.id)))
        )
        ids = [r.id for r in self.recipes]
        self.ings: dict[int, list[RecipeIngredient]] = {i: [] for i in ids}
        if ids:
            for ing in db.scalars(select(RecipeIngredient).where(RecipeIngredient.recipe_id.in_(ids)).order_by(RecipeIngredient.id)):
                self.ings[ing.recipe_id].append(ing)
        self.products = {p.id: p for p in db.scalars(select(Product).where(Product.status == "ACTIVE"))}
        self.balances = stock.balances(db)
        self.near = stock.near_expiry_ids(db)
        self._catalog: CatalogCtx | None = None

    @property
    def catalog(self) -> CatalogCtx:
        if self._catalog is None:
            self._catalog = CatalogCtx(self.db, all_products=True)
        return self._catalog

    def sellable(self, pid: int | None) -> Product | None:
        return self.products.get(pid) if pid else None

    def available(self, pid: int) -> int:
        return self.balances.get(pid, stock.Balance()).available


def required(ctx: RecipeCtx, r: Recipe) -> list[RecipeIngredient]:
    return [i for i in ctx.ings.get(r.id, []) if not i.is_optional and not i.is_pantry]


def stats(ctx: RecipeCtx, r: Recipe, cart_ids: set[int] | None = None) -> dict:
    cart_ids = cart_ids or set()
    req = required(ctx, r)
    base = [i for i in req if not (i.role == "MAIN" and not i.product_id)]
    buyable = [i for i in base if ctx.sellable(i.product_id)]
    sold_ratio = len(buyable) / len(base) if base else 0
    in_cart = [i for i in buyable if i.product_id in cart_ids]
    cart_ratio = len(in_cart) / len(buyable) if buyable else 0
    full_buy = all(ctx.sellable(i.product_id) for i in req)
    penalty = 1 if any(i.role == "MAIN" and ctx.sellable(i.product_id) and ctx.available(i.product_id) <= 0 for i in req) else 0
    near = 1 if any(i.product_id and i.product_id in ctx.near for i in req) else 0
    score = 0.45 * sold_ratio + 0.25 * cart_ratio + 0.15 * near + 0.15 * (1 if full_buy else 0) - penalty
    return {
        "soldRatio": sold_ratio,
        "cartRatio": cart_ratio,
        "fullBuy": full_buy,
        "penalty": penalty,
        "nearExpiry": near,
        "score": score,
        "missingNotSold": [i.display_name for i in req if not i.product_id],
        "missing": [{"productId": i.product_id, "name": i.display_name} for i in buyable if i.product_id not in cart_ids],
    }


def summary(ctx: RecipeCtx, r: Recipe) -> dict:
    st = stats(ctx, r)
    return {
        "id": r.id,
        "slug": r.slug,
        "name": r.name,
        "description": r.description,
        "dishType": r.dish_type,
        "isVegetarian": r.is_vegetarian,
        "cookMinutes": r.cook_minutes,
        "difficulty": r.difficulty,
        "defaultServings": r.default_servings,
        "tags": r.tags or [],
        "tone": r.tone,
        "imageUrl": r.image_url,
        "soldRatio": round(st["soldRatio"], 2),
        "fullBuy": st["fullBuy"],
        "missingNotSold": st["missingNotSold"],
    }


def visible(ctx: RecipeCtx) -> list[Recipe]:
    """Công thức có sold_ratio < 0,7 tự ẩn khỏi gợi ý (FR-22, TC-REC-05)."""
    return [r for r in ctx.recipes if r.status == "PUBLISHED" and stats(ctx, r)["soldRatio"] >= 0.7]


def detail(ctx: RecipeCtx, r: Recipe, servings: int) -> dict:
    """số_gói = ceil(qty_per_serving × số_người ÷ quy cách đổi về đơn vị cơ sở) — mục 25.3."""
    cost, ings = 0, []
    for i in ctx.ings.get(r.id, []):
        p = ctx.sellable(i.product_id)
        total = round(float(i.qty_per_serving) * servings, 2)
        packs = max(1, math.ceil(total / p.base_per_pack - 1e-9)) if p else 0
        state, substitute = "NOT_SOLD", None
        if p:
            state = "AVAILABLE" if ctx.available(p.id) >= packs else "OUT_OF_STOCK"
            if state == "OUT_OF_STOCK":
                sub = next((sid for sid in (i.substitute_product_ids or []) if ctx.sellable(sid) and ctx.available(sid) >= 1), None)
                substitute = to_product(ctx.products[sub], ctx.catalog) if sub else None
        if i.is_pantry and p and state == "AVAILABLE":
            state = "PANTRY"
        checked = bool(p) and not i.is_pantry and state == "AVAILABLE"
        if checked:
            fs = ctx.catalog.flash.get(p.id)
            cost += (fs[1].sale_price if fs else p.price) * packs
        ings.append(
            {
                "id": i.id,
                "productId": i.product_id,
                "displayName": i.display_name,
                "qtyPerServing": float(i.qty_per_serving),
                "baseUnit": i.base_unit,
                "displayText": i.display_text,
                "role": i.role,
                "isOptional": i.is_optional,
                "isPantry": i.is_pantry,
                "totalQty": total,
                "packsNeeded": packs,
                "state": state,
                "defaultChecked": checked,
                "product": to_product(p, ctx.catalog) if p else None,
                "substitute": substitute,
            }
        )
    return summary(ctx, r) | {
        "region": r.region,
        "steps": r.steps or [],
        "servings": servings,
        "ingredients": ings,
        "estimatedCost": cost,
        "sourceNote": "Nhóm tự viết các bước (không chép nguyên văn)",
    }


def suggest_for_product(ctx: RecipeCtx, product_id: int) -> list[dict]:
    rows = [(r, stats(ctx, r)) for r in visible(ctx) if any(i.product_id == product_id for i in ctx.ings.get(r.id, []))]
    rows.sort(key=lambda x: -x[1]["score"])
    return [
        {
            "recipe": summary(ctx, r),
            "score": round(st["score"], 2),
            "missing": [],
            "reason": None if st["fullBuy"] else f"Cần mua thêm: {', '.join(st['missingNotSold'])}",
        }
        for r, st in rows[:5]
    ]


def suggest_for_cart(ctx: RecipeCtx, product_ids: list[int]) -> dict:
    ids = set(product_ids)
    if not ids:
        return {"dishCount": 0, "suggestions": []}
    scored = [(r, stats(ctx, r, ids)) for r in visible(ctx)]
    scored = [x for x in scored if x[1]["cartRatio"] > 0]
    scored.sort(key=lambda x: (-x[1]["score"], len(x[1]["missing"])))
    return {
        "dishCount": len([x for x in scored if len(x[1]["missing"]) <= 2]),
        "suggestions": [
            {
                "recipe": summary(ctx, r),
                "score": round(st["score"], 2),
                "missing": st["missing"],
                "reason": ("Chỉ thiếu " + ", ".join(m["name"].lower() for m in st["missing"]))
                if st["missing"]
                else "Giỏ đã đủ nguyên liệu",
            }
            for r, st in scored[:4]
        ],
    }


# ------------------------------------------------------------------ "Hôm nay ăn gì" — bộ phân tích quy tắc
PHONE_RE = re.compile(r"(\+?84|0)[\s.]?\d{2,3}[\s.]?\d{3}[\s.]?\d{3,4}")
EMAIL_RE = re.compile(r"[\w.+-]+@[\w-]+\.[\w.]+")


def scrub_pii(q: str) -> str:
    """Lọc SĐT/email trước khi xử lý hay gửi cho mô hình (TC-AI-05)."""
    return EMAIL_RE.sub("[đã ẩn]", PHONE_RE.sub("[đã ẩn]", q))[:300]


def _strip(s: str) -> str:
    from app.services.common import norm

    return norm(s)


def parse_question(q: str) -> dict:
    t = q.lower()
    m = re.search(r"(\d+)\s*(người|ng|suất)", t)
    servings = int(m.group(1)) if m else None
    budget = None
    m = re.search(r"(\d+[.,]?\d*)\s*(k|nghìn|ngàn|trăm|tr|triệu)", t)
    if m:
        n = float(m.group(1).replace(",", "."))
        budget = int(n * 1_000_000 if re.search("tr|triệu", m.group(2)) else n * 100_000 if m.group(2) == "trăm" else n * 1000)
    dish_types = [_strip(d) for d in ("canh", "xào", "kho", "luộc", "gỏi", "lẩu") if d in t]
    exclude = ["cay"] if re.search("không cay|kiêng cay|trẻ con|trẻ em|em bé", t) else []
    m = re.search(r"(\d+)\s*phút", t)
    max_minutes = 20 if re.search("nhanh|vội|gấp|dưới 20 phút|20 phút", t) else (int(m.group(1)) if m else None)
    return {
        "servings": servings,
        "budget_vnd": budget,
        "exclude": exclude,
        "dish_types": dish_types,
        "max_minutes": max_minutes,
        "veg": bool(re.search("chay|không thịt|ăn kiêng thịt", t)),
        "kids": bool(re.search("trẻ con|trẻ em|bé|con nhỏ", t)),
        "cold": bool(re.search("lạnh|mưa|rét", t)),
        "hot": bool(re.search("nóng|oi|hè", t)),
    }


def menus_for(ctx: RecipeCtx, c: dict) -> tuple[int, list[dict]]:
    servings = c.get("servings") or 2
    pool = [r for r in visible(ctx) if stats(ctx, r)["fullBuy"] or not c["veg"]]
    if c["veg"]:
        pool = [r for r in pool if r.is_vegetarian]
    if c["max_minutes"]:
        pool = [r for r in pool if r.cook_minutes <= c["max_minutes"]]
    if "cay" in c["exclude"]:
        pool = [r for r in pool if not any("ớt" in i.display_name.lower() and not i.is_optional for i in ctx.ings.get(r.id, []))]
    if c["dish_types"]:
        want = [r for r in pool if any(r.dish_type.startswith(d[:3]) for d in c["dish_types"])]
        if want:
            pool = want + [r for r in pool if r not in want]

    def weight(r: Recipe) -> float:
        tags = r.tags or []
        return (
            stats(ctx, r)["score"]
            + (0.3 if c["kids"] and "trẻ em" in tags else 0)
            + (0.2 if c["cold"] and r.dish_type in ("canh", "lau") else 0)
            + (0.2 if c["hot"] and r.dish_type == "goi" else 0)
        )

    pool.sort(key=lambda r: -weight(r))
    canh = [r for r in pool if r.dish_type in ("canh", "lau")]
    man = [r for r in pool if r.dish_type not in ("canh", "lau")]
    menus = []
    for k in range(3):
        pick = [
            x
            for x in (
                man[k * 2] if len(man) > k * 2 else None,
                man[k * 2 + 1] if len(man) > k * 2 + 1 else None,
                canh[k] if len(canh) > k else None,
            )
            if x
        ]
        if not pick:
            continue
        cost = sum(detail(ctx, r, servings)["estimatedCost"] for r in pick)
        chosen = pick
        if c.get("budget_vnd") and cost > c["budget_vnd"]:
            chosen = pick[:2]
            cost = sum(detail(ctx, r, servings)["estimatedCost"] for r in chosen)
        menus.append(
            {
                "title": f"Thực đơn {k + 1} · {servings} người",
                "estimatedCost": cost,
                "recipes": [
                    {"recipe": summary(ctx, r), "score": round(stats(ctx, r)["score"], 2), "missing": [], "reason": r.description}
                    for r in chosen
                ],
            }
        )
    return servings, menus

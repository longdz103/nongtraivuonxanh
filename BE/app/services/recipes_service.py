"""
Service · Công thức nấu ăn & "Hôm nay ăn gì" — gợi ý theo quy tắc (mục 25.5), AI hỏi tự do có fallback quy tắc.
Công thức có sold_ratio < 0,7 tự ẩn khỏi gợi ý (FR-22).
"""

import time
from typing import Any

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core import ratelimit
from app.core.errors import ApiError
from app.models import AiLog, Recipe
from app.services import recipe_logic as rl
from app.services.common import get_setting, ip_hash, norm, not_found, now, qbool, qint


def list_recipes(db: Session, query: dict[str, str]) -> Any:
    """GET /recipes — Danh sách công thức: lọc bữa, thời gian, độ khó"""
    ctx = rl.RecipeCtx(db)
    lst = rl.visible(ctx)
    q = query
    if q.get("q"):
        t = norm(q["q"])
        lst = [r for r in lst if t in norm(f"{r.name} {r.description or ''}")]
    if q.get("dishType"):
        lst = [r for r in lst if r.dish_type == q["dishType"]]
    if qbool(q, "vegetarian"):
        lst = [r for r in lst if r.is_vegetarian]
    if qbool(q, "quick"):
        lst = [r for r in lst if r.cook_minutes <= 20]
    if qbool(q, "fullBuyOnly"):
        lst = [r for r in lst if rl.stats(ctx, r)["fullBuy"]]
    if qint(q, "productId"):
        pid = qint(q, "productId")
        lst = [r for r in lst if any(i.product_id == pid for i in ctx.ings.get(r.id, []))]
    if q.get("tag"):
        lst = [r for r in lst if q["tag"] in (r.tags or [])]
    lst.sort(key=lambda r: -rl.stats(ctx, r)["score"])
    return [rl.summary(ctx, r) for r in lst]


def suggest_recipes(db: Session, query: dict[str, str]) -> Any:
    """GET /recipes/suggest — Hôm nay ăn gì: chấm điểm theo nguyên liệu còn hàng (rule-based)"""
    return rl.suggest_for_product(rl.RecipeCtx(db), qint(query, "productId", 0) or 0)


def suggest_for_cart(db: Session, payload: Any) -> Any:
    """POST /recipes/suggest-for-cart — Món nấu được từ giỏ hiện tại + món còn thiếu"""
    ids = [int(i.get("productId")) for i in (payload or {}).get("items", []) if i.get("productId")]
    return rl.suggest_for_cart(rl.RecipeCtx(db), ids)


def get_recipe(db: Session, slug: str, query: dict[str, str]) -> Any:
    """GET /recipes/{slug} — Chi tiết công thức + nguyên liệu khớp sản phẩm"""
    r = db.scalar(select(Recipe).where(Recipe.slug == slug, Recipe.status == "PUBLISHED"))
    if not r:
        raise not_found("Không tìm thấy công thức")
    servings = min(10, max(1, qint(query, "servings", r.default_servings) or r.default_servings))
    return rl.detail(rl.RecipeCtx(db, [r]), r, servings)


def track_recipe_add(db: Session, payload: Any) -> Any:
    """POST /recipes/track-add — Ghi nhận thêm nguyên liệu từ công thức vào giỏ"""
    rid = int((payload or {}).get("recipeId") or 0)
    db.add(
        AiLog(
            question=f"recipe_add_all:{rid}",
            answer_source="RULE_FALLBACK",
            latency_ms=0,
            ip_hash="-",
            meta={"entryPoint": "recipe_add_all", "recipeIdsShown": [rid], "addedToCart": True},
            created_at=now(),
        )
    )
    db.commit()
    return {"ok": True}


def ai_suggest(db: Session, payload: Any, ip: str | None = None) -> Any:
    """POST /ai/suggest — Hỏi tự do (AI có thể tắt, giới hạn tần suất, luôn có fallback rule-based)"""
    if not get_setting(db, "aiFreeAskEnabled", True):
        raise ApiError(503, "AI_DISABLED", "Tính năng hỏi tự do đang tạm tắt. Bạn vẫn xem được gợi ý theo nguyên liệu.")
    q = str((payload or {}).get("question") or "").strip()
    if len(q) < 3:
        raise ApiError(422, "VALIDATION", "Hãy mô tả bữa ăn bạn muốn nấu", {"question": "Ít nhất 3 ký tự"})
    ratelimit.hit(f"ai:{ip or 'anon'}", limit=10, window_s=3600)  # 10 câu/giờ (TC-AI-04) — vượt thì 429
    t0 = time.perf_counter()
    clean = rl.scrub_pii(q)
    c = rl.parse_question(clean)
    ctx = rl.RecipeCtx(db)
    servings, menus = rl.menus_for(ctx, c)
    db.add(
        AiLog(
            question=clean[:500],
            answer_source="RULE_FALLBACK",
            latency_ms=round((time.perf_counter() - t0) * 1000),
            ip_hash=ip_hash(ip),
            meta={"entryPoint": "ask", "recipeIdsShown": [x["recipe"]["id"] for m in menus for x in m["recipes"]], "addedToCart": False},
            created_at=now(),
        )
    )
    db.commit()
    return {
        "criteria": {
            "servings": servings,
            "budget_vnd": c["budget_vnd"],
            "exclude": c["exclude"],
            "dish_types": c["dish_types"],
            "max_minutes": c["max_minutes"],
        },
        "menus": menus,
        "usedLlm": False,
        "fallback": True,
        "notice": "Thông tin cá nhân trong câu hỏi đã được ẩn trước khi xử lý." if clean != q else "Gợi ý theo bộ quy tắc của cửa hàng.",
    }

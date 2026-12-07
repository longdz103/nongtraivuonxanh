"""
Service · Nội dung, liên hệ, analytics

Trang chính sách lấy từ content_pages (Markdown). Liên hệ có mã theo dõi LH-/KN-YYYYMMDD-NNNN.
"""

from typing import Any

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.errors import ApiError
from app.models import AnalyticsEvent, ContactMessage, ContentPage, Faq
from app.models.catalog import Product
from app.models.content import Article
from app.models.marketing import Recipe
from app.services.common import get_setting, iso, now, today
from app.services.present import CatalogCtx, to_product


def get_page(db: Session, slug: str, query: dict[str, str]) -> Any:
    """GET /content/pages/{slug} — Trang chính sách / giới thiệu (Markdown)"""
    pg = db.get(ContentPage, slug)
    if pg is None:
        raise ApiError(404, "NOT_FOUND", "Không tìm thấy trang")
    return {"slug": pg.slug, "title": pg.title, "markdown": pg.body_md, "status": "PUBLISHED", "updatedAt": iso(pg.updated_at)}


def get_faq(db: Session, query: dict[str, str]) -> Any:
    """GET /content/faq — Câu hỏi thường gặp"""
    return [{"id": f.id, "question": f.question, "answer": f.answer_md} for f in db.scalars(select(Faq).order_by(Faq.sort_order, Faq.id))]


def store_info(db: Session, query: dict[str, str]) -> Any:
    """GET /content/store — Thông tin cửa hàng: tên, hotline, địa chỉ, giờ mở cửa"""
    keys = ("storeName", "brand", "hotline", "zaloUrl", "messengerUrl", "email", "address", "supportHours", "map")
    return {k: get_setting(db, k) for k in keys}


def send_contact(db: Session, payload: Any) -> Any:
    """POST /contact-messages — Gửi lời nhắn liên hệ / khiếu nại"""
    b = payload or {}
    errs: dict[str, str] = {}
    if len(str(b.get("name") or "").strip()) < 2:
        errs["name"] = "Nhập họ tên"
    if len(str(b.get("message") or "").strip()) < 10:
        errs["message"] = "Nội dung ít nhất 10 ký tự"
    if errs:
        raise ApiError(422, "VALIDATION", "Thông tin chưa hợp lệ", errs)
    contact = str(b.get("contact") or "").strip()
    kind = "COMPLAINT" if b.get("kind") == "COMPLAINT" else "QUESTION"
    m = ContactMessage(
        full_name=str(b["name"]).strip()[:120],
        phone=None if "@" in contact else contact[:15] or None,
        email=contact[:190] if "@" in contact else None,
        topic=kind,
        order_code=(b.get("orderCode") or None),
        message=str(b["message"])[:1000],
        status="NEW",
        created_at=now(),
    )
    db.add(m)
    db.flush()
    m.tracking_code = f"{'KN' if kind == 'COMPLAINT' else 'LH'}-{today().strftime('%Y%m%d')}-{m.id:04d}"
    db.commit()
    return {"trackingCode": m.tracking_code}


def track_event(db: Session, payload: Any, user: Any = None) -> Any:
    """POST /analytics/events — Sự kiện analytics (chỉ khi khách đồng ý cookie)"""
    b = payload or {}
    name = str(b.get("eventName") or "")[:40]
    if name:
        db.add(
            AnalyticsEvent(
                name=name,
                session_id=str(b.get("sessionId") or "-")[:40],
                user_id=getattr(user, "id", None),
                props={"productId": b.get("productId"), "value": b.get("value")},
                created_at=now(),
            )
        )
        db.commit()
    return None


def _int(v: str | None, default: int, lo: int, hi: int) -> int:
    try:
        return max(lo, min(hi, int(v))) if v is not None else default
    except ValueError:
        return default


def _summary(a: Article) -> dict[str, Any]:
    return {
        "slug": a.slug,
        "title": a.title,
        "category": a.category,
        "excerpt": a.excerpt,
        "coverUrl": a.cover_url,
        "publishedAt": iso(a.published_at),
    }


def list_articles(db: Session, query: dict[str, str]) -> Any:
    """GET /content/articles — chỉ PUBLISHED, mới nhất trước"""
    page, size = _int(query.get("page"), 1, 1, 10_000), _int(query.get("pageSize"), 12, 1, 50)
    cond = [Article.status == "PUBLISHED"]
    if query.get("category"):
        cond.append(Article.category == query["category"])
    total = db.scalar(select(func.count()).select_from(Article).where(*cond)) or 0
    rows = db.scalars(select(Article).where(*cond).order_by(Article.published_at.desc()).offset((page - 1) * size).limit(size)).all()
    return {"items": [_summary(a) for a in rows], "total": total, "page": page, "pageSize": size}


def get_article(db: Session, slug: str, query: dict[str, str]) -> Any:
    """GET /content/articles/{slug} — kèm sản phẩm (đủ trường như catalog) và công thức liên quan"""
    a = db.scalar(select(Article).where(Article.slug == slug, Article.status == "PUBLISHED"))
    if a is None:
        raise ApiError(404, "NOT_FOUND", "Không tìm thấy bài viết")
    pids, rids = a.product_ids or [], a.recipe_ids or []
    products = db.scalars(select(Product).where(Product.id.in_(pids), Product.status == "ACTIVE")).all() if pids else []
    recipes = db.scalars(select(Recipe).where(Recipe.id.in_(rids), Recipe.status == "PUBLISHED")).all() if rids else []
    return _summary(a) | {
        "bodyMd": a.body_md,
        "products": [to_product(p, ctx) for p in products] if (ctx := CatalogCtx(db, list(products))) else [],
        "recipes": [{"id": r.id, "slug": r.slug, "name": r.name, "imageUrl": r.image_url} for r in recipes],
    }

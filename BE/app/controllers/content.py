"""Controller · Nội dung, liên hệ, analytics. Sinh từ app/contract.py — sửa phần thân hàm, giữ nguyên chữ ký route."""

from typing import Any

from fastapi import APIRouter, Body, Depends, Request
from sqlalchemy.orm import Session

from app.core.security import CurrentUser, get_optional_user, require_customer, require_roles  # noqa: F401
from app.db.session import get_db
from app.services import content_service

router = APIRouter(tags=["Nội dung, liên hệ, analytics"])


@router.get("/content/pages/{slug}", summary="Trang chính sách / giới thiệu (Markdown)", description="Quyền: công khai")
def get_page(slug: str, request: Request, db: Session = Depends(get_db)):
    return content_service.get_page(db, slug, dict(request.query_params))


@router.get("/content/faq", summary="Câu hỏi thường gặp", description="Quyền: công khai")
def get_faq(request: Request, db: Session = Depends(get_db)):
    return content_service.get_faq(db, dict(request.query_params))


@router.get("/content/articles", summary="Bài viết đã xuất bản (lọc ?category=, phân trang)", description="Quyền: công khai")
def list_articles(request: Request, db: Session = Depends(get_db)):
    return content_service.list_articles(db, dict(request.query_params))


@router.get("/content/articles/{slug}", summary="Chi tiết bài viết + sản phẩm, công thức liên quan", description="Quyền: công khai")
def get_article(slug: str, request: Request, db: Session = Depends(get_db)):
    return content_service.get_article(db, slug, dict(request.query_params))


@router.get("/content/store", summary="Thông tin cửa hàng: tên, hotline, địa chỉ, giờ mở cửa", description="Quyền: công khai")
def store_info(request: Request, db: Session = Depends(get_db)):
    return content_service.store_info(db, dict(request.query_params))


@router.post("/contact-messages", summary="Gửi lời nhắn liên hệ / khiếu nại", description="Quyền: công khai")
def send_contact(payload: dict[str, Any] = Body(default_factory=dict), db: Session = Depends(get_db)):
    return content_service.send_contact(db, payload)


@router.post(
    "/analytics/events", summary="Sự kiện analytics (chỉ khi khách đồng ý cookie)", description="Quyền: khách vãng lai hoặc đã đăng nhập"
)
def track_event(
    payload: dict[str, Any] = Body(default_factory=dict),
    user: CurrentUser | None = Depends(get_optional_user),
    db: Session = Depends(get_db),
):
    return content_service.track_event(db, payload, user)

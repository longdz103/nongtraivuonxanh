"""Controller · Công thức & gợi ý món. Sinh từ app/contract.py — sửa phần thân hàm, giữ nguyên chữ ký route."""

from typing import Any

from fastapi import APIRouter, Body, Depends, Request
from sqlalchemy.orm import Session

from app.core.security import CurrentUser, get_optional_user, require_customer, require_roles  # noqa: F401
from app.db.session import get_db
from app.services import recipes_service

router = APIRouter(tags=["Công thức & gợi ý món"])


@router.get("/recipes", summary="Danh sách công thức: lọc bữa, thời gian, độ khó", description="Quyền: công khai")
def list_recipes(request: Request, db: Session = Depends(get_db)):
    return recipes_service.list_recipes(db, dict(request.query_params))


@router.get("/recipes/suggest", summary="Hôm nay ăn gì: chấm điểm theo nguyên liệu còn hàng (rule-based)", description="Quyền: công khai")
def suggest_recipes(request: Request, db: Session = Depends(get_db)):
    return recipes_service.suggest_recipes(db, dict(request.query_params))


@router.post("/recipes/suggest-for-cart", summary="Món nấu được từ giỏ hiện tại + món còn thiếu", description="Quyền: công khai")
def suggest_for_cart(payload: dict[str, Any] = Body(default_factory=dict), db: Session = Depends(get_db)):
    return recipes_service.suggest_for_cart(db, payload)


@router.get("/recipes/{slug}", summary="Chi tiết công thức + nguyên liệu khớp sản phẩm", description="Quyền: công khai")
def get_recipe(slug: str, request: Request, db: Session = Depends(get_db)):
    return recipes_service.get_recipe(db, slug, dict(request.query_params))


@router.post("/recipes/track-add", summary="Ghi nhận thêm nguyên liệu từ công thức vào giỏ", description="Quyền: công khai")
def track_recipe_add(payload: dict[str, Any] = Body(default_factory=dict), db: Session = Depends(get_db)):
    return recipes_service.track_recipe_add(db, payload)


@router.post(
    "/ai/suggest", summary="Hỏi tự do (AI có thể tắt, giới hạn tần suất, luôn có fallback rule-based)", description="Quyền: công khai"
)
def ai_suggest(payload: dict[str, Any] = Body(default_factory=dict), db: Session = Depends(get_db)):
    return recipes_service.ai_suggest(db, payload)

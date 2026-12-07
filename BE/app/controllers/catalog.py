"""Controller · Danh mục & sản phẩm (cửa hàng). Sinh từ app/contract.py — sửa phần thân hàm, giữ nguyên chữ ký route."""

from fastapi import APIRouter, Depends, Request
from sqlalchemy.orm import Session

from app.core.security import CurrentUser, get_optional_user, require_customer, require_roles  # noqa: F401
from app.db.session import get_db
from app.services import catalog_service

router = APIRouter(tags=["Danh mục & sản phẩm (cửa hàng)"])


@router.get("/categories", summary="Cây danh mục (quầy → nhóm) cho menu", description="Quyền: công khai")
def list_categories(request: Request, db: Session = Depends(get_db)):
    return catalog_service.list_categories(db, dict(request.query_params))


@router.get("/products", summary="Danh sách sản phẩm: lọc quầy, giá, còn hàng, sắp xếp, phân trang", description="Quyền: công khai")
def list_products(request: Request, db: Session = Depends(get_db)):
    return catalog_service.list_products(db, dict(request.query_params))


@router.get("/products/{slug}", summary="Chi tiết sản phẩm theo slug", description="Quyền: công khai")
def get_product(slug: str, request: Request, db: Session = Depends(get_db)):
    return catalog_service.get_product(db, slug, dict(request.query_params))


@router.get("/products/{slug}/related", summary="Sản phẩm liên quan / hay mua cùng", description="Quyền: công khai")
def related_products(slug: str, request: Request, db: Session = Depends(get_db)):
    return catalog_service.related_products(db, slug, dict(request.query_params))


@router.get("/products/{slug}/reviews", summary="Đánh giá đã duyệt của sản phẩm", description="Quyền: công khai")
def product_reviews(slug: str, request: Request, db: Session = Depends(get_db)):
    return catalog_service.product_reviews(db, slug, dict(request.query_params))


@router.get("/search/suggest", summary="Gợi ý tìm kiếm (sản phẩm + công thức), bỏ dấu", description="Quyền: công khai")
def search_suggest(request: Request, db: Session = Depends(get_db)):
    return catalog_service.search_suggest(db, dict(request.query_params))


@router.get("/storefront/today", summary="Dữ liệu trang chủ: hàng về sáng nay, phiên chợ, gợi ý", description="Quyền: công khai")
def storefront_today(request: Request, db: Session = Depends(get_db)):
    return catalog_service.storefront_today(db, dict(request.query_params))


@router.get("/flash-sales/current", summary="Các phiên flash sale hôm nay (3 phiên chợ)", description="Quyền: công khai")
def current_flash_sales(request: Request, db: Session = Depends(get_db)):
    return catalog_service.current_flash_sales(db, dict(request.query_params))

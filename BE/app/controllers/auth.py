"""Controller · Xác thực (đăng ký, đăng nhập, Google, refresh, đăng xuất, đổi mật khẩu). Công khai trừ đổi mật khẩu."""

from fastapi import APIRouter, Depends, Request, Response
from sqlalchemy.orm import Session

from app.core import ratelimit
from app.core.security import CurrentUser, require_user
from app.db.session import get_db
from app.schemas.auth import AuthOut, ChangePasswordIn, GoogleIn, LoginIn, RefreshIn, RegisterIn, TokenPair
from app.services import auth_service

router = APIRouter(prefix="/auth", tags=["Xác thực"])


def _ip(request: Request) -> str:
    return request.client.host if request.client else "unknown"


def _ua(request: Request) -> str | None:
    return request.headers.get("user-agent")


@router.post("/register", status_code=201, response_model=AuthOut, summary="Đăng ký tài khoản khách (tên TK + SĐT + mật khẩu)")
def register(data: RegisterIn, request: Request, db: Session = Depends(get_db)):
    ratelimit.hit(f"register:{_ip(request)}")
    return auth_service.register(db, data, _ua(request))


@router.post("/login", response_model=AuthOut, summary="Đăng nhập bằng tên tài khoản hoặc SĐT + mật khẩu")
def login(data: LoginIn, request: Request, db: Session = Depends(get_db)):
    ratelimit.hit(f"login:{_ip(request)}")
    return auth_service.login(db, data, _ua(request))


@router.post("/google", response_model=AuthOut, summary="Đăng nhập Google (ID token từ Google Identity Services)")
def google_login(data: GoogleIn, request: Request, db: Session = Depends(get_db)):
    ratelimit.hit(f"google:{_ip(request)}")
    return auth_service.google_login(db, data, _ua(request))


@router.post("/refresh", response_model=TokenPair, summary="Đổi refresh token lấy cặp token mới (xoay vòng)")
def refresh(data: RefreshIn, request: Request, db: Session = Depends(get_db)):
    return auth_service.refresh(db, data.refresh_token, _ua(request))


@router.post("/logout", status_code=204, summary="Đăng xuất: thu hồi refresh token")
def logout(data: RefreshIn, db: Session = Depends(get_db)):
    auth_service.logout(db, data.refresh_token)
    return Response(status_code=204)


@router.post("/change-password", status_code=204, summary="Đổi mật khẩu (thu hồi các phiên khác)")
def change_password(data: ChangePasswordIn, user: CurrentUser = Depends(require_user), db: Session = Depends(get_db)):
    auth_service.change_password(db, user.id, data)
    return Response(status_code=204)

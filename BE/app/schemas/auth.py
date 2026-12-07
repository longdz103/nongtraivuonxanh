"""Schema xác thực. Kiểm tra định dạng (tên TK, SĐT, mật khẩu) nằm ở auth_service để trả thông báo tiếng Việt thống nhất."""

from app.schemas.common import CamelModel


class RegisterIn(CamelModel):
    full_name: str
    username: str
    phone: str
    password: str
    email: str | None = None


class LoginIn(CamelModel):
    identifier: str
    password: str


class GoogleIn(CamelModel):
    id_token: str


class RefreshIn(CamelModel):
    refresh_token: str


class ChangePasswordIn(CamelModel):
    current_password: str
    new_password: str
    refresh_token: str | None = None  # phiên hiện tại — giữ lại, các phiên khác bị thu hồi


class AuthUser(CamelModel):
    id: int
    username: str | None
    full_name: str
    phone: str | None
    email: str | None
    role: str
    status: str


class TokenPair(CamelModel):
    access_token: str
    refresh_token: str
    expires_in: int


class AuthOut(CamelModel):
    tokens: TokenPair
    user: AuthUser

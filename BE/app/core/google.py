"""Xác minh ID token của "Sign in with Google" (Google Identity Services) — kiểm aud, iss, exp, email_verified."""

from google.auth.transport import requests as google_requests
from google.oauth2 import id_token

from app.core.config import settings
from app.core.errors import ApiError


def verify_id_token(token: str) -> dict:
    if not settings.google_client_id:
        raise ApiError(503, "GOOGLE_DISABLED", "Đăng nhập Google chưa được bật trên máy chủ")
    try:
        claims = id_token.verify_oauth2_token(token, google_requests.Request(), settings.google_client_id)
    except ValueError as exc:
        raise ApiError(401, "INVALID_GOOGLE_TOKEN", "Token Google không hợp lệ hoặc đã hết hạn") from exc
    if not claims.get("email_verified"):
        raise ApiError(401, "INVALID_GOOGLE_TOKEN", "Email Google chưa được xác minh")
    return {"sub": claims["sub"], "email": claims.get("email"), "name": claims.get("name"), "picture": claims.get("picture")}

"""Cấu hình đọc từ biến môi trường / file .env (pydantic-settings). Danh sách biến: BE/.env.example."""

import hashlib
import tempfile
from functools import lru_cache
from pathlib import Path
from typing import Literal

from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict

DEV_JWT_SECRET = "dev-only-change-me-0123456789abcdef"


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8", extra="ignore")

    app_env: Literal["local", "demo", "staging", "production"] = "local"
    app_name: str = "Vườn Xanh API"
    api_prefix: str = "/api/v1"
    log_level: str = "INFO"

    # MySQL 8 — Aiven free tier khi deploy; docker-compose khi chạy máy
    database_url: str = "mysql+pymysql://chosom:chosom@127.0.0.1:3306/chosom?charset=utf8mb4"
    # Nội dung CA của MySQL (Aiven bắt buộc SSL). Có giá trị → ghi ra file tạm và thêm ssl_ca vào database_url
    db_ssl_ca_pem: str = ""

    # CORS — origin của FE (Vercel) và Vite dev
    cors_origins: list[str] = Field(default_factory=lambda: ["http://localhost:5173", "http://127.0.0.1:5173"])

    # Xác thực tự quản: JWT HS256 do BE ký; refresh token lưu băm trong MySQL
    jwt_secret: str = DEV_JWT_SECRET
    access_token_minutes: int = 30
    refresh_token_days: int = 30
    google_client_id: str = ""  # OAuth Client ID (Google Identity Services); trống → tắt đăng nhập Google

    # Tài khoản mẫu (admin, banhang, kho, khach — mật khẩu Demo@1234) khi seed. Trống → bật ở mọi môi trường trừ production
    demo_accounts: bool | None = None

    # Bản demo: chấp nhận token "demo:<email>" giống FE mock (tắt ở production)
    allow_demo_tokens: bool = True

    # MockPay
    mockpay_webhook_secret: str = "change-me-mockpay-secret"
    mockpay_tolerance_seconds: int = 300  # timestamp ±5 phút
    payment_hold_minutes: int = 15

    # Bảo mật dữ liệu cá nhân
    phone_hash_pepper: str = "change-me-pepper"

    # Nghiệp vụ
    store_timezone: str = "Asia/Ho_Chi_Minh"
    order_cutoff_hour: int = 15
    return_window_hours: int = 24
    large_expense_threshold: int = 5_000_000  # phiếu chi ≥ ngưỡng cần duyệt

    # AI hỏi tự do (tùy chọn)
    ai_enabled: bool = False
    ai_api_key: str = ""
    ai_daily_limit_per_ip: int = 10

    @property
    def is_production(self) -> bool:
        return self.app_env == "production"

    @property
    def demo_accounts_enabled(self) -> bool:
        return (not self.is_production) if self.demo_accounts is None else self.demo_accounts

    def model_post_init(self, __context: object) -> None:
        if self.db_ssl_ca_pem and "ssl_ca=" not in self.database_url:
            pem = self.db_ssl_ca_pem.replace("\\n", "\n").strip() + "\n"  # chấp nhận cả "\n" dạng chữ
            ca = Path(tempfile.gettempdir()) / f"db-ca-{hashlib.sha256(pem.encode()).hexdigest()[:12]}.pem"
            ca.write_text(pem, encoding="utf-8")
            sep = "&" if "?" in self.database_url else "?"
            self.database_url = f"{self.database_url}{sep}ssl_ca={ca.as_posix()}"
        if not self.jwt_secret and not self.is_production:
            self.jwt_secret = DEV_JWT_SECRET  # .env để trống JWT_SECRET khi chạy máy
        if self.is_production and (self.jwt_secret == DEV_JWT_SECRET or len(self.jwt_secret) < 32):
            raise ValueError("JWT_SECRET phải được đặt (≥ 32 ký tự) ở production")


@lru_cache
def get_settings() -> Settings:
    return Settings()


settings = get_settings()

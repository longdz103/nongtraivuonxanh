"""
Định dạng lỗi thống nhất với FE (src/services/http.ts → ApiError):
    { "code": "OUT_OF_STOCK", "message": "…", "fieldErrors": {"phone": "…"}, "traceId": "a1b2c3d4" }
"""

import logging
import uuid
from typing import Any

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException as StarletteHTTPException

log = logging.getLogger("chosom")


class ApiError(Exception):
    def __init__(self, status: int, code: str, message: str, field_errors: dict[str, str] | None = None, **extra: Any):
        super().__init__(message)
        self.status = status
        self.code = code
        self.message = message
        self.field_errors = field_errors
        self.extra = extra


def not_implemented(operation: str) -> ApiError:
    """Endpoint đã có hợp đồng nhưng chưa code. Dùng: `raise not_implemented("catalog.list_products")`."""
    return ApiError(501, "NOT_IMPLEMENTED", f"Chức năng '{operation}' chưa được back-end hiện thực.", operation=operation)


def _trace_id(request: Request) -> str:
    return getattr(request.state, "trace_id", None) or uuid.uuid4().hex[:8]


def _body(request: Request, code: str, message: str, field_errors: dict[str, str] | None = None, **extra: Any) -> dict[str, Any]:
    body: dict[str, Any] = {"code": code, "message": message, "traceId": _trace_id(request)}
    if field_errors:
        body["fieldErrors"] = field_errors
    body.update(extra)
    return body


def install_error_handlers(app: FastAPI) -> None:
    @app.exception_handler(ApiError)
    async def _api_error(request: Request, exc: ApiError):
        return JSONResponse(status_code=exc.status, content=_body(request, exc.code, exc.message, exc.field_errors, **exc.extra))

    @app.exception_handler(RequestValidationError)
    async def _validation(request: Request, exc: RequestValidationError):
        fields: dict[str, str] = {}
        for err in exc.errors():
            loc = [str(p) for p in err.get("loc", []) if p not in ("body", "query", "path")]
            fields[".".join(loc) or "_"] = err.get("msg", "Không hợp lệ")
        return JSONResponse(status_code=422, content=_body(request, "VALIDATION_ERROR", "Dữ liệu chưa hợp lệ", fields))

    @app.exception_handler(StarletteHTTPException)
    async def _http(request: Request, exc: StarletteHTTPException):
        code = {401: "UNAUTHORIZED", 403: "FORBIDDEN", 404: "NOT_FOUND", 405: "METHOD_NOT_ALLOWED", 429: "RATE_LIMITED"}.get(
            exc.status_code, "HTTP_ERROR"
        )
        return JSONResponse(status_code=exc.status_code, content=_body(request, code, str(exc.detail)))

    @app.exception_handler(Exception)
    async def _unhandled(request: Request, exc: Exception):
        tid = _trace_id(request)
        log.exception("Unhandled error trace=%s", tid)
        return JSONResponse(
            status_code=500, content={"code": "INTERNAL_ERROR", "message": "Lỗi hệ thống, vui lòng thử lại.", "traceId": tid}
        )

"""
Điểm vào FastAPI.
    uvicorn app.main:app --reload            (http://127.0.0.1:8000/docs)
"""

import uuid

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware

from app.controllers import api_router
from app.core.config import settings
from app.core.errors import install_error_handlers
from app.core.logging import setup_logging

setup_logging()

app = FastAPI(
    title=settings.app_name,
    version="0.12.0",
    description="Back-end Vườn Xanh (demo học tập, Nhóm 14 CNPM). Hợp đồng: docs/API_CONTRACT.md. "
    "Endpoint chưa hiện thực trả 501 NOT_IMPLEMENTED.",
    docs_url="/docs",
    openapi_url=f"{settings.api_prefix}/openapi.json",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["Authorization", "Content-Type", "Idempotency-Key", "X-MockPay-Signature", "X-Guest-Token"],
    expose_headers=["X-Trace-Id"],
)


@app.middleware("http")
async def trace_id(request: Request, call_next):
    request.state.trace_id = request.headers.get("X-Trace-Id") or uuid.uuid4().hex[:8]
    response = await call_next(request)
    response.headers["X-Trace-Id"] = request.state.trace_id
    return response


install_error_handlers(app)
app.include_router(api_router, prefix=settings.api_prefix)


@app.get("/", include_in_schema=False)
def root():
    return {"name": settings.app_name, "docs": "/docs", "health": f"{settings.api_prefix}/health/live"}

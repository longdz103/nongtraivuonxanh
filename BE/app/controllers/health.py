"""Controller · Sức khỏe hệ thống — ĐÃ CHẠY THẬT (UptimeRobot/Render health check gọi vào đây)."""

from fastapi import APIRouter
from fastapi.responses import JSONResponse

from app.core.config import settings
from app.db.session import ping

router = APIRouter(tags=["Sức khỏe hệ thống"])


@router.get("/health/live", summary="Liveness — tiến trình còn sống", description="Quyền: công khai")
def live():
    return {"status": "ok", "env": settings.app_env}


@router.get("/health/ready", summary="Readiness — kết nối được MySQL", description="Quyền: công khai")
def ready():
    db_ok = ping()
    return JSONResponse(status_code=200 if db_ok else 503, content={"status": "ok" if db_ok else "degraded", "db": db_ok})

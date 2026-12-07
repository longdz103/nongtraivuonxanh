"""Giới hạn tần suất trong bộ nhớ tiến trình (đủ cho 1 instance Render). Dùng: ratelimit.hit(f"login:{ip}")."""

import time
from collections import defaultdict, deque
from threading import Lock

from app.core.errors import ApiError

_hits: dict[str, deque[float]] = defaultdict(deque)
_lock = Lock()


def hit(key: str, limit: int = 10, window_s: int = 60) -> None:
    now = time.monotonic()
    with _lock:
        q = _hits[key]
        while q and now - q[0] >= window_s:
            q.popleft()
        if len(q) >= limit:
            retry = int(window_s - (now - q[0])) + 1
            raise ApiError(429, "RATE_LIMITED", "Bạn thao tác quá nhanh, vui lòng thử lại sau ít phút.", retryAfterSeconds=retry)
        q.append(now)


def reset() -> None:
    with _lock:
        _hits.clear()

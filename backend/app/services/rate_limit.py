from collections import defaultdict, deque
import time
from fastapi import HTTPException, Request, status

from app.core.config import settings


class RateLimiter:
    """Simple in-memory sliding-window rate limiter for expensive AI endpoints."""

    def __init__(self, max_requests_per_minute: int | None = None):
        self.max_requests = max_requests_per_minute
        self._buckets: dict[str, deque[float]] = defaultdict(deque)

    def check(self, request: Request) -> None:
        limit = self.max_requests or settings.ai_rate_limit_per_minute
        client_ip = request.client.host if request.client else "unknown"
        now = time.monotonic()
        bucket = self._buckets[client_ip]
        while bucket and now - bucket[0] > 60.0:
            bucket.popleft()
        if len(bucket) >= limit:
            raise HTTPException(
                status_code=status.HTTP_429_TOO_MANY_REQUESTS,
                detail="Rate limit exceeded for AI endpoint. Please wait a minute.",
            )
        bucket.append(now)


ai_rate_limiter = RateLimiter()

"""Request limits per client."""
import os
import time
from collections import defaultdict, deque
from typing import Deque, Dict

from fastapi import Request

RATE_LIMIT = 20
RATE_WINDOW_SECONDS = 60.0


class RateLimiter:
    """Sliding-window limiter.

    shortcut: counts live in this process and clients behind one proxy share a budget,
    move to a shared store when running more than one worker.
    """

    def __init__(self, limit: int = RATE_LIMIT, window: float = RATE_WINDOW_SECONDS):
        self.limit = limit
        self.window = window
        self._hits: Dict[str, Deque[float]] = defaultdict(deque)

    def allow(self, key: str) -> bool:
        now = time.monotonic()
        for stale in [k for k, h in self._hits.items() if not h or now - h[-1] > self.window]:
            del self._hits[stale]
        hits = self._hits[key]
        while hits and now - hits[0] > self.window:
            hits.popleft()
        if len(hits) >= self.limit:
            return False
        hits.append(now)
        return True


def client_key(request: Request) -> str:
    # Vercel sets x-real-ip itself. Elsewhere a client could send any value, so it is ignored
    if os.getenv("VERCEL") and request.headers.get("x-real-ip"):
        return request.headers["x-real-ip"]
    return request.client.host if request.client else "unknown"

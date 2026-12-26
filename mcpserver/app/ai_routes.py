"""Server-side AI route: keeps the provider key off the browser and limits use per client."""
import time
from collections import defaultdict, deque
from typing import Deque, Dict, List, Literal

from fastapi import APIRouter, HTTPException, Request
from pydantic import BaseModel, Field

from app.engine.sarvam import sarvam_engine

router = APIRouter(prefix="/api/v1/ai", tags=["AI"])

RATE_LIMIT = 20
RATE_WINDOW_SECONDS = 60.0


class ChatMessage(BaseModel):
    role: Literal["system", "user", "assistant"]
    content: str = Field(min_length=1, max_length=8000)


class ChatRequest(BaseModel):
    messages: List[ChatMessage] = Field(min_length=1, max_length=12)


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


chat_limiter = RateLimiter()


@router.post("/chat")
async def chat(body: ChatRequest, request: Request) -> Dict[str, str]:
    client = request.client.host if request.client else "unknown"
    if not chat_limiter.allow(client):
        raise HTTPException(status_code=429, detail="Too many AI requests. Wait a minute and try again.")
    content = await sarvam_engine.chat([m.model_dump() for m in body.messages])
    if not content:
        raise HTTPException(status_code=503, detail="The AI model is not available right now.")
    return {"content": content, "model": sarvam_engine.model}

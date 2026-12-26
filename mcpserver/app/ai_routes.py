"""Server-side AI route: keeps the provider key off the browser and limits use per client."""
from typing import Dict, List, Literal

from fastapi import APIRouter, HTTPException, Request
from pydantic import BaseModel, Field

from app.engine.sarvam import sarvam_engine
from app.guard import find_injection, mask
from app.limits import RateLimiter, client_key

router = APIRouter(prefix="/api/v1/ai", tags=["AI"])

class ChatMessage(BaseModel):
    role: Literal["system", "user", "assistant"]
    content: str = Field(min_length=1, max_length=8000)


class ChatRequest(BaseModel):
    messages: List[ChatMessage] = Field(min_length=1, max_length=12)


chat_limiter = RateLimiter()


@router.post("/chat")
async def chat(body: ChatRequest, request: Request) -> Dict[str, str]:
    if not chat_limiter.allow(client_key(request)):
        raise HTTPException(status_code=429, detail="Too many AI requests. Wait a minute and try again.")
    reason = next((r for m in body.messages if m.role == "user" and (r := find_injection(m.content))), None)
    if reason:
        raise HTTPException(status_code=400, detail=f"This request was blocked because it {reason}.")
    content = await sarvam_engine.chat([{"role": m.role, "content": mask(m.content)[0]} for m in body.messages])
    if not content:
        raise HTTPException(status_code=503, detail="The AI model is not available right now.")
    return {"content": content, "model": sarvam_engine.model}

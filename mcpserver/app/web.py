"""The website's backend, which runs as a Vercel function. The MCP server on Render is app/main.py.

Start it locally with: python -m uvicorn app.web:app --port 10001
"""
from typing import Any, Dict

from fastapi import FastAPI

from app.ai_routes import router as ai_router
from app.config import settings
from app.engine.sarvam import sarvam_engine
from app.pipeline_routes import router as pipeline_router

app = FastAPI(title="Horizon website API", version=settings.APP_VERSION, docs_url=None, redoc_url=None, openapi_url=None)
app.include_router(ai_router)
app.include_router(pipeline_router)


@app.get("/api/v1/health")
async def health() -> Dict[str, Any]:
    return {"status": "healthy", "service": "horizon-website", "ai": sarvam_engine.status, "setup": settings.setup()}

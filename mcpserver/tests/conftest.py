import pytest
from httpx import AsyncClient, ASGITransport
from app.config import settings
from app.main import app

WEBHOOK_SECRET = "test-webhook-secret"


@pytest.fixture
async def async_client(monkeypatch):
    """Async HTTP test client bound to FastAPI application, sending the webhook secret."""
    monkeypatch.setattr(settings, "INCIDENT_WEBHOOK_SECRET", WEBHOOK_SECRET)
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test", headers={"X-Horizon-Webhook-Secret": WEBHOOK_SECRET}) as client:
        yield client

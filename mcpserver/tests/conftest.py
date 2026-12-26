import os

# Set before the app is imported, so tests never touch a real database, key or network service
os.environ.update(HORIZON_DB=":memory:", AUTH_SECRET="test-auth-secret", AUDIT_SIGNING_KEY="test-signing-key",
                  SARVAM_API_KEY="", FIREBASE_WEB_API_KEY="", EMBEDDINGS_URL="")

import pytest
from httpx import AsyncClient, ASGITransport
from app.auth import User, make_token
from app.config import settings
from app.main import app
from app.web import app as web_app

WEBHOOK_SECRET = "test-webhook-secret"


def auth_header(role: str, name: str = "Asha Rao") -> dict:
    return {"Authorization": f"Bearer {make_token(User(id=name, name=name, role=role))}"}


@pytest.fixture
async def async_client(monkeypatch):
    """Async HTTP test client signed in as an approver, sending the webhook secret."""
    monkeypatch.setattr(settings, "INCIDENT_WEBHOOK_SECRET", WEBHOOK_SECRET)
    transport = ASGITransport(app=app)
    async with AsyncClient(transport=transport, base_url="http://test", headers={"X-Horizon-Webhook-Secret": WEBHOOK_SECRET, **auth_header("approver")}) as client:
        yield client


@pytest.fixture
async def web_client():
    """The website's API, signed in as an approver."""
    async with AsyncClient(transport=ASGITransport(app=web_app), base_url="http://test", headers=auth_header("approver")) as client:
        yield client

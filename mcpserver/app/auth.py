"""Sign-in and roles, checked on the server.

Two kinds of sign-in are accepted: a Firebase token (public site) and an operator token (offline machine).
Create an operator from the mcpserver folder with: python -m app.auth "Asha Rao" approver
"""
import base64
import hashlib
import hmac
import json
import logging
import os
import sys
import time
from getpass import getpass
from typing import Callable, Dict, Optional, Tuple

import httpx
from fastapi import APIRouter, Depends, HTTPException, Request
from pydantic import BaseModel, Field

from app.config import settings
from app.limits import RateLimiter, client_key

logger = logging.getLogger("horizon.auth")
router = APIRouter(prefix="/api/v1/auth", tags=["Sign-in"])

ROLES = {"viewer": 0, "engineer": 1, "approver": 2}
TOKEN_HOURS = 12
FIREBASE_URL = "https://identitytoolkit.googleapis.com/v1/accounts:lookup"


class User(BaseModel):
    id: str
    name: str
    role: str = "viewer"

    def can(self, role: str) -> bool:
        return ROLES[self.role] >= ROLES[role]


SIGNED_OUT = User(id="", name="Not signed in")
# Whoever runs the server on this machine over stdio
LOCAL_USER = User(id="local", name="Local operator", role="approver")

login_limiter = RateLimiter(limit=5)
_firebase_cache: Dict[str, Tuple[float, User]] = {}


def hash_password(password: str, salt: Optional[bytes] = None) -> str:
    salt = salt or os.urandom(16)
    digest = hashlib.scrypt(password.encode(), salt=salt, n=2**14, r=8, p=1)
    return f"{salt.hex()}:{digest.hex()}"


def _b64(data: bytes) -> str:
    return base64.urlsafe_b64encode(data).decode().rstrip("=")


def _sign(body: str) -> str:
    return _b64(hmac.new(settings.AUTH_SECRET.encode(), body.encode(), hashlib.sha256).digest())


def make_token(user: User, hours: float = TOKEN_HOURS) -> str:
    body = _b64(json.dumps({**user.model_dump(), "exp": time.time() + hours * 3600}).encode())
    return f"hz1.{body}.{_sign(body)}"


def _read_token(token: str) -> Optional[User]:
    try:
        _, body, sig = token.split(".")
        if not settings.AUTH_SECRET or not hmac.compare_digest(sig, _sign(body)):
            return None
        data = json.loads(base64.urlsafe_b64decode(body + "=" * (-len(body) % 4)))
        return User(**data) if data["exp"] > time.time() else None
    except (ValueError, KeyError):
        return None


async def _firebase_user(token: str) -> Optional[User]:
    """Google checks the token's signature, expiry and whether the account is still active."""
    if not settings.FIREBASE_WEB_API_KEY:
        return None
    key = hashlib.sha256(token.encode()).hexdigest()
    now = time.monotonic()
    for stale in [k for k, (until, _) in _firebase_cache.items() if until < now]:
        del _firebase_cache[stale]
    if key in _firebase_cache:
        return _firebase_cache[key][1]
    try:
        async with httpx.AsyncClient(timeout=6.0) as client:
            res = await client.post(FIREBASE_URL, params={"key": settings.FIREBASE_WEB_API_KEY}, json={"idToken": token})
    except httpx.HTTPError as exc:
        logger.warning("Sign-in check failed: %s", type(exc).__name__)
        raise HTTPException(status_code=503, detail="Sign-in could not be checked. Try again.") from exc
    accounts = res.json().get("users", []) if res.status_code == 200 else []
    if not accounts or accounts[0].get("disabled"):
        return None
    account = accounts[0]
    email = str(account.get("email", "")).lower()
    approvers = {e.strip().lower() for e in settings.APPROVER_EMAILS.split(",") if e.strip()}
    # An unverified address could belong to someone else
    is_approver = email in approvers and account.get("emailVerified") is True
    default = settings.DEFAULT_ROLE if settings.DEFAULT_ROLE in ROLES else "viewer"
    user = User(id=account["localId"], name=account.get("displayName") or email or "Signed-in user",
                role="approver" if is_approver else default)
    _firebase_cache[key] = (now + 60, user)
    return user


async def current_user(request: Request) -> User:
    """Returns the signed-in person, or a signed-out viewer. A bad token is refused, not downgraded."""
    header = request.headers.get("authorization", "")
    if not header:
        return SIGNED_OUT
    scheme, _, token = header.partition(" ")
    token = token.strip()
    user = None
    if scheme.lower() == "bearer" and token:
        user = _read_token(token) if token.startswith("hz1.") else await _firebase_user(token)
    if not user:
        raise HTTPException(status_code=401, detail="Your sign-in is not valid or has expired. Sign in again.")
    return user


def require(role: str) -> Callable:
    async def check(user: User = Depends(current_user)) -> User:
        if not user.can(role):
            if not user.id:
                raise HTTPException(status_code=401, detail="Sign in first.")
            raise HTTPException(status_code=403, detail=f"This needs the {role} role. You are signed in as {user.role}.")
        return user
    return check


class LoginRequest(BaseModel):
    name: str = Field(min_length=1, max_length=80)
    password: str = Field(min_length=1, max_length=200)


@router.post("/login")
def login(body: LoginRequest, request: Request) -> Dict[str, str]:
    """Offline sign-in for operators listed in OPERATORS."""
    if not login_limiter.allow(client_key(request)):
        raise HTTPException(status_code=429, detail="Too many tries. Wait a minute and try again.")
    operators = json.loads(settings.OPERATORS or "[]") if settings.AUTH_SECRET else []
    entry = next((o for o in operators if o["name"].lower() == body.name.strip().lower()), None)
    # Hash even for unknown names, so the answer takes the same time
    salt, expected = (entry["password"] if entry else f"{'00' * 16}:{'00' * 64}").split(":")
    matches = hmac.compare_digest(hash_password(body.password, bytes.fromhex(salt)).split(":")[1], expected)
    if not entry or not matches or entry["role"] not in ROLES:
        raise HTTPException(status_code=401, detail="The name or password is wrong.")
    user = User(id=f"operator:{entry['name']}", name=entry["name"], role=entry["role"])
    return {"token": make_token(user), "name": user.name, "role": user.role}


@router.get("/me")
async def me(user: User = Depends(current_user)) -> User:
    return user


if __name__ == "__main__":
    if len(sys.argv) != 3 or sys.argv[2] not in ROLES:
        sys.exit('Usage: python -m app.auth "Full Name" engineer|approver')
    entry = {"name": sys.argv[1], "role": sys.argv[2], "password": hash_password(getpass("Password: "))}
    sys.stdout.write("Add this entry to the OPERATORS list in .env:\n" + json.dumps(entry) + "\n")

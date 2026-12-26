"""Vercel function for the website: AI, recovery runs, approvals and audit. The code is shared with mcpserver/."""
import sys
from pathlib import Path

# A function may only contain files below apps/web, so the install step in vercel.json copies mcpserver/app to _server/
HERE = Path(__file__).resolve().parent
SERVER = HERE / "_server"
sys.path.insert(0, str(SERVER if SERVER.exists() else HERE.parents[2] / "mcpserver"))

from app.web import app  # noqa: E402, F401

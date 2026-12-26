"""Vercel function for the website: AI, recovery runs, approvals and audit. The code is shared with mcpserver/."""
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[3] / "mcpserver"))

from app.web import app  # noqa: E402, F401

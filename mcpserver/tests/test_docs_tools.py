"""The website's tool reference is generated from the server, so the two cannot drift apart.

Refresh it from the mcpserver folder with: python -m tests.test_docs_tools
"""
import json
from pathlib import Path

from app.tools.registry import get_tool_definitions

DOCS_FILE = Path(__file__).resolve().parents[2] / "apps/web/src/data/mcp-tools.json"


def test_website_tool_reference_matches_the_server():
    assert json.loads(DOCS_FILE.read_text(encoding="utf-8")) == get_tool_definitions()


if __name__ == "__main__":
    DOCS_FILE.write_text(json.dumps(get_tool_definitions(), indent=2) + "\n", encoding="utf-8")

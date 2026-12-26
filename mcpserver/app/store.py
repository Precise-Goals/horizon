"""SQLite storage for pipeline runs, approvals and the signed audit log."""
import hashlib
import hmac
import json
import logging
import sqlite3
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional

from app.config import settings
from app.guard import mask_deep

logger = logging.getLogger("horizon.store")

GENESIS_HASH = "0" * 64
_SCHEMA = """
CREATE TABLE IF NOT EXISTS audit (seq INTEGER PRIMARY KEY, body TEXT NOT NULL, hash TEXT NOT NULL, sig TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY, value TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS runs (id TEXT PRIMARY KEY, created TEXT NOT NULL, owner TEXT NOT NULL, body TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS approvals (
  run_id TEXT NOT NULL, step_id INTEGER NOT NULL, plan_hash TEXT NOT NULL, person TEXT NOT NULL,
  decision TEXT NOT NULL, at TEXT NOT NULL, PRIMARY KEY (run_id, step_id));
"""


def now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


class Store:
    # shortcut: one connection and one server process, move to a database server before running several workers
    def __init__(self, path: str = ":memory:", signing_key: str = ""):
        self._key = signing_key.encode()
        try:
            if path != ":memory:":
                Path(path).parent.mkdir(parents=True, exist_ok=True)
            self.db = sqlite3.connect(path, check_same_thread=False)
            self.db.executescript(_SCHEMA)
        except (OSError, sqlite3.Error) as exc:
            logger.error("Cannot open the database (%s). Records will be lost on restart.", type(exc).__name__)
            self.db = sqlite3.connect(":memory:", check_same_thread=False)
            self.db.executescript(_SCHEMA)

    def next_number(self, name: str, start: int) -> int:
        """Numbers that stay unique across restarts."""
        with self.db:
            row = self.db.execute("SELECT value FROM meta WHERE key = ?", (f"next:{name}",)).fetchone()
            number = int(row[0]) if row else start
            self.db.execute("REPLACE INTO meta VALUES (?, ?)", (f"next:{name}", str(number + 1)))
        return number

    # Audit log -------------------------------------------------------------
    def _sign(self, text: str) -> str:
        return hmac.new(self._key, text.encode(), hashlib.sha256).hexdigest() if self._key else ""

    @staticmethod
    def _hash(body: str) -> str:
        return hashlib.sha256(body.encode()).hexdigest()

    def _head(self) -> tuple:
        return self.db.execute("SELECT seq, hash FROM audit ORDER BY seq DESC LIMIT 1").fetchone() or (0, GENESIS_HASH)

    def add_audit(self, event: Dict[str, Any]) -> Dict[str, Any]:
        event = mask_deep(event)
        with self.db:
            seq, prev = self._head()
            event = {**event, "prevHash": prev}
            body = json.dumps(event, sort_keys=True, ensure_ascii=False)
            digest = self._hash(body)
            self.db.execute("INSERT INTO audit VALUES (?, ?, ?, ?)", (seq + 1, body, digest, self._sign(digest)))
            self.db.execute("REPLACE INTO meta VALUES ('audit_head', ?)", (f"{seq + 1}:{digest}:{self._sign(f'{seq + 1}:{digest}')}",))
        return {**event, "hash": digest}

    def check_audit(self) -> Dict[str, Any]:
        """Recomputes every hash, link and signature, then compares the end of the log with the signed head.

        shortcut: putting back an older copy of the whole file is not detected, copy the head elsewhere to catch it.
        """
        prev, broken, count = GENESIS_HASH, None, 0
        for seq, body, digest, sig in self.db.execute("SELECT seq, body, hash, sig FROM audit ORDER BY seq"):
            count += 1
            linked = seq == count and json.loads(body).get("prevHash") == prev and digest == self._hash(body)
            if not linked or not hmac.compare_digest(sig, self._sign(digest)):
                broken = count - 1
                break
            prev = digest
        if broken is None and count:
            head = self.db.execute("SELECT value FROM meta WHERE key = 'audit_head'").fetchone()
            if not head or not hmac.compare_digest(head[0], f"{count}:{prev}:{self._sign(f'{count}:{prev}')}"):
                broken = count
        return {"verified": broken is None, "brokenAt": broken, "signed": bool(self._key),
                "totalRecords": self.db.execute("SELECT COUNT(*) FROM audit").fetchone()[0], "headHash": self._head()[1]}

    def audit_records(self, limit: int = 500) -> List[Dict[str, Any]]:
        rows = self.db.execute("SELECT body, hash FROM audit ORDER BY seq DESC LIMIT ?", (limit,)).fetchall()
        return [{**json.loads(body), "hash": digest} for body, digest in reversed(rows)]

    # Runs ------------------------------------------------------------------
    def save_run(self, run: Dict[str, Any]) -> None:
        with self.db:
            self.db.execute("REPLACE INTO runs VALUES (?, ?, ?, ?)",
                            (run["id"], run["createdAt"], run["owner"], json.dumps(run, ensure_ascii=False)))

    def get_run(self, run_id: str) -> Optional[Dict[str, Any]]:
        row = self.db.execute("SELECT body FROM runs WHERE id = ?", (run_id,)).fetchone()
        return json.loads(row[0]) if row else None

    def list_runs(self, owner: Optional[str] = None, limit: int = 100) -> List[Dict[str, Any]]:
        """Newest first. An owner limits the list to that person's runs."""
        rows = self.db.execute("SELECT body FROM runs WHERE ? IS NULL OR owner = ? ORDER BY created DESC LIMIT ?", (owner, owner, limit))
        return [json.loads(r[0]) for r in rows]

    def record_decision(self, run_id: str, step_id: int, plan_hash: str, person: str, decision: str) -> bool:
        """Saves one decision for one step. Returns False if that step was already decided."""
        try:
            with self.db:
                self.db.execute("INSERT INTO approvals VALUES (?, ?, ?, ?, ?, ?)", (run_id, step_id, plan_hash, person, decision, now_iso()))
            return True
        except sqlite3.IntegrityError:
            return False


store = Store(settings.HORIZON_DB, settings.AUDIT_SIGNING_KEY)

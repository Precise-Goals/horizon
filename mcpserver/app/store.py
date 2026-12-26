"""Storage for pipeline runs, approvals and the signed audit log: SQLite by default, Redis when it is set."""
import hashlib
import hmac
import json
import logging
import sqlite3
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

import httpx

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
    CHECKED: Optional[int] = None  # how many of the newest records a check reads, None for all

    # shortcut: one connection and one server process, use RedisStore when several run at once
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

    def _head(self) -> Tuple[int, str]:
        return self.db.execute("SELECT seq, hash FROM audit ORDER BY seq DESC LIMIT 1").fetchone() or (0, GENESIS_HASH)

    def _append(self, seq: int, body: str, digest: str, sig: str, head: str) -> bool:
        """Adds one record. Returns False when another request took this number first."""
        with self.db:
            self.db.execute("INSERT INTO audit VALUES (?, ?, ?, ?)", (seq, body, digest, sig))
            self.db.execute("REPLACE INTO meta VALUES ('audit_head', ?)", (head,))
        return True

    def _rows(self, limit: Optional[int] = None) -> List[Tuple[int, str, str, str]]:
        """The newest records, oldest first."""
        rows = self.db.execute("SELECT seq, body, hash, sig FROM audit ORDER BY seq DESC LIMIT ?", (-1 if limit is None else limit,))
        return rows.fetchall()[::-1]

    def _signed_head(self) -> str:
        row = self.db.execute("SELECT value FROM meta WHERE key = 'audit_head'").fetchone()
        return row[0] if row else ""

    def add_audit(self, event: Dict[str, Any]) -> Dict[str, Any]:
        event = mask_deep(event)
        for _ in range(20):
            seq, prev = self._head()
            linked = {**event, "prevHash": prev}
            body = json.dumps(linked, sort_keys=True, ensure_ascii=False)
            digest = self._hash(body)
            end = f"{seq + 1}:{digest}"
            if self._append(seq + 1, body, digest, self._sign(digest), f"{end}:{self._sign(end)}"):
                return {**linked, "hash": digest}
        raise RuntimeError("The audit log is too busy")

    def check_audit(self) -> Dict[str, Any]:
        """Recomputes every hash, link and signature, then compares the end of the log with the signed head.

        shortcut: putting back an older copy of the whole log is not detected, copy the head elsewhere to catch it.
        """
        # The head is read first, so a record added meanwhile cannot look like a missing one
        number, _, rest = self._signed_head().partition(":")
        rows = self._rows()
        total = rows[-1][0] if rows else 0
        first = max(1, total - (self.CHECKED or total) + 1)
        broken, prev = None, GENESIS_HASH
        for n, (seq, body, digest, sig) in enumerate(rows):
            before = json.loads(body).get("prevHash")
            if n == 0 and first > 1:
                prev = before
            if seq != first + n or before != prev or digest != self._hash(body) or not hmac.compare_digest(sig, self._sign(digest)):
                broken = first + n - 1
                break
            prev = digest
        if broken is None and (rows or number):
            # Two writers may save their heads in either order, so the head may name a slightly older record
            named = next((r[2] for r in rows if str(r[0]) == number), None)
            if not named or not hmac.compare_digest(rest, f"{named}:{self._sign(f'{number}:{named}')}"):
                broken = total
        return {"verified": broken is None, "brokenAt": broken, "signed": bool(self._key), "totalRecords": total, "headHash": rows[-1][2] if rows else GENESIS_HASH}

    def audit_records(self, limit: int = 500) -> List[Dict[str, Any]]:
        return [{**json.loads(body), "hash": digest} for _, body, digest, _ in self._rows(limit)]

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


class RedisStore(Store):
    """The same records in Redis, reached over HTTPS, so every function instance sees them.

    shortcut: each call blocks this instance for a few milliseconds, use an async client when many people share one.
    """
    CHECKED = 500

    def __init__(self, url: str, token: str, signing_key: str = ""):
        self._key = signing_key.encode()
        self._http = httpx.Client(base_url=url, headers={"Authorization": f"Bearer {token}"}, timeout=10.0)

    def _call(self, *command: Any) -> Any:
        res = self._http.post("/", json=[c if isinstance(c, (str, int, float)) else str(c) for c in command])
        res.raise_for_status()
        return res.json()["result"]

    def next_number(self, name: str, start: int) -> int:
        self._call("SET", f"horizon:next:{name}", start - 1, "NX")
        return int(self._call("INCR", f"horizon:next:{name}"))

    def _head(self) -> Tuple[int, str]:
        count = int(self._call("HLEN", "horizon:audit"))
        return (count, json.loads(self._call("HGET", "horizon:audit", count))[1]) if count else (0, GENESIS_HASH)

    def _append(self, seq: int, body: str, digest: str, sig: str, head: str) -> bool:
        # HSETNX lets exactly one request take each number
        if not self._call("HSETNX", "horizon:audit", seq, json.dumps([body, digest, sig], ensure_ascii=False)):
            return False
        self._call("SET", "horizon:audit_head", head)
        return True

    def _rows(self, limit: Optional[int] = None) -> List[Tuple[int, str, str, str]]:
        count = int(self._call("HLEN", "horizon:audit"))
        numbers = list(range(max(1, count - (limit or self.CHECKED) + 1), count + 1))
        found = self._call("HMGET", "horizon:audit", *numbers) if numbers else []
        return [(n, *json.loads(raw)) for n, raw in zip(numbers, found) if raw]

    def _signed_head(self) -> str:
        return self._call("GET", "horizon:audit_head") or ""

    def save_run(self, run: Dict[str, Any]) -> None:
        self._call("SET", f"horizon:run:{run['id']}", json.dumps(run, ensure_ascii=False))
        at = datetime.fromisoformat(run["createdAt"]).timestamp()
        for key in ("horizon:runs", f"horizon:runs:{run['owner']}"):
            self._call("ZADD", key, at, run["id"])

    def get_run(self, run_id: str) -> Optional[Dict[str, Any]]:
        raw = self._call("GET", f"horizon:run:{run_id}")
        return json.loads(raw) if raw else None

    def list_runs(self, owner: Optional[str] = None, limit: int = 100) -> List[Dict[str, Any]]:
        ids = self._call("ZRANGE", f"horizon:runs:{owner}" if owner else "horizon:runs", 0, limit - 1, "REV")
        return [json.loads(raw) for raw in self._call("MGET", *(f"horizon:run:{i}" for i in ids)) if raw] if ids else []

    def record_decision(self, run_id: str, step_id: int, plan_hash: str, person: str, decision: str) -> bool:
        value = json.dumps([plan_hash, person, decision, now_iso()], ensure_ascii=False)
        return self._call("SET", f"horizon:approval:{run_id}:{step_id}", value, "NX") == "OK"


store: Store = (RedisStore(settings.REDIS_URL, settings.REDIS_TOKEN, settings.AUDIT_SIGNING_KEY)
                if settings.REDIS_URL and settings.REDIS_TOKEN else Store(settings.HORIZON_DB, settings.AUDIT_SIGNING_KEY))

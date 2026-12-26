"""The Redis store must behave like the SQLite one. A small stand-in answers the commands it uses."""
import json

import pytest

from app import limits
from app.pipeline import Pipeline
from app.engine.topology import topology_engine
from app.auth import User
from app.rag import knowledge
from app.scenarios import SCENARIOS
from app.store import RedisStore


class FakeRedis(RedisStore):
    def __init__(self, data=None):
        super().__init__("http://redis.test", "token", "key")
        self.data = {} if data is None else data

    def _call(self, name, key, *args):
        d, args = self.data, [str(a) for a in args]
        if name == "SET":
            if "NX" in args and key in d:
                return None
            d[key] = args[0]
            return "OK"
        if name == "GET":
            return d.get(key)
        if name == "MGET":
            return [d.get(k) for k in (key, *args)]
        if name == "INCR":
            d[key] = str(int(d[key]) + 1)
            return int(d[key])
        box = d.setdefault(key, {})
        if name == "HLEN":
            return len(box)
        if name == "HGET":
            return box.get(args[0])
        if name == "HMGET":
            return [box.get(a) for a in args]
        if name == "HSETNX":
            return 0 if args[0] in box else box.update({args[0]: args[1]}) or 1
        if name == "ZADD":
            box[args[1]] = float(args[0])
            return 1
        if name == "ZRANGE":
            return sorted(box, key=box.get, reverse=True)[int(args[0]):int(args[1]) + 1]
        raise AssertionError(name)


@pytest.mark.asyncio
async def test_a_run_can_start_on_one_instance_and_be_approved_on_another():
    data = {}
    first, second = (Pipeline(topology_engine, knowledge, FakeRedis(data), 0) for _ in range(2))
    scenario = next(s for s in SCENARIOS if s["id"] == "database-down")
    run = first.new_run(scenario["text"], User(id="ravi", name="Ravi", role="engineer"), [dict(a) for a in scenario["alerts"]], scenario)
    async for _ in first.start(run):
        pass
    loaded, again = second.db.get_run(run["id"]), first.db.get_run(run["id"])
    asha = User(id="asha", name="Asha", role="approver")
    second.decide(loaded, 1, run["planHash"], asha, True)
    with pytest.raises(ValueError):  # the same step, decided again on the other instance
        first.decide(again, 1, run["planHash"], asha, True)
    async for _ in second.resume(loaded):
        pass
    assert first.db.get_run(run["id"])["status"] == "recovered"
    assert [r["id"] for r in first.db.list_runs("ravi")] == [run["id"]] and first.db.list_runs("someone") == []
    check = first.db.check_audit()
    assert check["verified"] and check["signed"] and check["totalRecords"] == len(first.db.audit_records())


def test_two_writers_never_share_a_number_and_edits_are_caught():
    data = {}
    a, b = FakeRedis(data), FakeRedis(data)
    a.add_audit({"message": "one"})
    stale = a._head()
    b.add_audit({"message": "two"})
    a._head = lambda heads=iter([stale]): next(heads, None) or FakeRedis._head(a)  # a still believes "one" is last
    a.add_audit({"message": "three"})
    assert [r["message"] for r in b.audit_records()] == ["one", "two", "three"] and b.check_audit()["verified"]

    box = data["horizon:audit"]
    kept = box["2"]
    box["2"] = json.dumps([json.loads(kept)[0].replace("two", "2"), *json.loads(kept)[1:]])
    assert not b.check_audit()["verified"]
    box["2"] = kept
    last = box.pop("3")
    assert not b.check_audit()["verified"]
    box["3"] = last
    b.CHECKED = 2
    assert b.check_audit()["verified"] and b.check_audit()["totalRecords"] == 3


def test_numbers_count_up():
    s = FakeRedis()
    assert [s.next_number("incident", 8820) for _ in range(3)] == [8820, 8821, 8822]


def test_client_address_is_only_taken_from_vercel(monkeypatch):
    class Request:
        headers = {"x-real-ip": "9.9.9.9"}
        client = None
    monkeypatch.delenv("VERCEL", raising=False)
    assert limits.client_key(Request()) == "unknown"
    monkeypatch.setenv("VERCEL", "1")
    assert limits.client_key(Request()) == "9.9.9.9"


@pytest.mark.asyncio
async def test_website_and_mcp_server_are_separate(web_client, async_client):
    assert (await web_client.get("/api/v1/health")).json()["service"] == "horizon-website"
    assert (await web_client.post("/mcp", json={})).status_code == 404
    assert (await async_client.get("/api/v1/pipeline/scenarios")).status_code == 404

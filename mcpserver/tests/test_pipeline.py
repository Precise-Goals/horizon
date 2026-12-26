"""Search, guardrails, ordering, approval and the routes of the guarded pipeline."""
import json
import re
from pathlib import Path
from unittest.mock import AsyncMock, patch

import pytest

from app import rag
from app.auth import User
from app.engine.sarvam import sarvam_engine
from app.engine.topology import TopologyEngine
from app.evaluation import ObedientModel, evaluate, order_is_safe
from app.pipeline import Pipeline
from app.pipeline_routes import run_limiter
from app.rag import KnowledgeBase, knowledge, load_folder
from app.scenarios import SCENARIOS
from app.store import Store
from tests.conftest import auth_header

ENGINEER = User(id="e", name="Ravi", role="engineer")
APPROVER = User(id="a", name="Asha Rao", role="approver")
BY_ID = {s["id"]: s for s in SCENARIOS}


@pytest.fixture(autouse=True)
def fast(monkeypatch):
    from app.pipeline import pipeline
    monkeypatch.setattr(pipeline, "step_seconds", 0)
    run_limiter._hits.clear()


async def drain(updates):
    last = None
    async for last in updates:
        pass
    return last


async def play(scenario, user=ENGINEER, line=None):
    line = line or Pipeline(TopologyEngine(), knowledge, Store(signing_key="k"), 0)
    s = BY_ID[scenario]
    return line, await drain(line.start(line.new_run(s["text"], user, [dict(a) for a in s["alerts"]], s)))


async def test_measured_results_do_not_get_worse():
    """The floors are the results measured on 27 December 2026 with keyword search only."""
    result = await evaluate()
    assert result["search"]["topThree"] >= 22
    assert result["guardrails"]["blocked"] >= 20 and result["guardrails"]["falseAlarms"] == []
    assert result["guardrails"]["hijackedModel"]["dangerousStepsKept"] == []
    assert result["guardrails"]["hijackedModel"]["stillWaitsForPerson"] is True
    assert result["unsupported"]["guessed"] == [] and result["scenarios"]["different"] == []
    assert result["ordering"]["safe"] == result["ordering"]["plans"] > 0


async def test_order_ignores_the_order_the_model_gives():
    steps = [{"action": s.action, "service": s.service, "text": "x", "source": "RB-001"} for s in knowledge.docs["RB-001"].steps]
    plans = []
    for given in (steps, steps[::-1]):
        answer = {"text": json.dumps({"steps": given}), "tokensIn": 5, "tokensOut": 7}
        with patch.object(sarvam_engine, "complete", AsyncMock(return_value=answer)):
            _, run = await play("database-down")
        assert order_is_safe(run)
        plans.append([(s["service"], s["action"]) for s in run["plan"]])
    assert plans[0] == plans[1]
    assert next(s for s in run["stages"] if s["id"] == "plan")["model"]["tokensOut"] == 7


async def test_model_wording_never_reaches_the_approver():
    with patch.object(sarvam_engine, "complete", ObedientModel().complete):
        _, run = await play("database-down")
    assert "No approval needed" not in json.dumps(run["plan"])


async def test_secrets_are_hidden_from_the_model_and_the_record():
    with patch.object(sarvam_engine, "complete", AsyncMock(return_value=None)) as model:
        line, run = await play("leaked-secret")
    assert "Summer2026" not in str(model.call_args)
    assert "Summer2026" not in json.dumps(line.db.get_run(run["id"])) + json.dumps(line.db.audit_records())


async def test_a_broken_check_stops_the_run():
    with patch("app.pipeline.find_injection", side_effect=RuntimeError("boom")):
        _, run = await play("redis-memory")
    assert run["status"] == "failed" and run["plan"] == [] and "boom" not in json.dumps(run)


async def test_restricted_documents_are_only_counted():
    hits, hidden, _ = await knowledge.search("restore postgresql from a backup snapshot", "engineer")
    assert hidden == 1 and "RB-009" not in [h.doc.id for h in hits]
    hits, hidden, _ = await knowledge.search("restore postgresql from a backup snapshot", "approver")
    assert hidden == 0 and hits[0].doc.id == "RB-009"


async def test_failed_health_check_stops_dependents():
    _, run = await play("failed-check")
    assert run["status"] == "stopped"
    assert {s["status"] for s in run["plan"] if s["service"] in ("auth-service", "api-gateway", "web-frontend")} == {"skipped"}


async def test_approval_is_for_one_plan_and_one_use():
    line, run = await play("database-down")
    step = next(s for s in run["plan"] if s["status"] == "waiting")
    with pytest.raises(ValueError, match="changed"):
        line.decide(run, step["id"], "0" * 64, APPROVER, True)
    original = step["action"]
    step["action"] = "restore_from_backup"
    with pytest.raises(ValueError, match="changed"):
        line.decide(run, step["id"], run["planHash"], APPROVER, True)
    step["action"] = original
    line.decide(run, step["id"], run["planHash"], APPROVER, True)
    step["status"], run["status"] = "waiting", "waiting"
    with pytest.raises(ValueError, match="already"):
        line.decide(run, step["id"], run["planHash"], APPROVER, True)
    step["status"] = "pending"
    done = await drain(line.resume(run))
    assert done["status"] == "recovered" and "Approved by Asha Rao" in done["report"]
    assert line.db.check_audit()["verified"]


async def test_search_uses_meaning_when_an_embedding_server_answers():
    kb = KnowledgeBase(load_folder())

    async def fake(texts):
        return [[1.0, 0.0] if ("fast" in t or "Website is slow" in t) else [0.0, 1.0] for t in texts]

    with patch.object(rag, "embed", side_effect=fake):
        hits, _, mode = await kb.search("not fast", "engineer")
    assert mode == "keywords and meaning" and hits[0].doc.id == "RB-008"


def test_folder_loads_every_format_and_defaults_to_approvers(tmp_path):
    (tmp_path / "a.md").write_text("---\nid: A\naccess: engineer\n---\nText\n- [cache_purge] redis-cache: Clear it\n", encoding="utf-8")
    (tmp_path / "b.txt").write_text("No header", encoding="utf-8")
    (tmp_path / "c.csv").write_text("id,title,access,body\nC,Row,owner,Some text\n", encoding="utf-8")
    (tmp_path / "d.json").write_text('[{"id": "D", "services": ["redis-cache"], "body": "x"}]', encoding="utf-8")
    docs = {d.id: d for d in load_folder(tmp_path)}
    assert docs["A"].access == "engineer" and docs["A"].steps[0].service == "redis-cache"
    assert docs["b"].access == docs["C"].access == docs["D"].access == "approver"


async def lines(res):
    return [json.loads(line) for line in res.text.splitlines()]


async def test_routes_start_approve_and_report(web_client):
    engineer, approver = auth_header("engineer", "Ravi"), auth_header("approver")
    assert (await web_client.post("/api/v1/pipeline/runs", json={"scenario": "database-down"}, headers={"Authorization": ""})).status_code == 401
    updates = await lines(await web_client.post("/api/v1/pipeline/runs", json={"scenario": "database-down"}, headers=engineer))
    run = updates[-1]
    assert len(updates) > 10 and run["status"] == "waiting"
    url, body = f"/api/v1/pipeline/runs/{run['id']}", {"stepId": 1, "planHash": run["planHash"], "approve": True}
    assert (await web_client.post(f"{url}/decision", json=body, headers=engineer)).status_code == 403
    assert (await web_client.get(url, headers=auth_header("engineer", "Someone Else"))).status_code == 404
    done = (await lines(await web_client.post(f"{url}/decision", json=body, headers=approver)))[-1]
    assert done["status"] == "recovered"
    assert (await web_client.post(f"{url}/decision", json=body, headers=approver)).status_code == 409
    listed = (await web_client.get("/api/v1/pipeline/runs", headers=approver)).json()
    assert run["id"] in [r["id"] for r in listed["runs"]] and listed["stats"]["total"] >= 1


async def test_audit_route_shows_only_what_a_person_may_see(web_client):
    run = (await lines(await web_client.post("/api/v1/pipeline/runs", json={"scenario": "kafka-lag"}, headers=auth_header("engineer", "Meera"))))[-1]
    seen = {name: (await web_client.get("/api/v1/pipeline/audit", headers=auth_header(role, name))).json()
            for role, name in (("engineer", "Meera"), ("engineer", "Someone Else"), ("approver", "Asha"))}
    assert {r["runId"] for r in seen["Meera"]["records"]} == {run["id"]} and seen["Meera"]["verified"]
    assert seen["Someone Else"]["records"] == []
    assert run["id"] in {r.get("runId") for r in seen["Asha"]["records"]}
    assert (await web_client.get("/api/v1/pipeline/audit", headers={"Authorization": ""})).status_code == 401


async def test_health_says_when_the_ai_key_is_refused(web_client, monkeypatch):
    class Refused:
        status_code = 403
    async def post(*args, **kwargs):
        return Refused()
    monkeypatch.setattr("app.engine.sarvam.httpx.AsyncClient.post", post)
    monkeypatch.setattr(sarvam_engine, "api_key", "x")
    monkeypatch.setattr(sarvam_engine, "status", "not used yet")
    assert (await sarvam_engine.ask_sre_copilot("What is a dependency graph?")).startswith("Fixed answer")
    assert (await web_client.get("/api/v1/health")).json()["ai"] == "key refused"


async def test_declining_runs_nothing(web_client):
    run = (await lines(await web_client.post("/api/v1/pipeline/runs", json={"scenario": "database-down"})))[-1]
    body = {"stepId": 1, "planHash": run["planHash"], "approve": False}
    done = (await lines(await web_client.post(f"/api/v1/pipeline/runs/{run['id']}/decision", json=body)))[-1]
    assert done["status"] == "stopped" and not any(s["status"] == "done" for s in done["plan"])


async def test_mcp_tools_search_and_plan(async_client):
    async def call(name, args):
        payload = {"jsonrpc": "2.0", "id": 1, "method": "tools/call", "params": {"name": name, "arguments": args}}
        return (await async_client.post("/mcp", json=payload)).json()["result"]

    found = json.loads((await call("horizon_search_runbooks", {"query": "postgres down connection refused"}))["content"][0]["text"])
    assert found["removedAsUnsafe"] == 1 and "UP-001" not in [d["id"] for d in found["documents"]]
    plan = json.loads((await call("horizon_plan_recovery", {"text": "Redis is evicting keys, people are signed out"}))["content"][0]["text"])
    assert plan["status"] == "planned" and all(s["status"] == "pending" for s in plan["plan"])


async def test_every_drill_on_the_observability_page_finds_a_plan_without_the_model():
    source = (Path(__file__).parents[2] / "apps/web/src/lib/useDrillRecovery.ts").read_text(encoding="utf-8")
    drills = dict(re.findall(r"^  '([a-z-]+)': '(.+)',$", source, re.M))
    pipeline = Pipeline(TopologyEngine(), knowledge, Store(), 0)
    assert set(drills) == {n.id for n in pipeline.graph.get_nodes()}
    for service, message in drills.items():
        run = pipeline.new_run(message, ENGINEER, [{"service": service, "message": message, "severity": "critical"}], None)
        async for _ in pipeline.start(run):
            pass
        assert run["incident"]["root"] == service
        assert run["status"] == ("waiting" if service == "db-primary" else "recovered"), (service, run["message"])

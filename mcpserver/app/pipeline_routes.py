"""Routes for guarded recovery runs. Everything here needs a signed-in person."""
import json
from typing import Any, AsyncIterator, Dict, List, Literal, Optional

from fastapi import APIRouter, Depends, HTTPException, Request
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, Field

from app.auth import User, require
from app.limits import RateLimiter, client_key
from app.pipeline import MAX_INPUT, STAGES, Run, pipeline, stage_stats
from app.scenarios import SCENARIOS
from app.store import store

router = APIRouter(prefix="/api/v1/pipeline", tags=["Guarded pipeline"])
run_limiter = RateLimiter(limit=20)


class Alert(BaseModel):
    service: str = Field(min_length=1, max_length=80)
    message: str = Field(min_length=1, max_length=500)
    severity: Literal["low", "medium", "high", "critical"] = "high"


class StartRequest(BaseModel):
    scenario: Optional[str] = Field(default=None, max_length=60)
    text: str = Field(default="", max_length=MAX_INPUT)
    alerts: List[Alert] = Field(default_factory=list, max_length=20)


class Decision(BaseModel):
    stepId: int
    planHash: str = Field(min_length=64, max_length=64)
    approve: bool


def _stream(updates: AsyncIterator[Run]) -> StreamingResponse:
    """One JSON object per line, so the page can show each stage as it finishes."""
    async def lines() -> AsyncIterator[str]:
        async for run in updates:
            yield json.dumps(run, ensure_ascii=False) + "\n"
    return StreamingResponse(lines(), media_type="application/x-ndjson", headers={"Cache-Control": "no-store", "X-Accel-Buffering": "no"})


def _visible_run(run_id: str, user: User) -> Run:
    run = store.get_run(run_id)
    # Approvers see every run. Others see their own, and cannot tell whether another id exists.
    if not run or (run["owner"] != user.id and not user.can("approver")):
        raise HTTPException(status_code=404, detail="This run was not found.")
    return run


@router.get("/scenarios")
async def scenarios() -> Dict[str, Any]:
    return {"scenarios": [{k: s[k] for k in ("id", "title", "kind", "about", "text")} for s in SCENARIOS],
            "stages": [{"id": i, "label": label} for i, label in STAGES]}


@router.post("/runs")
async def start_run(body: StartRequest, request: Request, user: User = Depends(require("engineer"))) -> StreamingResponse:
    if not run_limiter.allow(client_key(request)):
        raise HTTPException(status_code=429, detail="Too many runs. Wait a minute and try again.")
    scenario = next((s for s in SCENARIOS if s["id"] == body.scenario), None)
    if body.scenario and not scenario:
        raise HTTPException(status_code=404, detail="This scenario was not found.")
    text = scenario["text"] if scenario else body.text.strip()
    alerts = [dict(a) for a in scenario["alerts"]] if scenario else [a.model_dump() for a in body.alerts]
    if not text and not alerts:
        raise HTTPException(status_code=422, detail="Describe the problem or pick a scenario.")
    return _stream(pipeline.start(pipeline.new_run(text, user, alerts, scenario)))


@router.get("/runs")
async def list_runs(user: User = Depends(require("engineer"))) -> Dict[str, Any]:
    runs = store.list_runs(None if user.can("approver") else user.id)
    return {"runs": [{**{k: r[k] for k in ("id", "createdAt", "ownerName", "status", "message", "scenario")},
                      "root": r["incident"]["rootName"] if r["incident"] else None} for r in runs[:30]],
            "stats": stage_stats(runs), "role": user.role, "name": user.name}


@router.get("/audit")
async def audit(user: User = Depends(require("engineer"))) -> Dict[str, Any]:
    """Newest first. Approvers see every record. Others see the records of their own runs."""
    records = store.audit_records()[::-1]
    if not user.can("approver"):
        own = {r["id"] for r in store.list_runs(user.id)}
        records = [r for r in records if r.get("runId") in own]
    check = store.check_audit()
    return {"records": records[:200], "verified": check["verified"], "signed": check["signed"]}


@router.get("/runs/{run_id}")
async def get_run(run_id: str, user: User = Depends(require("engineer"))) -> Run:
    return _visible_run(run_id, user)


@router.post("/runs/{run_id}/decision")
async def decide(run_id: str, body: Decision, user: User = Depends(require("approver"))) -> StreamingResponse:
    run = _visible_run(run_id, user)
    try:
        pipeline.decide(run, body.stepId, body.planHash, user, body.approve)
    except ValueError as exc:
        raise HTTPException(status_code=409, detail=str(exc)) from exc

    async def declined() -> AsyncIterator[Run]:
        yield run
    return _stream(pipeline.resume(run) if body.approve else declined())

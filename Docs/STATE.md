# Project state

Updated 27 December 2026. Branch `feat/ai-pivot`.

**Done**

- Blockchain, wallets and NFTs removed from the site, server and repository.
- Named approvals and a hash-linked audit log on both the site and the server.
- AI calls, keys and webhooks moved behind the server.
- New design on every page, one HTML file per page for search engines.
- Sign-in checks, roles, SQLite storage and a signed audit log on the server.
- The guarded pipeline: runbook search, guardrails, ordered plan, approval and report, with its own page.
- The audit page reads the server's signed records, and the dashboard counts real pipeline runs.
- `/health` shows whether the AI model answers and which settings are missing.
- The website's AI and pipeline run as a Vercel function. Render runs only the MCP server.
- The service map shows the latest pipeline run. The scripted recovery page is gone and `/recovery` leads to the pipeline.
- The Observability page is split into components and no longer plays a scripted recovery.
- Search by meaning through the AI model, without an embedding service.

**Next**

- Connect a Redis database to the Vercel project, so runs and approvals are kept.
- Write a new pitch and demo script, then release v2.0.0.

**History**

`Idea.md`, `raw.md`, `TASKS.md`, `ROADMAP.md`, `ImprovementPlan.md`, `improvement.md`, `SystemAuditReport.md` `ProjectBrief.md`, `Pitch.md`, `PPTDeck.md` and `../loopshouse.md` describe earlier versions, including the blockchain one. They are kept as a record and are not current.

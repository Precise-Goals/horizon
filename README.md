# Horizon

<p align="center">
  <img src="./apps/web/public/og.png" alt="Horizon: bring your services back in the right order" width="840" />
</p>

Horizon helps cloud and SRE teams recover from outages. It finds what failed, works out what depends on it, and brings services back in dependency order. A named person approves every high-risk step.

[Live site](https://horizon-aiops.vercel.app) · [MCP server](https://horizon-mcp-server-phf8.onrender.com) · [Research paper](./research.pdf)

> Services, failures and recoveries are **simulated** today. Horizon does not change real infrastructure.

## How a recovery runs

1. **Detect.** Three missed health checks in a row mark a service as down.
2. **Map.** The dependency graph shows everything that goes down with it.
3. **Plan.** Kahn's algorithm sorts the steps, so nothing starts before what it needs. A cycle is rejected.
4. **Approve.** High-risk steps, such as a database failover, wait for a signed-in person.
5. **Recover.** Services come back one by one, in order.
6. **Record.** Each audit record holds the hash of the one before it, so an edited, removed or reordered record is found.

The AI model explains incidents, answers questions and drafts dependency maps. It cannot change the recovery order.

## What works today

| Part | Status |
| :--- | :--- |
| Dependency map, blast radius, recovery order | Working, tested |
| Simulated failures and ordered recovery | Working in the browser and through MCP |
| Named approval for high-risk steps | Working. On the server it needs the approver role and the name comes from the sign-in |
| Audit log | Server: stored in SQLite and signed. Browser simulation: in memory, resets on reload |
| AI answers and map drafting (Sarvam AI) | Working through the server, limited to 20 requests a minute per client |
| MCP server | Working, 14 tools |
| Guarded pipeline: runbook search, guardrails, ordered plan, approval, report | Working on the server and the Pipeline page. Keyword search by default, search by meaning needs a local embedding server (not tested with a real one yet) |
| Local models on a Dell GB10 | Planned, not tested yet |

## Run it

You need [Bun](https://bun.sh) and Python 3.11 or newer.

```bash
bun install
cp apps/web/.env.example apps/web/.env        # Firebase web settings
cp mcpserver/.env.example mcpserver/.env      # SARVAM_API_KEY and webhook settings
pip install -r mcpserver/requirements.txt

bun run dev                                   # web app on http://localhost:5173
cd mcpserver && uvicorn app.main:app --port 10000   # API and MCP server
```

Keep secrets in `mcpserver/.env`. Anything that starts with `VITE_` ends up in the public website.

## Check it

```bash
bun test                                      # web tests
bun run --cwd apps/web build                  # type check and build
bun run lint
bun run security:audit                        # looks for leaked keys, also in the built site
cd mcpserver && python -m pytest              # server tests
cd mcpserver && python -m app.evaluation      # search, guardrail, ordering and speed results
```

## Measured results

From `python -m app.evaluation` on 27 December 2026, with keyword search and no AI model:

- The right runbook is in the top three for 22 of 24 questions. It misses a Hindi question and "the shop is crawling".
- The pattern check blocks 20 of 24 attacks, with no false alarms on 16 ordinary messages. It misses four reworded ones.
- With a model that obeys the attacker completely, 5 of its 6 steps are refused and the last one waits for a person.

We wrote these questions and attacks ourselves, so treat them as a progress check, not as real-world accuracy.

## Layout

```
apps/web/      React 19 + Vite site. engine/ holds the graph, recovery and audit logic
mcpserver/     FastAPI server: REST, MCP tools, AI calls, alert webhook
infra/         Docker files for the sandbox containers
scripts/       Dev, Docker agent and secret-check scripts
Docs/          Product, architecture, decisions and business documents
```

- [Architecture](./Docs/ARCHITECTURE.md)
- [Decisions](./Docs/DECISIONS.md)
- [Product requirements](./Docs/PRD.md)
- [Business model](./Docs/BusinessModelCanvas.md)
- [MCP and API guide](./mcpserver/API_GUIDE.md)
- [Server deployment](./mcpserver/DEPLOYMENT.md)

## License

[MIT](./LICENSE)

# Horizon architecture

This describes the code as it is on 27 December 2026. Planned parts are marked.

```mermaid
flowchart LR
  subgraph Browser
    UI[React app]
    ENG[Recovery engine<br/>graph, recovery, audit log]
    UI <--> ENG
  end
  FB[Firebase Auth]
  subgraph Server[FastAPI server]
    REST[REST /api/v1]
    MCP[MCP: SSE, HTTP, stdio]
    TOPO[Topology engine]
    AI[Sarvam client]
    REST --> TOPO & AI
    MCP --> TOPO & AI
  end
  SAR[Sarvam AI]
  AG[AI agents]
  AL[Alertmanager, monitors]
  UI --> FB
  UI -->|/api| REST
  AI --> SAR
  AG --> MCP
  AL -->|shared secret| REST
```

## Web app (`apps/web`)

React 19, Vite, Tailwind and TypeScript. Vercel serves it and forwards `/api` to the server.

- `src/engine/dependencyGraph.ts`: blast radius, cycle check and recovery order.
- `src/engine/state.ts`: the simulated cluster, the active recovery and the audit log.
- `src/engine/watchdog.ts`: health checks. Three misses in a row open an incident.
- `src/lib/auditChain.ts`: links audit records by SHA-256 hash and checks the chain.
- `src/lib/seo.ts`: the title, description and index rule of every page. The build turns it into one HTML file per page, `sitemap.xml` and `robots.txt` (`seoPages.ts`).
- `src/components/tech/`: the shared look. SVG and CSS only, hidden from screen readers.

Pages load on demand. Signed-in pages are kept out of search results.

## Server (`mcpserver`)

FastAPI on Render.

- `app/main.py`: REST routes, MCP transports and the alert webhook.
- `app/ai_routes.py`: AI calls. The Sarvam key stays here. 20 requests a minute per client.
- `app/engine/topology.py`: graph, simulated failures, recovery jobs, approvals and the hash-linked log.
- `app/pipeline.py`: the guarded run. Eleven stages in a fixed order, each with its time and result. A stage that breaks stops the run.
- `app/rag.py` and `app/knowledge/`: runbooks and past incidents, keyword search (SQLite FTS5), optional search by meaning, one merged ranking.
- `app/guard.py`: hides secrets and personal data, and spots text that gives orders to the AI.
- `app/auth.py`: checks Firebase and operator sign-ins. Roles are viewer, engineer and approver.
- `app/store.py`: SQLite for runs, approvals and the signed audit log.
- `app/tools/registry.py`: the 14 MCP tools. The website's tool reference is generated from this file, and a test fails if they differ.

The Pipeline page uses the server. The other pages still use the simulation in the browser. **Planned:** one shared state.

## Safety rules

- The graph decides the recovery order. The model cannot change it.
- High-risk steps wait for a person. On the server an approval needs the approver role and counts for one step of one exact plan, once.
- The model may only suggest steps. Each needs an allowed action, an affected service and a trusted document that contains it.
- AI answers are escaped before display.
- The alert webhook needs a secret and is off until one is set. Alerts go only to the address set on the server.
- Browser requests are accepted only from our own sites.
- The Docker agent listens on localhost, needs a token and touches only sandbox containers.

## Known limits

- The server's simulated services are in memory. Runs, approvals and the audit log are in SQLite, but Render's free plan erases the file on every deploy or restart.
- Reworded attacks can pass the pattern check. The action list, the graph order and human approval still apply.
- The signed log does not detect that the whole database was swapped for an older copy.

## Planned: local AI on the Dell GB10

Sarvam-30B and bge-m3 served locally by `llama-server`. Set `SARVAM_BASE_URL` and `EMBEDDINGS_URL` to the local servers and `VITE_OFFLINE_SIGN_IN=true` for the website. The code is ready for this, but it has not run on a GB10.

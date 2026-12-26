# Horizon architecture

This describes the code as it is on 27 December 2026. Planned parts are marked.

```mermaid
flowchart LR
  UI[Website in the browser]
  FB[Firebase Auth]
  subgraph Vercel
    FN[Python function<br/>AI and recovery pipeline]
  end
  RD[(Redis<br/>runs, approvals, audit log)]
  SAR[Sarvam AI]
  subgraph Render
    MCP[MCP server and alert webhook]
  end
  AG[AI agents]
  AL[Alertmanager, monitors]
  UI --> FB
  UI -->|/api| FN
  FN --> RD
  FN --> SAR
  AG --> MCP
  AL -->|shared secret| MCP
  MCP --> SAR
```

## Web app (`apps/web`)

React 19, Vite, Tailwind and TypeScript. Vercel serves it and answers `/api` with a Python function (`api/index.py`), which loads `mcpserver/app`. Nothing on the website needs Render except the connection test on the Observability page.

- `src/engine/dependencyGraph.ts`: blast radius, cycle check and recovery order.
- `src/engine/state.ts`: the simulated services in this browser and their audit log.
- `src/engine/watchdog.ts`: announces each simulated outage once.
- `src/lib/auditChain.ts`: links audit records by SHA-256 hash and checks the chain.
- `src/lib/seo.ts`: the title, description and index rule of every page. The build turns it into one HTML file per page, `sitemap.xml` and `robots.txt` (`seoPages.ts`).
- `src/components/tech/`: the shared look. SVG and CSS only, hidden from screen readers.

Pages load on demand. Signed-in pages are kept out of search results.

## Server (`mcpserver`)

One Python code base with two entry points:

- `app/web.py`: the website's AI and pipeline routes. Runs on Vercel.
- `app/main.py`: MCP transports, topology routes and the alert webhook. Runs on Render.

- `app/ai_routes.py`: AI calls. The Sarvam key stays here. 20 requests a minute per client.
- `app/engine/topology.py`: graph, simulated failures, recovery jobs, approvals and the hash-linked log.
- `app/pipeline.py`: the guarded run. Eleven stages in a fixed order, each with its time and result. A stage that breaks stops the run.
- `app/rag.py` and `app/knowledge/`: runbooks and past incidents, keyword search (SQLite FTS5). The AI model first turns the question into plain English search words, so other languages and loose wording also match. An embedding service is optional.
- `app/guard.py`: hides secrets and personal data, and spots text that gives orders to the AI.
- `app/auth.py`: checks Firebase and operator sign-ins. Roles are viewer, engineer and approver.
- `app/store.py`: runs, approvals and the signed audit log. Redis over HTTPS when `KV_REST_API_URL` is set, otherwise SQLite.
- `app/tools/registry.py`: the 14 MCP tools. The website's tool reference is generated from this file, and a test fails if they differ.

The Pipeline page, audit page, dashboard counts and service map read the server's runs. Failure drills on the map and the Observability page change only the browser's own simulation.

## Safety rules

- The graph decides the recovery order. The model cannot change it.
- High-risk steps wait for a person. On the server an approval needs the approver role and counts for one step of one exact plan, once.
- The model may only suggest steps. Each needs an allowed action, an affected service and a trusted document that contains it.
- AI answers are escaped before display.
- The alert webhook needs a secret and is off until one is set. Alerts go only to the address set on the server.
- Browser requests are accepted only from our own sites.
- The Docker agent listens on localhost, needs a token and touches only sandbox containers.

## Known limits

- All services are simulated. Without Redis, runs and approvals live in the memory of one Vercel function and can disappear between requests. `/api/v1/health` shows this as `savedRuns: false`.
- Reworded attacks can pass the pattern check. The action list, the graph order and human approval still apply.
- The signed log does not detect that the whole database was swapped for an older copy.

## Models

The server calls Sarvam AI. `SARVAM_BASE_URL` can point to any server with the same chat API, and `EMBEDDINGS_URL` to any OpenAI-style embedding service. Without them Horizon uses fixed rules and keyword search.

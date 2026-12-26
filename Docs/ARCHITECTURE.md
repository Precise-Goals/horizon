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
- `app/tools/registry.py`: the 12 MCP tools. The website's tool reference is generated from this file, and a test fails if they differ.

The browser and the server each simulate their own cluster. **Planned:** the browser reads and writes the server's state.

## Safety rules

- The graph decides the recovery order. The model cannot change it.
- High-risk steps wait for a named person. The web app uses the signed-in user. **Planned:** the server checks sign-in and roles.
- AI answers are escaped before display.
- The alert webhook needs a secret and is off until one is set. Alerts go only to the address set on the server.
- Browser requests are accepted only from our own sites.
- The Docker agent listens on localhost, needs a token and touches only sandbox containers.

## Known limits

- Server state and the audit log are in memory and reset on restart.
- MCP tools that change state need no sign-in. They act on simulated services only.
- The hash chain finds edits, removals and reordering. It does not find the removal of the newest records, or a full rewrite. **Planned:** signed records.

## Planned: local AI on the Dell GB10

Runbooks and past incidents in SQLite, keyword and vector search, a re-ranker, a chain of guardrail checks, and Sarvam-30B served locally by `llama-server`.

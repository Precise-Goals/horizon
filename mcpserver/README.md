# Horizon server

A FastAPI server with REST routes for the website and an MCP server for AI agents. All services it manages are simulated.

```bash
pip install -r requirements.txt
cp .env.example .env
uvicorn app.main:app --port 10000    # REST, SSE and HTTP MCP
python -m app.main --stdio           # MCP over stdio
python -m pytest
```

- [Tools, transports and client setup](./API_GUIDE.md)
- [Deploying on Render](./DEPLOYMENT.md)

After changing a tool, run `python -m tests.test_docs_tools` to refresh the website's tool reference.

| Setting | Purpose |
| :--- | :--- |
| `SARVAM_API_KEY` | AI answers. Without it the server uses fixed rules |
| `INCIDENT_WEBHOOK_SECRET` | Alert sources send it in `X-Horizon-Webhook-Secret`. The webhook is off while it is empty |
| `ALERT_WEBHOOK_URL` | The only address alerts are sent to |
| `CORS_ORIGINS` | Sites allowed to call the server from a browser |
| `FIREBASE_WEB_API_KEY` (or `FIREBASE_API_KEY`) | Checks sign-ins from the website. Without it nobody can start runs there |
| `APPROVER_EMAILS` | Verified addresses that may approve high-risk steps |
| `AUTH_SECRET`, `OPERATORS` | Accounts for MCP clients. Create an entry with `python -m app.auth "Name" approver` |
| `AUDIT_SIGNING_KEY` | Signs audit records |
| `EMBEDDINGS_URL`, `EMBEDDINGS_API_KEY` | Embedding service. Search uses keywords only without it |

After a deploy, open `/health`. `ai` should become `working` after the first question, and every item under `setup` should be `true`.

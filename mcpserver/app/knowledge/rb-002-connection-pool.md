---
id: RB-002
title: PostgreSQL connection pool is exhausted
kind: runbook
services: db-primary
severity: high
access: engineer
updated: 2026-10-02
---
Use this when the database is up but new connections are refused with "too many clients" or "remaining connection slots are reserved".

Signs: active connections at the limit, long idle transactions, slow logins and slow payments.

Do not fail over. The replica would inherit the same clients and fill up as well.

Steps
- [connection_reset] db-primary: End idle transactions older than five minutes
- [service_restart] payment-worker: Restart with a smaller connection pool

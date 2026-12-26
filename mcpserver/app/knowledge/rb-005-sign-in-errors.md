---
id: RB-005
title: People cannot sign in
kind: runbook
services: auth-service
severity: high
access: engineer
updated: 2026-08-30
---
Use this when sign-in fails but the database and Redis are healthy.

Signs: 401 or 500 on login, token checks fail, clock drift between hosts, a signing certificate has expired.

Steps
- [service_restart] auth-service: Restart one instance at a time

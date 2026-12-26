---
id: RB-006
title: Payments are stuck or settled late
kind: runbook
services: payment-worker
severity: critical
access: engineer
updated: 2026-11-05
---
Use this when payments stay pending, settlement jobs crash or the payment provider times out.

Never replay a settlement job by hand. It can charge a customer twice. The worker picks up unfinished jobs itself after a restart.

Steps
- [service_restart] payment-worker: Restart the worker and let it resume unfinished jobs

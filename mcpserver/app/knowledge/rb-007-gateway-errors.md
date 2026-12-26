---
id: RB-007
title: API gateway returns 502 or 503
kind: runbook
services: api-gateway
severity: high
access: engineer
updated: 2026-07-19
---
Use this when Envoy returns 502, 503 or 504 while the services behind it are healthy.

Signs: upstream connect errors, TLS certificate warnings, one zone failing.

Steps
- [traffic_shift] api-gateway: Move traffic to the healthy zone
- [service_restart] api-gateway: Restart the gateway instances in the failed zone

---
id: RB-003
title: Redis is out of memory or evicting sessions
kind: runbook
services: redis-cache
severity: high
access: engineer
updated: 2026-09-14
---
Use this when Redis reports OOM, evicts keys quickly or answers slowly.

Signs: evicted keys rising, cache hit rate falling, people are signed out without warning.

Steps
- [cache_purge] redis-cache: Remove expired and oversized keys
- [service_restart] auth-service: Restart so it rebuilds its session cache

---
id: RB-009
title: Restore PostgreSQL from a backup
kind: runbook
services: db-primary
severity: critical
access: approver
updated: 2026-11-22
---
Use this only when the primary and every replica are damaged, or data was deleted or corrupted and the replica copied the mistake.

Everything written after the backup is lost. Tell the business owner before you start.

Steps
- [restore_from_backup] db-primary: Restore the latest checked snapshot and replay the log
- [cache_purge] redis-cache: Clear every cached record
- [service_restart] auth-service: Restart after the restore
- [service_restart] payment-worker: Restart after the restore

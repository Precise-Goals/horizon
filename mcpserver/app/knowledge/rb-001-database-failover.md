---
id: RB-001
title: PostgreSQL primary is down
kind: runbook
services: db-primary
severity: critical
access: engineer
updated: 2026-11-18
---
Use this when the PostgreSQL primary stops accepting connections, the disk is lost or the host does not answer.

Signs: connection refused on port 5432, replication stopped, every service that writes data returns errors.

Check the replica first. Do not promote a replica that is more than 30 seconds behind, because recent writes would be lost.

Steps
- [database_failover] db-primary: Promote the healthy replica to primary
- [cache_purge] redis-cache: Clear sessions that point to the old primary
- [queue_rebalance] kafka-queue: Reassign partitions after the brokers reconnect
- [service_restart] auth-service: Restart so it opens connections to the new primary
- [service_restart] payment-worker: Restart so it opens connections to the new primary

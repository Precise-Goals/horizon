---
id: RB-004
title: Kafka consumer lag keeps growing
kind: runbook
services: kafka-queue
severity: high
access: engineer
updated: 2026-10-21
---
Use this when consumers fall behind, partitions have no leader or a rebalance never finishes.

Signs: consumer lag growing for ten minutes, settlements delayed, events processed late.

Steps
- [queue_rebalance] kafka-queue: Elect partition leaders and rebalance consumers
- [scale_out] payment-worker: Add two workers until the lag is gone

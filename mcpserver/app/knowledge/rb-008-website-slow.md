---
id: RB-008
title: Website is slow or shows old content
kind: runbook
services: web-frontend
severity: medium
access: engineer
updated: 2026-06-11
---
Use this when pages load slowly, images are missing or visitors see an old release while the API is healthy.

Steps
- [cache_purge] web-frontend: Clear the edge cache for the current release

---
name: devops_release
description: Use for git, CI/CD, Docker, deployment, logging and monitoring.
---

# DevOps and Release

## Git
- Small commits with clear messages: `fix: stop duplicate orders`.
- Work on branches. Never force push or rewrite shared history without approval.

## CI
- On every change: install from lock file -> lint -> type check -> test -> build.
- A failed step blocks the merge.

## Deploy
- Same build goes to staging, then production.
- Separate settings and databases for dev, staging and production.
- Docker: small pinned base image, non-root user, no secrets inside.
- Have a rollback plan and backups before release.
- Never touch production without clear user approval.

## Monitoring
- Structured logs with a request ID.
- Track errors, latency, traffic and resource use. Alert on real problems.
- Provide a `/health` endpoint.

## Docs
- README: what it is, setup, run, test, deploy, env variables.

## Before you say "done"
- [ ] Every rule above that applies is followed.
- [ ] Code was run and tests passed. Show the command and result.
- [ ] If you could not run it, say "NOT TESTED" and why.

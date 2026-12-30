---
name: performance_scaling
description: Use for slow code, high traffic, caching, load balancing or scaling.
---

# Performance and Scaling

## Order
1. Measure. 2. Find the biggest bottleneck. 3. Fix it. 4. Measure again.
Never claim "faster" without numbers.

## Fix first
- Bad queries, missing indexes, N+1 calls.
- Repeated work, huge responses, blocking calls.
- Then cache. Then add servers.

## Caching
- Cache data that is read often and changes rarely.
- Every cache entry has an expiry and a clear invalidation rule.
- Never share one user's private data through a cache.

## Load balancing
- App servers are stateless. Sessions in database or Redis. Files in object storage.
- Add health checks and graceful shutdown.
- Use connection pooling and respect the database connection limit.
- Scheduled jobs must not run twice when there are many servers.

## Protect the system
- Timeouts, rate limits, queue limits.
- Load test before big launches. Watch p95 latency and error rate.
- Do not add Kubernetes or microservices for a small app.

## Before you say "done"
- [ ] Every rule above that applies is followed.
- [ ] Code was run and tests passed. Show the command and result.
- [ ] If you could not run it, say "NOT TESTED" and why.

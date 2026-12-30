---
name: backend_api
description: Use when creating APIs, server logic, background jobs or third-party integrations.
---

# Backend and API

## Rules
- Validate every input (body, query, params, headers) with a schema.
- Thin routes. Business logic goes in services.
- Use correct status codes: 200, 201, 204, 400, 401, 403, 404, 409, 422, 429, 500.
- One error format everywhere: `{ "error": { "code": "...", "message": "..." } }`.
- Never send stack traces or database errors to users.
- Paginate all lists and set a maximum page size.
- Version public APIs (`/api/v1`). Do not break old clients silently.
- Every external call has a timeout. Retry only safe actions, with backoff and a limit.
- Payments and orders use an idempotency key so retries do not duplicate.
- Verify webhook signatures.
- Slow work (email, reports) goes to a job queue.
- Load config from environment variables and fail at startup if one is missing.
- Keep API docs (OpenAPI) up to date.

## Before you say "done"
- [ ] Every rule above that applies is followed.
- [ ] Code was run and tests passed. Show the command and result.
- [ ] If you could not run it, say "NOT TESTED" and why.

---
name: security
description: Use for any login, user data, input, file upload, payment or deployment work. Check it on every feature.
---

# Security

## Main idea
Never trust input from a user, browser or another service.

## Login and access
- Prefer a trusted auth library or provider. Do not invent cryptography.
- Hash passwords with Argon2id or bcrypt.
- Session cookies: HttpOnly, Secure, SameSite. Add CSRF protection when cookies are used.
- Sessions and tokens expire and can be revoked.
- Check permission on the server for EVERY request. Check the user owns that record, not only that they are logged in.

## Data and input
- Parameterized queries. Escape output. Validate with allow-lists.
- File uploads: limit size and type, rename, store outside executable folders.
- Fetching user-given URLs: block internal addresses (SSRF).
- HTTPS only. CORS allows only known origins. Set security headers.
- Rate limit login, reset and costly endpoints.

## Secrets
- No secrets in code, logs or git. Use env variables or a secret manager.
- Commit `.env.example`, never `.env`. A leaked secret must be replaced, not just deleted.
- Do not log passwords, tokens or card data.
- Run a dependency audit and commit the lock file.

## Before you say "done"
- [ ] Every rule above that applies is followed.
- [ ] Code was run and tests passed. Show the command and result.
- [ ] If you could not run it, say "NOT TESTED" and why.

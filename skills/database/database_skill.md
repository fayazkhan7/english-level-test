---
name: database
description: Use when designing tables, writing queries or changing the schema.
---

# Database

## Rules
- Use PostgreSQL for relational data unless the project needs something else.
- Every table has a primary key. Add `created_at` and `updated_at`.
- Protect data in the database itself: foreign keys, NOT NULL, UNIQUE, CHECK.
- Money: use decimal or integer cents. Never float.
- Time: store in UTC with time zone.
- Always use parameterized queries. Never join user input into SQL.
- Related writes go in one transaction. Keep transactions short.
- Stop race conditions with constraints, row locks or atomic updates.
- Index columns used in filters, joins and sorting. Check slow queries with `EXPLAIN`.
- No N+1 queries. No `SELECT *` in app code.

## Changes
- Every schema change is a migration file.
- Never edit a migration that already ran in production.
- Risky change: add new -> copy data -> switch code -> remove old later.
- Never delete or reset data without clear user approval.
- Have backups and test restoring them.

## Before you say "done"
- [ ] Every rule above that applies is followed.
- [ ] Code was run and tests passed. Show the command and result.
- [ ] If you could not run it, say "NOT TESTED" and why.

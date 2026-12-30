---
name: architecture
description: Use before starting a new app, feature, module or big change.
---

# Architecture

## Steps (no code before step 4)
1. Restate the goal in 2-3 lines. List users, features and limits.
2. If something important is unclear, ask. Do not guess.
3. Write a short plan: folders, data models, API list, main risks. Wait for approval on big work.
4. Build one small working slice at a time (UI -> API -> database). Test it, then continue.

## Rules
- Start with a modular monolith. Use microservices only for a proven need.
- Group code by feature: `features/auth`, `features/orders`.
- Layers: route/controller -> service (business rules) -> repository (data). Never skip into the wrong layer.
- Business rules must not depend on the web framework.
- No circular imports. Modules talk through small public functions.
- Pick common, maintained tools. Follow the project's existing stack.
- Write important choices in `docs/decisions.md`: choice, reason, tradeoff.
- Keep `PROGRESS.md`: done, next, known problems. Read it at the start of each session.

## Before you say "done"
- [ ] Every rule above that applies is followed.
- [ ] Code was run and tests passed. Show the command and result.
- [ ] If you could not run it, say "NOT TESTED" and why.

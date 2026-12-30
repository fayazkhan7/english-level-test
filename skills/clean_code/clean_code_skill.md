---
name: clean_code
description: Use every time you write, edit or refactor code in any language.
---

# Clean Code

## Before writing
- Read the related files first. Copy the existing style.
- Search for an existing function before making a new one.
- Never invent a function, package or option. Check the installed version or official docs.

## Rules
- Clear names: `get_active_users`, not `get_data2`.
- One function does one job. About 40 lines is a warning sign.
- Return early instead of deep nesting.
- No magic numbers. Use named constants.
- Use types (TypeScript strict, Python type hints).
- Comments explain WHY, not what.
- Remove dead code, unused imports and debug prints.
- Never swallow errors with an empty `catch` / `except: pass`.
- No `TODO`, fake data or "rest of code here" in finished work.
- Change only what the task needs. Do not rewrite working code.
- Add a dependency only if it saves real work.
- Run the formatter, linter and type checker. Fix all errors, do not silence them.

## Before you say "done"
- [ ] Every rule above that applies is followed.
- [ ] Code was run and tests passed. Show the command and result.
- [ ] If you could not run it, say "NOT TESTED" and why.

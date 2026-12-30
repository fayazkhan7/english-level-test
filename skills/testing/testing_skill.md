---
name: testing
description: Use after writing any feature or fixing any bug.
---

# Testing

## What to test
- Unit tests: business rules and tricky logic.
- Integration tests: API with a real test database.
- End-to-end tests: only the key flows (signup, login, pay).

## Every feature tests
1. Normal case.
2. Empty, missing, too big and wrong input.
3. Not logged in, and wrong user.
4. Failure of database or external service.
5. Double click or two requests at once, when it matters.

## Rules
- A bug fix starts with a test that fails, then passes after the fix.
- Test behavior, not private details.
- Tests are independent: no real network, fixed time and random values.
- Never delete, skip or weaken a test just to make it pass.
- Never hard-code values to satisfy a test.
- Run the full test suite and the build before finishing.

## Before you say "done"
- [ ] Every rule above that applies is followed.
- [ ] Code was run and tests passed. Show the command and result.
- [ ] If you could not run it, say "NOT TESTED" and why.

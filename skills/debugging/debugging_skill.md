---
name: debugging
description: Use when there is an error, failing test, crash or wrong result.
---

# Debugging

## Steps
1. Read the FULL error message and stack trace.
2. Reproduce the problem. If you cannot, collect more information.
3. Find the root cause. Trace the data: where does it first become wrong?
4. State one guess and test it. Change one thing at a time.
5. Make the smallest correct fix.
6. Add a test so it does not return.
7. Check the same mistake in other places.
8. Explain: cause, fix, why it works.

## Rules
- Do not guess randomly or hide the error.
- Do not fix by adding sleep, retries or try/catch unless that solves the real cause.
- After 2 failed fixes, stop. Remove the failed changes, re-read the code and list new possible causes.
- After 3 failed fixes, tell the user what you know and ask for help.

## Before you say "done"
- [ ] Every rule above that applies is followed.
- [ ] Code was run and tests passed. Show the command and result.
- [ ] If you could not run it, say "NOT TESTED" and why.

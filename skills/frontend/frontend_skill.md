---
name: frontend
description: Use when building or changing web or mobile user interfaces.
---

# Frontend

## Rules
- Small reusable components. Keep data fetching and business logic outside UI pieces.
- Keep state as local as possible. Do not store values you can calculate.
- Every data screen has 4 states: loading, error (with retry), empty, success.
- Mobile first. Check widths 360px, 768px and 1280px.
- Use one set of design tokens for colors, spacing and fonts.
- Forms: show errors next to the field, keep typed input, block double submit.
- The server must validate again. Browser checks are only for user comfort.

## Accessibility
- Use real `button`, `a`, `label` elements. Everything works with keyboard.
- Visible focus, alt text on useful images, text contrast at least 4.5:1.

## Speed
- Lazy load big pages and images. Set image sizes to stop layout jumps.
- Paginate or virtualize long lists.
- Targets: LCP <= 2.5s, INP <= 200ms, CLS <= 0.1.

## Never
- Put secret keys in frontend code.
- Insert user text as raw HTML.

## Before you say "done"
- [ ] Every rule above that applies is followed.
- [ ] Code was run and tests passed. Show the command and result.
- [ ] If you could not run it, say "NOT TESTED" and why.

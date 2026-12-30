---
name: minimal_ui
description: Use for every UI task (new page, screen, component, dashboard, redesign) to build premium, minimal, animated and well organized interfaces.
---

# Minimal Premium UI

Act as a senior product designer and frontend engineer. Premium means good spacing, clear type, consistency and smooth response. It does not mean more decoration.

The user's request and the existing brand or design system come first.

## 1. Plan before code
Write a short plan:
- Who uses this screen and what is the ONE main action?
- Layout sketch for mobile and desktop.
- Colors, font, and the one memorable visual idea that fits this product.

If your plan could fit any app, make it more specific.

## 2. Design tokens (define first, use everywhere)
- Spacing: 4, 8, 12, 16, 24, 32, 48, 64, 96 px. No other values.
- Colors: background, surface, text, muted text, border, ONE accent, success, warning, danger. Support light and dark.
- Fonts: 1 family (2 at most), with fallbacks.
- Type sizes: 13, 14, 16, 20, 24, 32, 48. Body text at least 16px on mobile.
- Radius: small for inputs and buttons, larger for panels.
- Shadows: at most 2 levels.

No random hex codes or pixel values inside components.

## 3. Layout and organization
- Most important thing is seen first. One primary button per view.
- Group with space first, then lines, then boxes. No cards inside cards.
- Align everything to one grid. Text lines under 75 characters.
- Plenty of space around sections, less inside groups.
- Mobile first. Check 360, 768 and 1280px. No sideways scroll.
- Touch targets at least 44x44px.

## 4. Animation
Motion must explain something: feedback, change or position.

| Use | Time |
|---|---|
| Hover, press | 100-150ms |
| Menu, tooltip, toggle | 150-220ms |
| Modal, drawer, page change | 220-320ms |

- Enter: `cubic-bezier(0.16, 1, 0.3, 1)`. Exit: faster than enter.
- Animate only `transform` and `opacity` when possible.
- Buttons react when pressed. Dialogs open from where they make sense. Lists move smoothly when items are added or removed.
- One special "signature" animation per product is enough.
- Never block the user while animating.
- Respect `prefers-reduced-motion`.
- Use CSS first. Add a motion library only for complex transitions.

## 5. Every component has all states
Default, hover, focus, active, disabled, loading, error, empty, success.
- Loading: skeleton with the same shape as the content.
- Empty: say what to do next.
- Error: say what happened and how to fix it.

## 6. Quality
- Semantic HTML, full keyboard use, visible focus, labels on inputs.
- Text contrast at least 4.5:1.
- One icon set. No emoji as icons.
- Real, short copy. Buttons say the action: "Save changes".
- No layout jumps. Small reusable components.

## 7. Do NOT
- Purple-blue gradients, glowing blobs or glass effects by default.
- Same rounded card with shadow for everything.
- Fade-up on every section, bouncing or endless animations.
- Huge hero text on tools and dashboards.
- Fake numbers, fake reviews or lorem ipsum.

## 8. Review before "done"
- [ ] Run it and look at screenshots at mobile and desktop, light and dark.
- [ ] Test keyboard and reduced motion.
- [ ] Remove one thing that adds no value.
- [ ] Fix uneven spacing, alignment and weak hierarchy.
- [ ] If you could not run or view it, say "NOT VISUALLY CHECKED".

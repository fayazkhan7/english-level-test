# Lingua — English Proficiency Assessment

Lingua is a static, local-first English assessment built with React and Vite. It asks 50 stratified
questions across CEFR A1–C2, estimates a CEFR level with an explicit difficulty-aware mastery rule,
reports an indicative IELTS band range with limitations, and generates data-driven learning
recommendations. Everything runs in the browser; there is no backend, API, database, or real account system.
A client-side demo login gate sits in front of the app.

Created and maintained by **Fayyaz Khan** — [fayazkhanisf@gmail.com](mailto:fayazkhanisf@gmail.com).

## Features

- 50-question stratified assessment (A1–C2), per-question countdown timers (20/25/30 s default, 40/50/60 s extended), draft persistence, and leave-test confirmation.
- CEFR placement: each level needs at least 5 answered items and 70% accuracy (`correct / answered`); lower levels are prerequisites; unanswered items never count as correct.
- Indicative IELTS mapping only for B1–C2 (`4.0–5.0`, `5.5–6.5`, `7.0–8.0`, `8.5–9.0`); A1/A2 receive no fabricated band. Listening, Reading, Writing, and Speaking are reported as **Not assessed**.
- Review every answer, per-level and per-category breakdown, strongest/weakest areas, confidence and evidence coverage.
- Local history (up to 50 attempts) with side-by-side comparison, delete, and clear.
- Learning recommendations generated from the result's level and category evidence.
- Top navigation across all nine destinations: Dashboard, Start Test, My Results, Learning Materials, Recommendations, CEFR Guide, IELTS Guide, Settings, and About. The collapsed menu traps focus, closes on Escape or route change, locks background scroll, and restores focus.
- Demo login page with a split layout: a restrained 3D letters-to-FLUENCY scene (FLUENCY blocks assembled above A1–C2 steps with soft depth grid) and a minimal sign-in card with show/hide password, error, loading, and theme selector. Session-only access control; see [Demo login and access gate](#demo-login-and-access-gate).
- Home page with a layered hero backdrop, a single primary start/resume action, a labelled sample question kept outside the exam bank, an interactive A1–C2 level explorer, a three-step explanation, and real saved progress only.
- Learning Materials library of PDF guides and YouTube lessons with search, type and CEFR level filters, plus an admin publishing page that commits updates to GitHub through the Git Data API. See [Learning Materials and admin publishing](#learning-materials-and-admin-publishing).
- CEFR Guide, IELTS Guide, Settings (White, Black, or Blue theme with safe migration of old theme values, animation preference, timer mode, clear history, reset), and About pages.
- Custom SPA fallback for static GitHub Pages hosting.

## Demo login and access gate

- Demo credentials: **Username `admin`**, **Password `12345`**. The login card shows them below the button.
- Every route is protected. Unauthenticated visits (direct links, refresh, typed URLs, or browser Back) render only the login page; app navigation and protected content are never mounted first. After sign-in, Lingua opens the originally requested route, or the Dashboard when there is no saved destination.
- **Log out** in the top navigation clears only the demo session and returns to `/login`.
- **This is a client-side demo gate, not real security.** The credentials ship in frontend code and anyone with access to the browser or bundle can bypass the gate. Do not use it to protect sensitive data or as a real account system.
- The session marker lives in `sessionStorage` under `lingua:demo-session:v1`. It is not written to `localStorage`; existing history, draft, and settings data are untouched.

## Design system

- **Three themes**: White (clean light surfaces), Black (near-black surfaces with light ink), and Blue (blue-tinted surfaces with a cobalt accent). Shared spacing, type, radius, shadow, and motion scales live in `src/styles/tokens.css`; no third-party assets are requested at runtime. Old theme values (`light`, `daylight`, `sepia`, `dark`, `midnight`, and `system`) migrate safely to the nearest supported theme on load.
- **Typography**: self-hosted Inter Variable for text and Bricolage Grotesque for display, both bundled as woff2 files under `src/assets/fonts/` with system fallbacks.
- **Stylesheets**: `tokens.css` (variables and themes), `base.css` (reset, typography, tables, mobile cards), `components.css` (buttons, cards, badges, progress, level scale, modal), `pages.css` (setup, exam, results, guides, settings, about), `lingua.css` (shell, top navigation, footer, home), `login.css` (login gate and 3D artwork), `materials.css` (learning library and admin publishing), and `animations.css` (motion layer).
- **Motion**: short page and scroll reveals, hover/press feedback, chart growth, score ring draw and number count-up. Motion is disabled under `prefers-reduced-motion` and the in-app reduced-motion setting, and pauses while the tab is hidden. Exam options respond instantly (opacity-only transitions capped at 120 ms, no stagger).
- **Accessibility**: semantic landmarks, skip link, visible focus styles, 44 px minimum touch targets, responsive stacked tables on small screens, and no horizontal overflow from 360 px to 1440 px.

## Getting started

```bash
npm install
npm run dev        # local development server
npm test           # Vitest unit + UI tests
npm run validate:questions
npm run build      # production build in dist/
npm run preview    # preview the production build
npm run check      # validate questions + tests + build
```

## Scoring and psychometrics

Scoring is split into small modules under `src/engine/`: `questionEvaluator`, `scoreCalculator`,
`cefrEstimator`, `itemDifficulty`, `psychometricEngine`, `ieltsEstimator`, and `resultFormatter`.

- **Overall accuracy** = correct ÷ answered. Unanswered items are excluded and never marked correct.
- **CEFR mastery** at a level requires `answered ≥ 5` and `correct / answered ≥ 0.70`, evaluated with integer-safe arithmetic.
- **Placement** is the highest level whose entire prefix of levels meets the mastery rule. If A1 mastery is not established, the result is reported at the A1 floor as explicitly *not yet mastered*.
- **Difficulty parameters** in the question bank (`difficultyParameter`) are provisional design priors derived from CEFR level and author difficulty labels. They are **not calibrated IRT/Rasch parameters**; the supplementary ability estimate is uncalibrated and does not override the mastery rule.
- **IELTS confidence** combines answered count (30%), difficulty coverage (25%), consistency (25%), and skill evidence (20%). Because no direct IELTS skill tasks exist, skill evidence is always 0, so high confidence is unreachable.

## Learning Materials and admin publishing

- **Public library** at `/materials`: loads `materials.json` from the site and lists published PDFs and YouTube videos with title, description, CEFR level, search, type filter, and level filter.
- **Admin page** at `/admin`: add, edit, or delete PDFs and YouTube links. Changes stage in the browser tab until **Publish changes** succeeds. Valid uploads are `.pdf` files up to 25 MB with a real PDF header; YouTube links must be valid `youtube.com` or `youtu.be` URLs and are stored in canonical watch form. Titles and descriptions are sanitized plain text.
- **Publishing without a backend**: the admin page uses the GitHub Git Data API to upload new PDF blobs, write `public/materials.json`, add PDFs under `public/materials/`, delete removed PDFs, and update `main` with a single commit (`force: false`). GitHub Pages then redeploys the static site so visitors see the changes. The page shows upload progress, errors, and a published status with a commit link.
- **Token setup**: create a **fine-grained personal access token** on GitHub limited to this repository with **Contents: Read and write** permission. Paste it into the admin page at runtime. The token is held only in the current tab's memory: it is never saved to localStorage/sessionStorage, written to code or commits, or included in logs/errors. `admin` / `12345` login only opens the page; it does not grant write access.
- **Files**: `public/materials.json` is the published index (empty by default), and `public/materials/` holds published PDF files. The deploy workflow copies both into the built site.

## Deployment to GitHub Pages

The project is configured for a project site at `https://<user>.github.io/english-level-test/`.

1. Push the repository to GitHub with the default branch `main`.
2. In the repository settings, open **Pages** and set **Source** to **GitHub Actions**.
3. The included workflow (`.github/workflows/deploy.yml`) validates the bank, runs tests, builds with `npm run build`, and deploys `dist/` on every push to `main`.
4. To deploy manually: run `npm run build`, then publish the contents of `dist/` to a `gh-pages` branch (or any static host) at the `/english-level-test/` path.

### Base path

- `vite.config.js` sets `base` to `/english-level-test/` for production builds and `/` for development/test.
- `index.html` uses `%BASE_URL%` for the favicon and the SPA redirect restore script, and applies the saved theme before first paint.
- `public/404.html` handles GitHub Pages' 404 response for deep links (for example `/english-level-test/results/<id>`), redirecting to `index.html?redirect=<path>`, which `index.html` restores before React boots. `public/.nojekyll` prevents Jekyll processing.

If you deploy at the domain root or rename the repository, update the production `base` in
`vite.config.js` and the redirect assumptions in `public/404.html` accordingly.

## Storage keys

Lingua stores data only in the current browser under versioned keys:

- `lingua:history:v1` — saved attempts (max 50)
- `lingua:draft:v1` — the single unfinished attempt
- `lingua:last-result:v1` — latest result shortcut
- `lingua:settings:v1` — theme, animations, timer mode
- `lingua:attempt-versions:v1` — version selection
- `lingua:sidebar:v1` — legacy sidebar state, kept so existing data is not orphaned (the sidebar was replaced by top navigation)

Session-only demo login state lives separately in `sessionStorage` under `lingua:demo-session:v1` and is cleared by **Log out** or when the browser tab closes. Legacy `english-level-test:*` entries are migrated on first load.

## Project structure

```
src/
  assets/fonts/ self-hosted Inter Variable and Bricolage Grotesque (woff2)
  auth/         AuthProvider (session-only demo gate) and route guards
  components/   brand, layout (top navigation shell + footer), auth artwork, home components, UI primitives
  data/         CEFR metadata and the stratified question bank (JSON)
  engine/       scoring, CEFR, IELTS, difficulty, recommendations, formatters
  hooks/        useExamSession (timers, drafts, submission)
  pages/        Login, Dashboard, TestSetup, Exam, Results, MyResults, Recommendations, LearningMaterials, AdminMaterials, guides, Settings, About
  services/     storageService (versioned localStorage), materialsService (validation/index), githubPublisher (Git Data API)
  settings/     SettingsProvider (theme, motion, timer preferences)
  styles/       tokens, base, components, pages, lingua shell, login, materials, animations
tests/          engine, storage, materials/admin publishing, and UI/functional tests
scripts/        question bank validation
public/         favicon, 404 fallback, .nojekyll, materials.json, materials/ PDFs
```

## Limitations

- Lingua is a self-assessment and learning tool, not an accredited certification or an official CEFR/IELTS score.
- The 50-question bank covers grammar, vocabulary, sentence structure, and sentence-level comprehension only; listening, speaking, writing, and IELTS-style reading are not assessed.
- Item difficulty parameters are provisional design priors, not empirically calibrated IRT parameters.
- Results and settings live in browser localStorage and do not sync between devices or browsers.
- The login gate is only a front-end demo overlay with fixed credentials in the bundle; it provides no real authentication, authorization, or data protection. Admin publishing depends entirely on the fine-grained GitHub token pasted at runtime, not on the demo login.
- Learning Materials changes take effect only after the GitHub commit triggers a successful GitHub Pages redeployment; there is no live backend.

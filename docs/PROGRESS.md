# Progress

_Last updated: 2026-12-24_

## Phase status

| Phase | Deliverable | Status | Done when |
|---|---|---|---|
| 0 | Setup, routing, theme, scripts | Done | Build, lint and tests pass |
| 1 | Domain logic and database | Not started | All examples in `domain.md` pass as tests |
| 2 | Question bank | Not started | CRUD and image survive a reload |
| 3 | Editor, timer, autosave | Not started | Refresh mid-attempt loses no more than 2 s of typing; timer stays correct |
| 4 | Self-scoring and history | Not started | One question holds 2+ attempts, one attempt holds 2+ scores |
| 5 | Progress and backup | Not started | Export, wipe, import restores everything including images |
| 6 | Polish | Not started | Keyboard use, mobile layout, empty and error states |

## Phase 0 — Setup, routing, theme, scripts

**Status: Done (2026-12-24).** Only Phase 0 is implemented. Every
not-yet-built feature screen says so plainly and contains no fake controls.

### What was built

- **Tooling and folders:** Vite 8, React 19, TypeScript 6.0.3 (`strict`, plus
  `noUncheckedIndexedAccess` and `verbatimModuleSyntax`), React Router 7,
  Vitest 5, Playwright 1.66, ESLint 10 flat config. Folders follow the outline:
  `src/app`, `src/features/{questions,writing,scoring,history,progress,settings}`,
  `src/domain`, `src/data`, `src/ui`, `tests/e2e`.
- **Scripts:** `dev`, `build`, `preview`, `typecheck`, `lint`, `test`,
  `test:e2e`. `build` runs the typecheck first; `test:e2e` builds before
  running Playwright.
- **Installed for later phases but not used yet:** `dexie` 4.4.7 and `zod`
  4.6.7 (both listed in the outline stack).
- **Routing (hash routing):** `/`, `/questions`, `/write/:attemptId`,
  `/score/:attemptId`, `/history`, `/progress`, `/settings`, plus a not-found
  screen. Actual URLs look like `/#/questions`. Each page sets its own browser
  tab title. `src/domain` and `src/data` are empty placeholders until Phase 1.
- **Layout:** shared header with brand link, primary navigation (`aria-current`
  on the active link), theme select and a keyboard "Skip to content" button
  that moves focus to `<main>`. The skip control is a button, not a
  `#main-content` anchor, so it cannot be mistaken for a hash route.
- **Theme:** System / Light / Dark select in the header, stored in
  `localStorage` under `writing-lab:theme`, system mode reacts to OS changes
  and stays in sync across tabs. A small inline script in `index.html` applies
  the saved theme before first paint so there is no wrong-theme flash.
- **Design tokens:** colours are CSS variables for light and dark themes, mild
  blue accent, no animations. Serif stack for headings and (later) writing
  text; sans-serif stack for controls; both include Vietnamese and Chinese
  fallbacks (Segoe UI, Noto, PingFang SC, Microsoft YaHei, Songti SC, SimSun).
- **Contrast:** every text/background pair in both themes was calculated; the
  lowest ratios are 5.30:1 (light accent on accent-soft) and 6.82:1 (dark
  accent on accent-soft), so all pass WCAG AA for normal text.

### Key files

```
index.html                     theme bootstrap, meta, favicon link
src/main.tsx                   React entry
src/app/routes.tsx             route table
src/app/router.ts              createHashRouter(routes)
src/app/AppLayout.tsx          header, nav, theme select, skip button, <main>
src/app/HomePage.tsx           home screen
src/app/NotFoundPage.tsx       404 screen
src/app/theme.ts, useTheme.ts  theme logic and hook
src/app/ThemeToggle.tsx        theme select
src/app/usePageTitle.ts        per-screen document title
src/app/styles.css             theme tokens and layout styles
src/features/*/                one screen component per area (Phase 0 notices)
src/ui/PhaseNotice.tsx         honest "not built yet" panel
src/app/*.test.ts(x)           Vitest unit tests
tests/e2e/shell.spec.ts        Playwright smoke tests
```

### Verification (verify-build skill)

All commands were run on the final code.

| Check | Command | Result |
|---|---|---|
| Typecheck | `npm run typecheck` | Pass, no errors |
| Lint | `npm run lint` | Pass, no warnings |
| Unit tests | `npm test` | Pass: 2 files, 16 tests |
| Production build | `npm run build` | Pass: 39 modules; `dist/index.html` 1.48 kB, CSS 6.38 kB, JS 316.95 kB (gzip 100.06 kB) |
| Playwright e2e | `npm run test:e2e` | Pass: 14 tests (7 cases x desktop Chromium and Pixel 7 mobile Chromium) |
| Running-app walkthrough | Dev server + headless Chromium script | All routes, reload, back/forward, deep links and theme persistence worked; zero console or page errors; desktop and mobile screenshots reviewed |
| Contrast | Node calculation of theme colour pairs | All 15 pairs pass AA (see above) |

E2E coverage in `tests/e2e/shell.spec.ts`:

- home renders, nav items and active state are correct, no console errors;
- clicking, deep-linking and reloading every route; not-found route and
  "Back to home";
- browser back and forward;
- keyboard skip button moves focus to main content;
- no horizontal overflow at desktop and mobile viewports;
- theme follows the OS, explicit Light/Dark overrides persist after reload,
  returning to System follows OS changes again, and the saved theme is applied
  even when the app bundle is blocked from loading.

Note: the built-in desktop browser pane was not connected in this session
("No desktop browser is connected"), so the running-app walkthrough was done
with Playwright-driven Chromium against the Vite dev server instead.

### Not verified

- Firefox, Safari/WebKit and real mobile browsers (only Chromium).
- Physical phones/tablets (mobile is a Pixel 7 viewport emulation only).
- Actual rendering of Vietnamese and Chinese text on each OS; the font stacks
  declare fallbacks, but diacritics/Han glyphs were not inspected per platform.
- Screen-reader announcements (semantics, labels and focus order were checked,
  but no screen reader was run).

### Assumptions and spec notes

1. Hash routing means the outline's `/questions` etc. are hash paths
   (`/#/questions`).
2. Lint tooling was not named; ESLint 10 + typescript-eslint + React hooks and
   refresh rules are used.
3. TypeScript is pinned to 6.0.3 because typescript-eslint 8.77 supports
   `< 6.1.0`; TypeScript 7.1.2 is the current latest but is not supported yet.
4. `Rubric.rounding` still needs a concrete shape; decide in Phase 1.
5. The mock writing band formula will be a pure Phase 1 function even though
   the mock test screen is a nice-to-have.
6. Detailed timer rules (count-up, pause, deadline) are settled in Phase 3.
7. Counting will use Unicode letters/digits (`\p{L}`, `\p{N}`) in Phase 1.
8. Theme preference lives in `localStorage`; where the "last backup" date
   lives is decided in Phase 5.

## How to run

On this machine PowerShell blocks `npm.ps1`, so the commands below use
`npm.cmd`. If plain `npm` works in your terminal, use that instead.

```
npm.cmd install
npm.cmd run dev
```

Open <http://localhost:5173/>. Other commands:

```
npm.cmd run typecheck
npm.cmd run lint
npm.cmd test
npm.cmd run build
npm.cmd run preview      # serves the production build on http://localhost:4173
npm.cmd run test:e2e     # builds, then runs Playwright; first time: npx.cmd playwright install chromium
```

## What to check yourself (Phase 0)

1. Home shows the title "Writing Lab", a calm light layout and the primary
   navigation: Home, Questions, History, Progress, Settings.
2. Click through every nav item and use the browser Back/Forward buttons.
   Unbuilt screens show a "This screen is not built yet" notice.
3. Change **Theme** to Dark, then Light, then System. Reload: the choice is
   remembered and the page does not flash the wrong theme.
4. Refresh on `/#/questions` and open `/#/write/demo-1` directly.
5. Open an unknown address such as `/#/nope`; use "Back to home".
6. Press Tab once and check "Skip to content" appears; press Enter and confirm
   focus moves to the page content.
7. Narrow the window or use a phone-sized viewport; navigation wraps cleanly
   with no sideways scrolling.

## Next phase

Phase 1 — Domain logic and database: presets, IELTS rubric, configurable
rounding, counting, timer rules, Dexie schema/repositories, with every
example in `.agents/rules/domain.md` covered by tests. Not started; waiting for
approval.

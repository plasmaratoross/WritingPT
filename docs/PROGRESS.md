# Progress

_Last updated: 2026-12-24_

## Phase status

| Phase | Deliverable | Status | Done when |
|---|---|---|---|
| 0 | Setup, routing, theme, scripts | Done | Build, lint and tests pass |
| 1 | Domain logic and database | Done | All examples in `domain.md` pass as tests |
| 2 | Question bank | Done | CRUD and image survive a reload |
| 3 | Editor, timer, autosave | Done | Refresh mid-attempt loses no more than 2 s of typing; timer stays correct |
| 4 | Self-scoring and history | Not started | One question holds 2+ attempts, one attempt holds 2+ scores |
| 5 | Progress and backup | Not started | Export, wipe, import restores everything including images |
| 6 | Polish | Not started | Keyboard use, mobile layout, empty and error states |

## Phase 0 — Setup, routing, theme, scripts

**Status: Done (2026-12-24).** Phases 0-3 are implemented; remaining
not-yet-built feature screens (scoring, history, progress, settings) still say
so plainly and contain no fake controls.

### What was built

- **Tooling and folders:** Vite 8, React 19, TypeScript 6.0.3 (`strict`, plus
  `noUncheckedIndexedAccess` and `verbatimModuleSyntax`), React Router 7,
  Vitest 5, Playwright 1.66, ESLint 10 flat config. Folders follow the outline:
  `src/app`, `src/features/{questions,writing,scoring,history,progress,settings}`,
  `src/domain`, `src/data`, `src/ui`, `tests/e2e`.
- **Scripts:** `dev`, `build`, `preview`, `typecheck`, `lint`, `test`,
  `test:e2e`. `build` runs the typecheck first; `test:e2e` builds before
  running Playwright.
- **Dependencies:** `dexie` 4.4.7 was installed in Phase 0 and is used from
  Phase 1 onward; `zod` 4.6.7 is installed for Phase 5 import validation and
  is not used yet.
- **Routing (hash routing):** `/`, `/questions`, `/write/:attemptId`,
  `/score/:attemptId`, `/history`, `/progress`, `/settings`, plus a not-found
  screen. Actual URLs look like `/#/questions`. Each page sets its own browser
  tab title. `src/domain` and `src/data` were filled in Phase 1.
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
4. `Rubric.rounding` was given a concrete shape in Phase 1:
   `{ mode: 'down' | 'nearest', step: number }` (see below).
5. The mock writing band is a pure function in `src/domain/scoring.ts`.
6. Detailed timer rules (count-up, pause, deadline) are implemented and tested
   in `src/domain/timer.ts` (see Phase 1).
7. Counting uses Unicode letters/digits (`\p{L}`, `\p{N}`) and
   `\p{Script=Han}` for Han characters (see Phase 1).
8. Theme preference lives in `localStorage`; where the "last backup" date
   lives is decided in Phase 5.

## Phase 1 — Domain logic and database

**Status: Done (2026-12-24).** No feature screen changed in this phase: it adds
the pure rules and the local database that later screens use.

### What was built

- **Entity types (`src/domain/models.ts`):** WritingType, Rubric, Criterion,
  Question, Attempt, Score and snapshot types from the outline. Timestamps are
  epoch milliseconds (`number`). `Score.comments` is a
  `Record<criterionId, string>` so notes and evidence stay attached to each
  criterion.
- **Counting (`src/domain/count.ts`):** word count splits on whitespace and
  counts tokens with at least one Unicode letter or digit (`\p{L}`, `\p{N}`);
  characters mode counts Han characters only (`\p{Script=Han}`);
  `isBelowMinimum` is a warning flag and never a submission block.
- **Scoring (`src/domain/scoring.ts`):** one configurable
  `roundScore(value, { mode: 'down' | 'nearest', step })`. `taskBand`,
  `mockWritingBand` and `rubricOverall` all go through it. IELTS uses
  `{ mode: 'down', step: 0.5 }`; custom rubrics pass their own scale, step and
  rounding. Criterion values are checked against the rubric scale and step.
  `APP_ESTIMATE_LABEL = 'App estimate'` is exported for the UI label.
- **Presets (`src/domain/presets.ts`):** the four writing types from
  `domain.md` and three rubrics:

  | Writing type | Minutes | Minimum | Unit | Rubric |
  |---|---|---|---|---|
  | Academic Task 1 (describe a visual) | 20 | 150 | words | IELTS Task 1 |
  | General Training Task 1 (letter) | 20 | 150 | words | IELTS Task 1 |
  | Task 2 (essay) | 40 | 250 | words | IELTS Task 2 |
  | Free writing | 30 (pre-filled, user can change) | none (0) | words | Free writing |

  IELTS Task 1 criteria: Task Achievement, Coherence and Cohesion, Lexical
  Resource, Grammatical Range and Accuracy. IELTS Task 2 swaps the first for
  Task Response. All rubrics use whole bands 0-9 (step 1) and half-band-down
  rounding. Hints are short original self-check questions, not official band
  descriptors; `IELTS_REFERENCE_URL` points to <https://ielts.org/>.
- **Timer (`src/domain/timer.ts`):** pure rules that always compute from the
  stored `deadlineAt` (or `startedAt` for count-up) plus a supplied `now`:
  - `getTimerStatus` returns remaining time, overtime, elapsed time, the 5 and
    1 minute `warning`, `isOvertime` (practice at or past zero) and `locked`
    (exam at or past zero).
  - `pauseTimer` / `resumeTimer` are practice-only. Pause stores `pausedAt`;
    resume shifts `deadlineAt` by the paused duration (count-up shifts
    `startedAt` instead). Pausing in exam mode throws.
  - `formatClock` formats M:SS (H:MM:SS from one hour); countdown rounds up,
    elapsed and overtime round down.
- **Snapshots (`src/domain/snapshots.ts`):** copy helpers for question, type
  and rubric (deep copies of tags, hints, criteria and rounding).
- **Database (`src/data/db.ts`):** Dexie database `writing-lab`, schema
  version 1, tables `writingTypes`, `rubrics`, `questions`, `attempts`,
  `scores`, with indexes for the planned lookups (`typeId`, `*tags`,
  `questionId`, `parentAttemptId`, `attemptId`, dates and statuses). Built-in
  rubrics and writing types are seeded once by Dexie's `populate` event on
  first creation. `src/main.tsx` opens the database at startup.
- **Repositories (`src/data/`):** CRUD for rubrics, writing types and
  questions (an image `Blob` is stored and can be removed with a `null`
  patch); attempts (`createAttempt`, `updateDraft`, `submitAttempt`, list by
  question or all); append-only scores (`addScore`, `listScores`). Guards:
  - submitted attempts reject `updateDraft` (text is immutable);
  - submitting twice is rejected;
  - submission never checks the minimum length;
  - a rubric used by a writing type, or a type used by a question, cannot be
    deleted;
  - `addScore` rejects an `overall` that disagrees with the rubric snapshot;
  - there is no score update function, so re-scoring only appends.
- **No new dependencies:** database checks run in real Chromium IndexedDB via
  a small harness page under `tests/browser/`, served by Vite dev on port
  5174; Playwright now starts that server alongside the preview server (4173).

### Key files

```
src/domain/models.ts            entity and snapshot types
src/domain/count.ts             words, Han characters, minimum warning
src/domain/scoring.ts           roundScore, taskBand, mockWritingBand, rubricOverall
src/domain/presets.ts           built-in writing types, rubrics, hints
src/domain/timer.ts             timer status, pause/resume, exam lock, formatting
src/domain/snapshots.ts         snapshot copy helpers
src/domain/*.test.ts            70 Vitest tests (count, scoring, timer, presets, snapshots)
src/data/db.ts                  Dexie schema v1 and first-run seeding
src/data/{rubrics,writingTypes,questions,attempts,scores}.ts
src/data/ids.ts, index.ts       id helper and barrel exports
tests/browser/data-harness.*    real-browser IndexedDB checks
tests/e2e/data-layer.spec.ts    Playwright wrapper for the harness
```

### Verification (verify-build skill)

All commands were run on the final code unless noted.

| Check | Command | Result |
|---|---|---|
| Typecheck | `npm run typecheck` | Pass, no errors |
| Lint | `npm run lint` | Pass, no warnings |
| Unit tests | `npm test` | Pass: 7 files, 86 tests (70 domain + 16 app) |
| Production build | `npm run build` | Pass: 44 modules; JS 418.07 kB (gzip 132.12 kB), CSS 6.38 kB |
| Playwright e2e | `npm run test:e2e` | Pass: 16 tests (8 cases x desktop Chromium and Pixel 7 mobile Chromium), including the database harness on both |
| Running-app startup check | Vite dev server + headless Chromium | App opened `writing-lab`, seeded 4 writing types and 3 rubrics, a saved question survived a reload, zero console or page errors |
| GitHub Pages workflow | Changed in an earlier commit, not re-run for Phase 1 | Not re-verified here (see Next phase note) |

Where each rule and example in `.agents/rules/domain.md` is tested:

| Rule or example | Covered in |
|---|---|
| Presets table (minutes, minimums) | `src/domain/presets.test.ts` |
| IELTS criteria, Task Achievement vs Task Response, equal weight, 0-9, hints, ielts.org link | `src/domain/presets.test.ts`, `src/domain/scoring.test.ts` |
| 7, 6, 6, 7 -> 6.5 and 7, 6, 6, 6 -> 6.0 | `src/domain/scoring.test.ts` (`taskBand` and `rubricOverall`) |
| Mock band 6.0 and 7.0 -> 6.5 | `src/domain/scoring.test.ts` (`mockWritingBand`) |
| Configurable rounding, custom rubric scale/rounding | `src/domain/scoring.test.ts` |
| Word example -> 6 | `src/domain/count.test.ts` |
| Chinese example -> 5 | `src/domain/count.test.ts` |
| Under minimum warns and never blocks submission | `src/domain/count.test.ts` plus submit-short-text check in `tests/browser/data-harness.ts` |
| Remaining time from `deadlineAt`, pause stores `pausedAt`, resume shifts `deadlineAt` | `src/domain/timer.test.ts` plus persisted-timer check in the harness |
| Exam at zero locks; practice at zero shows overtime | `src/domain/timer.test.ts` plus persisted-timer check in the harness |
| Warnings at 5 and 1 minute | `src/domain/timer.test.ts` |
| Submitted text immutable; rewrite creates a new attempt with `parentAttemptId`; re-scoring adds a new score | `tests/browser/data-harness.ts` (real IndexedDB) |

The browser harness runs seven checks: seed presets, no duplicate seeds on
reopen, rubric/type CRUD with delete guards, question CRUD with tags and image
`Blob` surviving a reload, attempts with snapshots/autosave/submit lock/rewrite,
append-only scores with rubric snapshots, and persisted timer fields.

### Not verified

- Firefox and Safari/WebKit IndexedDB and `Blob` behaviour (Chromium only).
- Concurrent edits from several tabs; autosave conflict handling arrives with
  the editor in Phase 3.
- Schema upgrades beyond version 1 (only version 1 exists so far).
- Any feature UI using these repositories; screens arrive in Phases 2-6.
- The GitHub Pages deploy workflow was not re-run after Phase 1.

### Decisions and assumptions

1. Timestamps are stored as epoch milliseconds (`number`), formatted by the UI.
2. `Score.comments` is keyed by criterion id, matching the outline's risk note
   about keeping notes and evidence per criterion.
3. `Rubric.rounding` is `{ mode: 'down' | 'nearest', step: number }`. One
   function, `roundScore`, performs every rounding.
4. Free writing gets a 30 minute pre-filled default (the user can change it),
   no minimum, and its own built-in "Free writing rubric" (Clarity,
   Organisation, Development, Language; 0-9; half-band down) because the
   outline's WritingType requires a `rubricId`. **Flag:** adjust the rubric or
   default if you prefer a different free-writing setup.
5. Count-up practice resume shifts `startedAt` forward by the paused duration;
   countdown resume shifts `deadlineAt`. For count-up, `startedAt` is therefore
   the active-clock origin after a pause, not wall-clock start time.
6. A countdown is recognised by having `deadlineAt`; no separate timer-kind
   field was added to the data model.
7. Overtime and exam lock both apply at exactly zero. Warnings: 5 minutes or
   less gives `five-minutes`, 1 minute or less gives `one-minute`, zero gives
   no warning.
8. Additions beyond the minimum: `isBelowMinimum`, `formatClock`,
   `APP_ESTIMATE_LABEL`, snapshot helpers, delete guards, and an overall-score
   consistency check in `addScore`.

## Phase 2 — Question bank

**Status: Done (2026-12-24).**

### What was built

- **Pure helpers (`src/domain/questions.ts`, 14 tests):** `parseTags`
  (comma-separated, trimmed, inner spaces collapsed, case-insensitive
  dedupe), `filterQuestions` (every search token must appear in title, prompt
  or tags; accent- and case-insensitive; combines with the writing-type
  filter), `validateQuestionForm`, `draftFromForm` and
  `validateQuestionImage` (image type, non-empty, 5 MB limit).
- **Screen `/questions`:**
  - Question cards with writing-type badge, updated date, title, prompt, tags,
    image thumbnail and actions Start writing / Edit / Delete.
  - Search box, writing-type filter, clear-filters button and live
    "N of M shown" counter.
  - Inline add/edit form (`QuestionEditor`) with title, writing type, tags,
    prompt and optional image (preview, replace, remove). Required-field errors
    are shown inline with `aria-invalid`; saving goes through the Phase 1
    repositories.
  - Images are stored as `Blob`s and displayed by `BlobImage`, which creates
    and revokes object URLs inside an effect (safe under StrictMode).
  - Delete confirmation lives inside the card: focus moves to "Delete
    question", Cancel returns focus to Delete, and no `window.confirm` is
    used. A failed delete shows an error in the card.
  - Empty states for "No questions yet" and "No questions match your search",
    plus loading and load-error states with Try again.
- **Styles:** shared buttons (primary, secondary, ghost, danger, small), form
  fields, toolbar, cards, badges, tags, confirmation panel, empty and error
  panels. All new colour pairs pass WCAG AA (lowest 5.30:1).
- **Not included (nice-to-have):** random pick and favourites.

### Key files

```
src/domain/questions.ts, questions.test.ts
src/features/questions/QuestionsPage.tsx
src/features/questions/QuestionEditor.tsx
src/features/questions/QuestionCard.tsx
src/ui/BlobImage.tsx, src/ui/format.ts
src/app/styles.css
tests/e2e/questions.spec.ts
```

### Verification

| Check | Result |
|---|---|
| `npm run typecheck`, `npm run lint` | Pass |
| `npm test` at Phase 2 checkpoint | 100 passed (added 14 question helpers) |
| `npm run build` at Phase 2 checkpoint | Pass, 56 modules |
| Playwright (question bank + shell) at Phase 2 checkpoint | 22 passed on desktop and mobile Chromium |
| Question-bank e2e coverage | create with tags + image and reload; edit text/image/remove image and reload; cancel edit; search by title, prompt, tag and accent-free Vietnamese; no-match empty state and reset; type filter; inline validation; non-image rejection; delete confirm/cancel/focus/reload; no horizontal overflow on mobile |

Not verified for Phase 2: browsers other than Chromium, real phones, and
image formats beyond the PNG/SVG used in the tests.

## Phase 3 — Editor, timer, autosave

**Status: Done (2026-12-24).**

### What was built

- **Start flow:** every question card has "Start writing", which opens an
  inline `StartAttemptPanel` (question → choose mode). It offers Mode
  (Practice / Exam), Timer (Countdown / Count up) and Minutes (whole number
  1-600, pre-filled from the writing type; free writing defaults to 30 and can
  be changed). Pure `buildAttemptStart` and `validateTimerMinutes` live in
  `src/domain/attempts.ts` (6 tests): they snapshot the question and type and
  set `deadlineAt` only for a countdown.
- **Writing workspace `/write/:attemptId`:**
  - A sticky top bar (always visible, no animations): Practice/Exam badge,
    timer label and clock, live word or character count against the minimum
    ("Below minimum — you can still submit." / "Minimum met"), autosave state,
    Pause/Resume (practice only) and Submit attempt.
  - Question snapshot on the left (with image and tags), outline and notes
    panel below it, plain-text serif editor on the right (spellcheck on in
    practice, off in exam, read-only while submitting or locked). Below 880px
    the three panels stack in order: question, notes, editor.
  - Autosave at least every 750 ms while there are unsaved changes, plus an
    immediate flush on `visibilitychange` (hidden) and `pagehide`. The
    indicator shows Saving… / Saved / Not saved — retrying. A save that
    finishes after submission is ignored quietly.
  - Countdown warnings "5 minutes left" and "1 minute left" in a polite
    status region. Practice at zero shows "Overtime" with +MM:SS and keeps the
    editor editable. Exam at zero saves the latest text and locks (submits)
    automatically.
  - Manual submit asks inside the page ("Submit and lock" / "Keep writing",
    with the safe choice focused) and then switches to the read-only view.
  - Submitted view: "Submitted" badge, lock time, question snapshot, locked
    answer and notes, plus links "Score this attempt" (Phase 4 placeholder)
    and "Back to questions". No textarea is rendered for submitted text.
  - Unknown attempt ids show "Attempt not found"; load failures show an error
    with Try again.
- **Home `/`:** quick start link to the question bank and a "Continue a draft"
  list (title, type, mode, saved count, start time, Resume writing link), with
  loading, error and "No drafts yet" empty states.
- **Data safety:** `updateDraft` and `submitAttempt` now run their read and
  write inside a Dexie transaction, so simultaneous autosave and pause/resume
  patches merge instead of overwriting each other. The browser data harness
  includes a concurrent-patch check.
- **Not included (nice-to-have):** focus mode, font size, planning / writing
  / checking split and mock test. Rewrite and re-scoring UI belong to Phase 4
  (the data layer already supports `parentAttemptId` and append-only scores).

### Key files

```
src/domain/attempts.ts, attempts.test.ts
src/features/writing/StartAttemptPanel.tsx
src/features/writing/WritePage.tsx
src/features/writing/WritingWorkspace.tsx
src/features/writing/SubmittedAttemptView.tsx
src/features/writing/QuestionSnapshotPanel.tsx
src/app/HomePage.tsx
src/data/attempts.ts              (transactional draft updates)
tests/e2e/writing.spec.ts
```

### Verification

All commands were run on the final code.

| Check | Command | Result |
|---|---|---|
| Typecheck | `npm run typecheck` | Pass |
| Lint | `npm run lint` | Pass, no warnings |
| Unit tests | `npm test` | Pass: 9 files, 106 tests |
| Production build | `npm run build` | Pass: 64 modules; JS 450.93 kB (gzip 140.25 kB), CSS 19.19 kB (gzip 4.30 kB) |
| Playwright e2e | `npm run test:e2e` | Pass: 36 tests (18 cases x desktop Chromium and Pixel 7 mobile Chromium) |
| Running-app walkthrough | Dev server (port 5176) + headless Chromium | Real-time typing then reload kept all text and notes, autosave showed Saved, timer was 39:58 before and 39:58 after reload; mobile 390px had no sideways overflow, sticky bar at top 0; zero console errors and zero failed requests; screenshots reviewed in light and dark |

Writing e2e coverage in `tests/e2e/writing.spec.ts` (Playwright clock for
deterministic time):

- practice countdown: live count, minimum warning, autosave within 2 seconds,
  notes autosave without affecting count, saving on tab hide, reload restores
  text/notes/count/timer, 10-minute jumps move the clock by 10 minutes;
- warnings at 5 and 1 minutes, pause freezes the clock, refresh while paused
  stays paused, resume adds the paused time back, practice overtime at zero
  stays editable;
- exam mode: no Pause button, `spellcheck="false"`, warnings, crossing zero
  saves the unsaved text and locks automatically, submitted view survives a
  reload;
- count-up: elapsed time, pause excludes paused time, reload continues from
  the saved state, Home lists the draft and resumes it;
- manual submit confirmation (Keep writing keeps the draft; Submit and lock
  persists answer and notes, reload stays locked);
- unknown attempt id shows the not-found state.

The visual walkthrough also caught a desktop grid gap between the question and
notes cards; the left column was wrapped in its own sidebar and the full suite
was rerun afterwards. A contrast calculation over the new colours found the
lowest ratio is still 5.30:1 (light accent on accent-soft); all pass AA.

### Not verified

- Firefox/Safari and real phones; the mobile checks use Pixel 7 viewport
  emulation in Chromium only.
- Actual browser spellchecker display (the `spellcheck` attribute is tested,
  not the red underline UI), soft-keyboard behaviour on real phones.
- A real laptop sleep/hibernate; timer correctness across large time jumps and
  reloads is covered with the fake clock instead.
- Screen-reader announcements of timer warnings and autosave status (status
  regions exist; no screen reader was run).

### Decisions and assumptions

1. Count up is available in both modes. Exam count-up has no time limit and
   therefore never auto-locks; only manual submit locks it. Countdown is the
   default for both.
2. Autosave runs on a 750 ms interval while changes are pending (bounded well
   inside the 2 second rule even during continuous typing) and flushes
   immediately on tab hide and page leave.
3. Manual submit asks with an in-page confirmation; exam auto-lock at zero
   saves and submits without asking. Both persist the latest unsaved text,
   notes and count first.
4. Practice at zero shows "Overtime" and keeps the editor editable; exam at
   zero saves and switches to the read-only submitted view. Warnings are 5
   minutes and 1 minute (count-up has no warnings).
5. Auto-save and timer patches are transactional partial updates so they merge.
6. Timer tick is 250 ms but remaining time is always derived from the stored
   deadline; nothing is decremented.
7. Rewrite UI is planned for Phase 4; the submitted view currently links back
   to the question bank to start another attempt.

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

`test:e2e` needs ports 4173 (preview) and 5174 (dev server for the database
harness) free. If a stale server is left running, stop it before rerunning.

## What to check yourself (Phases 0-3)

Shell and theme:

1. Home shows "Writing Lab" with the five primary nav links and a working
   theme selector (Dark / Light / System remembered after reload).
2. Press Tab once; "Skip to content" appears and moves focus to the page
   content. An unknown address such as `/#/nope` offers "Back to home".

Question bank:

3. Open **Questions** → **New question**. Submitting empty shows inline errors.
   Add a question with title, writing type, tags, prompt and an image; reload
   and confirm card, tags and image are still there.
4. Edit it: change text, remove the image, save, reload; edit again, add an
   image, save, reload. Cancel on an edit leaves the question unchanged.
5. Search by a title word, a prompt word, a tag and an accent-free Vietnamese
   word (for example `tieng viet`); filter by writing type; a no-match search
   shows the empty state with working clear buttons.
6. Delete asks inside the card; Cancel keeps the question, Delete question
   removes it, reload confirms it is gone.

Writing workspace:

7. On a question card click **Start writing**, choose Practice + Countdown and
   start. Type: the word count updates live and the minimum warning stays
   non-blocking. Wait about a second, reload: text, notes, count and timer are
   restored.
8. Practice: Pause freezes the timer; Resume continues without counting the
   pause. With a short limit (for example 6 minutes) the 5-minute and
   1-minute warnings appear, and at zero the timer shows Overtime while the
   editor stays editable.
9. Exam: there is no Pause button and no spellcheck; with a 1-minute limit it
   saves and locks automatically at zero and shows "Submitted answer".
10. Manual submit asks inside the page: "Keep writing" returns to the editor,
    "Submit and lock" shows the read-only view; reload stays locked. "Score
    this attempt" opens the Phase 4 placeholder screen.
11. Home lists the draft under **Continue a draft**; **Resume writing** reopens
    it. On a narrow/phone viewport the question, notes and editor stack and
    the timer/count bar stays visible at the top with no sideways scrolling.

Commands:

```
npm.cmd test        # 9 files, 106 tests
npm.cmd run test:e2e  # builds, then 36 Playwright tests on desktop + mobile Chromium
```

## Next phase

Phase 4 — Self-scoring and history: rubric-based scoring screen (band per
criterion, notes/evidence per criterion, checklist hints, ielts.org link,
"App estimate" label), re-scoring appends a new score, history with filters
and comparison, and a "Rewrite" action that starts a new attempt linked to the
old one. Done when one question holds 2+ attempts and one attempt holds 2+
scores. Not started; waiting for approval.

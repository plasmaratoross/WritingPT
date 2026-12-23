# Progress

_Last updated: 2026-12-24_

## Phase status

| Phase | Deliverable | Status | Done when |
|---|---|---|---|
| 0 | Setup, routing, theme, scripts | Done | Build, lint and tests pass |
| 1 | Domain logic and database | Done | All examples in `domain.md` pass as tests |
| 2 | Question bank | Done | CRUD and image survive a reload |
| 3 | Editor, timer, autosave | Done | Refresh mid-attempt loses no more than 2 s of typing; timer stays correct |
| 4 | Self-scoring and history | Done | One question holds 2+ attempts, one attempt holds 2+ scores |
| 5 | Progress and backup | Done | Export, wipe, import restores everything including images |
| 6 | Polish | Done | Keyboard use, mobile layout, empty and error states |

## Phase 0 — Setup, routing, theme, scripts

**Status: Done (2026-12-24).** All phases 0-6 are now implemented; the
temporary `PhaseNotice` placeholder component was removed in Phase 6.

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

## Phase 4 — Self-scoring and history

**Status: Done (2026-12-24).**

### What was built

- **Scoring screen `/score/:attemptId`:**
  - Loads the attempt, the current rubric for its writing type (falling back
    to the newest saved score's snapshot) and its scores. Drafts are sent back
    to writing with a "still a draft" message and Resume writing link; unknown
    ids show "Attempt not found"; load failures show Try again.
  - Submitted text is read-only beside the rubric: Question and Submitted text
    on the left, rubric form on the right; stacked under 880px.
  - Rubric form: one fieldset per criterion with its original checklist hints,
    a Band select limited to the rubric's scale and step, and a "Notes and
    evidence" textarea per criterion (saved in `Score.comments` keyed by
    criterion id).
  - Live "App estimate" overall preview via `rubricOverall`; saving with
    missing bands shows an inline error. Error tags are comma-separated,
    deduplicated and saved to `Score.errorTags`.
  - IELTS rubrics link to <https://ielts.org/> with a note that hints are
    original self-checks, not official descriptors; custom rubrics show their
    own scale and step and no IELTS link.
  - Re-scoring never overwrites: saving resets the form, the button becomes
    "Save another score", and previous scores stay listed newest first with
    their own rubric snapshot, bands, notes, error tags and date. Score
    timestamps are kept strictly increasing so order is stable after reload.
- **History `/history`:**
  - Submitted attempts newest first with type, mode and Rewrite badges,
    submitted time, word/character count, number of scores and latest overall
    with the "App estimate" label; unscored attempts say "Not scored yet".
  - Actions: Score attempt / Score again, View text (read-only submitted
    view), and Rewrite. Rewrite opens an inline options panel (same shared
    `AttemptOptionsForm` as Start writing), creates a new draft linked by
    `parentAttemptId` from the old attempt's frozen question/type snapshots,
    and opens the writing workspace.
  - Filters: search across title, prompt and tags (accent-insensitive),
    writing type (from attempt snapshots), score status (all / scored / not
    scored), clear buttons, live "N of M shown"; empty states for no attempts
    and for no matches.
  - Side-by-side comparison: tick Compare on two attempts of the same question
    (other questions are disabled once one is selected). The panel compares
    the latest score of each attempt by criterion name, including across
    rubric versions, with each attempt's latest overall or "Not scored".
- **Pure helpers:** `rubricScaleValues`, `formatBand` (`scoring.ts`);
  `buildRewriteStart` (`attempts.ts`); `summarizeAttempts`,
  `filterAttemptSummaries`, `historyTypeOptions`, `compareAttempts`
  (`history.ts`); `listAllScores` repository.
- **Not included (nice-to-have):** text diff in the comparison.

### Key files

```
src/domain/history.ts, history.test.ts
src/features/scoring/ScorePage.tsx
src/features/history/HistoryPage.tsx
src/features/writing/AttemptOptionsForm.tsx   (shared by Start writing and Rewrite)
src/ui/useAsyncData.ts
src/ui/InlineConfirm.tsx
tests/e2e/scoring-history.spec.ts
```

### Verification (Phase 4 checkpoint)

| Check | Result |
|---|---|
| `npm run typecheck`, `npm run lint` | Pass |
| `npm test` | 124 passed (new history, rewrite, scale/format tests) |
| Playwright scoring/history + shell | 20 passed on desktop and mobile Chromium |
| Scoring e2e coverage | read-only text beside rubric; IELTS criteria, original checklist hints, ielts.org link; missing-band error; live App estimate; per-criterion notes and error tags; first score 6.0; second score 6.5; old score 6.0, notes and tags kept; both scores after reload |
| History e2e coverage | empty state; score from history; Rewrite panel with 10 minutes; two attempts on one question; Rewrite badge; second score 6.5; Compare checkboxes, hint, comparison table values (6.5 vs 6.0 overall, 6.0 vs 7.0 grammar), Clear comparison; search/type/score-status filters and empty state; draft scoring guard; unknown scoring id |

Not verified at this checkpoint: Firefox/Safari and real mobile devices.

## Phase 5 — Progress and backup

**Status: Done (2026-12-24).**

### What was built

- **Progress `/progress`:**
  - Empty state "No progress yet" when there are no submitted attempts.
  - Attempts per week: last 8 local Monday-based weeks, zero-filled, with
    count labels and accessible labels per column; plain CSS bars, no
    animation.
  - Band trend per criterion: `buildCriterionTrends` uses the latest score of
    each submitted attempt and matches criteria by name across rubrics. Drawn
    as an inline SVG line chart (no chart library) with rubric-based scale,
    coloured series (CSS variables for light/dark), point titles, a legend
    with latest bands, and an always-available data table captioned with the
    App estimate note.
  - Most frequent error tags: counted from the latest score of each submitted
    attempt, sorted by count then alphabetically, with bars and text counts;
    empty state when there are none.
  - Loading and error states with Try again.
- **Settings `/settings`:**
  - Appearance: Theme select shared with the header through `ThemeProvider`
    and `ThemeContext`; both selects stay in sync and the choice is still
    stored under `writing-lab:theme` with the same pre-paint bootstrap.
  - Writing types: list with details; inline add/edit form (name, default
    minutes 1-600, minimum count of 0 or more, count unit words/characters,
    rubric select); validation from `src/domain/settings.ts`; in-page delete
    confirmation; repository in-use guard shown as an error; empty state.
  - Rubrics: list with criteria, scale/step, rounding description and usage
    count; inline add/edit form with dynamic criteria rows (name and hints
    one per line, add/remove, at least one), minimum/maximum band, band step,
    rounding mode (round down or round to nearest) and rounding step.
    Validation covers required names, unique criterion names, scale order,
    step dividing the range evenly and a positive rounding step. Editing a
    rubric never changes saved scores. Delete uses in-page confirmation and
    shows the in-use guard error.
  - Backup (loaded lazily so Zod stays out of the main bundle):
    - Shows "Last backup: never." or the last backup date, highlighted as a
      warning when overdue. Home shows a "Back up your data" reminder when
      local data exists and there is no backup or it is at least 7 days old
      (`needsBackupReminder`), with a link to Settings; it disappears after an
      export.
    - Export backup (.json) downloads `writing-lab-backup-YYYY-MM-DD.json`
      with all five tables; images are stored as `{ type, base64 }` in
      questions and attempt snapshots. The last-backup time is saved in
      localStorage and a notice lists the counts.
    - Import a backup file parses JSON, validates the shape with Zod
      (`backupFileSchema`) and checks references (type to rubric, question to
      type, score to attempt), duplicate ids and score-overall consistency.
      Invalid files show a readable error and change nothing. Valid files show
      an in-page confirmation with date and counts ("Replace my data" /
      "Cancel", with Cancel focused); confirming replaces all tables in one
      Dexie transaction, cancelling leaves data untouched.
    - Clear all data asks in-page ("Delete everything" / "Cancel", Cancel
      focused) and wipes all five tables then restores the built-in presets in
      one transaction.
- **Pure helpers:** `weekStart`, `buildWeeklyAttemptCounts`,
  `buildCriterionTrends`, `buildErrorTagCounts` (`progress.ts`);
  `needsBackupReminder`, `backupFileName` (`backup.ts`); writing-type and
  rubric form validation, hint line parsing and rounding descriptions
  (`settings.ts`).
- **Data:** `src/data/backup.ts` (`exportBackup`, `parseBackup`,
  `applyBackup`, `importBackup`, `wipeDatabase`), `src/data/backupMeta.ts`
  (last-backup localStorage helpers) and `listAllScores`.
- **No new dependencies:** charts are inline SVG/CSS and JSON validation uses
  Zod, which was already in the stack. One bug found by e2e was fixed:
  `exportBackup` now reads inside the Dexie transaction and encodes images
  after it closes, avoiding "Transaction committed too early".

### Key files

```
src/domain/progress.ts, progress.test.ts
src/domain/backup.ts, backup.test.ts
src/domain/settings.ts, settings.test.ts
src/data/backup.ts, src/data/backupMeta.ts
src/features/progress/ProgressPage.tsx
src/features/settings/SettingsPage.tsx
src/features/settings/WritingTypesSection.tsx
src/features/settings/RubricsSection.tsx
src/features/settings/BackupSection.tsx
src/app/ThemeProvider.tsx, ThemeContext.ts
tests/e2e/progress-settings.spec.ts
```

### Verification (Phase 5 checkpoint and final)

| Check | Result |
|---|---|
| `npm run typecheck`, `npm run lint` | Pass |
| `npm test` | 13 files, 151 tests pass |
| `npm run build` | Pass, no chunk-size warning: main JS 460.00 kB (gzip 143.17 kB), CSS 29.50 kB (gzip 5.96 kB); lazy chunks Settings 20.72 kB, BackupSection 99.55 kB (gzip 28.34 kB), Score 10.27 kB, Progress 9.85 kB, History 9.37 kB |
| Playwright (progress/settings) | 3 cases passed on desktop and mobile Chromium (plus the full 52-test suite) |
| Progress e2e coverage | empty state; two scored attempts on one question; 8 week columns with current week = 2 attempts; SVG chart + 4-series legend + data table values (Task Response 7.0/7.0, Grammar 6.0/7.0) + App estimate caption; error tags "article" 2 times then "cohesion" 1 time; survives reload; no horizontal overflow |
| Settings e2e coverage | theme select synced with header; new rubric validation and creation (custom 1-5 scale, 0.5 step, round to nearest); new writing type with 80-character minimum and the custom rubric; survives reload; Chinese text counts 5 / 80 characters; custom rubric scoring shows 1.0-5.0 options, 4.5 overall, no ielts.org link; in-use rubric delete error and Cancel |
| Backup e2e coverage | Home reminder before any backup; export download validated in the test (app/version, 4 types, 3 rubrics, 1 question with base64 PNG, attempt snapshot image, 1 score with overall, notes and error tags); status changes to recent backup and Home reminder disappears; cancel wipe keeps data; confirm wipe empties questions/history/progress and restores 4 types + 3 rubrics; invalid JSON and wrong-shape files rejected; import asks first, Cancel keeps wiped state; Replace restores question, image (naturalWidth 1), tags, history score, notes, error tag, progress table/legend and week count |

Not verified at this checkpoint: Firefox/Safari and real mobile devices; very
large images in backups (tested with a 1x1 PNG).

## Phase 6 — Polish

**Status: Done (2026-12-24).**

### What was built

- **Keyboard and focus:**
  - `AppLayout` now scrolls to the top and moves focus to `<main>` on
    client-side navigation, while initial page load does not steal focus (the
    Skip to content control stays the first Tab stop).
  - Shared `InlineConfirm` component: captures the opener, focuses the
    confirm button for deletes or the safe Cancel button for destructive
    import/wipe actions, and returns focus to the opener on Cancel. Used in
    Settings; question-bank and submit confirmations manage focus similarly.
  - New forms have labelled controls and inline errors connected with
    `aria-invalid` and `aria-describedby`; notices use `role="status"` and
    errors use `role="alert"`.
- **Loading, empty and error states:**
  - `useAsyncData` provides loading, ready and error-with-retry states for
    Score, History, Progress and Settings.
  - Every list has an empty state (drafts, question bank and search,
    previous scores, history and filtered history, progress, charts, error
    tags, settings lists, backup never exported).
  - Top-level `ErrorBoundary` shows a friendly fallback ("Something went
    wrong", Reload Writing Lab, Back to home) if a render error ever occurs.
- **Mobile layout:** new screens stack cleanly at phone widths; wide tables
  and the trend chart scroll inside their own containers while the page
  itself never scrolls sideways; settings rows, history cards, scoring fields
  and progress charts have narrow-screen rules.
- **Bundle and cleanup:** Score, History, Progress and Settings routes are
  lazy-loaded with matching loading fallbacks; Backup (with Zod) is a separate
  lazy chunk. The obsolete `PhaseNotice` placeholder was removed; every
  outline screen is implemented.
- **Tests:** `tests/e2e/polish.spec.ts` covers the skip link, Tab order into
  page content, focus after route navigation, Enter opening the question
  editor with focus in Title, one `h1` per screen, empty states and no
  sideways overflow on every route including not-found states.
- **Not included (nice-to-have from the outline):** mock test (Task 1 +
  Task 2, 60 min), focus mode, font size, planning/writing/checking timer
  split, question random pick and favourites, Markdown export of one attempt,
  and text diff in the comparison.

### Key files

```
src/app/AppLayout.tsx          route-change scroll + focus
src/app/ErrorBoundary.tsx      top-level fallback
src/app/routes.tsx, lazyPages.tsx, LoadingScreen.tsx
src/ui/InlineConfirm.tsx
src/ui/useAsyncData.ts
src/app/styles.css             responsive rules for scoring, history, progress, settings
tests/e2e/polish.spec.ts
```

### Final verification (all phases, final code)

| Check | Command | Result |
|---|---|---|
| Typecheck | `npm run typecheck` | Pass |
| Lint | `npm run lint` | Pass, no warnings |
| Unit tests | `npm test` | Pass: 13 files, 151 tests |
| Production build | `npm run build` | Pass, no warnings: main JS 460.00 kB (gzip 143.17 kB); lazy chunks History 9.37 kB, Progress 9.85 kB, Score 10.27 kB, Settings 20.72 kB, BackupSection 99.55 kB (gzip 28.34 kB) |
| Playwright e2e | `npm run test:e2e` | Pass: 52 tests = 26 cases x desktop Chromium and Pixel 7 mobile Chromium |
| Production preview walkthrough | `vite preview` (port 4177) + headless Chromium | Desktop: scoring form, two saved scores, history comparison, progress charts, settings and home backup reminder reviewed in screenshots. Mobile 390px: scoring, progress, history and settings; no sideways overflow (390 = 390) and zero console errors or failed requests |
| Contrast | Node calculation of colour pairs | All text pairs checked pass WCAG AA; lowest remains 5.30:1 (light accent on accent-soft). Chart series colours are also at least 4.5:1 against their surfaces |

E2E suite totals by file (each run on desktop and mobile): shell 7, database
harness 1, question bank 4, writing workspace 6, self-scoring and history 3,
progress/settings/backup 3, polish 2 = 26 cases, 52 tests.

### Not verified

- Firefox and Safari/WebKit; iOS Safari download/Blob/IndexedDB quirks.
- Physical phones and tablets (mobile uses Pixel 7 viewport emulation in
  Chromium).
- A real screen reader (focus order, labelling and live regions were tested
  programmatically).
- The browser's visible spellchecker underline; real OS file picker dialogs
  (Playwright sets files and captures downloads programmatically).
- Very large backups or hundreds of questions/attempts/weeks of history
  (charts render all loaded points without pagination).
- A real laptop sleep/hibernate (timer jumps are tested with Playwright's fake
  clock).

### Decisions and assumptions

1. Scoring and re-scoring always use the writing type's current rubric; old
   scores keep their own rubric snapshot. If the current rubric is missing,
   the newest score's snapshot is used.
2. History lists submitted attempts only; drafts stay on Home. Filters use
   attempt snapshots, so editing a question or type does not rewrite history.
3. Comparison matches criteria by name across rubric versions and compares the
   latest score of each attempt; it does not diff the texts.
4. Progress trends use the latest score of each submitted attempt; error tag
   counts also come from those latest scores. Weeks start on local Monday.
5. Import replaces all current data after an in-page confirmation; wiping
   restores the four built-in writing types and three built-in rubrics.
   Backups do not include the theme or last-backup time in localStorage.
6. Backup JSON images are `{ type, base64 }`; the backup file name uses the
   local export date. Last-backup time is stored separately in localStorage.
7. Nice-to-have features listed above (mock test, focus mode, font size,
   timer split, random pick, favourites, Markdown export, text diff) were not
   implemented.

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

## What to check yourself (all phases)

Shell and theme:

1. Home shows "Writing Lab" with the five primary nav links and a theme
   selector. Changing the theme in the header and in Settings keeps both in
   sync and survives a reload. With no data, Home shows "No drafts yet" and
   no backup reminder.
2. Press Tab once: "Skip to content" appears and Enter moves focus into the
   page. After clicking a nav link, focus moves to the new screen's content.
   An unknown address such as `/#/nope` offers "Back to home".

Question bank:

3. Open **Questions** → **New question**. Submitting empty shows inline errors.
   Add a question with title, writing type, tags, prompt and an image; reload
   and confirm card, tags and image are still there. Edit/remove/re-add the
   image, search by words/tags/accent-free Vietnamese, filter by type, and
   delete with the in-page confirmation (Cancel keeps it).

Writing workspace:

4. On a question card click **Start writing**, choose Practice + Countdown.
   Word/character count updates live; wait about a second and reload: text,
   notes, count and timer come back. Pause/Resume freezes and shifts the timer;
   the 5- and 1-minute warnings and practice Overtime work (try 6 minutes).
5. Exam has no Pause button and no spellcheck; with a 1-minute limit it saves
   and locks automatically at zero. Manual submit asks in-page.
6. Home lists the draft under **Continue a draft**; **Resume writing** opens it.

Self-scoring and history:

7. On a submitted attempt click **Score this attempt**. Choose bands for the
   four IELTS criteria (hints shown; ielts.org linked). The overall preview
   shows "App estimate" (7,6,6,6 → 6.0; 7,6,6,7 → 6.5). Add notes and error
   tags and save; save another score with different bands. Reload: both scores
   are listed newest first and the older one keeps its notes and bands.
8. Open **History**: attempts show latest overall and score count. Use
   **Rewrite** to start a linked second attempt on the same question, submit
   and score it. Tick **Compare** on both attempts to see the criterion table
   and overalls; test the search, writing-type and score-status filters and
   the no-match empty state.

Progress, settings and backup:

9. **Progress**: after two scored attempts, check the 8-week chart (current
   week shows 2), the band trend chart, legend, data table and error-tag bars.
   Empty states appear before any attempts or scores exist.
10. **Settings**: change the theme; add a custom rubric (for example bands 1–5,
    step 0.5, round to nearest 0.5) and a custom writing type (15 minutes,
    minimum 80 characters, that rubric). Create a question with the custom
    type, write Chinese text (我喜欢学习。 → 5 / 80 characters), and score it
    with the custom rubric. Deleting a rubric still used by a type shows an
    error.
11. **Backup**: with data present, Home shows "Back up your data" if there is
    no recent backup. In Settings export a backup: a JSON file downloads and
    "Last backup" updates. Click **Clear all data**, cancel once, then confirm:
    questions, history and progress are empty and the four built-in writing
    types and three rubrics are back. Import a bad file to see the error, then
    import the exported file (Cancel first, then Replace my data): questions,
    image, attempt, score, notes and error tags all return.

Commands:

```
npm.cmd test          # 13 files, 151 tests
npm.cmd run test:e2e  # builds, then 52 Playwright tests on desktop + mobile Chromium
```

## Status

All seven phases (0-6) are complete. The remaining optional nice-to-haves from
the outline are listed in Phase 6 above. Any future schema change must add a
new Dexie version upgrade that keeps existing user data.

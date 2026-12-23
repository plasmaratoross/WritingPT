# Writing Lab

A local-first web app for practising IELTS writing and other kinds of writing
on your own: save questions, write against a timer, score yourself with a
rubric, and track progress over time.

Everything stays in the browser. No accounts, no server, no analytics.

## Status

**All phases (0-6) are complete.** Writing Lab is a working local-first app:

- **Question bank:** add, edit, delete, tag, search and filter questions, with
  optional images for Task 1 charts and maps.
- **Writing workspace:** practice and exam modes, countdown and count-up
  timers, 5- and 1-minute warnings, pause/resume (practice), overtime
  (practice), automatic save and lock at zero (exam), live word or Han
  character counting, outline notes, autosave and resubmission locking.
- **Self-scoring:** rubric per writing type with original checklist hints,
  band per criterion, evidence notes per criterion, error tags, live
  **App estimate** overall band, and unlimited re-scoring where older scores
  are kept.
- **History:** every submitted attempt, filters, side-by-side comparison of
  two attempts of the same question, read-only text view, and linked rewrites.
- **Progress:** attempts per week, band trend per criterion (inline SVG chart
  plus data table) and most frequent error tags.
- **Settings and backup:** custom rubrics (own scale/step/rounding) and
  writing types (time, minimum length, counting unit, rubric), shared theme
  setting, JSON export including images, wipe, validated import, and a
  last-backup reminder.
- **Polish:** keyboard skip link, focus handling, loading/error/empty states,
  mobile layouts and a top-level error boundary.

See [`docs/PROGRESS.md`](docs/PROGRESS.md) for verification results,
decisions, what was not verified and the optional nice-to-haves that were not
built (mock test, focus mode, font size, timer split, random pick, favourites,
Markdown export, text diff).

## Stack

TypeScript, React, Vite, React Router (hash routing), Dexie (IndexedDB), Zod,
Vitest, Playwright.

## Getting started

Requires Node.js 22.12+ (or 20.19+).

```bash
npm install
npm run dev
```

Open <http://localhost:5173/>.

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Start the dev server |
| `npm run build` | Typecheck and build for production into `dist/` |
| `npm run preview` | Serve the production build on <http://localhost:4173> |
| `npm run typecheck` | TypeScript check only |
| `npm run lint` | ESLint |
| `npm test` | Vitest unit tests |
| `npm run test:e2e` | Build, then run Playwright tests |

Before the first `npm run test:e2e`, install the browser once with
`npx playwright install chromium`.

## Project docs

- [`docs/PROJECT_OUTLINE.md`](docs/PROJECT_OUTLINE.md): features, screens,
  data model and phases
- [`docs/PROGRESS.md`](docs/PROGRESS.md): phase status, verification and
  decisions
- [`.agents/rules/domain.md`](.agents/rules/domain.md): scoring, counting and
  timer rules
- [`.agents/rules/ui.md`](.agents/rules/ui.md): UI rules
- [`AGENTS.md`](AGENTS.md): instructions for AI contributors

## Structure

```
src/
  app/        routes, layout, theme
  features/   questions, writing, scoring, history, progress, settings
  domain/     pure logic: count, score, timer (unit tested)
  data/       Dexie schema, repositories, backup
  ui/         shared components
tests/e2e/    Playwright tests
```

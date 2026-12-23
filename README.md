# Writing Lab

A local-first web app for practising IELTS writing and other kinds of writing
on your own: save questions, write against a timer, score yourself with a
rubric, and track progress over time.

Everything stays in the browser. No accounts, no server, no analytics.

## Status

**Phases 0-3 of 7 are complete**: project setup, hash routing, layout and
theme; domain logic and the Dexie database layer; the question bank with tags,
search and images; and the writing workspace with timer, live count,
autosave, practice/exam modes and submit locking. Scoring, history, progress
and settings still show their upcoming-phase notices. See
[`docs/PROGRESS.md`](docs/PROGRESS.md) for what works now, verification
results, decisions and what comes next.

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

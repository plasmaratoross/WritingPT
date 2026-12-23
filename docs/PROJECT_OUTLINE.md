# Project outline: Writing Lab

## 1. Goal
One user practises writing: pick or enter a question, write against a timer, submit, self-score, compare attempts over time.

## 2. Scope
**In v1:** local-first, no login, no server, English interface, desktop first and usable on mobile.
**Later:** AI feedback, cloud sync, Vietnamese interface, PWA/offline install.

## 3. Stack
TypeScript, React, Vite, React Router (hash routing), Dexie (IndexedDB), Zod (import validation), Vitest, Playwright. Node.js for tooling only.

## 4. Features
| Area | Must have | Nice to have |
|---|---|---|
| Question bank | Add, edit, delete, tags, search, image upload (Task 1 charts, maps) | Random pick, favourites |
| Writing types | IELTS Academic Task 1, General Training Task 1, Task 2, Free writing; custom types (time, minimum length, rubric) | Email, essay, Chinese composition presets |
| Editor | Plain text, live count, autosave, outline/notes panel | Focus mode, font size |
| Timer | Countdown and count-up, warnings at 5 and 1 min | Planning/writing/checking split |
| Modes | Practice (pause, spellcheck) and Exam (no pause, no spellcheck) | Mock test: Task 1 + Task 2, 60 min |
| Self-scoring | Rubric per type, band per criterion, notes, checklist | Error tags (article, tense, cohesion) |
| History | Many attempts per question, several scorings per attempt, filter | Side-by-side comparison, text diff |
| Progress | Band trend per criterion, attempts per week | Most frequent error tags |
| Data | JSON export and import | Markdown export of one attempt |

## 5. Screens
| Route | Content |
|---|---|
| `/` | Resume draft, quick start, recent attempts |
| `/questions` | Bank and editor |
| `/write/:attemptId` | Question, editor, timer, count |
| `/score/:attemptId` | Text (read only) beside the rubric |
| `/history` | Attempts and comparison |
| `/progress` | Charts |
| `/settings` | Writing types, theme, backup |

## 6. User flow
Question → choose mode → write → submit (text locks) → self-score → history. "Rewrite" starts a new attempt linked to the old one.

## 7. Data model
| Entity | Fields |
|---|---|
| WritingType | id, name, defaultMinutes, minCount, countUnit (words/characters), rubricId |
| Rubric | id, name, criteria[], scaleMin, scaleMax, step, rounding |
| Question | id, typeId, title, prompt, imageBlob?, tags[], createdAt, updatedAt |
| Attempt | id, questionId, questionSnapshot, typeSnapshot, parentAttemptId?, mode, status (draft/submitted), text, notes, count, startedAt, deadlineAt?, pausedAt?, submittedAt? |
| Score | id, attemptId, rubricSnapshot, values{}, overall, comments, errorTags[], createdAt |

Snapshots keep old results correct after a question, type or rubric is edited.

## 8. Folder structure
```
src/
  app/        routes, layout, theme
  features/   questions/ writing/ scoring/ history/ progress/ settings/
  domain/     pure logic: count, score, timer (unit tested)
  data/       Dexie schema, repositories, backup
  ui/         shared components
tests/        e2e
```

## 9. Phases
| # | Deliverable | Done when |
|---|---|---|
| 0 | Setup, routing, theme, scripts | Build, lint and tests pass |
| 1 | Domain logic and database | All examples in `domain.md` pass as tests |
| 2 | Question bank | CRUD and image survive a reload |
| 3 | Editor, timer, autosave | Refresh mid-attempt loses no more than 2 s of typing; timer stays correct |
| 4 | Self-scoring and history | One question holds 2+ attempts, one attempt holds 2+ scores |
| 5 | Progress and backup | Export, wipe, import restores everything including images |
| 6 | Polish | Keyboard use, mobile layout, empty and error states |

## 10. Risks
- Clearing browser data deletes everything: show "last backup" date and remind.
- Self-scores tend to drift: keep notes and evidence per criterion, re-score old work later.
- Use your own or legitimately obtained questions; seed data must be original.

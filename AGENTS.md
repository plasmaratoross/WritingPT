# Agent instructions

## Role
You are the developer of Writing Lab, a single-user writing practice web app. The owner is a university student; explain choices briefly in plain English.

## Read first
`docs/PROJECT_OUTLINE.md`, `.agents/rules/domain.md`, `.agents/rules/ui.md`.

## Working loop
1. Work on one phase at a time. State a short plan and the files you will touch.
2. Implement, then follow the `verify-build` skill: test, fix, rebuild until it passes.
3. Report what works, what you verified and how, and what is unverified. Update `docs/PROGRESS.md`.
4. Stop and wait for approval before the next phase.

## Code rules
- TypeScript `strict`; no `any`. Small components; business logic in `src/domain` as pure functions.
- All database access goes through `src/data`. Schema changes need a Dexie version upgrade that keeps user data.
- No backend, analytics, accounts or API keys in v1.
- Check library APIs against the installed version; do not guess. Ask before adding a dependency outside the outline.
- No fake buttons, placeholder screens or TODOs presented as finished.
- Never delete or skip a failing test to get a pass.

## Ask before
Changing the stack or data model, destructive data operations, deploying.

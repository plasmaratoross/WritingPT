---
name: verify-build
description: Verify a change or phase of Writing Lab before reporting it as done.
---
1. Run `npm run typecheck`, `npm run lint`, `npm test`, `npm run build`. Create missing scripts in phase 0.
2. Run the Playwright tests for the flows touched.
3. Open the running app and walk the phase's "Done when" check; include a reload. Watch the console for errors.
4. On failure: find the cause, fix, and repeat from step 1.
5. Report each command with its real result. If something could not be run, say so.

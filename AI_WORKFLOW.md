# AI-native workflow note

## Which AI tools I used
- Claude (lead session): spec, contracts, integration, checks, diagrams, documentation and video editing.
- la_patrona (my own orchestration plugin): story split, separate file areas, memory packets, gates.
- Subagents in parallel: Sonnet for access/API and the editor, Haiku for import and home/sharing; later a backend reviewer, a frontend reviewer, and fix and feature agents.
- Claude Design for the UI prototype; Vercel connector to inspect the project and its deployments.

## Where AI materially sped up the work
- Parallel build: contracts were frozen first, so four stories ran at the same time without editing the same files.
- Review: two expert reviewer agents found and reproduced faults that the first tests had not caught.
- Tests, Mermaid diagrams, the decision record and the video assembly (I recorded the narration).

## What AI-generated output I changed or rejected
- Changed: AI-written autosave code silently overwrote newer text after failed saves; fixed, with a test that fails without the fix.
- Changed: unbounded .docx and Markdown conversion, stored `javascript:` links, and one user seeing another's unsaved text after switching. Fixed with tests.
- Changed: a test reported as passing had exited with an error.
- Changed after my testing: unstyled user dropdown, title box overlapping the save status, headings changing several lines of an imported file, missing Save button.
- Rejected: a change that made headings start at the cursor. I kept the Google Docs behaviour.
- Added by my decision: toasts and all three upload paths.

## How I verified the work
**Correctness**
- Type check, build, unit and API tests with 100% coverage on `src/lib`, the API routes and the autosaver.
- Two browser tests: the main path, and import into a draft plus attachments with a shared user.

**UX quality**
- I approved a three-screen prototype before it was applied to the app.
- I ran the complete flow by hand: choose a user, import, create and edit, share, persistence, success and error messages.
- AI checked screenshots, including attachments at desktop and phone width.

**Implementation reliability**
- A stale save is rejected (409), outsiders get 404, and input limits are tested on the server.

**Not proven:** UI components have no unit tests; Firefox, Safari and a real phone were not tried.

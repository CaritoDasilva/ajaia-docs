# AI workflow note

> DRAFT. Items marked [OWNER] must be written by me from what I actually did.

## Tools
- Claude (lead session): spec, traceability, contracts, integration, checks.
- la_patrona (my own orchestration plugin): story split, file territories, memory packets, gates.
- Four Claude subagents in parallel: Sonnet for access/API and editor, Haiku for import and home/sharing.
- Claude Design for the UI direction; Vercel connector to inspect the team and project (deployment pending).

## Where it sped things up
Contracts were frozen first, so four stories ran at the same time without editing the same files.
Each story kept a board file to report progress and ask for contract changes.

## What was changed or rejected
- A foundation test reported as passing exited with an error; a subagent caught it and it was fixed.
- Added after integration: validation and size limit for saved content (a gap a subagent reported).
- Tests written by a subagent exposed a silent overwrite in AI-written autosave code after failed saves; fixed, with a test that fails without the fix.
- UI restyled toward Ajaia's colors and type, without using their logo.
- [OWNER] what I changed or rejected while reviewing.

## How it was verified
- Automated: type check, unit and API tests with 100% coverage on `src/lib`, the API routes and the autosaver (UI components are not unit tested), one browser test of the main path.
- [OWNER] what I ran and saw myself (QA.md). Anything not ticked there is checked by AI only.

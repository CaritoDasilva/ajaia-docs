# AI workflow note

## Tools
- Claude (lead session): spec, traceability, contracts, integration, checks.
- la_patrona (my own orchestration plugin): story split, file territories, memory packets, gates.
- Four Claude subagents in parallel: Sonnet for access/API and editor, Haiku for import and home/sharing.
- Second round: a backend reviewer and a frontend reviewer subagent (read only, asked to reproduce findings), then fix and feature subagents with separate file areas.
- Claude Design for the UI direction; Vercel connector to inspect the project and its deployments.

## Where it sped things up
Contracts were frozen first, so four stories ran at the same time without editing the same files.
Each story kept a board file to report progress and ask for contract changes.

## What was changed or rejected
- A foundation test reported as passing exited with an error; a subagent caught it and it was fixed.
- Added after integration: validation and size limit for saved content (a gap a subagent reported).
- Tests written by a subagent exposed a silent overwrite in AI-written autosave code after failed saves; fixed, with a test that fails without the fix.
- UI restyled toward Ajaia's colors and type, without using their logo.
- Reviewer subagents reproduced real faults in AI-written code: unbounded .docx and Markdown conversion, stored `javascript:` links, one user seeing another's unsaved text after switching. Fixed with tests.
- While testing I reported: an unstyled user dropdown, the title box overlapping the save status, headings changing several lines of an imported file, and a missing Save button. I asked for toasts and for all three upload paths.
- Rejected: a proposed change that made headings start at the cursor. I kept the Google Docs behaviour.

## How it was verified
- Automated: type check, unit and API tests with 100% coverage on `src/lib`, the API routes and the autosaver (UI components are not unit tested), two browser tests (main path; import into a draft and attachments).
- Manual, by me: I ran the complete flow. I picked a user, imported a document, created a new one and edited it, and tested sharing, persistence, the error and success messages, and the features asked for in the requirements.

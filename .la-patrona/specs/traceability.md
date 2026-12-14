# Traceability (requirements <-> design)

Status: approved
Owner approval: yes (2026-12-14, story split)

| Requirement (assignment) | Design decision | Story | AC | Test | State |
|---|---|---|---|---|---|
| Create, rename, edit, save, reopen | documents table + autosave | S1, S2 | 1.1, 1.3, 1.4 | API integration + e2e | covered |
| Rich text formatting | TipTap, JSON storage | S2 | 1.2, 1.4 | e2e | covered |
| File upload | import to new document | S3 | 2.1-2.3 | unit | covered |
| Sharing, owner, owned vs shared | shares table, one access module | S1, S2 | 3.1-3.4 | API integration | covered |
| Persistence | libSQL file / Turso | S0, S1 | 1.4 | manual on live URL | covered |
| Setup instructions, live deploy | README, Vercel | S0, S4 | 4.1 | manual | needs-owner-decision (accounts) |
| Validation, errors | Zod, typed errors | S1, S3 | 2.2, 3.4 | unit + API | covered |
| Automated test | Vitest, Playwright | S1, S3, S4 | - | - | covered |
| Architecture note, AI note, SUBMISSION.md | docs block | S4 | - | Owner review | covered |
| Walkthrough video, Drive folder | recorded and uploaded by Owner | - | - | - | needs-owner-decision |

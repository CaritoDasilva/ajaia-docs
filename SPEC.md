# SPEC: Ajaia Docs (lightweight collaborative document editor)

Status: APPROVED for build (2026-12-14). Owner: Carolina Da Silva Hernandez.

## 1. Product slice
A small team member writes a document, brings in an existing file, and gives a teammate access.
Depth goes into: an editor that never silently loses work, and sharing enforced on the server.

## 2. User stories
### US1 Write and keep a document (must)
As a team member, I want to create, name, format and reopen a document, so my work is there when I come back.
- AC1.1 I can create a document and rename it.
- AC1.2 I can use bold, italic, underline, H1-H3, bulleted and numbered lists.
- AC1.3 Changes save automatically and I see "Saving / Saved / Could not save".
- AC1.4 After a refresh, text and formatting are the same.
- AC1.5 If someone else saved a newer version, my save does not overwrite it; I am told to reload.

### US2 Bring in an existing file (must)
As a team member, I want to upload a file and get an editable document, so I do not retype it.
- AC2.1 .txt, .md and .docx up to 1 MB become a new document I own.
- AC2.2 Other types, empty or oversized files show a plain error. Supported types are written in the UI.
- AC2.3 Headings, lists, bold and italic from .md/.docx are kept. Images and tables are not.

### US3 Share with a teammate (must)
As an owner, I want to give another user access, so we work on the same document.
- AC3.1 The owner can grant and remove access for another user.
- AC3.2 The list separates "My documents" from "Shared with me" and shows the owner.
- AC3.3 A shared user can read and edit, but not share or delete.
- AC3.4 A user without access gets "not found", in the UI and in the API.

### US4 Try it in two minutes (must)
As a reviewer, I want a live link with ready-made users, so I can test sharing without signing up.
- AC4.1 Three seeded users (Ana, Bruno, Carla) and a visible user switcher.
- AC4.2 The screen says sign-in is simulated.

## 3. Architecture
- Next.js (App Router) + TypeScript: UI and API in one deployable.
- TipTap editor. Content stored as TipTap JSON.
- libSQL (SQLite): a local file in development (no account needed), Turso in production.
- Zod validates every request. Access rules live in one module used by every route.
- Mock sign-in: a cookie with the selected seeded user. Not real security, stated in UI and README.
- Vitest (unit + API integration), one Playwright end-to-end test of the main path.

### Data model
- users(id, name, email)
- documents(id, owner_id, title, content_json, version, created_at, updated_at)
- shares(document_id, user_id, created_at), unique pair
- attachments(id, document_id, uploader_id, name, size, data, created_at), deleted with its document

### API contract
| Method | Route | Who | Errors |
|---|---|---|---|
| GET/POST | /api/session | anyone (seeded users) | 400 |
| GET | /api/documents | signed in: {owned, shared} | 401 |
| POST | /api/documents | signed in | 401, 400 |
| GET | /api/documents/:id | owner or shared | 401, 404 |
| PATCH | /api/documents/:id {title?, content?, version} | owner or shared | 404, 409, 400 |
| DELETE | /api/documents/:id | owner | 403, 404 |
| PUT/DELETE | /api/documents/:id/shares/:userId | owner | 403, 404, 400 |
| POST | /api/import (multipart) | signed in | 400, 413, 415 |
| POST | /api/convert (multipart) | signed in | 401, 400, 413, 415 |
| GET/POST | /api/documents/:id/attachments | owner or shared | 401, 404; POST also 400, 409, 413, 415 |
| GET | /api/documents/:id/attachments/:attachmentId | owner or shared | 401, 404 |
| DELETE | /api/documents/:id/attachments/:attachmentId | owner or uploader | 401, 403, 404 |

## 4. Out of scope (on purpose)
Real-time co-editing, comments, version history, real authentication, images, tables, folders, mobile polish.

## 5. Plan and estimate (build box: 60 minutes, wall clock)
| Block | Story | Work | Who | Estimate |
|---|---|---|---|---|
| min 0-15 | S0 skeleton | app, types, DB schema, seeded users, FIRST DEPLOY | lead + Owner | 15 |
| min 15-38 | S1 documents and access | DB layer, API routes, permission tests | subagent | 23 (parallel) |
| min 15-38 | S2 editor and sharing UI | list, editor, toolbar, autosave, share dialog | subagent | 23 (parallel) |
| min 15-38 | S3 import | txt/md/docx conversion, limits, tests | subagent | 15 (parallel) |
| min 38-50 | S4 integration | merge, e2e of main path, fixes | lead | 12 |
| min 50-60 | S4 release | production deploy, README, seeded users | lead + Owner | 10 |

These are guesses, not measured data. The last block has no slack, so the cut order matters.

### After the build box
| Block | Work | Who |
|---|---|---|
| 75 min | Run QA.md on the live URL, fix what fails | Owner + lead |
| 45 min | README, architecture note, AI workflow note, SUBMISSION.md | lead drafts, Owner edits |
| 30 min | Record video, upload Drive folder, submit | Owner |
| rest | Buffer | |

### Cut order if time runs short
1. Any stretch feature (not planned).
2. Visual polish.
3. Delete-document action.
4. Playwright test (API integration tests stay).
5. .docx import (keep .txt and .md, say so in UI and README).

Never cut: server-side access checks, persistence in production, the Owner running the main path, honest "not done / not proven" notes.

## 6. Quality bar
- Build fails below 100% coverage on src/lib, the API routes and the autosaver. UI components are covered by the e2e test, not by the coverage number.
- A check counts as verified only when the Owner saw it. Everything else is reported as "checked by AI only" or "not tested".
- Small commits; one branch per parallel story.

## 7. Risks
| Risk | What we do |
|---|---|
| Deploy fails late | Deploy the empty skeleton in the first 15 minutes, with the real database |
| Real .docx files break the import | Owner uploads a real Word file of her own during QA |
| Autosave loses the last keystrokes | Save on leave, visible status, test by closing right after typing |
| Editor HTML from a file injects script | Convert through the editor schema, which drops unknown tags; test it |
| Reviewers edit the shared demo data | Say so in README; seeded users are public on purpose |

## 8. Frozen contracts (story split)
Code: `src/lib/contracts.ts`, `src/lib/editor/extensions.ts`, `src/lib/{db,http,session,store}.ts`, `src/components/api-client.ts`, `ShareDialogProps`.

| Route | Success | Error codes |
|---|---|---|
| GET /api/session | 200 `{user, users}` (`user` is null when signed out) | |
| POST /api/session `{userId}` | 200 `{user}`, sets the cookie | unknown_user (400), invalid_json, invalid_input, unsupported_type, too_large |
| POST /api/documents `{title?}` | 201 `{id}` | unauthenticated, invalid_json, invalid_input, unsupported_type, too_large |
| GET /api/documents | 200 `DocumentList`, newest first | unauthenticated |
| GET /api/documents/:id | 200 `DocumentDetail` | unauthenticated, not_found |
| PATCH /api/documents/:id | 200 `DocumentDetail` | unauthenticated, not_found, invalid_json, invalid_input, unsupported_type, too_large, version_conflict (409) |
| DELETE /api/documents/:id | 204 | unauthenticated, not_found, forbidden |
| PUT / DELETE /api/documents/:id/shares/:userId | 204, idempotent | unauthenticated, not_found, forbidden, invalid_share (400: unknown user or the owner) |
| POST /api/import, multipart field `file` | 201 `{id}` | unauthenticated, no_file (400), empty_file (400), too_large (413), unsupported_type (415), unreadable_file (400) |
| POST /api/convert, multipart field `file` | 200 `{content}`, saves nothing | as /api/import |
| GET /api/documents/:id/attachments | 200 `{attachments}`, newest first | unauthenticated, not_found |
| POST /api/documents/:id/attachments, multipart field `file` | 201 `{attachment}` | unauthenticated, not_found, no_file (400), empty_file (400), too_large (413), unsupported_type (415), too_many_attachments (409) |
| GET /api/documents/:id/attachments/:attachmentId | 200, the bytes as a download | unauthenticated, not_found |
| DELETE /api/documents/:id/attachments/:attachmentId | 204 | unauthenticated, not_found, forbidden |

`Attachment` is `{id, name, size, uploadedById, uploadedByName, createdAt}`.

Status of the shared codes: unauthenticated 401, forbidden 403, not_found 404, invalid_json 400, invalid_input 400, too_large 413, unsupported_type 415 (a JSON route without `Content-Type: application/json`, or an import of another file type). Any route can answer 500 `internal`.

Limits: JSON bodies 2.5 MB, the import body about 1.1 MB (file 1 MB), 5 MB unzipped for .docx, 20,000 lines for .txt and .md, 30,000 HTML tags after conversion, 50 levels of nesting. /api/convert has the same limits as /api/import. Attachments: .pdf .png .jpg .jpeg .txt .md .docx, 1 byte to 1 MB, 10 per document, names cut to 200 characters. The type is judged by the file name only; downloads are always `application/octet-stream` with `nosniff`.

UI routes: `/` (home), `/documents/:id` (editor).

## 9. Territory map
| Story | Owns | Model | Tier |
|---|---|---|---|
| A access and documents API | src/lib/access.ts, src/lib/documents.ts, src/app/api/documents/**, tests/documents/** | Sonnet | 0 |
| B file import | src/lib/import/**, src/app/api/import/**, tests/import/** | Haiku | 0 |
| C home and share dialog | src/app/page.tsx, src/components/home/**, src/components/share/** | Haiku | 0 |
| D editor | src/app/documents/**, src/components/editor/** | Sonnet | 0 |

Only the lead edits SPEC.md, contracts, package.json and globals.css, so no two agents touch one file.

## 10. Progress (lead copies it from the story boards)
- S0 skeleton and contracts: done, checked by AI only.
- Deployed to https://ajaia-docs-xi-five.vercel.app with Turso (Node 22). Checked by AI on the live URL through the API: create, save, stale save rejected (409), reopen, share, editor cannot share (403), outsider gets 404, .md import.
- Stories A, B, C and D: merged into main.
- Integration: saved content is now validated against the editor schema and size-limited. New visual direction applied.
- Checked by AI only, in a cloud container with a local database: type check, unit and API tests (100% src/lib), build, two browser tests (Chromium), and a look at the home and editor screens.
- Owner's manual run of the complete flow: choose a user, import, create and edit a document, share, persistence, success and error messages, required features.
- Not proven: a real Word file, Firefox, Safari, mobile.

## 11. Visual refinement (approved by the Owner)
Reference: the "Ajaia Docs refined UI" prototype (Home, Editor, Share dialog). Presentation only.

Acceptance criteria:
- Thin light borders (#e6ebf4), 10-14px corners; navy #001d6b, ink #0b1226, muted #55607a, accent wash #eaf2fd, page #f7f9fd. Poppins headings, Inter body.
- Home: user switcher in the top bar; title with "Upload file" and "New document" actions; upload limits stay visible; each list is one block with row dividers; dashed empty state.
- Editor: back arrow, title and save status in one top bar, Share on the right; compact icon toolbar with a visible pressed state; text on a paper sheet.
- Share: a modal dialog over the document with a close button, person rows and Give/Remove access.
- No change to API, data, autosave or access rules. Controls keep their accessible names; keyboard use keeps working.
- Usable at phone width. Typecheck, coverage, build and the main-path test still pass.

## 12. Optional stretch (refinement)
The assignment allows **one** small enhancement and asks not to risk core work. Precondition: mandatory items pass QA.md.

| Candidate | Value | Size | Risk | Decision |
|---|---|---|---|---|
| Export to Markdown | Work can leave the product | Small: no schema or data change | Low | **Recommended** |
| Viewer (read-only) role | Shows access judgment | Medium: new column on the live database, access, API, UI | Medium-high | Next |
| Version history | Recover earlier work | Medium: new table, snapshot policy, restore | Medium-high | Later |
| Presence indicator | Shows who else is there | Medium: polling on serverless, hard to test | Medium | Later |
| Comments | Collaboration | Large | High | Out |

### US5: Export to Markdown
As a person with access to a document, I want to download it as Markdown, so that I can use it elsewhere.
- AC1 "Download .md" in the editor top bar, for owner and editor.
- AC2 Headings 1-3, bold, italic, bulleted and numbered lists (nested) are kept. Underline has no Markdown form and is written as `<u>text</u>`.
- AC3 The file is named after the title, with unsafe characters removed.
- AC4 Outsiders get the same 404 as for a missing document.
- AC5 It exports the last saved content; unsaved typing is saved first or the button says it is waiting.

Plan: (1) pure converter in src/lib/export with tests, including a round trip through the .md import; (2) GET /api/documents/:id/export behind the existing access module; (3) button; (4) main-path assertion; (5) README.

## 13. Attachments and import into a draft
### US6 Keep files with a document (must)
As a person with access to a document, I want to attach files to it, so that related material stays with it.
- AC1 .pdf .png .jpg .jpeg .txt .md .docx, 1 byte to 1 MB, at most 10 per document, also when uploads arrive together.
- AC2 Owner and shared users can attach, list and download. Downloads are never rendered in the page.
- AC3 The owner can remove any attachment; another user only their own.
- AC4 Outsiders get the same 404 as for a missing document. An attachment of another document is 404.
- AC5 Deleting the document deletes its attachments.

### US7 Import a file into a draft (must)
As a person editing a document, I want to insert a file's content where I am writing, so that I do not retype it.
- AC1 .txt, .md and .docx with the same limits and errors as a new import (US2).
- AC2 The server only converts and saves nothing; the editor inserts the result and autosave stores it.
- AC3 Existing text is not replaced.


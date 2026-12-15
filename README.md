# Ajaia Docs

A lightweight collaborative document editor: write, format, import a file and share with a teammate.

Live URL: https://ajaia-docs-xi-five.vercel.app

![System overview](docs/overview.svg)

Detail: [ARCHITECTURE.md](ARCHITECTURE.md), [diagrams](docs/DIAGRAMS.md) and [ADR-001](docs/ADR-001-attachment-storage.md).

## Test accounts
No passwords. Sign-in is **simulated**: pick a user on the home page.

| User | Use it to |
|---|---|
| Ana | create and share a document |
| Bruno | see a document shared with him |
| Carla | confirm that an outsider cannot open it |

The data is shared by everyone who opens the demo.

## Run locally
Needs Node 22. No account or database setup.

```bash
npm install
npm run dev        # http://localhost:3000, data in ./local.db
```

## Checks
```bash
npm run typecheck
npm run coverage   # fails below 100% on the files listed below
npx playwright install chromium
npm run e2e        # main path in a real browser
npm run smoke      # API path against a running app (default http://localhost:3000)
```
The 100% threshold (statements, branches, functions, lines) covers only:
- `src/lib/**/*.ts`: domain, access and import code;
- `src/app/api/**/*.ts`: the API route handlers;
- `src/components/editor/autosaver.ts`: the save queue.

UI components and pages are **not unit tested**; the browser test covers only the main path through them.

`smoke` needs a started app; set `SMOKE_URL` for another address. It creates a document as Ana and deletes
only that one at the end. If the create request gets no answer, a `smoke-<timestamp>` document may remain.

## Deploy
Vercel, with the Turso integration from the Marketplace. Required variables:
`TURSO_DATABASE_URL` and `TURSO_AUTH_TOKEN`.

## What works
- Create, rename, edit and reopen documents.
- Bold, italic, underline, headings 1-3, bulleted and numbered lists.
- Autosave with visible status, plus a Save button (Ctrl/Cmd+S) to send changes right away. A stale save is rejected instead of overwriting.
- Three ways to upload a file (see [Uploading files](#uploading-files)).
- Share with another user; "My documents" and "Shared with me"; access checked on the server.

## Uploading files
| Where | What it does | Types | Limits |
|---|---|---|---|
| Home, "Upload file" | creates a **new document** from the file | `.txt` `.md` `.docx` | 1 MB |
| Editor, "Import file" | adds the file's text **into the open document** at the cursor; selected text is kept, and autosave saves the result | `.txt` `.md` `.docx` | 1 MB |
| Editor, "Attach file" (under the page) | keeps the **file itself** next to the document for download; the text does not change | `.pdf` `.png` `.jpg` `.jpeg` `.txt` `.md` `.docx` | 1 byte to 1 MB, 10 files per document |

The two text imports do not keep images or tables. Attachments can be downloaded by the owner and by everyone the
document is shared with; the owner or the person who uploaded a file can remove it.

## Limits
- No real authentication: anyone can act as any seeded user.
- No real-time co-editing: the second writer is told to reload.
- Unsaved text lives in memory: closing the tab while offline loses it (the browser warns first).
- Saves made while closing may be cut off for documents over about 60 KB (not tested).
- Deleting a document exists in the API only; there is no button.

## With another 2-4 hours
1. Real sign-in (email link) in place of the user switcher.
2. Delete button and a viewer (read-only) role.
3. Keep a local draft so offline edits survive closing the tab.
4. Export to Markdown.

# Ajaia Docs

A lightweight collaborative document editor: write, format, import a file and share with a teammate.

Live URL: https://ajaia-docs-xi-five.vercel.app

## Test accounts
No passwords. Sign-in is **simulated**: pick a user on the home page.

| User | Use it to |
|---|---|
| Ana | create and share a document |
| Bruno | see a document shared with him |
| Carla | confirm that an outsider cannot open it |

The data is shared by everyone who opens the demo.

## Run locally
Needs Node 20.9 or newer. No account or database setup.

```bash
npm install
npm run dev        # http://localhost:3000, data in ./local.db
```

## Checks
```bash
npm run typecheck
npm run coverage   # fails below 100% on src/lib (domain and access code)
npx playwright install chromium
npm run e2e        # main path in a real browser
```

## Deploy
Vercel, with the Turso integration from the Marketplace. Required variables:
`TURSO_DATABASE_URL` and `TURSO_AUTH_TOKEN`.

## What works
- Create, rename, edit and reopen documents.
- Bold, italic, underline, headings 1-3, bulleted and numbered lists.
- Autosave with visible status. A stale save is rejected instead of overwriting.
- Import `.txt`, `.md`, `.docx` (up to 1 MB) as a new document. Images and tables are not kept.
- Share with another user; "My documents" and "Shared with me"; access checked on the server.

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

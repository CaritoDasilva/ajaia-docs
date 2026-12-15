# Ajaia Docs: submission (Carolina Da Silva Hernández)

## Links
- Live product: https://ajaia-docs-xi-five.vercel.app
- Drive folder (source, notes): [DRIVE LINK]
- Walkthrough video: [VIDEO LINK]
- UI prototype (sample data): https://ajaia-docs-xi-five.vercel.app/prototype/index.html

## How the UI was designed
The visual refinement started as a three-screen prototype (home, editor, share). I approved it, it was written into the spec as acceptance criteria, and only then applied to the front end.

## Test accounts
No passwords: sign-in is simulated. Pick **Ana**, **Bruno** or **Carla** at the top of the home page.
To review sharing: create a document as Ana, share it with Bruno, then switch to Bruno. Carla cannot open it.

## What works
- Create, rename, edit, autosave and reopen documents.
- Bold, italic, underline, headings, bulleted and numbered lists.
- Import .txt, .md and .docx (up to 1 MB) as a new document.
- Owner and editor sharing, "My documents" and "Shared with me", access checked on the server.
- Persistence in Turso (libSQL); stale saves are rejected instead of overwriting.

## What is incomplete
- No real authentication and no real-time co-editing.
- Images and tables are dropped on import.
- Deleting a document exists in the API only.

## Next with another 2-4 hours
Real sign-in, a read-only role, a delete button, export to Markdown.

## Run locally
`npm install` then `npm run dev` (Node 22). Details in README.md.

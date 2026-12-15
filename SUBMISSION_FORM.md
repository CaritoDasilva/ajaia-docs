# Ajaia Docs: submission (Carolina Da Silva Hernández)

## Links
- Live product: https://ajaia-docs-xi-five.vercel.app
- Drive folder (source, notes): https://drive.google.com/drive/folders/1WIgYEoA0g5wY5rKXPi3Hn2vGjfl9R1rv?usp=drive_link
- Repository: https://github.com/CaritoDasilva/ajaia-docs
- Walkthrough video: https://youtu.be/xtrhvwMdkLA
- UI prototype (sample data): https://ajaia-docs-xi-five.vercel.app/prototype/index.html

## How the UI was designed
The visual refinement started as a three-screen prototype (home, editor, share). I approved it, it was written into the spec as acceptance criteria, and only then applied to the front end.

## Test accounts
No passwords: sign-in is simulated. Pick **Ana**, **Bruno** or **Carla** at the top of the home page.
To review sharing: create a document as Ana, share it with Bruno, then switch to Bruno. Carla cannot open it.

## What works
- Create, rename, edit, autosave (plus a Save button) and reopen documents.
- Bold, italic, underline, headings, bulleted and numbered lists.
- All three upload paths (up to 1 MB): .txt, .md or .docx as a new document; the same types imported into an open draft; attachments on a document (also .pdf, .png, .jpg).
- Success and error notifications, and input checks on server and browser.
- Owner and editor sharing, "My documents" and "Shared with me", access checked on the server.
- Persistence in Turso (libSQL); stale saves are rejected instead of overwriting.

## What is incomplete
- No real authentication and no real-time co-editing.
- Images and tables are dropped on import.
- Deleting a document exists in the API only.
- Attachment contents are not inspected (type by extension).

## Next with another 2-4 hours
Real sign-in, a read-only role, a delete button, export to Markdown.

## AI-native workflow
- **Tools:** Claude (lead), parallel subagents (Sonnet, Haiku), my la_patrona orchestration plugin, Claude Design, Vercel connector.
- **Sped up:** four stories built at once over frozen contracts; expert reviewer agents; tests, diagrams and video editing.
- **Changed or rejected:** fixed a silent overwrite in autosave, unbounded file conversion, stored `javascript:` links and unsaved text shown to another user; rejected headings starting at the cursor.
- **Verified:** tests with 100% coverage on the logic and API, two browser tests, my manual run of the complete flow, and an approved prototype. UI components have no unit tests.

Full note: AI_WORKFLOW.md.

## Run locally
`npm install` then `npm run dev` (Node 22). Details in README.md.

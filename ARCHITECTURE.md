# Architecture note

![System overview: browser, server layers, database and three design decisions](docs/overview.svg)

## What was prioritized
1. **Not losing work.** Autosave sends one request at a time and every save carries a version number.
   The server applies it only if the version still matches, otherwise it answers 409.
2. **Access enforced on the server.** One module resolves a user's role. Outsiders get the same 404
   as for a missing document; editors get 403 on share and delete.
3. **One editor schema.** The browser editor and the server-side import use the same TipTap
   extensions, so imported formatting survives and unknown tags are dropped.

## Shape
```
Browser (React + TipTap)
   |  JSON over HTTP
Next.js route handlers  -> validation (Zod) -> access -> data
   |
libSQL: local file in development, Turso in production
```
Tables: `users`, `documents` (content as TipTap JSON, version), `shares`, `attachments` (bytes, at most 10 files of 1 MB per document).

Layers: route handlers deal only with HTTP (session, input, status codes); `src/lib` holds the rules (documents, sharing, attachments, import); SQL is parameterised.

SOLID, honestly: single responsibility holds (small modules, thin routes). The database client is passed in, so tests use an in-memory one, but the logic depends on libSQL directly (no repository layer), throws HTTP errors, and picks file converters with a `switch`. A repository layer and domain errors are the next step if this grew.

## Tradeoffs
| Choice | Why | Cost |
|---|---|---|
| Version check instead of real-time | Small and predictable | Second writer must reload |
| Mock sign-in | Lets reviewers test sharing at once | Not secure |
| Content stored as editor JSON | Keeps structure exactly | Tied to the TipTap schema |
| libSQL | Zero setup locally, same code hosted | Small-scale oriented |

## Input checks
The server checks session, access, route ids, JSON type and size, content depth and attributes, and upload type, size and unzipped size. The browser repeats the file checks to fail early; the server never relies on it.

## Known limits
- Front-end components are split by feature, not atomic: no shared Button or FilePicker. File selection and checks are one utility (`pickFile`), but each place still draws its own input. `DocumentEditor` and `Attachments` do too much. Next step: a shared FilePicker component and an upload hook, with component tests.
- Attachment type is judged by extension; contents are not inspected. No per-user quota.
- Keyboard focus can be lost after sharing or switching user.
- On mobile, edits made while a save is in flight may be lost if the tab is closed.

## Left out on purpose
Real-time collaboration, comments, version history, folders, images, tables.

Decision record: [docs/ADR-001-attachment-storage.md](docs/ADR-001-attachment-storage.md).

Diagrams (system, front end, back end, data model, autosave and import sequences, user flow): [docs/DIAGRAMS.md](docs/DIAGRAMS.md).
The order of checks varies by route; the diagrams show each one.

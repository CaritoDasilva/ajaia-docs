# Architecture note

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
Tables: `users`, `documents` (content as TipTap JSON, version), `shares`.

## Tradeoffs
| Choice | Why | Cost |
|---|---|---|
| Version check instead of real-time | Small and predictable | Second writer must reload |
| Mock sign-in | Lets reviewers test sharing at once | Not secure |
| Content stored as editor JSON | Keeps structure exactly | Tied to the TipTap schema |
| libSQL | Zero setup locally, same code hosted | Small-scale oriented |

## Left out on purpose
Real-time collaboration, comments, version history, folders, images, tables.

Diagrams (system, front end, back end, data model, autosave and import sequences, user flow): [docs/DIAGRAMS.md](docs/DIAGRAMS.md).
The order of checks varies by route; the diagrams show each one.

# STORY_A: access and documents API
- Branch: story/a (own git worktree)
- OWNS: src/lib/access.ts, src/lib/documents.ts, src/app/api/documents/**, tests/documents/**
- Acceptance criteria: AC1.1, AC1.4, AC1.5, AC3.1-3.4 (SPEC.md)

## Atomic tasks
- A1 access.ts: resolve a user's role on a document (owner, editor, none). No access = 404 not_found, never 403. Unit tests.
- A2 GET/POST /api/documents (owned and shared lists, newest first) + tests.
- A3 GET/PATCH /api/documents/:id with version check done atomically in the UPDATE (`WHERE id=? AND version=?`), 409 version_conflict + tests.
- A4 DELETE, owner only (editor gets 403), remove shares too + tests.
- A5 PUT/DELETE shares/:userId, owner only, idempotent, invalid_share + tests.

## Verification
Tests call the exported route handlers with `new Request(..., {headers:{cookie:"uid=ana"}})` against `createDb(":memory:")` + `setDbForTests`. `npx tsc --noEmit && npx vitest run --coverage tests/foundation tests/documents` with 100% on your src/lib files.

## Memory packet (the only context you need)
1. Stack: Next.js 16 App Router (route `params` is a Promise, await it), React 19, TypeScript strict, TipTap 3, libSQL, Zod 4, Vitest.
2. Read SPEC.md sections 2, 8 and 9. Contracts are READ-ONLY.
3. Users are non-technical: plain language in every visible message. UI text in English.
4. Sign-in is mocked (seeded users ana, bruno, carla). Every API route checks access on the server.
5. Do not edit package.json, lock files, SPEC.md, globals.css or anything outside OWNS. node_modules is a symlink: never run npm install or git add it.
6. Loop guard: 2 attempts without verifiable progress, then stop and report [BLOCKER].
7. Report only what you ran. Anything you did not run is "not tested".

## Board (how stories talk)
Board folder: /home/claude/ajaia-board (outside git). Write ONLY your file A.md there, after each task:
task id, commit hash, what it exposes, anything others must know, [CONTRACT-CHANGE] requests.
Read the other files before each task. If another story needs something from you, say so in your file.

## Rules
One commit per task, message `type(story): what`. No push, no merge. Aim to finish within 15 minutes.
End with a tag ([DONE] / [FAILED] / [BLOCKER]), commits, verification output, and what is not tested.

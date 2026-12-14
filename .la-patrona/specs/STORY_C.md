# STORY_C: home page and share dialog
- Branch: story/c (own git worktree)
- OWNS: src/app/page.tsx, src/components/home/**, src/components/share/**
- Acceptance criteria: AC2.2, AC3.1, AC3.2, AC4.1, AC4.2 (SPEC.md)

## Atomic tasks
- C1 user switcher (GET/POST /api/session) with a visible note "Sign-in is simulated for this demo".
- C2 lists "My documents" and "Shared with me" (owner name shown), empty, loading and error states.
- C3 "New document" button, opens /documents/:id.
- C4 upload control, shows supported types (.txt, .md, .docx, max 1 MB), POST /api/import as FormData, shows server error message, opens the new document.
- C5 ShareDialog body: list other users, give and remove access, errors shown. Keep the exported props unchanged.

## Verification
`npx tsc --noEmit` and `npx next build --webpack`. The API routes are built by other stories: code against SPEC section 8. Use `api()` from src/components/api-client.ts and the classes in globals.css; extra styles go in a CSS module in your folder.

## Memory packet (the only context you need)
1. Stack: Next.js 16 App Router (route `params` is a Promise, await it), React 19, TypeScript strict, TipTap 3, libSQL, Zod 4, Vitest.
2. Read SPEC.md sections 2, 8 and 9. Contracts are READ-ONLY.
3. Users are non-technical: plain language in every visible message. UI text in English.
4. Sign-in is mocked (seeded users ana, bruno, carla). Every API route checks access on the server.
5. Do not edit package.json, lock files, SPEC.md, globals.css or anything outside OWNS. node_modules is a symlink: never run npm install or git add it.
6. Loop guard: 2 attempts without verifiable progress, then stop and report [BLOCKER].
7. Report only what you ran. Anything you did not run is "not tested".

## Board (how stories talk)
Board folder: /home/claude/ajaia-board (outside git). Write ONLY your file C.md there, after each task:
task id, commit hash, what it exposes, anything others must know, [CONTRACT-CHANGE] requests.
Read the other files before each task. If another story needs something from you, say so in your file.

## Rules
One commit per task, message `type(story): what`. No push, no merge. Aim to finish within 15 minutes.
End with a tag ([DONE] / [FAILED] / [BLOCKER]), commits, verification output, and what is not tested.

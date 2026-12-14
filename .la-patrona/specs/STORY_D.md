# STORY_D: editor page
- Branch: story/d (own git worktree)
- OWNS: src/app/documents/**, src/components/editor/**
- Acceptance criteria: AC1.1-1.5, AC3.3, AC3.4 (SPEC.md)

## Atomic tasks
- D1 page /documents/[id]: load DocumentDetail, loading and "not found or no access" states, link back to home.
- D2 TipTap editor with `editorExtensions` (immediatelyRender: false) and toolbar: bold, italic, underline, H1, H2, H3, bulleted and numbered list, with aria-pressed reflecting the cursor.
- D3 rename: title input, saved on blur or Enter, empty title restored.
- D4 autosave with debounce (~800 ms) and status "Saving / Saved / Could not save". ONE save in flight at a time, using the latest version returned; edits made during a save are saved after it. Retry on network error. Flush on leaving the page (fetch keepalive) and warn on unload if unsaved.
- D5 on 409 version_conflict stop autosave, keep the user's text on screen, explain, offer "Reload latest version".
- D6 show "Share" for role owner and render `<ShareDialog/>` from src/components/share (another story fills it); for editors show "Shared by <owner>".

## Verification
`npx tsc --noEmit` and `npx next build --webpack`. The API is built by another story: code against SPEC section 8. Use `api()` from src/components/api-client.ts; styles in a CSS module in your folder.

## Memory packet (the only context you need)
1. Stack: Next.js 16 App Router (route `params` is a Promise, await it), React 19, TypeScript strict, TipTap 3, libSQL, Zod 4, Vitest.
2. Read SPEC.md sections 2, 8 and 9. Contracts are READ-ONLY.
3. Users are non-technical: plain language in every visible message. UI text in English.
4. Sign-in is mocked (seeded users ana, bruno, carla). Every API route checks access on the server.
5. Do not edit package.json, lock files, SPEC.md, globals.css or anything outside OWNS. node_modules is a symlink: never run npm install or git add it.
6. Loop guard: 2 attempts without verifiable progress, then stop and report [BLOCKER].
7. Report only what you ran. Anything you did not run is "not tested".

## Board (how stories talk)
Board folder: /home/claude/ajaia-board (outside git). Write ONLY your file D.md there, after each task:
task id, commit hash, what it exposes, anything others must know, [CONTRACT-CHANGE] requests.
Read the other files before each task. If another story needs something from you, say so in your file.

## Rules
One commit per task, message `type(story): what`. No push, no merge. Aim to finish within 15 minutes.
End with a tag ([DONE] / [FAILED] / [BLOCKER]), commits, verification output, and what is not tested.

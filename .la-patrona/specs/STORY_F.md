# STORY_F: toast notifications, app
- OWNS: src/components/toast/**, src/app/layout.tsx, src/components/editor/**, src/components/home/**, src/components/share/**, e2e/**
- Depends on: STORY_E (same toast contract, see STORY_E.md and public/prototype/toasts.html).

## Atomic tasks
- F1 src/components/toast: ToastProvider in the root layout (so a toast survives navigation) and a useToast() hook. Success closes after 4 s (pause not needed); error stays until "Dismiss". Container always in the DOM with aria-live="polite"; error toasts have role="alert". No new dependency. CSS module; colours and radius from the contract.
- F2 editor Save button and Ctrl/Cmd+S: success "Document saved" only once the save has really finished (nothing pending, status saved), error toast with the saver's problem text if it failed, and nothing extra for a version conflict (its notice is already on screen). Autosave never toasts success. Do not change the behaviour of autosaver.ts.
- F3 upload and new document: success "File imported"; failures as error toasts, replacing the inline error text for these actions.
- F4 sharing: "Access given to <name>" / "Access removed for <name>"; failures as error toasts instead of inline, except the dialog's "could not load people" state, which stays inline. The share dialog is a modal <dialog>: a toast must be visible and dismissable while it is open (render inside the top layer, e.g. popover, or inside the dialog).
- F5 user switch failures as error toast.
- F6 e2e: assert "Document saved" after clicking Save and "File imported" after upload.

## Memory packet
Next.js 16 App Router, React 19, TypeScript strict. Users are non-technical: plain English in every message. The e2e test finds the save status with getByRole("status").getByText("Saved", { exact: true }): keep that unique.
E2E: CHROMIUM_PATH=$(ls -d /opt/pw-browsers/chromium-*/chrome-linux*/chrome | head -1) npx playwright test

## Verification
npx tsc --noEmit; npx vitest run --coverage (100% threshold on covered files); the e2e command above. Commit on main with message "feat(ui): ...". Do not push. Report only what you ran; say what is not tested.

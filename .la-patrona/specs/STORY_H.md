# STORY_H: attachments and import-into-draft, UI
- OWNS: src/components/**, public/prototype/**, e2e/**, README.md
- Contract: STORY_G.md section "Contract" (FROZEN). Toasts: src/components/toast (useToast).

## Tasks
H1 public/prototype/editor.html: add "Import file" and an "Attachments" section below the page.
H2 editor: an "Import file" control (accept .txt .md .docx, limits written next to it) that POSTs /api/convert and inserts the returned content at the cursor, so autosave saves it. Success toast "File content added"; failure toast with the server message. Disabled during a conflict or an unreadable document. Never replaces existing text unless the user has it selected: collapse the selection first.
H3 editor: "Attachments" section under the page: "Attach file" button with the allowed types and 1 MB / 10 files stated, list (name, size, who uploaded, Download link, Remove for owner or uploader), empty state, loading and error states. Toasts "File attached", "Attachment removed". No stale responses or updates after unmount; no double submit. Keyboard accessible, fits 390px.
H4 e2e: import into a draft keeps the existing text and adds the file's; attach a file, see it listed, shared user sees it, remove it.
H5 README: what each of the three upload paths does, types and limits.

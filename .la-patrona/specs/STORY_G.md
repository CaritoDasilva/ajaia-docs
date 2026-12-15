# STORY_G: attachments and import-into-draft, backend
- OWNS: src/lib/** (not src/lib/editor), src/app/api/**, tests/** (not tests/editor, tests/autosave), SPEC.md

## Contract (FROZEN, STORY_H codes against it). Errors use the existing ApiError shape.
- POST /api/convert  multipart field "file" (.txt .md .docx, same limits and errors as /api/import). 200 {content: DocNode}. Saves nothing. 401 without session.
- GET /api/documents/:id/attachments  200 {attachments: Attachment[]} newest first.
- POST /api/documents/:id/attachments  multipart field "file". 201 {attachment: Attachment}.
  Types: .pdf .png .jpg .jpeg .txt .md .docx; 1 byte to 1 MB; at most 10 per document.
  Errors: 400 no_file | empty_file, 413 too_large, 415 unsupported_type, 409 too_many_attachments.
- GET /api/documents/:id/attachments/:attachmentId  the bytes, Content-Disposition attachment with a safely encoded name, Content-Type application/octet-stream, X-Content-Type-Options nosniff.
- DELETE /api/documents/:id/attachments/:attachmentId  204. Allowed to the document owner or whoever uploaded it, else 403.
- Attachment = {id: string, name: string, size: number, uploadedById: string, uploadedByName: string, createdAt: string}  (export the type and ATTACHMENT_EXTENSIONS, MAX_ATTACHMENT_BYTES, MAX_ATTACHMENTS from src/lib/contracts.ts)
- Access: owner and shared users only. Outsider or missing document: 404 (no existence leak), 401 without session. An attachmentId of another document: 404.

## Tasks
G1 contracts. G2 table (IF NOT EXISTS, cascade with document delete) and store functions; the limit of 10 must hold under concurrent uploads (single conditional INSERT). G3 routes, reusing the body size limits already in src/lib/http.ts. G4 tests, 100% coverage as configured. G5 SPEC.md: add the endpoints and two user stories.

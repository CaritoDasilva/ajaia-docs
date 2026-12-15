// Files kept next to a document. Every function enforces access itself.
import { randomUUID } from "node:crypto";
import type { Client, Row } from "@libsql/client";
import { CAN_ACCESS, notFound, requireRole } from "./access";
import {
  ATTACHMENT_EXTENSIONS,
  MAX_ATTACHMENTS,
  MAX_ATTACHMENT_BYTES,
  stripControls,
  type Attachment,
} from "./contracts";
import { HttpError } from "./http";

const MAX_NAME = 200;
const COLUMNS = `attachments.id, attachments.name, attachments.size, attachments.uploader_id,
  attachments.created_at, users.name AS uploader_name`;

function toAttachment(row: Row): Attachment {
  return {
    id: String(row.id),
    name: String(row.name),
    size: Number(row.size),
    uploadedById: String(row.uploader_id),
    uploadedByName: String(row.uploader_name),
    createdAt: String(row.created_at),
  };
}

/** Newest first. The bytes are not read. */
export async function listAttachments(db: Client, documentId: string, userId: string): Promise<Attachment[]> {
  await requireRole(db, documentId, userId);
  const { rows } = await db.execute({
    sql: `SELECT ${COLUMNS} FROM attachments
          JOIN users ON users.id = attachments.uploader_id
          JOIN documents ON documents.id = attachments.document_id
          WHERE documents.id = ? AND ${CAN_ACCESS}
          ORDER BY attachments.created_at DESC, attachments.rowid DESC`,
    args: [documentId, userId, userId],
  });
  return rows.map(toAttachment);
}

/** The name to keep, or an error if the file may not be attached. */
function checkFile(entry: FormDataEntryValue | null): { file: File; name: string } {
  if (!(entry instanceof File)) throw new HttpError(400, "no_file", "Choose a file to upload");

  // No control or text-direction characters (they can disguise an extension), no path separators.
  const clean = stripControls(entry.name)
    .replace(/[\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, "")
    .replace(/[/\\]/g, "_");
  const extension = ATTACHMENT_EXTENSIONS.find((e) => clean.toLowerCase().endsWith(e));
  if (!extension) {
    throw new HttpError(415, "unsupported_type", `Only ${ATTACHMENT_EXTENSIONS.join(", ")} files can be attached`);
  }
  if (entry.size === 0) throw new HttpError(400, "empty_file", "This file is empty");
  if (entry.size > MAX_ATTACHMENT_BYTES) throw new HttpError(413, "too_large", "Files must be 1 MB or smaller");

  // A long name is cut before its extension, never leaving half of a surrogate pair.
  const base = clean.slice(0, -extension.length);
  const kept = base.slice(0, MAX_NAME - extension.length).replace(/[\ud800-\udbff]$/, "");
  return { file: entry, name: kept + clean.slice(-extension.length) };
}

export async function addAttachment(
  db: Client,
  documentId: string,
  userId: string,
  entry: FormDataEntryValue | null,
): Promise<Attachment> {
  const { file, name } = checkFile(entry);
  const id = randomUUID();
  // One statement checks access and the count and inserts, so concurrent uploads cannot pass the limit.
  const { rowsAffected } = await db.execute({
    sql: `INSERT INTO attachments (id, document_id, uploader_id, name, size, data, created_at)
          SELECT ?, documents.id, ?, ?, ?, ?, ? FROM documents
          WHERE documents.id = ? AND ${CAN_ACCESS}
            AND (SELECT COUNT(*) FROM attachments WHERE attachments.document_id = documents.id) < ?`,
    args: [
      id,
      userId,
      name,
      file.size,
      new Uint8Array(await file.arrayBuffer()),
      new Date().toISOString(),
      documentId,
      userId,
      userId,
      MAX_ATTACHMENTS,
    ],
  });
  if (rowsAffected === 0) {
    await requireRole(db, documentId, userId); // no access: 404. Otherwise the document is full.
    throw new HttpError(409, "too_many_attachments", `A document can have at most ${MAX_ATTACHMENTS} attachments`);
  }
  const { rows } = await db.execute({
    sql: `SELECT ${COLUMNS} FROM attachments JOIN users ON users.id = attachments.uploader_id
          WHERE attachments.id = ?`,
    args: [id],
  });
  return toAttachment(rows[0]);
}

/** An attachment of another document is as missing as one that does not exist. */
export async function readAttachment(
  db: Client,
  documentId: string,
  attachmentId: string,
  userId: string,
): Promise<{ name: string; data: Uint8Array<ArrayBuffer> }> {
  const { rows } = await db.execute({
    sql: `SELECT attachments.name, attachments.data FROM attachments
          JOIN documents ON documents.id = attachments.document_id
          WHERE attachments.id = ? AND documents.id = ? AND ${CAN_ACCESS}`,
    args: [attachmentId, documentId, userId, userId],
  });
  if (!rows[0]) throw notFound();
  return { name: String(rows[0].name), data: new Uint8Array(rows[0].data as ArrayBuffer) };
}

/** The document owner, or the uploader while they still have access. */
export async function deleteAttachment(
  db: Client,
  documentId: string,
  attachmentId: string,
  userId: string,
): Promise<void> {
  const role = await requireRole(db, documentId, userId);
  const { rows } = await db.execute({
    sql: "SELECT uploader_id FROM attachments WHERE id = ? AND document_id = ?",
    args: [attachmentId, documentId],
  });
  if (!rows[0]) throw notFound();
  if (role !== "owner" && rows[0].uploader_id !== userId) {
    throw new HttpError(403, "forbidden", "Only the owner or whoever attached this file can remove it");
  }
  await db.execute({
    // The rule again, so access removed a moment ago is already enforced.
    sql: `DELETE FROM attachments WHERE id = ? AND document_id = ? AND EXISTS (
            SELECT 1 FROM documents WHERE documents.id = attachments.document_id
              AND ${CAN_ACCESS} AND (documents.owner_id = ? OR attachments.uploader_id = ?))`,
    args: [attachmentId, documentId, userId, userId, userId, userId],
  });
}

/** A download header for any file name: a plain ASCII fallback, then the exact name (RFC 6266). */
export function contentDisposition(name: string): string {
  const ascii = name.replace(/[^\x20-\x7e]|["\\%]/g, "_");
  const exact = encodeURIComponent(name).replace(/['()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`);
  return `attachment; filename="${ascii}"; filename*=UTF-8''${exact}`;
}

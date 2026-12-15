// Document operations. Every function that takes a userId enforces access itself.
import type { Client, Row } from "@libsql/client";
import type { z } from "zod";
import { CAN_ACCESS, notFound, requireOwner, requireRole } from "./access";
import type { DocumentDetail, DocumentList, DocumentSummary, patchDocumentSchema } from "./contracts";
import { HttpError } from "./http";
import { findUser } from "./session";

const SUMMARY = "documents.id, documents.title, documents.owner_id, documents.updated_at, users.name AS owner_name";
const FROM = "FROM documents JOIN users ON users.id = documents.owner_id";
const NEWEST_FIRST = "ORDER BY documents.updated_at DESC, documents.rowid DESC";

function toSummary(row: Row): DocumentSummary {
  return {
    id: String(row.id),
    title: String(row.title),
    ownerId: String(row.owner_id),
    ownerName: String(row.owner_name),
    updatedAt: String(row.updated_at),
  };
}

export async function listDocuments(db: Client, userId: string): Promise<DocumentList> {
  const owned = await db.execute({
    sql: `SELECT ${SUMMARY} ${FROM} WHERE documents.owner_id = ? ${NEWEST_FIRST}`,
    args: [userId],
  });
  const shared = await db.execute({
    sql: `SELECT ${SUMMARY} ${FROM} JOIN shares ON shares.document_id = documents.id
          WHERE shares.user_id = ? AND documents.owner_id <> ? ${NEWEST_FIRST}`,
    args: [userId, userId],
  });
  return { owned: owned.rows.map(toSummary), shared: shared.rows.map(toSummary) };
}

/** `row` must come from a query that already applied the access rule for `userId`. */
async function toDetail(db: Client, row: Row, userId: string): Promise<DocumentDetail> {
  const { rows } = await db.execute({
    sql: `SELECT users.id, users.name, users.email FROM shares JOIN users ON users.id = shares.user_id
          WHERE shares.document_id = ? ORDER BY users.name`,
    args: [String(row.id)],
  });
  return {
    ...toSummary(row),
    content: JSON.parse(String(row.content_json)),
    version: Number(row.version),
    role: row.owner_id === userId ? "owner" : "editor",
    sharedWith: rows.map((u) => ({ id: String(u.id), name: String(u.name), email: String(u.email) })),
  };
}

export async function getDocument(db: Client, documentId: string, userId: string): Promise<DocumentDetail> {
  const { rows } = await db.execute({
    sql: `SELECT ${SUMMARY}, documents.content_json, documents.version ${FROM} WHERE documents.id = ? AND ${CAN_ACCESS}`,
    args: [documentId, userId, userId],
  });
  if (!rows[0]) throw notFound();
  return toDetail(db, rows[0], userId);
}

/**
 * Saves only if `version` is still current and the user still has access, both checked by the
 * UPDATE itself. The answer is the row this save wrote, never a later one.
 */
export async function updateDocument(
  db: Client,
  documentId: string,
  userId: string,
  patch: z.infer<typeof patchDocumentSchema>,
): Promise<DocumentDetail> {
  const { rows } = await db.execute({
    sql: `UPDATE documents
          SET title = COALESCE(?, title), content_json = COALESCE(?, content_json),
              version = version + 1, updated_at = ?
          WHERE id = ? AND version = ? AND ${CAN_ACCESS}
          RETURNING *, (SELECT name FROM users WHERE users.id = documents.owner_id) AS owner_name`,
    args: [
      patch.title ?? null,
      patch.content ? JSON.stringify(patch.content) : null,
      new Date().toISOString(),
      documentId,
      patch.version,
      userId,
      userId,
    ],
  });
  if (rows[0]) return toDetail(db, rows[0], userId);
  await requireRole(db, documentId, userId); // no access: 404. Otherwise the version was stale.
  throw new HttpError(409, "version_conflict", "Someone saved a newer version. Reload to see it.");
}

/** Owner only. The attachments, the shares and the document go in one transaction. */
export async function deleteDocument(db: Client, documentId: string, userId: string): Promise<void> {
  await requireOwner(db, documentId, userId);
  await db.batch(
    [
      {
        // Not left to ON DELETE CASCADE: foreign keys may be off on a connection.
        sql: `DELETE FROM attachments WHERE document_id IN
              (SELECT id FROM documents WHERE id = ? AND owner_id = ?)`,
        args: [documentId, userId],
      },
      {
        sql: `DELETE FROM shares WHERE document_id IN
              (SELECT id FROM documents WHERE id = ? AND owner_id = ?)`,
        args: [documentId, userId],
      },
      { sql: "DELETE FROM documents WHERE id = ? AND owner_id = ?", args: [documentId, userId] },
    ],
    "write",
  );
}

/** Access first, so only the owner can learn whether a target user exists. */
async function requireShareTarget(db: Client, documentId: string, userId: string, targetId: string) {
  await requireOwner(db, documentId, userId);
  if (targetId === userId || !(await findUser(db, targetId))) {
    throw new HttpError(400, "invalid_share", "Choose another person to share with");
  }
}

export async function addShare(db: Client, documentId: string, userId: string, targetId: string): Promise<void> {
  await requireShareTarget(db, documentId, userId, targetId);
  await db.execute({
    // Selecting from documents leaves no orphan share if the document was just deleted.
    sql: `INSERT OR IGNORE INTO shares (document_id, user_id, created_at)
          SELECT id, ?, ? FROM documents WHERE id = ? AND owner_id = ?`,
    args: [targetId, new Date().toISOString(), documentId, userId],
  });
}

export async function removeShare(db: Client, documentId: string, userId: string, targetId: string): Promise<void> {
  await requireShareTarget(db, documentId, userId, targetId);
  await db.execute({
    sql: "DELETE FROM shares WHERE document_id = ? AND user_id = ?",
    args: [documentId, targetId],
  });
}

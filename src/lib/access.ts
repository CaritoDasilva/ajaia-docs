// The only place that decides who may do what with a document.
import type { Client } from "@libsql/client";
import { HttpError } from "./http";

export type Role = "owner" | "editor";

/**
 * SQL condition "this user may read and edit the row of `documents`". Binds the user id twice.
 * Writes put it in their WHERE clause, so access removed a moment earlier is already enforced.
 */
export const CAN_ACCESS = `(documents.owner_id = ? OR EXISTS (
  SELECT 1 FROM shares WHERE shares.document_id = documents.id AND shares.user_id = ?))`;

export const notFound = () => new HttpError(404, "not_found", "We could not find that document");

export async function getRole(db: Client, documentId: string, userId: string): Promise<Role | null> {
  const { rows } = await db.execute({
    sql: `SELECT owner_id FROM documents WHERE id = ? AND ${CAN_ACCESS}`,
    args: [documentId, userId, userId],
  });
  if (!rows[0]) return null;
  return rows[0].owner_id === userId ? "owner" : "editor";
}

/** A missing document and a document you may not see look exactly the same: 404. */
export async function requireRole(db: Client, documentId: string, userId: string): Promise<Role> {
  const role = await getRole(db, documentId, userId);
  if (!role) throw notFound();
  return role;
}

/** 403 only for people who can already see the document. Everyone else gets 404. */
export async function requireOwner(db: Client, documentId: string, userId: string): Promise<void> {
  if ((await requireRole(db, documentId, userId)) !== "owner") {
    throw new HttpError(403, "forbidden", "Only the owner of this document can do that");
  }
}

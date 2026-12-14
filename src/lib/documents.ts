// Document operations. Every function that takes a userId enforces access itself.
import type { Client, Row } from "@libsql/client";
import type { DocumentList, DocumentSummary } from "./contracts";

const SELECT = `SELECT documents.*, users.name AS owner_name
  FROM documents JOIN users ON users.id = documents.owner_id`;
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
    sql: `${SELECT} WHERE documents.owner_id = ? ${NEWEST_FIRST}`,
    args: [userId],
  });
  const shared = await db.execute({
    sql: `${SELECT} JOIN shares ON shares.document_id = documents.id
          WHERE shares.user_id = ? AND documents.owner_id <> ? ${NEWEST_FIRST}`,
    args: [userId, userId],
  });
  return { owned: owned.rows.map(toSummary), shared: shared.rows.map(toSummary) };
}

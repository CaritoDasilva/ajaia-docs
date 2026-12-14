import { randomUUID } from "node:crypto";
import type { Client } from "@libsql/client";
import { DEFAULT_TITLE, EMPTY_DOC, type DocNode } from "./contracts";

/** Shared by the documents API and the import route. */
export async function createDocument(
  db: Client,
  input: { ownerId: string; title?: string; content?: DocNode },
): Promise<string> {
  const id = randomUUID();
  const now = new Date().toISOString();
  await db.execute({
    sql: `INSERT INTO documents (id, owner_id, title, content_json, created_at, updated_at)
          VALUES (?, ?, ?, ?, ?, ?)`,
    args: [id, input.ownerId, input.title ?? DEFAULT_TITLE, JSON.stringify(input.content ?? EMPTY_DOC), now, now],
  });
  return id;
}

import type { Client } from "@libsql/client";
import { createDb, setDbForTests } from "@/lib/db";

export async function freshDb(): Promise<Client> {
  const db = await createDb(":memory:");
  setDbForTests(db);
  return db;
}

/** A request signed in as `uid` (or signed out). A string body is sent as is, anything else as JSON. */
export function req(uid?: string, method = "GET", body?: unknown): Request {
  return new Request("http://t", {
    method,
    headers: { ...(uid && { cookie: `uid=${uid}` }), ...(body !== undefined && { "Content-Type": "application/json" }) },
    body: body === undefined || typeof body === "string" ? body : JSON.stringify(body),
  });
}

export async function share(db: Client, documentId: string, userId: string): Promise<void> {
  await db.execute({ sql: "INSERT INTO shares VALUES (?, ?, '2026-01-01')", args: [documentId, userId] });
}

export const ctx = (id: string) => ({ params: Promise.resolve({ id }) });

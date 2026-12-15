import { createClient, type Client } from "@libsql/client";
import type { User } from "./contracts";

export const SEED_USERS: User[] = [
  { id: "ana", name: "Ana", email: "ana@example.com" },
  { id: "bruno", name: "Bruno", email: "bruno@example.com" },
  { id: "carla", name: "Carla", email: "carla@example.com" },
];

const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS users (id TEXT PRIMARY KEY, name TEXT NOT NULL, email TEXT NOT NULL UNIQUE)`,
  `CREATE TABLE IF NOT EXISTS documents (
     id TEXT PRIMARY KEY, owner_id TEXT NOT NULL REFERENCES users(id), title TEXT NOT NULL,
     content_json TEXT NOT NULL, version INTEGER NOT NULL DEFAULT 1,
     created_at TEXT NOT NULL, updated_at TEXT NOT NULL)`,
  `CREATE TABLE IF NOT EXISTS shares (
     document_id TEXT NOT NULL REFERENCES documents(id), user_id TEXT NOT NULL REFERENCES users(id),
     created_at TEXT NOT NULL, PRIMARY KEY (document_id, user_id))`,
  `CREATE TABLE IF NOT EXISTS attachments (
     id TEXT PRIMARY KEY, document_id TEXT NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
     uploader_id TEXT NOT NULL REFERENCES users(id), name TEXT NOT NULL, size INTEGER NOT NULL,
     data BLOB NOT NULL, created_at TEXT NOT NULL)`,
  `CREATE INDEX IF NOT EXISTS attachments_by_document ON attachments (document_id)`,
];

export async function createDb(url: string, authToken?: string): Promise<Client> {
  const db = createClient({ url, authToken });
  for (const statement of SCHEMA) await db.execute(statement);
  for (const u of SEED_USERS) {
    await db.execute({
      sql: "INSERT OR IGNORE INTO users (id, name, email) VALUES (?, ?, ?)",
      args: [u.id, u.name, u.email],
    });
  }
  return db;
}

export function databaseUrl(env: Record<string, string | undefined>): string {
  if (env.TURSO_DATABASE_URL) return env.TURSO_DATABASE_URL;
  if (env.VERCEL) throw new Error("TURSO_DATABASE_URL is required in production");
  return "file:local.db";
}

let shared: Promise<Client> | undefined;

export function getDb(): Promise<Client> {
  if (shared) return shared;
  shared = Promise.resolve()
    .then(() => createDb(databaseUrl(process.env), process.env.TURSO_AUTH_TOKEN))
    .catch((error) => {
      shared = undefined;
      throw error;
    });
  return shared;
}

/** Tests only: make routes use a given database (or reset with undefined). */
export function setDbForTests(db: Client | undefined): void {
  shared = db ? Promise.resolve(db) : undefined;
}

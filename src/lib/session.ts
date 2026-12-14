// Mock sign-in: the cookie names a seeded user. This is NOT authentication (stated in UI and README).
import type { Client } from "@libsql/client";
import type { User } from "./contracts";
import { HttpError } from "./http";

export const SESSION_COOKIE = "uid";

export async function findUser(db: Client, id: string): Promise<User | null> {
  const { rows } = await db.execute({ sql: "SELECT id, name, email FROM users WHERE id = ?", args: [id] });
  const row = rows[0];
  return row ? { id: String(row.id), name: String(row.name), email: String(row.email) } : null;
}

export async function listUsers(db: Client): Promise<User[]> {
  const { rows } = await db.execute("SELECT id, name, email FROM users ORDER BY name");
  return rows.map((r) => ({ id: String(r.id), name: String(r.name), email: String(r.email) }));
}

export async function currentUser(db: Client, request: Request): Promise<User | null> {
  const match = request.headers.get("cookie")?.match(/(?:^|;\s*)uid=([^;]+)/);
  return match ? findUser(db, match[1]) : null;
}

export async function requireUser(db: Client, request: Request): Promise<User> {
  const user = await currentUser(db, request);
  if (!user) throw new HttpError(401, "unauthenticated", "Choose a user first");
  return user;
}

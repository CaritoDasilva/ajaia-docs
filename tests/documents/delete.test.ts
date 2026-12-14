import type { Client } from "@libsql/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { DELETE, GET } from "@/app/api/documents/[id]/route";
import { setDbForTests } from "@/lib/db";
import { createDocument } from "@/lib/store";
import { ctx, freshDb, req, share } from "./helpers";

let db: Client;
let id: string;
let other: string;
beforeEach(async () => {
  db = await freshDb();
  id = await createDocument(db, { ownerId: "ana" });
  other = await createDocument(db, { ownerId: "ana" });
  await share(db, id, "bruno");
  await share(db, other, "bruno");
});
afterEach(() => setDbForTests(undefined));

const remove = (uid?: string, doc = id) => DELETE(req(uid, "DELETE"), ctx(doc));
const ids = async (table: string, column: string) =>
  (await db.execute(`SELECT ${column} AS id FROM ${table}`)).rows.map((r) => r.id).sort();

describe("DELETE /api/documents/:id", () => {
  it("refuses everyone but the owner and keeps the data", async () => {
    expect((await remove()).status).toBe(401);
    expect((await remove("bruno")).status).toBe(403);
    expect((await remove("carla")).status).toBe(404);
    expect((await remove("ana", "nope")).status).toBe(404);
    expect(await ids("documents", "id")).toEqual([id, other].sort());
    expect(await ids("shares", "document_id")).toEqual([id, other].sort());
  });

  it("removes that document and its shares only", async () => {
    expect((await remove("ana")).status).toBe(204);
    expect(await ids("documents", "id")).toEqual([other]);
    expect(await ids("shares", "document_id")).toEqual([other]);
    expect((await GET(req("bruno"), ctx(id))).status).toBe(404);
    expect((await remove("ana")).status).toBe(404);
  });
});

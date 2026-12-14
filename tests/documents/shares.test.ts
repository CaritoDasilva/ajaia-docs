import type { Client } from "@libsql/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { GET, PATCH } from "@/app/api/documents/[id]/route";
import { DELETE, PUT } from "@/app/api/documents/[id]/shares/[userId]/route";
import { setDbForTests } from "@/lib/db";
import { createDocument } from "@/lib/store";
import { ctx, freshDb, req } from "./helpers";

let db: Client;
let id: string;
beforeEach(async () => {
  db = await freshDb();
  id = await createDocument(db, { ownerId: "ana" });
});
afterEach(() => setDbForTests(undefined));

const target = (userId: string, doc = id) => ({ params: Promise.resolve({ id: doc, userId }) });
const grant = (uid: string | undefined, to: string, doc = id) => PUT(req(uid, "PUT"), target(to, doc));
const revoke = (uid: string | undefined, to: string, doc = id) => DELETE(req(uid, "DELETE"), target(to, doc));
const shares = async () => (await db.execute("SELECT user_id FROM shares ORDER BY user_id")).rows.map((r) => r.user_id);

describe("PUT and DELETE /api/documents/:id/shares/:userId", () => {
  it("grants and removes access, idempotently", async () => {
    expect((await grant("ana", "bruno")).status).toBe(204);
    expect((await grant("ana", "bruno")).status).toBe(204);
    expect(await shares()).toEqual(["bruno"]);
    expect((await GET(req("bruno"), ctx(id))).status).toBe(200);

    expect((await revoke("ana", "bruno")).status).toBe(204);
    expect((await revoke("ana", "bruno")).status).toBe(204);
    expect(await shares()).toEqual([]);
    expect((await GET(req("bruno"), ctx(id))).status).toBe(404);
    expect((await PATCH(req("bruno", "PATCH", { version: 1, title: "x" }), ctx(id))).status).toBe(404);
  });

  it("gives an editor 403 for any target, without revealing which users exist", async () => {
    await grant("ana", "bruno");
    for (const to of ["carla", "ana", "bruno", "mallory"]) {
      expect((await grant("bruno", to)).status).toBe(403);
      expect((await revoke("bruno", to)).status).toBe(403);
    }
    expect(await shares()).toEqual(["bruno"]);
  });

  it("gives outsiders 404, including when they try to add themselves", async () => {
    await grant("ana", "bruno");
    for (const to of ["carla", "bruno", "mallory"]) {
      expect((await grant("carla", to)).status).toBe(404);
      expect((await revoke("carla", to)).status).toBe(404);
    }
    expect((await grant("ana", "bruno", "nope")).status).toBe(404);
    expect((await grant(undefined, "carla")).status).toBe(401);
    expect((await revoke(undefined, "bruno")).status).toBe(401);
    expect(await shares()).toEqual(["bruno"]);
  });

  it("rejects the owner and unknown users as targets", async () => {
    for (const to of ["ana", "mallory"]) {
      for (const response of [await grant("ana", to), await revoke("ana", to)]) {
        expect(response.status).toBe(400);
        expect((await response.json()).error.code).toBe("invalid_share");
      }
    }
    expect(await shares()).toEqual([]);
  });
});

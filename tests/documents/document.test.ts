import type { Client } from "@libsql/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { GET, PATCH } from "@/app/api/documents/[id]/route";
import { setDbForTests } from "@/lib/db";
import { createDocument } from "@/lib/store";
import { ctx, freshDb, req, share } from "./helpers";

let db: Client;
let id: string;
beforeEach(async () => {
  db = await freshDb();
  id = await createDocument(db, { ownerId: "ana", title: "Plan" });
  await share(db, id, "bruno");
});
afterEach(() => setDbForTests(undefined));

const read = (uid?: string, doc = id) => GET(req(uid), ctx(doc));
const save = (uid: string | undefined, body: unknown, doc = id) => PATCH(req(uid, "PATCH", body), ctx(doc));
const content = {
  type: "doc",
  content: [{ type: "heading", attrs: { level: 2 }, content: [{ type: "text", text: "Hi", marks: [{ type: "bold" }] }] }],
};

describe("GET /api/documents/:id", () => {
  it("gives owner and shared user the document with their role", async () => {
    expect(await (await read("ana")).json()).toMatchObject({
      id, title: "Plan", ownerId: "ana", ownerName: "Ana", version: 1, role: "owner",
      sharedWith: [{ id: "bruno", name: "Bruno", email: "bruno@example.com" }],
    });
    expect(await (await read("bruno")).json()).toMatchObject({ role: "editor", ownerName: "Ana" });
  });

  it("looks the same for no access and no document", async () => {
    const denied = await read("carla");
    const missing = await read("ana", "nope");
    expect([denied.status, missing.status]).toEqual([404, 404]);
    expect(await denied.json()).toEqual(await missing.json());
    expect((await read()).status).toBe(401);
  });
});

describe("PATCH /api/documents/:id", () => {
  it("renames, saves formatting and keeps what was not sent", async () => {
    expect(await (await save("ana", { version: 1, title: "New" })).json()).toMatchObject({ title: "New", version: 2 });
    const second = await (await save("bruno", { version: 2, content })).json();
    expect(second).toMatchObject({ title: "New", version: 3, role: "editor", ownerName: "Ana", content });
    expect(await (await read("ana")).json()).toMatchObject({ title: "New", version: 3, content });
  });

  it("does not overwrite a newer version", async () => {
    await save("ana", { version: 1, title: "First" });
    const stale = await save("bruno", { version: 1, title: "Second" });
    expect(stale.status).toBe(409);
    expect((await stale.json()).error.code).toBe("version_conflict");
    expect(await (await read("ana")).json()).toMatchObject({ title: "First", version: 2 });
  });

  it("lets only one of two simultaneous saves win", async () => {
    const results = await Promise.all([
      save("ana", { version: 1, title: "A" }),
      save("bruno", { version: 1, title: "B" }),
    ]);
    expect(results.map((r) => r.status).sort()).toEqual([200, 409]);
  });

  it("rejects outsiders before looking at the body, and changes nothing", async () => {
    for (const body of [{ version: 1, title: "x" }, { version: 9, title: "x" }, "{"]) {
      expect((await save("carla", body)).status).toBe(404);
    }
    expect((await save("ana", { version: 1, title: "x" }, "nope")).status).toBe(404);
    expect((await save(undefined, { version: 1, title: "x" })).status).toBe(401);
    expect(await (await read("ana")).json()).toMatchObject({ title: "Plan", version: 1 });
  });

  it("enforces a share removed while the save was on its way", async () => {
    // The share goes while the body is being read.
    const body = new ReadableStream(
      {
        async pull(controller) {
          await db.execute("DELETE FROM shares");
          controller.enqueue(new TextEncoder().encode('{"version":1,"title":"Too late"}'));
          controller.close();
        },
      },
      { highWaterMark: 0 },
    );
    const headers = { cookie: "uid=bruno", "Content-Type": "application/json" };
    const request = new Request("http://t", { method: "PATCH", headers, body, duplex: "half" } as RequestInit);
    expect((await PATCH(request, ctx(id))).status).toBe(404);
    expect(await (await read("ana")).json()).toMatchObject({ title: "Plan", version: 1 });
  });

  it("validates input and ignores fields it does not own", async () => {
    for (const body of [{ title: "x" }, { version: 1 }, { version: 1, content: { type: "x" } }]) {
      expect((await save("ana", body)).status).toBe(400);
    }
    const sneaky = await save("bruno", { version: 1, title: "ok", ownerId: "bruno", role: "owner" });
    expect(await sneaky.json()).toMatchObject({ ownerId: "ana", role: "editor" });
  });
});

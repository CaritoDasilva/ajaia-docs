import type { Client } from "@libsql/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { GET, POST } from "@/app/api/documents/route";
import { setDbForTests } from "@/lib/db";
import { freshDb, req, share } from "./helpers";

let db: Client;
beforeEach(async () => void (db = await freshDb()));
afterEach(() => setDbForTests(undefined));

async function create(uid: string, title?: string): Promise<string> {
  const response = await POST(req(uid, "POST", { title }));
  expect(response.status).toBe(201);
  return (await response.json()).id;
}
const list = async (uid: string) => (await GET(req(uid))).json();
const titles = (docs: { title: string }[]) => docs.map((d) => d.title);

describe("GET and POST /api/documents", () => {
  it("requires a known user", async () => {
    for (const uid of [undefined, "mallory"]) {
      expect((await GET(req(uid))).status).toBe(401);
      expect((await POST(req(uid, "POST", {}))).status).toBe(401);
    }
    const { rows } = await db.execute("SELECT COUNT(*) AS n FROM documents");
    expect(rows[0].n).toBe(0);
  });

  it("creates with a default title and rejects bad input", async () => {
    await create("ana");
    expect(titles((await list("ana")).owned)).toEqual(["Untitled document"]);
    expect((await POST(req("ana", "POST", { title: "  " }))).status).toBe(400);
    expect((await POST(req("ana", "POST", "{"))).status).toBe(400);
  });

  it("separates owned from shared, shows the owner and hides the rest", async () => {
    await create("ana", "Ana private");
    const shared = await create("ana", "Ana shared");
    await create("bruno", "Bruno own");
    await share(db, shared, "bruno");

    const bruno = await list("bruno");
    expect(titles(bruno.owned)).toEqual(["Bruno own"]);
    expect(bruno.shared).toMatchObject([{ id: shared, title: "Ana shared", ownerId: "ana", ownerName: "Ana" }]);
    expect(await list("carla")).toEqual({ owned: [], shared: [] });
  });

  it("lists newest first", async () => {
    const first = await create("ana", "first");
    await create("ana", "second");
    expect(titles((await list("ana")).owned)).toEqual(["second", "first"]);
    await db.execute({ sql: "UPDATE documents SET updated_at = '2999-01-01' WHERE id = ?", args: [first] });
    expect(titles((await list("ana")).owned)).toEqual(["first", "second"]);
  });
});

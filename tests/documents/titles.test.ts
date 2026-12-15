import type { Client } from "@libsql/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { POST as importFile } from "@/app/api/import/route";
import { setDbForTests } from "@/lib/db";
import { createDocumentSchema } from "@/lib/contracts";
import { listDocuments } from "@/lib/documents";
import { createDocument } from "@/lib/store";
import { freshDb } from "./helpers";

let db: Client;
beforeEach(async () => {
  db = await freshDb();
});
afterEach(() => {
  setDbForTests(undefined);
  vi.restoreAllMocks();
});

describe("list queries", () => {
  it("do not read document content", async () => {
    await createDocument(db, { ownerId: "ana" });
    const execute = vi.spyOn(db, "execute");
    expect((await listDocuments(db, "ana")).owned).toHaveLength(1);
    for (const [statement] of execute.mock.calls) {
      expect(JSON.stringify(statement)).not.toMatch(/content_json|documents\.\*/);
    }
  });
});

describe("titles", () => {
  it("lose their control characters", () => {
    expect(createDocumentSchema.parse({ title: "a\u0000b\tc\u009fd" })).toEqual({ title: "abcd" });
    expect(createDocumentSchema.safeParse({ title: "\u0000 \u0007" }).success).toBe(false);
  });

  async function importedTitle(name: string) {
    const form = new FormData();
    form.append("file", new File(["x"], name));
    await importFile(new Request("http://t", { method: "POST", headers: { cookie: "uid=ana" }, body: form }));
    return (await listDocuments(db, "ana")).owned[0].title;
  }

  it("from a file name lose their control characters", async () => {
    expect(await importedTitle("a\u0001b.md")).toBe("ab");
  });

  it("from a file name are not cut inside a surrogate pair", async () => {
    expect(await importedTitle(`${"t".repeat(119)}\u{1F600}.md`)).toBe("t".repeat(119));
  });
});

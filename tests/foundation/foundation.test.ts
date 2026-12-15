import { afterEach, describe, expect, it, vi } from "vitest";
import { generateJSON } from "@tiptap/html/server";
import { z } from "zod";
import { patchDocumentSchema } from "@/lib/contracts";
import { createDb, databaseUrl, getDb, setDbForTests } from "@/lib/db";
import { editorExtensions } from "@/lib/editor/extensions";
import { HttpError, errorResponse, parseJson } from "@/lib/http";
import { currentUser, findUser, listUsers, requireUser } from "@/lib/session";
import { createDocument } from "@/lib/store";

const req = (cookie?: string, body?: string) =>
  new Request("http://t", { method: "POST", headers: { "Content-Type": "application/json", ...(cookie && { cookie }) }, body });

afterEach(() => {
  setDbForTests(undefined);
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("database and session", () => {
  it("seeds three users and resolves the cookie user", async () => {
    const db = await createDb(":memory:");
    expect(await listUsers(db)).toHaveLength(3);
    expect((await currentUser(db, req("a=1; uid=bruno")))?.name).toBe("Bruno");
    expect(await currentUser(db, req())).toBeNull();
    expect(await findUser(db, "nobody")).toBeNull();
    expect((await requireUser(db, req("uid=ana"))).id).toBe("ana");
    await expect(requireUser(db, req())).rejects.toMatchObject({ status: 401 });
  });

  it("creates a document with defaults or given values", async () => {
    const db = await createDb(":memory:");
    await createDocument(db, { ownerId: "ana" });
    await createDocument(db, { ownerId: "ana", title: "T", content: { type: "doc" } });
    const { rows } = await db.execute("SELECT title FROM documents ORDER BY title");
    expect(rows.map((r) => r.title)).toEqual(["T", "Untitled document"]);
  });

  it("shares one connection and refuses a missing production database", async () => {
    vi.stubEnv("TURSO_DATABASE_URL", ":memory:");
    expect(getDb()).toBe(getDb());
    await getDb();
    setDbForTests(undefined);
    vi.stubEnv("TURSO_DATABASE_URL", undefined);
    vi.stubEnv("VERCEL", "1");
    await expect(getDb()).rejects.toThrow("TURSO_DATABASE_URL");
  });

  it("lets tests inject a database", async () => {
    const db = await createDb(":memory:");
    setDbForTests(db);
    await expect(getDb()).resolves.toBe(db);
  });

  it("uses a local file in development", () => {
    expect(databaseUrl({})).toBe("file:local.db");
  });

  it("retries after a failed connection", async () => {
    vi.stubEnv("TURSO_DATABASE_URL", "nope://bad");
    await expect(getDb()).rejects.toThrow();
    vi.stubEnv("TURSO_DATABASE_URL", ":memory:");
    await expect(getDb()).resolves.toBeDefined();
  });
});

describe("http helpers", () => {
  it("maps known and unknown errors", async () => {
    expect(errorResponse(new HttpError(404, "nf", "Not found")).status).toBe(404);
    vi.spyOn(console, "error").mockImplementation(() => {});
    expect(errorResponse(new Error("boom")).status).toBe(500);
  });

  it("validates JSON bodies", async () => {
    const schema = z.object({ a: z.string() });
    await expect(parseJson(req(undefined, '{"a":"x"}'), schema)).resolves.toEqual({ a: "x" });
    await expect(parseJson(req(undefined, "{"), schema)).rejects.toMatchObject({ code: "invalid_json" });
    await expect(parseJson(req(undefined, "{}"), schema)).rejects.toMatchObject({ code: "invalid_input" });
  });

  it("rejects empty patches and bad content", () => {
    expect(patchDocumentSchema.safeParse({ version: 1 }).success).toBe(false);
    expect(patchDocumentSchema.safeParse({ version: 1, content: { type: "x" } }).success).toBe(false);
    expect(patchDocumentSchema.safeParse({ version: 1, content: null }).success).toBe(false);
    expect(patchDocumentSchema.safeParse({ version: 1, title: "A" }).success).toBe(true);
  });
});

describe("editor schema on the server", () => {
  it("keeps formatting and drops scripts", () => {
    const json = generateJSON(
      "<h2>T</h2><ul><li><p><strong>b</strong> <u>u</u></p></li></ul><script>alert(1)</script>",
      editorExtensions,
    );
    const text = JSON.stringify(json);
    expect(text).toContain('"heading"');
    expect(text).toContain('"bulletList"');
    expect(text).toContain('"underline"');
    expect(text).not.toContain("alert");
  });
});

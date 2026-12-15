import { afterEach, describe, expect, it } from "vitest";
import { POST } from "@/app/api/convert/route";
import { MAX_UPLOAD_BYTES } from "@/lib/contracts";
import { setDbForTests } from "@/lib/db";
import { freshDb } from "../documents/helpers";

afterEach(() => setDbForTests(undefined));

function upload(name: string, body: BlobPart, uid: string | null = "ana") {
  const form = new FormData();
  form.append("file", new File([body], name));
  const headers: HeadersInit = uid ? { cookie: `uid=${uid}` } : {};
  return POST(new Request("http://t/api/convert", { method: "POST", headers, body: form }));
}

describe("POST /api/convert", () => {
  it.each(["notes.txt", "notes.md"])("returns the content of %s and saves nothing", async (name) => {
    const db = await freshDb();
    const response = await upload(name, "Hello");
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({
      content: { type: "doc", content: [{ type: "paragraph", content: [{ type: "text", text: "Hello" }] }] },
    });
    const { rows } = await db.execute("SELECT COUNT(*) AS n FROM documents");
    expect(Number(rows[0].n)).toBe(0);
  });

  it("needs a session", async () => {
    await freshDb();
    expect((await upload("a.txt", "x", null)).status).toBe(401);
  });

  it.each([
    ["a.pdf", "x", 415, "unsupported_type"],
    ["a.txt", "", 400, "empty_file"],
    ["a.txt", "a".repeat(MAX_UPLOAD_BYTES + 1), 413, "too_large"],
    ["a.txt", "a".repeat(MAX_UPLOAD_BYTES + 200 * 1024), 413, "too_large"],
    ["a.docx", "not a word file", 400, "unreadable_file"],
  ])("refuses %s like /api/import does", async (name, body, status, code) => {
    await freshDb();
    const response = await upload(name, body);
    expect(response.status).toBe(status);
    expect((await response.json()).error.code).toBe(code);
  });
});

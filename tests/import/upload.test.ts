import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { AlignmentType, Document, HeadingLevel, Packer, Paragraph, TextRun } from "docx";
import { POST } from "@/app/api/import/route";
import { MAX_UPLOAD_BYTES } from "@/lib/contracts";
import { createDb, setDbForTests } from "@/lib/db";
import type { Client } from "@libsql/client";

let db: Client;

beforeEach(async () => {
  db = await createDb(":memory:");
  setDbForTests(db);
});

afterEach(() => setDbForTests(undefined));

async function makeDocx(): Promise<ArrayBuffer> {
  const doc = new Document({
    sections: [
      {
        children: [
          new Paragraph({ heading: HeadingLevel.HEADING_1, children: [new TextRun("Word title")] }),
          new Paragraph({ alignment: AlignmentType.LEFT, children: [new TextRun({ text: "Body", bold: true })] }),
        ],
      },
    ],
  });
  return new Uint8Array(await Packer.toBuffer(doc)).buffer as ArrayBuffer;
}

function upload(name: string, body: BlobPart, cookie: string | null = "uid=ana"): Request {
  const form = new FormData();
  form.append("file", new File([body], name));
  return new Request("http://t/api/import", { method: "POST", headers: cookie ? { cookie } : {}, body: form });
}

async function post(request: Request): Promise<{ status: number; json: Record<string, unknown> }> {
  const response = await POST(request);
  return { status: response.status, json: (await response.json()) as Record<string, unknown> };
}

async function storedDocument(id: string) {
  const { rows } = await db.execute({
    sql: "SELECT owner_id, title, content_json FROM documents WHERE id = ?",
    args: [id],
  });
  return rows[0];
}

describe("POST /api/import", () => {
  it("imports a txt file as a new document owned by the signed-in user", async () => {
    const { status, json } = await post(upload("Meeting notes.txt", "Hello\n\nWorld"));
    expect(status).toBe(201);
    const row = await storedDocument(json.id as string);
    expect(row.owner_id).toBe("ana");
    expect(row.title).toBe("Meeting notes");
    expect(JSON.parse(String(row.content_json))).toMatchObject({
      type: "doc",
      content: [
        { type: "paragraph", content: [{ type: "text", text: "Hello" }] },
        { type: "paragraph", content: [{ type: "text", text: "World" }] },
      ],
    });
  });

  it("imports an md file with headings and formatting, and an uppercase extension", async () => {
    const { status, json } = await post(upload("PLAN.MD", "# Plan\n\n**Goal**"));
    expect(status).toBe(201);
    const row = await storedDocument(json.id as string);
    expect(row.title).toBe("PLAN");
    expect(JSON.stringify(JSON.parse(String(row.content_json)))).toContain('"type":"heading"');
    expect(String(row.content_json)).toContain('"type":"bold"');
  });

  it("imports a docx file", async () => {
    const { status, json } = await post(upload("Report.docx", await makeDocx()));
    expect(status).toBe(201);
    const row = await storedDocument(json.id as string);
    expect(row.title).toBe("Report");
    expect(String(row.content_json)).toContain("Word title");
  });

  it("accepts a file of exactly 1 MB", async () => {
    const { status } = await post(upload("big.txt", "a".repeat(MAX_UPLOAD_BYTES)));
    expect(status).toBe(201);
  });

  it("uses the default title when the file name has no base name", async () => {
    const { status, json } = await post(upload(".txt", "x"));
    expect(status).toBe(201);
    expect((await storedDocument(json.id as string)).title).toBe("Untitled document");
  });

  it("cuts the title to 120 characters", async () => {
    const { status, json } = await post(upload(`${"t".repeat(150)}.md`, "x"));
    expect(status).toBe(201);
    expect((await storedDocument(json.id as string)).title).toBe("t".repeat(120));
  });

  it("returns unauthenticated without a signed-in user", async () => {
    const { status, json } = await post(upload("a.txt", "x", null));
    expect(status).toBe(401);
    expect(json).toMatchObject({ error: { code: "unauthenticated" } });
  });

  it("returns unauthenticated for an unknown cookie user", async () => {
    const { status } = await post(upload("a.txt", "x", "uid=nobody"));
    expect(status).toBe(401);
  });

  it("returns no_file when the field is missing or is not a file", async () => {
    const form = new FormData();
    form.append("file", "just text");
    const text = await post(new Request("http://t/api/import", { method: "POST", headers: { cookie: "uid=ana" }, body: form }));
    expect(text).toMatchObject({ status: 400, json: { error: { code: "no_file" } } });

    const empty = await post(
      new Request("http://t/api/import", { method: "POST", headers: { cookie: "uid=ana" }, body: new FormData() }),
    );
    expect(empty).toMatchObject({ status: 400, json: { error: { code: "no_file" } } });
  });

  it("returns no_file for a body that is not multipart form data", async () => {
    const { status, json } = await post(
      new Request("http://t/api/import", {
        method: "POST",
        headers: { cookie: "uid=ana", "content-type": "text/plain" },
        body: "hello",
      }),
    );
    expect(status).toBe(400);
    expect(json).toMatchObject({ error: { code: "no_file" } });
  });

  it("returns empty_file for a zero-byte file", async () => {
    const { status, json } = await post(upload("empty.txt", ""));
    expect(status).toBe(400);
    expect(json).toMatchObject({ error: { code: "empty_file" } });
  });

  it("returns too_large for a file over 1 MB", async () => {
    const { status, json } = await post(upload("big.txt", "a".repeat(MAX_UPLOAD_BYTES + 1)));
    expect(status).toBe(413);
    expect(json).toMatchObject({ error: { code: "too_large", message: "Files must be 1 MB or smaller" } });
  });

  it("returns unsupported_type for other extensions and for names without one", async () => {
    const image = await post(upload("photo.png", "x"));
    expect(image).toMatchObject({ status: 415, json: { error: { code: "unsupported_type" } } });
    const none = await post(upload("notes", "x"));
    expect(none).toMatchObject({ status: 415, json: { error: { code: "unsupported_type" } } });
  });

  it("returns unreadable_file for a .docx that is not a Word file", async () => {
    const { status, json } = await post(upload("broken.docx", "not really a word file"));
    expect(status).toBe(400);
    expect(json).toMatchObject({ error: { code: "unreadable_file" } });
  });

  it("stores nothing when the import is refused", async () => {
    await post(upload("photo.png", "x"));
    const { rows } = await db.execute("SELECT COUNT(*) AS n FROM documents");
    expect(Number(rows[0].n)).toBe(0);
  });
});

describe("expanded content", () => {
  it("rejects a small file that expands past the document limit", async () => {
    const { status, json } = await post(upload("many-lines.txt", "line\n\n".repeat(60_000)));
    expect(status).toBe(413);
    expect(json).toMatchObject({ error: { code: "too_large" } });
  });
});

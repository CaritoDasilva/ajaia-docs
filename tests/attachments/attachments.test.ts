import type { Client } from "@libsql/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { DELETE, GET as download } from "@/app/api/documents/[id]/attachments/[attachmentId]/route";
import { GET as list, POST } from "@/app/api/documents/[id]/attachments/route";
import { DELETE as deleteDocumentRoute } from "@/app/api/documents/[id]/route";
import { addAttachment } from "@/lib/attachments";
import { MAX_ATTACHMENTS, MAX_ATTACHMENT_BYTES } from "@/lib/contracts";
import { setDbForTests } from "@/lib/db";
import { createDocument } from "@/lib/store";
import { ctx, freshDb, req, share } from "../documents/helpers";

let db: Client;
let id: string;
let other: string;
beforeEach(async () => {
  db = await freshDb();
  id = await createDocument(db, { ownerId: "ana" });
  other = await createDocument(db, { ownerId: "ana" });
  await share(db, id, "bruno");
});
afterEach(() => setDbForTests(undefined));

const item = (doc: string, attachmentId: string) => ({ params: Promise.resolve({ id: doc, attachmentId }) });

function attach(uid?: string, name = "a.txt", body: BlobPart = "hello", doc = id) {
  const form = new FormData();
  form.append("file", new File([body], name));
  const headers: HeadersInit = uid ? { cookie: `uid=${uid}` } : {};
  return POST(new Request("http://t", { method: "POST", headers, body: form }), ctx(doc));
}

async function attached(uid = "ana", name = "a.txt", body: BlobPart = "hello") {
  const response = await attach(uid, name, body);
  expect(response.status).toBe(201);
  return (await response.json()).attachment;
}

const names = async (uid = "ana", doc = id) =>
  (await (await list(req(uid), ctx(doc))).json()).attachments.map((a: { name: string }) => a.name);
const get = (uid: string | undefined, attachmentId: string, doc = id) => download(req(uid), item(doc, attachmentId));
const remove = (uid: string | undefined, attachmentId: string, doc = id) =>
  DELETE(req(uid, "DELETE"), item(doc, attachmentId));
const count = async () => Number((await db.execute("SELECT COUNT(*) AS n FROM attachments")).rows[0].n);
const code = async (response: Response) => [response.status, (await response.json()).error.code];

describe("access", () => {
  it("needs a session on every route", async () => {
    const { id: file } = await attached();
    for (const response of [await list(req(), ctx(id)), await attach(), await get(undefined, file), await remove(undefined, file)]) {
      expect(await code(response)).toEqual([401, "unauthenticated"]);
    }
    expect(await count()).toBe(1);
  });

  it("answers 404 to an outsider and for a missing document, on every route", async () => {
    const { id: file } = await attached();
    for (const [uid, doc] of [["carla", id], ["ana", "nope"]]) {
      for (const response of [
        await list(req(uid), ctx(doc)),
        await attach(uid, "a.txt", "x", doc),
        await get(uid, file, doc),
        await remove(uid, file, doc),
      ]) {
        expect(await code(response)).toEqual([404, "not_found"]);
      }
    }
    expect(await count()).toBe(1);
  });

  it("answers 404 for an attachment of another document or a missing one", async () => {
    const { id: file } = await attached();
    for (const response of [await get("ana", file, other), await remove("ana", file, other), await get("ana", "nope"), await remove("ana", "nope")]) {
      expect(response.status).toBe(404);
    }
    expect(await count()).toBe(1);
  });

  it("lets a shared user attach, list, download and remove their own file", async () => {
    const mine = await attached("bruno", "mine.txt");
    expect(mine).toMatchObject({ name: "mine.txt", size: 5, uploadedById: "bruno", uploadedByName: "Bruno" });
    expect(Date.parse(mine.createdAt)).not.toBeNaN();
    expect(await names("bruno")).toEqual(["mine.txt"]);
    expect((await get("bruno", mine.id)).status).toBe(200);
    expect((await remove("bruno", mine.id)).status).toBe(204);
    expect(await count()).toBe(0);
  });

  it("lets only the owner remove someone else's file", async () => {
    const owners = await attached("ana");
    const brunos = await attached("bruno");
    expect(await code(await remove("bruno", owners.id))).toEqual([403, "forbidden"]);
    expect(await count()).toBe(2);
    expect((await remove("ana", brunos.id)).status).toBe(204);
  });

  it("shuts out an uploader whose access was removed", async () => {
    const { id: file } = await attached("bruno");
    await db.execute("DELETE FROM shares");
    expect((await get("bruno", file)).status).toBe(404);
    expect((await remove("bruno", file)).status).toBe(404);
    expect(await count()).toBe(1);
  });

  it("checks access again in the insert itself", async () => {
    const file = new File(["x"], "a.txt");
    await expect(addAttachment(db, id, "carla", file)).rejects.toMatchObject({ status: 404 });
    expect(await count()).toBe(0);
  });
});

describe("upload rules", () => {
  it.each(["a.pdf", "a.png", "a.JPG", "a.jpeg", "a.txt", "a.md", "a.docx", ".pdf"])("accepts %s", async (name) => {
    expect((await attached("ana", name)).name).toBe(name);
  });

  it.each([
    ["a.exe", "x", 415, "unsupported_type"],
    ["a.pdf.html", "x", 415, "unsupported_type"],
    ["pdf", "x", 415, "unsupported_type"],
    ["a.txt", "", 400, "empty_file"],
    ["a.txt", "a".repeat(MAX_ATTACHMENT_BYTES + 1), 413, "too_large"],
    ["a.txt", "a".repeat(MAX_ATTACHMENT_BYTES + 200 * 1024), 413, "too_large"],
  ])("refuses %s", async (name, body, status, error) => {
    expect(await code(await attach("ana", name, body))).toEqual([status, error]);
    expect(await count()).toBe(0);
  });

  it("accepts 1 byte and exactly 1 MB", async () => {
    expect((await attached("ana", "a.txt", "x")).size).toBe(1);
    expect((await attached("ana", "a.txt", "a".repeat(MAX_ATTACHMENT_BYTES))).size).toBe(MAX_ATTACHMENT_BYTES);
  });

  it("refuses a request without a file", async () => {
    const response = await POST(req("ana", "POST", "{}"), ctx(id));
    expect(await code(response)).toEqual([400, "no_file"]);
    await expect(addAttachment(db, id, "ana", "text")).rejects.toMatchObject({ code: "no_file" });
  });

  it("cleans the name and cuts a long one before its extension", async () => {
    expect((await attached("ana", "../x\\y\u202e.txt")).name).toBe(".._x_y.txt");
    const long = (await attached("ana", `${"n".repeat(194)}😀${"n".repeat(50)}.PDF`)).name;
    expect(long).toBe(`${"n".repeat(194)}😀.PDF`.slice(0, 200));
    const split = (await attached("ana", `${"n".repeat(195)}😀.pdf`)).name;
    expect(split).toBe(`${"n".repeat(195)}.pdf`);
  });

  it("holds the limit of 10 under concurrent uploads", async () => {
    for (let i = 0; i < MAX_ATTACHMENTS - 2; i++) await attached();
    const statuses = await Promise.all(Array.from({ length: 6 }, async () => (await attach("bruno")).status));
    expect(statuses.sort()).toEqual([201, 201, 409, 409, 409, 409]);
    expect(await count()).toBe(MAX_ATTACHMENTS);
    expect(await code(await attach("ana"))).toEqual([409, "too_many_attachments"]);
    expect((await attach("ana", "a.txt", "x", other)).status).toBe(201); // the limit is per document
  });
});

describe("reading", () => {
  it("lists newest first, only this document's files", async () => {
    await attached("ana", "first.txt");
    await attached("ana", "second.txt");
    await attach("ana", "elsewhere.txt", "x", other);
    expect(await names()).toEqual(["second.txt", "first.txt"]);
  });

  it("downloads the same bytes as an opaque attachment with a safe name", async () => {
    const bytes = new Uint8Array([0, 255, 13, 10, 128]);
    const { id: file } = await attached("ana", "año 'x' (1)*% .png", bytes);
    const response = await get("ana", file);
    expect(response.status).toBe(200);
    expect(new Uint8Array(await response.arrayBuffer())).toEqual(bytes);
    expect(response.headers.get("content-type")).toBe("application/octet-stream");
    expect(response.headers.get("x-content-type-options")).toBe("nosniff");
    expect(response.headers.get("cache-control")).toBe("private, no-store");
    expect(response.headers.get("content-disposition")).toBe(
      "attachment; filename=\"a_o 'x' (1)*_ .png\"; filename*=UTF-8''a%C3%B1o%20%27x%27%20%281%29%2A%25%20.png",
    );
  });

  it("goes away with its document", async () => {
    await attached();
    await attach("ana", "kept.txt", "x", other);
    expect((await deleteDocumentRoute(req("ana", "DELETE"), ctx(id))).status).toBe(204);
    expect(await count()).toBe(1);
  });
});

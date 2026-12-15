import type { Client } from "@libsql/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { PATCH } from "@/app/api/documents/[id]/route";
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

async function save(content: unknown) {
  const response = await PATCH(req("ana", "PATCH", { version: 1, content }), ctx(id));
  const { rows } = await db.execute("SELECT content_json FROM documents");
  return { status: response.status, json: await response.json(), stored: String(rows[0].content_json) };
}

const doc = (...content: unknown[]) => ({ type: "doc", content });
const p = (...content: unknown[]) => ({ type: "paragraph", content });
const text = (value: string, ...marks: unknown[]) => ({ type: "text", text: value, ...(marks.length && { marks }) });
const link = (href: unknown, extra = {}) => ({ type: "link", attrs: { href, ...extra } });

describe("nesting depth", () => {
  it.each([60, 5000])("answers 400 for %i nested blockquotes", async (depth) => {
    let node: string = JSON.stringify(p(text("a")));
    node = '{"type":"blockquote","content":['.repeat(depth) + node + "]}".repeat(depth);
    const body = `{"version":1,"content":{"type":"doc","content":[${node}]}}`;
    const response = await PATCH(req("ana", "PATCH", body), ctx(id));
    expect(response.status).toBe(400);
    expect((await response.json()).error.code).toBe("invalid_input");
  });
});

describe("stored content", () => {
  it("drops unknown keys", async () => {
    const { status, stored } = await save({ ...doc({ ...p(text("a")), evil: "x", attrs: { onload: "y" } }), extra: 1 });
    expect(status).toBe(200);
    expect(JSON.parse(stored)).toEqual(doc(p(text("a"))));
  });

  it.each(["javascript:alert(1)", " javascript:alert(1)", "data:text/html,x", "/relative", null, 7])(
    "removes the link mark for href %j",
    async (href) => {
      const { status, stored } = await save(doc(p(text("a", link(href), { type: "bold" }))));
      expect(status).toBe(200);
      expect(JSON.parse(stored)).toEqual(doc(p(text("a", { type: "bold" }))));
    },
  );

  it("leaves no empty mark list behind", async () => {
    const { stored } = await save(doc(p(text("a", link("javascript:1")))));
    expect(JSON.parse(stored)).toEqual(doc(p(text("a"))));
  });

  it.each(["http://a.b", "https://a.b", "MAILTO:a@b.c"])("keeps %s", async (href) => {
    const { stored } = await save(doc(p(text("a", link(href)))));
    expect(stored).toContain(href);
  });

  it.each([
    doc({ type: "heading", attrs: { level: "<x>" } }),
    doc({ type: "heading", attrs: { level: 4 } }),
    doc({ type: "orderedList", attrs: { start: { a: 1 } }, content: [{ type: "listItem", content: [p()] }] }),
    doc({ type: "orderedList", attrs: { start: 1.5 }, content: [{ type: "listItem", content: [p()] }] }),
    doc({ type: "codeBlock", attrs: { language: { a: 1 } } }),
    doc(p(text("a", link("https://a.b", { target: ["x"] })))),
  ])("refuses a bad attribute %#", async (content) => {
    const { status, json } = await save(content);
    expect(status).toBe(400);
    expect(json.error.code).toBe("invalid_input");
  });

  it("accepts what the editor produces", async () => {
    const item = (...content: unknown[]) => ({ type: "listItem", content });
    const attrs = { target: "_blank", rel: "noopener noreferrer nofollow", class: null, title: null };
    const content = doc(
      { type: "heading", attrs: { level: 3 }, content: [text("h")] },
      p(text("a", link("https://a.b", attrs)), { type: "hardBreak" }, text("b")),
      {
        type: "orderedList",
        attrs: { start: 1, type: null },
        content: [item(p(text("one")), { type: "bulletList", content: [item(p(text("two")))] })],
      },
      { type: "codeBlock", attrs: { language: null } },
    );
    const { status, stored } = await save(content);
    expect(status).toBe(200);
    expect(JSON.parse(stored)).toEqual(content);
  });

  it("turns a missing list start into 1", async () => {
    const list = { type: "orderedList", attrs: { start: null }, content: [{ type: "listItem", content: [p()] }] };
    const { status, stored } = await save(doc(list));
    expect(status).toBe(200);
    expect(JSON.parse(stored).content[0].attrs.start).toBe(1);
  });
});

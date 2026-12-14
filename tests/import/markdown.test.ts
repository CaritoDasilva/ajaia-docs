import { describe, expect, it } from "vitest";
import { markdownToDoc } from "@/lib/import/markdown";

const text = (node: unknown): string => JSON.stringify(node);

describe("markdownToDoc", () => {
  it("keeps headings, bold, italic, underline and lists", () => {
    const doc = markdownToDoc(
      "# Title\n\nSome **bold** and *it* text.\n\n- one\n- two\n\n1. first\n\n<u>under</u>",
    );
    expect(doc.content?.[0]).toEqual({
      type: "heading",
      attrs: { level: 1 },
      content: [{ type: "text", text: "Title" }],
    });
    expect(doc.content?.[1].content).toEqual([
      { type: "text", text: "Some " },
      { type: "text", marks: [{ type: "bold" }], text: "bold" },
      { type: "text", text: " and " },
      { type: "text", marks: [{ type: "italic" }], text: "it" },
      { type: "text", text: " text." },
    ]);
    expect(doc.content?.[2].type).toBe("bulletList");
    expect(doc.content?.[3].type).toBe("orderedList");
    expect(doc.content?.[4]).toEqual({
      type: "paragraph",
      content: [{ type: "text", marks: [{ type: "underline" }], text: "under" }],
    });
  });

  it("drops a script tag and its code", () => {
    const doc = markdownToDoc("Before\n\n<script>alert('pwned')</script>\n\nAfter");
    expect(text(doc)).not.toContain("script");
    expect(text(doc)).not.toContain("pwned");
    expect(text(doc)).toContain("After");
  });

  it("keeps the text of a javascript: link but not the link itself", () => {
    const doc = markdownToDoc("[click me](javascript:alert(2))");
    expect(text(doc)).toContain("click me");
    expect(text(doc)).not.toContain("javascript");
    expect(text(doc)).not.toContain("href");
  });

  it("drops images, which are out of scope", () => {
    const doc = markdownToDoc("Text ![logo](https://example.com/a.png)");
    expect(text(doc)).not.toContain("image");
    expect(text(doc)).not.toContain("example.com");
    expect(text(doc)).toContain("Text");
  });

  it("returns an empty document for empty markdown", () => {
    expect(markdownToDoc("")).toEqual({ type: "doc", content: [{ type: "paragraph" }] });
  });
});

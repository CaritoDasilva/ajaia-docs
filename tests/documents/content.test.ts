import { describe, expect, it } from "vitest";
import { MAX_CONTENT_CHARS, assertValidContent } from "@/lib/content";

const paragraph = (text: string) => ({
  type: "doc",
  content: [{ type: "paragraph", content: [{ type: "text", text }] }],
});

describe("assertValidContent", () => {
  it("accepts what the editor can read", () => {
    expect(() => assertValidContent(paragraph("ok"))).not.toThrow();
  });

  it("rejects unknown nodes and broken structure", () => {
    for (const content of [{ type: "doc", content: [{ type: "iframe" }] }, { type: "doc", content: [{ type: "text", text: "x" }] }]) {
      expect(() => assertValidContent(content)).toThrow(expect.objectContaining({ status: 400 }));
    }
  });

  it("rejects oversized content", () => {
    expect(() => assertValidContent(paragraph("a".repeat(MAX_CONTENT_CHARS)))).toThrow(
      expect.objectContaining({ status: 413 }),
    );
  });
});

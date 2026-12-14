import { describe, expect, it } from "vitest";
import { txtToDoc } from "@/lib/import/txt";

describe("txtToDoc", () => {
  it("makes one paragraph per blank-line-separated block", () => {
    expect(txtToDoc("First\n\nSecond\n\n\nThird")).toEqual({
      type: "doc",
      content: [
        { type: "paragraph", content: [{ type: "text", text: "First" }] },
        { type: "paragraph", content: [{ type: "text", text: "Second" }] },
        { type: "paragraph", content: [{ type: "text", text: "Third" }] },
      ],
    });
  });

  it("keeps a single line break as a visible hard break", () => {
    expect(txtToDoc("Line one\nLine two")).toEqual({
      type: "doc",
      content: [
        {
          type: "paragraph",
          content: [
            { type: "text", text: "Line one" },
            { type: "hardBreak" },
            { type: "text", text: "Line two" },
          ],
        },
      ],
    });
  });

  it("handles Windows line endings", () => {
    expect(txtToDoc("A\r\nB\r\n\r\nC")).toEqual({
      type: "doc",
      content: [
        {
          type: "paragraph",
          content: [{ type: "text", text: "A" }, { type: "hardBreak" }, { type: "text", text: "B" }],
        },
        { type: "paragraph", content: [{ type: "text", text: "C" }] },
      ],
    });
  });

  it("treats a line that holds only spaces as a blank line", () => {
    expect(txtToDoc("A\n \nB").content).toEqual([
      { type: "paragraph", content: [{ type: "text", text: "A" }] },
      { type: "paragraph", content: [{ type: "text", text: "B" }] },
    ]);
  });

  it("keeps HTML in the file as plain visible text", () => {
    const doc = txtToDoc("<script>alert(1)</script>\n\n<b>bold?</b>");
    expect(doc.content).toEqual([
      { type: "paragraph", content: [{ type: "text", text: "<script>alert(1)</script>" }] },
      { type: "paragraph", content: [{ type: "text", text: "<b>bold?</b>" }] },
    ]);
    expect(JSON.stringify(doc)).not.toContain('"marks"');
  });

  it("returns an empty paragraph for blank or whitespace-only text", () => {
    expect(txtToDoc("")).toEqual({ type: "doc", content: [{ type: "paragraph" }] });
    expect(txtToDoc("\n\n   \n")).toEqual({ type: "doc", content: [{ type: "paragraph" }] });
  });

  it("writes an empty paragraph for a block that is an empty line", () => {
    expect(txtToDoc("\nA")).toEqual({
      type: "doc",
      content: [{ type: "paragraph", content: [{ type: "text", text: "A" }] }],
    });
  });
});

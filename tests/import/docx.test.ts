import { describe, expect, it } from "vitest";
import { AlignmentType, Document, HeadingLevel, ImageRun, Packer, Paragraph, TextRun } from "docx";
import { docxToDoc } from "@/lib/import/docx";
import { HttpError } from "@/lib/http";

const PIXEL = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==",
  "base64",
);

async function makeDocx(): Promise<Buffer> {
  const doc = new Document({
    sections: [
      {
        children: [
          new Paragraph({ heading: HeadingLevel.HEADING_2, children: [new TextRun("Report")] }),
          new Paragraph({
            children: [new TextRun({ text: "Bold ", bold: true }), new TextRun({ text: "italic", italics: true })],
          }),
          new Paragraph({ text: "First item", bullet: { level: 0 } }),
          new Paragraph({ alignment: AlignmentType.CENTER, children: [new TextRun("Centered line")] }),
          new Paragraph({
            children: [
              new ImageRun({ type: "png", data: PIXEL, transformation: { width: 10, height: 10 } }),
              new TextRun("Text after the picture"),
            ],
          }),
        ],
      },
    ],
  });
  return Packer.toBuffer(doc);
}

describe("docxToDoc", () => {
  it("keeps headings, bold, italic and bullet lists, and drops images", async () => {
    const doc = await docxToDoc(await makeDocx());
    const text = JSON.stringify(doc);

    expect(doc.content?.[0]).toMatchObject({ type: "heading", attrs: { level: 2 } });
    expect(text).toContain('"type":"bold"');
    expect(text).toContain('"type":"italic"');
    expect(text).toContain('"type":"bulletList"');
    expect(text).toContain("First item");
    expect(text).toContain("Centered line");
    expect(text).toContain("Text after the picture");
    expect(text).not.toContain("image");
    expect(text).not.toContain("data:");
  });

  it("rejects bytes that are not a Word file", async () => {
    const error = await docxToDoc(new TextEncoder().encode("not a zip file")).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(HttpError);
    expect(error).toMatchObject({ status: 400, code: "unreadable_file" });
  });
});

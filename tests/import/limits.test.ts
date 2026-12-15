import type { Client } from "@libsql/client";
import { Document, Packer, Paragraph } from "docx";
import JSZip from "jszip";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { POST } from "@/app/api/import/route";
import { setDbForTests } from "@/lib/db";
import { freshDb } from "../documents/helpers";

let db: Client;
beforeEach(async () => {
  db = await freshDb();
});
afterEach(() => setDbForTests(undefined));

async function importFile(name: string, body: BlobPart) {
  const form = new FormData();
  form.append("file", new File([body], name));
  const response = await POST(new Request("http://t", { method: "POST", headers: { cookie: "uid=ana" }, body: form }));
  return { status: response.status, json: await response.json() };
}

async function bomb(): Promise<Uint8Array<ArrayBuffer>> {
  const plain = await Packer.toBuffer(new Document({ sections: [{ children: [new Paragraph("hi")] }] }));
  const zip = await JSZip.loadAsync(plain);
  zip.file("word/media/pad.bin", new Uint8Array(6 * 1024 * 1024));
  return new Uint8Array(await zip.generateAsync({ type: "uint8array", compression: "DEFLATE" }));
}

/** Declares 10 bytes as the uncompressed size of the padding entry. */
function lieAboutSize(zip: Uint8Array<ArrayBuffer>) {
  const bytes = Buffer.from(zip);
  // Local file header: size at 22, name at 30. Central directory: size at 24, name at 46.
  for (const [signature, size, name] of [["PK\x03\x04", 22, 30], ["PK\x01\x02", 24, 46]] as const) {
    for (let at = bytes.indexOf(signature); at >= 0; at = bytes.indexOf(signature, at + 4)) {
      if (bytes.toString("latin1", at + name, at + name + 18) === "word/media/pad.bin") {
        bytes.writeUInt32LE(10, at + size);
      }
    }
  }
  return new Uint8Array(bytes);
}

describe("docx decompression limit", () => {
  it("refuses a small file that unzips past the limit", async () => {
    const { status, json } = await importFile("bomb.docx", await bomb());
    expect(status).toBe(413);
    expect(json.error.code).toBe("too_large");
  });

  it("counts real bytes, not the declared sizes", async () => {
    const { status } = await importFile("liar.docx", lieAboutSize(await bomb()));
    expect(status).toBe(413);
  });
});

describe("text conversion limits", () => {
  it.each(["many.md", "many.txt"])("refuses too many lines in %s", async (name) => {
    const { status, json } = await importFile(name, "a\n".repeat(21_000));
    expect(status).toBe(413);
    expect(json.error.code).toBe("too_large");
  });

  it("refuses markdown that becomes too many tags", async () => {
    const { status, json } = await importFile("tags.md", "**a** ".repeat(16_000));
    expect(status).toBe(413);
    expect(json.error.code).toBe("too_large");
  });
});

describe("content the converter cannot handle", () => {
  it.each(["deep.md", "deeper.md"])("answers unreadable_file for %s", async (name) => {
    const depth = name === "deep.md" ? 100 : 3000;
    const { status, json } = await importFile(name, `${">".repeat(depth)} a`);
    expect(status).toBe(400);
    expect(json.error.code).toBe("unreadable_file");
  });
});

import { generateJSON } from "@tiptap/html/server";
import JSZip from "jszip";
import mammoth from "mammoth";
import type { DocNode } from "../contracts";
import { editorExtensions } from "../editor/extensions";
import { HttpError } from "../http";
import { assertFewTags, tooComplex } from "./limits";

export const MAX_UNZIPPED_BYTES = 5 * 1024 * 1024;

/** Inflates every entry as a stream and counts what comes out; declared sizes can lie. */
async function assertSmallWhenUnzipped(file: Uint8Array): Promise<void> {
  const zip = await JSZip.loadAsync(file);
  let total = 0;
  for (const entry of Object.values(zip.files)) {
    await new Promise<void>((resolve, reject) => {
      const stream = entry.nodeStream();
      stream.on("data", (chunk: Buffer) => {
        total += chunk.length;
        if (total <= MAX_UNZIPPED_BYTES) return;
        stream.pause(); // stops the inflating
        reject(tooComplex());
      });
      stream.on("error", reject);
      stream.on("end", resolve);
    });
  }
}

/**
 * Word file to TipTap JSON. Images are replaced by empty sources and then
 * dropped by the editor schema, so only text and kept formatting remain.
 */
export async function docxToDoc(file: Uint8Array): Promise<DocNode> {
  let html: string;
  try {
    await assertSmallWhenUnzipped(file);
    const result = await mammoth.convertToHtml(
      { buffer: Buffer.from(file) },
      { convertImage: mammoth.images.imgElement(async () => ({ src: "" })) },
    );
    html = result.value;
  } catch (error) {
    if (error instanceof HttpError) throw error;
    throw new HttpError(400, "unreadable_file", "This .docx file could not be read");
  }
  return generateJSON(assertFewTags(html), editorExtensions) as DocNode;
}

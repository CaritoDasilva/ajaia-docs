import { generateJSON } from "@tiptap/html/server";
import mammoth from "mammoth";
import type { DocNode } from "../contracts";
import { editorExtensions } from "../editor/extensions";
import { HttpError } from "../http";

/**
 * Word file to TipTap JSON. Images are replaced by empty sources and then
 * dropped by the editor schema, so only text and kept formatting remain.
 */
export async function docxToDoc(file: Uint8Array): Promise<DocNode> {
  let html: string;
  try {
    const result = await mammoth.convertToHtml(
      { buffer: Buffer.from(file) },
      { convertImage: mammoth.images.imgElement(async () => ({ src: "" })) },
    );
    html = result.value;
  } catch {
    throw new HttpError(400, "unreadable_file", "This .docx file could not be read");
  }
  return generateJSON(html, editorExtensions) as DocNode;
}

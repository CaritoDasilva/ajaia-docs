import { generateJSON } from "@tiptap/html/server";
import { marked } from "marked";
import type { DocNode } from "../contracts";
import { editorExtensions } from "../editor/extensions";
import { assertFewLines, assertFewTags } from "./limits";

/**
 * Markdown to TipTap JSON. The HTML from marked goes through the same editor
 * schema the browser uses, so tags outside that schema (script, img, a
 * javascript: href) are dropped and only the kept formatting survives.
 */
export function markdownToDoc(markdown: string): DocNode {
  const html = assertFewTags(marked.parse(assertFewLines(markdown), { async: false }));
  return generateJSON(html, editorExtensions) as DocNode;
}

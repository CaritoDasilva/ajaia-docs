import { EMPTY_DOC, type DocNode } from "../contracts";
import { assertFewLines } from "./limits";

/**
 * Plain text to TipTap JSON. A blank line starts a new paragraph; a single
 * line break inside a paragraph is kept as a visible hard break. The text is
 * stored as text nodes, never as HTML, so tags in the file stay visible text.
 */
export function txtToDoc(text: string): DocNode {
  const paragraphs = assertFewLines(text)
    .replace(/\r\n?/g, "\n")
    .split(/\n[ \t]*\n/)
    .map((block) => block.replace(/^\s+|\s+$/g, ""))
    .filter((block) => block.length > 0);

  if (paragraphs.length === 0) return structuredClone(EMPTY_DOC);

  return {
    type: "doc",
    content: paragraphs.map((block) => ({
      type: "paragraph",
      content: block.split("\n").flatMap((line, index): DocNode[] =>
        index === 0 ? [{ type: "text", text: line }] : [{ type: "hardBreak" }, { type: "text", text: line }],
      ),
    })),
  };
}

// Stored content must be readable by the editor, safe to render, and small enough to save and load.
import { getSchema } from "@tiptap/core";
import type { DocNode } from "./contracts";
import { editorExtensions } from "./editor/extensions";
import { HttpError } from "./http";

export const MAX_CONTENT_CHARS = 2_000_000;
/** Nested objects: nodes, plus their marks and attributes. */
export const MAX_DEPTH = 50;
const SAFE_HREF = /^(https?|mailto):/i;
const schema = getSchema(editorExtensions);

const invalid = () => new HttpError(400, "invalid_input", "Invalid document content");

/** Iterative, so that it works on input too deep for JSON.stringify or recursion. */
function assertShallow(content: unknown): void {
  const stack = [{ value: content, depth: 0 }];
  for (let item = stack.pop(); item; item = stack.pop()) {
    if (typeof item.value !== "object" || item.value === null) continue;
    // Arrays do not count: a level of nodes is one object, not two.
    const depth = item.depth + (Array.isArray(item.value) ? 0 : 1);
    if (depth > MAX_DEPTH) throw invalid();
    for (const value of Object.values(item.value)) stack.push({ value, depth });
  }
}

/** The schema keeps any attribute value, so check them. Unsafe links are removed, the text stays. */
function clean(node: DocNode): DocNode {
  if (node.marks) {
    node.marks = node.marks.filter(
      ({ type, attrs }) => type !== "link" || (typeof attrs!.href === "string" && SAFE_HREF.test(attrs!.href)),
    );
    if (node.marks.length === 0) delete node.marks;
  }
  for (const { attrs } of [node, ...(node.marks ?? [])]) {
    for (const value of Object.values(attrs ?? {})) {
      if (value !== null && typeof value !== "string" && typeof value !== "number") throw invalid();
    }
  }
  if (node.type === "heading" && ![1, 2, 3].includes(node.attrs!.level as number)) throw invalid();
  if (node.type === "orderedList") {
    // A pasted list with an unreadable start reaches us as null.
    const start = node.attrs!.start ?? 1;
    if (!Number.isInteger(start)) throw invalid();
    node.attrs = { ...node.attrs, start };
  }
  node.content?.forEach(clean);
  return node;
}

/** Returns the content as the editor schema reads it: this, not the input, is what gets stored. */
export function normaliseContent(content: DocNode): DocNode {
  assertShallow(content);
  let normalised: DocNode;
  try {
    const node = schema.nodeFromJSON(content);
    node.check();
    // A copy: toJSON shares attribute objects with the schema's own nodes.
    normalised = JSON.parse(JSON.stringify(node.toJSON()));
  } catch {
    throw invalid();
  }
  clean(normalised);
  if (JSON.stringify(normalised).length > MAX_CONTENT_CHARS) {
    throw new HttpError(413, "too_large", "This document is too large to save");
  }
  return normalised;
}

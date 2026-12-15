// Stored content must be readable by the editor, and small enough to save and load.
import { getSchema } from "@tiptap/core";
import type { DocNode } from "./contracts";
import { editorExtensions } from "./editor/extensions";
import { HttpError } from "./http";

export const MAX_CONTENT_CHARS = 2_000_000;
const schema = getSchema(editorExtensions);

export function assertValidContent(content: DocNode): void {
  if (JSON.stringify(content).length > MAX_CONTENT_CHARS) {
    throw new HttpError(413, "too_large", "This document is too large to save");
  }
  try {
    schema.nodeFromJSON(content).check();
  } catch {
    throw new HttpError(400, "invalid_input", "Invalid document content");
  }
}

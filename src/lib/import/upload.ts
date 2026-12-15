import type { Client } from "@libsql/client";
import { DEFAULT_TITLE, MAX_TITLE, MAX_UPLOAD_BYTES, UPLOAD_EXTENSIONS, stripControls, type DocNode } from "../contracts";
import { normaliseContent } from "../content";
import { createDocument } from "../store";
import { HttpError } from "../http";
import { docxToDoc } from "./docx";
import { markdownToDoc } from "./markdown";
import { txtToDoc } from "./txt";

/** Checks an uploaded file and converts it to editor content. Saves nothing. */
export async function convertUpload(entry: FormDataEntryValue | null): Promise<{ title: string; content: DocNode }> {
  if (!(entry instanceof File)) throw new HttpError(400, "no_file", "Choose a file to upload");

  const extension = extensionOf(entry.name);
  if (!(UPLOAD_EXTENSIONS as readonly string[]).includes(extension)) {
    throw new HttpError(415, "unsupported_type", "Only .txt, .md and .docx files can be imported");
  }
  if (entry.size === 0) throw new HttpError(400, "empty_file", "This file is empty");
  if (entry.size > MAX_UPLOAD_BYTES) throw new HttpError(413, "too_large", "Files must be 1 MB or smaller");

  return { title: titleOf(entry.name, extension), content: await toContent(extension, entry) };
}

/** Stores an uploaded file as a new document owned by ownerId. Returns the new id. */
export async function importUpload(db: Client, ownerId: string, entry: FormDataEntryValue | null): Promise<string> {
  return createDocument(db, { ownerId, ...(await convertUpload(entry)) });
}

export function extensionOf(name: string): string {
  const dot = name.lastIndexOf(".");
  return dot < 0 ? "" : name.slice(dot).toLowerCase();
}

function titleOf(name: string, extension: string): string {
  const base = stripControls(name.slice(0, name.length - extension.length)).trim();
  // Do not leave half of a surrogate pair at the cut.
  return base === "" ? DEFAULT_TITLE : base.slice(0, MAX_TITLE).replace(/[\ud800-\udbff]$/, "");
}

/** Anything that goes wrong here, other than the size limits, means we cannot read the file. */
async function toContent(extension: string, file: File): Promise<DocNode> {
  try {
    // Normalising also limits the result: a small file can expand past what the editor can save.
    return normaliseContent(await convert(extension, file));
  } catch (error) {
    if (error instanceof HttpError && (error.status === 413 || error.code === "unreadable_file")) throw error;
    throw new HttpError(400, "unreadable_file", "This file could not be read");
  }
}

async function convert(extension: string, file: File): Promise<DocNode> {
  switch (extension) {
    case ".txt":
      return txtToDoc(await file.text());
    case ".md":
      return markdownToDoc(await file.text());
    default:
      return docxToDoc(new Uint8Array(await file.arrayBuffer()));
  }
}

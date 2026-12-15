import type { Client } from "@libsql/client";
import { DEFAULT_TITLE, MAX_TITLE, MAX_UPLOAD_BYTES, UPLOAD_EXTENSIONS, type DocNode } from "../contracts";
import { assertValidContent } from "../content";
import { createDocument } from "../store";
import { HttpError } from "../http";
import { docxToDoc } from "./docx";
import { markdownToDoc } from "./markdown";
import { txtToDoc } from "./txt";

/** Checks an uploaded file and stores it as a new document owned by ownerId. Returns the new id. */
export async function importUpload(db: Client, ownerId: string, entry: FormDataEntryValue | null): Promise<string> {
  if (!(entry instanceof File)) throw new HttpError(400, "no_file", "Choose a file to upload");

  const extension = extensionOf(entry.name);
  if (!(UPLOAD_EXTENSIONS as readonly string[]).includes(extension)) {
    throw new HttpError(415, "unsupported_type", "Only .txt, .md and .docx files can be imported");
  }
  if (entry.size === 0) throw new HttpError(400, "empty_file", "This file is empty");
  if (entry.size > MAX_UPLOAD_BYTES) throw new HttpError(413, "too_large", "Files must be 1 MB or smaller");

  const content = await convert(extension, entry);
  assertValidContent(content); // a small file can expand past what the editor can save
  return createDocument(db, { ownerId, title: titleOf(entry.name, extension), content });
}

function extensionOf(name: string): string {
  const dot = name.lastIndexOf(".");
  return dot < 0 ? "" : name.slice(dot).toLowerCase();
}

function titleOf(name: string, extension: string): string {
  const base = name.slice(0, name.length - extension.length).trim();
  return base === "" ? DEFAULT_TITLE : base.slice(0, MAX_TITLE);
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

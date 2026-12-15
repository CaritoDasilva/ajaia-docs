// Shared contract. READ-ONLY for story subagents: ask the lead with [CONTRACT-CHANGE].
import { z } from "zod";

export type DocNode = {
  type: string;
  content?: DocNode[];
  text?: string;
  marks?: { type: string; attrs?: Record<string, unknown> }[];
  attrs?: Record<string, unknown>;
};

export const EMPTY_DOC: DocNode = { type: "doc", content: [{ type: "paragraph" }] };
export const DEFAULT_TITLE = "Untitled document";
export const MAX_TITLE = 120;
export const MAX_UPLOAD_BYTES = 1024 * 1024;
export const UPLOAD_EXTENSIONS = [".txt", ".md", ".docx"] as const;
export const ATTACHMENT_EXTENSIONS = [".pdf", ".png", ".jpg", ".jpeg", ".txt", ".md", ".docx"] as const;
export const MAX_ATTACHMENT_BYTES = 1024 * 1024;
export const MAX_ATTACHMENTS = 10;

export type User = { id: string; name: string; email: string };

export type DocumentSummary = {
  id: string;
  title: string;
  ownerId: string;
  ownerName: string;
  updatedAt: string; // ISO 8601
};

export type DocumentList = { owned: DocumentSummary[]; shared: DocumentSummary[] };

export type DocumentDetail = DocumentSummary & {
  content: DocNode;
  version: number; // starts at 1, +1 on every successful PATCH
  role: "owner" | "editor";
  sharedWith: User[];
};

export type Attachment = {
  id: string;
  name: string;
  size: number;
  uploadedById: string;
  uploadedByName: string;
  createdAt: string; // ISO 8601
};

export type ApiError = { error: { code: string; message: string } };

export const stripControls = (text: string) => text.replace(/[\u0000-\u001f\u007f-\u009f]/g, "");

const title = z
  .string()
  .transform(stripControls)
  .pipe(z.string().trim().min(1, "Title is required").max(MAX_TITLE, "Title is too long"));
const doc = z.custom<DocNode>(
  (v) => typeof v === "object" && v !== null && (v as DocNode).type === "doc",
  "Invalid document content",
);

export const createDocumentSchema = z.object({ title: title.optional() });
export const patchDocumentSchema = z
  .object({ version: z.number().int().positive(), title: title.optional(), content: doc.optional() })
  .refine((v) => v.title !== undefined || v.content !== undefined, "Nothing to update");
export const sessionSchema = z.object({ userId: z.string().min(1) });

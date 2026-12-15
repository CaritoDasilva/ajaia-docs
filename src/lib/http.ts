import { z } from "zod";
import type { ApiError } from "./contracts";

export class HttpError extends Error {
  constructor(public status: number, public code: string, message: string) {
    super(message);
  }
}

export function errorResponse(error: unknown): Response {
  if (error instanceof HttpError) {
    const body: ApiError = { error: { code: error.code, message: error.message } };
    return Response.json(body, { status: error.status });
  }
  console.error(error);
  const body: ApiError = { error: { code: "internal", message: "Something went wrong" } };
  return Response.json(body, { status: 500 });
}

export const MAX_JSON_BYTES = 2.5 * 1024 * 1024;

/** The whole body, unless it is over `maxBytes`: the declared length is checked, then the real one. */
export async function readBody(request: Request, maxBytes: number, message: string): Promise<Uint8Array<ArrayBuffer>> {
  const tooLarge = new HttpError(413, "too_large", message);
  if (Number(request.headers.get("content-length")) > maxBytes) throw tooLarge;
  const chunks: Uint8Array[] = [];
  let total = 0;
  // Leaving the loop early cancels the stream.
  const stream = (request.body ?? []) as unknown as AsyncIterable<Uint8Array>;
  for await (const chunk of stream) {
    total += chunk.length;
    if (total > maxBytes) throw tooLarge;
    chunks.push(chunk);
  }
  return new Uint8Array(Buffer.concat(chunks));
}

/** The multipart field "file" of an upload whose file may be up to `maxFileBytes`. */
export async function readFileField(request: Request, maxFileBytes: number): Promise<FormDataEntryValue | null> {
  // The file limit, plus room for the multipart wrapping.
  const body = await readBody(request, maxFileBytes + 100 * 1024, "Files must be 1 MB or smaller");
  const form = await new Response(body, { headers: request.headers }).formData().catch(() => {
    throw new HttpError(400, "no_file", "Choose a file to upload");
  });
  return form.get("file");
}

export async function parseJson<T>(request: Request, schema: z.ZodType<T>): Promise<T> {
  // Also keeps other sites' forms out: they cannot send this type without a CORS preflight.
  const type = request.headers.get("content-type")?.split(";")[0].trim().toLowerCase();
  if (type !== "application/json") {
    throw new HttpError(415, "unsupported_type", "Send the request body as application/json");
  }
  const bytes = await readBody(request, MAX_JSON_BYTES, "This request is too large");
  let raw: unknown;
  try {
    raw = JSON.parse(new TextDecoder().decode(bytes));
  } catch {
    throw new HttpError(400, "invalid_json", "The request body is not valid JSON");
  }
  const result = schema.safeParse(raw);
  if (!result.success) throw new HttpError(400, "invalid_input", result.error.issues[0].message);
  return result.data;
}

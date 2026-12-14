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

export async function parseJson<T>(request: Request, schema: z.ZodType<T>): Promise<T> {
  const raw = await request.json().catch(() => {
    throw new HttpError(400, "invalid_json", "The request body is not valid JSON");
  });
  const result = schema.safeParse(raw);
  if (!result.success) throw new HttpError(400, "invalid_input", result.error.issues[0].message);
  return result.data;
}

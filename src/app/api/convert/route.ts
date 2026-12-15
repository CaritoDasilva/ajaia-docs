import { MAX_UPLOAD_BYTES } from "@/lib/contracts";
import { getDb } from "@/lib/db";
import { errorResponse, readFileField } from "@/lib/http";
import { convertUpload } from "@/lib/import/upload";
import { requireUser } from "@/lib/session";

/** A file as editor content, for inserting into a draft. Saves nothing. */
export async function POST(request: Request) {
  try {
    await requireUser(await getDb(), request);
    const { content } = await convertUpload(await readFileField(request, MAX_UPLOAD_BYTES));
    return Response.json({ content });
  } catch (error) {
    return errorResponse(error);
  }
}

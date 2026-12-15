import { getDb } from "@/lib/db";
import { MAX_UPLOAD_BYTES } from "@/lib/contracts";
import { HttpError, errorResponse, readBody } from "@/lib/http";
import { importUpload } from "@/lib/import/upload";
import { requireUser } from "@/lib/session";

// The file limit, plus room for the multipart wrapping.
const MAX_BODY_BYTES = MAX_UPLOAD_BYTES + 100 * 1024;

export async function POST(request: Request) {
  try {
    const db = await getDb();
    const user = await requireUser(db, request);
    const body = await readBody(request, MAX_BODY_BYTES, "Files must be 1 MB or smaller");
    const form = await new Response(body, { headers: request.headers }).formData().catch(() => {
      throw new HttpError(400, "no_file", "Choose a file to upload");
    });
    const id = await importUpload(db, user.id, form.get("file"));
    return Response.json({ id }, { status: 201 });
  } catch (error) {
    return errorResponse(error);
  }
}

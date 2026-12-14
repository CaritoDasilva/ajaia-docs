import { getDb } from "@/lib/db";
import { HttpError, errorResponse } from "@/lib/http";
import { importUpload } from "@/lib/import/upload";
import { requireUser } from "@/lib/session";

export async function POST(request: Request) {
  try {
    const db = await getDb();
    const user = await requireUser(db, request);
    const form = await request.formData().catch(() => {
      throw new HttpError(400, "no_file", "Choose a file to upload");
    });
    const id = await importUpload(db, user.id, form.get("file"));
    return Response.json({ id }, { status: 201 });
  } catch (error) {
    return errorResponse(error);
  }
}

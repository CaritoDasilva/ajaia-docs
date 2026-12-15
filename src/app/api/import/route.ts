import { getDb } from "@/lib/db";
import { MAX_UPLOAD_BYTES } from "@/lib/contracts";
import { errorResponse, readFileField } from "@/lib/http";
import { importUpload } from "@/lib/import/upload";
import { requireUser } from "@/lib/session";

export async function POST(request: Request) {
  try {
    const db = await getDb();
    const user = await requireUser(db, request);
    const id = await importUpload(db, user.id, await readFileField(request, MAX_UPLOAD_BYTES));
    return Response.json({ id }, { status: 201 });
  } catch (error) {
    return errorResponse(error);
  }
}

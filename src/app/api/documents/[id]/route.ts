import { requireRole } from "@/lib/access";
import { patchDocumentSchema } from "@/lib/contracts";
import { getDb } from "@/lib/db";
import { getDocument, updateDocument } from "@/lib/documents";
import { errorResponse, parseJson } from "@/lib/http";
import { requireUser } from "@/lib/session";

type Context = { params: Promise<{ id: string }> };

export async function GET(request: Request, { params }: Context) {
  try {
    const db = await getDb();
    const user = await requireUser(db, request);
    const { id } = await params;
    return Response.json(await getDocument(db, id, user.id));
  } catch (error) {
    return errorResponse(error);
  }
}

export async function PATCH(request: Request, { params }: Context) {
  try {
    const db = await getDb();
    const user = await requireUser(db, request);
    const { id } = await params;
    await requireRole(db, id, user.id); // before reading the body: outsiders learn nothing
    const patch = await parseJson(request, patchDocumentSchema);
    return Response.json(await updateDocument(db, id, user.id, patch));
  } catch (error) {
    return errorResponse(error);
  }
}

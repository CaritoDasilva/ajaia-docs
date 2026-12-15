import { requireRole } from "@/lib/access";
import { normaliseContent } from "@/lib/content";
import { patchDocumentSchema } from "@/lib/contracts";
import { getDb } from "@/lib/db";
import { deleteDocument, getDocument, updateDocument } from "@/lib/documents";
import { errorResponse, parseJson } from "@/lib/http";
import { routeIds } from "@/lib/params";
import { requireUser } from "@/lib/session";

type Context = { params: Promise<{ id: string }> };

export async function GET(request: Request, { params }: Context) {
  try {
    const db = await getDb();
    const user = await requireUser(db, request);
    const { id } = routeIds(await params);
    return Response.json(await getDocument(db, id, user.id));
  } catch (error) {
    return errorResponse(error);
  }
}

export async function PATCH(request: Request, { params }: Context) {
  try {
    const db = await getDb();
    const user = await requireUser(db, request);
    const { id } = routeIds(await params);
    await requireRole(db, id, user.id); // before reading the body: outsiders learn nothing
    const patch = await parseJson(request, patchDocumentSchema);
    if (patch.content) patch.content = normaliseContent(patch.content);
    return Response.json(await updateDocument(db, id, user.id, patch));
  } catch (error) {
    return errorResponse(error);
  }
}

export async function DELETE(request: Request, { params }: Context) {
  try {
    const db = await getDb();
    const user = await requireUser(db, request);
    const { id } = routeIds(await params);
    await deleteDocument(db, id, user.id);
    return new Response(null, { status: 204 });
  } catch (error) {
    return errorResponse(error);
  }
}

import { createDocumentSchema } from "@/lib/contracts";
import { getDb } from "@/lib/db";
import { listDocuments } from "@/lib/documents";
import { errorResponse, parseJson } from "@/lib/http";
import { requireUser } from "@/lib/session";
import { createDocument } from "@/lib/store";

export async function GET(request: Request) {
  try {
    const db = await getDb();
    const user = await requireUser(db, request);
    return Response.json(await listDocuments(db, user.id));
  } catch (error) {
    return errorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    const db = await getDb();
    const user = await requireUser(db, request);
    const { title } = await parseJson(request, createDocumentSchema);
    const id = await createDocument(db, { ownerId: user.id, title });
    return Response.json({ id }, { status: 201 });
  } catch (error) {
    return errorResponse(error);
  }
}

import { requireRole } from "@/lib/access";
import { addAttachment, listAttachments } from "@/lib/attachments";
import { MAX_ATTACHMENT_BYTES } from "@/lib/contracts";
import { getDb } from "@/lib/db";
import { errorResponse, readFileField } from "@/lib/http";
import { routeIds } from "@/lib/params";
import { requireUser } from "@/lib/session";

type Context = { params: Promise<{ id: string }> };

export async function GET(request: Request, { params }: Context) {
  try {
    const db = await getDb();
    const user = await requireUser(db, request);
    const { id } = routeIds(await params);
    return Response.json({ attachments: await listAttachments(db, id, user.id) });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function POST(request: Request, { params }: Context) {
  try {
    const db = await getDb();
    const user = await requireUser(db, request);
    const { id } = routeIds(await params);
    await requireRole(db, id, user.id); // before reading the body: outsiders learn nothing
    const entry = await readFileField(request, MAX_ATTACHMENT_BYTES);
    return Response.json({ attachment: await addAttachment(db, id, user.id, entry) }, { status: 201 });
  } catch (error) {
    return errorResponse(error);
  }
}

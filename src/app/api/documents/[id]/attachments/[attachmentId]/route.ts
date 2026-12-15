import { contentDisposition, deleteAttachment, readAttachment } from "@/lib/attachments";
import { getDb } from "@/lib/db";
import { errorResponse } from "@/lib/http";
import { routeIds } from "@/lib/params";
import { requireUser } from "@/lib/session";

type Context = { params: Promise<{ id: string; attachmentId: string }> };

/** Always a download of opaque bytes: an uploaded file is never rendered on this origin. */
export async function GET(request: Request, { params }: Context) {
  try {
    const db = await getDb();
    const user = await requireUser(db, request);
    const { id, attachmentId } = routeIds(await params);
    const { name, data } = await readAttachment(db, id, attachmentId, user.id);
    return new Response(data, {
      headers: {
        "Content-Disposition": contentDisposition(name),
        "Content-Type": "application/octet-stream",
        "Content-Length": String(data.length),
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": "private, no-store",
      },
    });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function DELETE(request: Request, { params }: Context) {
  try {
    const db = await getDb();
    const user = await requireUser(db, request);
    const { id, attachmentId } = routeIds(await params);
    await deleteAttachment(db, id, attachmentId, user.id);
    return new Response(null, { status: 204 });
  } catch (error) {
    return errorResponse(error);
  }
}

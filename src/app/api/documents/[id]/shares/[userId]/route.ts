import { getDb } from "@/lib/db";
import { addShare, removeShare } from "@/lib/documents";
import { errorResponse } from "@/lib/http";
import { routeIds } from "@/lib/params";
import { requireUser } from "@/lib/session";

type Context = { params: Promise<{ id: string; userId: string }> };

async function handle(request: Request, { params }: Context, change: typeof addShare) {
  try {
    const db = await getDb();
    const user = await requireUser(db, request);
    const { id, userId } = routeIds(await params);
    await change(db, id, user.id, userId);
    return new Response(null, { status: 204 });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function PUT(request: Request, context: Context) {
  return handle(request, context, addShare);
}

export async function DELETE(request: Request, context: Context) {
  return handle(request, context, removeShare);
}

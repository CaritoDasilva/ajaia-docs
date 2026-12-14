import { sessionSchema } from "@/lib/contracts";
import { getDb } from "@/lib/db";
import { HttpError, errorResponse, parseJson } from "@/lib/http";
import { SESSION_COOKIE, currentUser, findUser, listUsers } from "@/lib/session";

export async function GET(request: Request) {
  try {
    const db = await getDb();
    return Response.json({ user: await currentUser(db, request), users: await listUsers(db) });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    const db = await getDb();
    const { userId } = await parseJson(request, sessionSchema);
    const user = await findUser(db, userId);
    if (!user) throw new HttpError(400, "unknown_user", "Unknown user");
    return Response.json(
      { user },
      { headers: { "Set-Cookie": `${SESSION_COOKIE}=${user.id}; Path=/; HttpOnly; SameSite=Lax` } },
    );
  } catch (error) {
    return errorResponse(error);
  }
}

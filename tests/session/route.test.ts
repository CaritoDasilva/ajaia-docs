import type { Client } from "@libsql/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GET, POST } from "@/app/api/session/route";
import { SEED_USERS, setDbForTests } from "@/lib/db";
import { freshDb, req } from "../documents/helpers";

let db: Client;
beforeEach(async () => {
  db = await freshDb();
});
afterEach(() => {
  setDbForTests(undefined);
  vi.restoreAllMocks();
});

const signIn = (body: unknown) => POST(req(undefined, "POST", body));

describe("GET /api/session", () => {
  it("lists the users and names the signed-in one", async () => {
    const response = await GET(req("bruno"));
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ user: SEED_USERS[1], users: SEED_USERS });
  });

  it("has no user without a cookie or with an unknown one", async () => {
    for (const uid of [undefined, "mallory"]) {
      const response = await GET(req(uid));
      expect(response.status).toBe(200);
      expect(await response.json()).toEqual({ user: null, users: SEED_USERS });
    }
  });
});

describe("POST /api/session", () => {
  it("signs in with a cookie that GET accepts", async () => {
    const response = await signIn({ userId: "ana" });
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ user: SEED_USERS[0] });
    const cookie = response.headers.get("set-cookie")!;
    expect(cookie).toBe("uid=ana; Path=/; HttpOnly; SameSite=Lax");

    const again = await GET(new Request("http://t", { headers: { cookie: cookie.split(";")[0] } }));
    expect((await again.json()).user.id).toBe("ana");
  });

  it("refuses an unknown user without setting a cookie", async () => {
    const response = await signIn({ userId: "mallory" });
    expect(response.status).toBe(400);
    expect((await response.json()).error.code).toBe("unknown_user");
    expect(response.headers.get("set-cookie")).toBeNull();
  });

  it.each([
    ["{", "invalid_json"],
    [undefined, "invalid_json"],
    [{}, "invalid_input"],
    [{ userId: "" }, "invalid_input"],
    [{ userId: 1 }, "invalid_input"],
    [null, "invalid_input"],
  ])("refuses the body %j", async (body, code) => {
    const response = await signIn(body);
    expect(response.status).toBe(400);
    expect((await response.json()).error.code).toBe(code);
    expect(response.headers.get("set-cookie")).toBeNull();
  });
});

describe("when the database fails", () => {
  it("answers 500 without details", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    db.close();
    for (const response of [await GET(req("ana")), await signIn({ userId: "ana" })]) {
      expect(response.status).toBe(500);
      expect(await response.json()).toEqual({ error: { code: "internal", message: "Something went wrong" } });
    }
  });
});

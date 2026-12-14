import { describe, expect, it } from "vitest";
import { getRole, requireOwner, requireRole } from "@/lib/access";
import { createDb } from "@/lib/db";
import { createDocument } from "@/lib/store";

async function setup() {
  const db = await createDb(":memory:");
  const id = await createDocument(db, { ownerId: "ana" });
  await db.execute({ sql: "INSERT INTO shares VALUES (?, 'bruno', '2026-01-01')", args: [id] });
  return { db, id };
}

describe("access rules", () => {
  it("resolves owner, editor and none", async () => {
    const { db, id } = await setup();
    expect(await getRole(db, id, "ana")).toBe("owner");
    expect(await getRole(db, id, "bruno")).toBe("editor");
    expect(await getRole(db, id, "carla")).toBeNull();
    expect(await getRole(db, "missing", "ana")).toBeNull();
  });

  it("does not carry a share over to another document", async () => {
    const { db } = await setup();
    const other = await createDocument(db, { ownerId: "ana" });
    expect(await getRole(db, other, "bruno")).toBeNull();
  });

  it("answers 404 without access, never 403", async () => {
    const { db, id } = await setup();
    const hidden = { status: 404, code: "not_found" };
    await expect(requireRole(db, id, "carla")).rejects.toMatchObject(hidden);
    await expect(requireOwner(db, id, "carla")).rejects.toMatchObject(hidden);
    await expect(requireRole(db, id, "bruno")).resolves.toBe("editor");
  });

  it("answers 403 to an editor asking for owner rights", async () => {
    const { db, id } = await setup();
    await expect(requireOwner(db, id, "bruno")).rejects.toMatchObject({ status: 403, code: "forbidden" });
    await expect(requireOwner(db, id, "ana")).resolves.toBeUndefined();
  });
});

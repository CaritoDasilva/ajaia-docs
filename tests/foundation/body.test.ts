import { afterEach, describe, expect, it } from "vitest";
import { z } from "zod";
import { POST as importFile } from "@/app/api/import/route";
import { POST as signIn } from "@/app/api/session/route";
import { setDbForTests } from "@/lib/db";
import { parseJson } from "@/lib/http";
import { freshDb } from "../documents/helpers";

afterEach(() => setDbForTests(undefined));

const JSON_TYPE = { "Content-Type": "application/json" };
const request = (body: BodyInit | null, headers: Record<string, string> = JSON_TYPE) =>
  new Request("http://t", { method: "POST", headers, body, duplex: "half" } as RequestInit);

/** A body with no Content-Length that never ends by itself. */
function endless() {
  let pulled = 0;
  const stream = new ReadableStream<Uint8Array>({
    pull(controller) {
      pulled += 64 * 1024;
      controller.enqueue(new Uint8Array(64 * 1024).fill(97));
      if (pulled > 8 * 1024 * 1024) controller.close();
    },
  });
  return { stream, pulled: () => pulled };
}

describe("request body limits", () => {
  const anything = z.unknown();

  it("refuses a large declared length without reading", async () => {
    const headers = { ...JSON_TYPE, "Content-Length": "3000000" };
    await expect(parseJson(request("{}", headers), anything)).rejects.toMatchObject({ status: 413, code: "too_large" });
  });

  it("counts the bytes and stops reading", async () => {
    const body = endless();
    await expect(parseJson(request(body.stream), anything)).rejects.toMatchObject({ status: 413 });
    expect(body.pulled()).toBeLessThan(3 * 1024 * 1024);
  });

  it("reads a missing body as invalid JSON", async () => {
    await expect(parseJson(request(null), anything)).rejects.toMatchObject({ code: "invalid_json" });
  });

  it("limits the import route to about 1.1 MB", async () => {
    await freshDb();
    const body = endless();
    const headers = { cookie: "uid=ana", "Content-Type": "multipart/form-data; boundary=x" };
    const response = await importFile(request(body.stream, headers));
    expect(response.status).toBe(413);
    expect(body.pulled()).toBeLessThan(2 * 1024 * 1024);
  });
});

describe("Content-Type", () => {
  it.each([{}, { "Content-Type": "text/plain" }, { "Content-Type": "application/jsonx" }] as Record<string, string>[])(
    "refuses %j",
    async (headers) => {
      await freshDb();
      const response = await signIn(request(new TextEncoder().encode('{"userId":"ana"}'), headers));
      expect(response.status).toBe(415);
      expect((await response.json()).error.code).toBe("unsupported_type");
      expect(response.headers.get("set-cookie")).toBeNull();
    },
  );

  it("accepts parameters and any case", async () => {
    await expect(
      parseJson(request("1", { "Content-Type": "Application/JSON; charset=utf-8" }), z.number()),
    ).resolves.toBe(1);
  });
});

// Smoke test of a running app: `npm run smoke`, or SMOKE_URL=http://host:port npm run smoke.
// It writes to the target's database and deletes only the document it created.
import assert from "node:assert/strict";

const BASE = (process.env.SMOKE_URL || "http://localhost:3000").replace(/\/+$/, "");
const TIMEOUT_MS = 15_000;

/** `cookie` is the whole "uid=..." pair; fetch keeps no cookies of its own. */
function call(path, { cookie, method = "GET", body } = {}) {
  const headers = {};
  if (cookie) headers.cookie = cookie;
  if (body !== undefined) headers["Content-Type"] = "application/json";
  return fetch(BASE + path, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
    redirect: "manual", // a redirect to some login page is not a pass
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
}

async function expectStatus(response, status) {
  if (response.status !== status) {
    const text = (await response.text()).slice(0, 200);
    assert.fail(`expected ${status}, got ${response.status} ${text}`);
  }
  return response;
}

const json = async (response, status = 200) => (await expectStatus(response, status)).json();

async function signIn(userId) {
  const response = await expectStatus(await call("/api/session", { method: "POST", body: { userId } }), 200);
  const cookie = response.headers
    .getSetCookie()
    .map((header) => header.split(";")[0])
    .find((pair) => pair.startsWith("uid="));
  assert.ok(cookie, "no uid cookie in the answer");
  return cookie;
}

async function check(name, run) {
  try {
    const result = await run();
    console.log(`ok   ${name}`);
    return result;
  } catch (error) {
    const cause = error.cause?.code ?? error.cause?.message;
    console.log(`FAIL ${name}: ${error.message.replace(/\s+/g, " ")}${cause ? ` (${cause})` : ""}`);
    process.exitCode = 1;
    throw error;
  }
}

const title = `smoke-${Date.now()}`;
const text = (value, marks) => ({ type: "text", text: value, ...(marks && { marks }) });
const content = {
  type: "doc",
  content: [
    { type: "heading", attrs: { level: 2 }, content: [text("Smoke heading")] },
    { type: "paragraph", content: [text("bold", [{ type: "bold" }]), text(" and "), text("italic", [{ type: "italic" }])] },
    {
      type: "bulletList",
      content: [{ type: "listItem", content: [{ type: "paragraph", content: [text("one item")] }] }],
    },
  ],
};

let ana;
let id; // set only by this run's own create
try {
  await check("home responds 200", async () => expectStatus(await call("/"), 200));
  ana = await check("Ana signs in", () => signIn("ana"));
  id = await check(`Ana creates "${title}"`, async () => {
    const created = await json(await call("/api/documents", { cookie: ana, method: "POST", body: { title } }), 201);
    assert.ok(created.id, "no id in the answer");
    return created.id;
  });
  const path = `/api/documents/${encodeURIComponent(id)}`;

  await check("Ana saves formatted content", async () => {
    const saved = await json(await call(path, { cookie: ana, method: "PATCH", body: { version: 1, content } }));
    assert.equal(saved.version, 2);
  });
  await check("a stale save gets 409", async () => {
    const body = { version: 1, title: `${title}-stale` };
    await expectStatus(await call(path, { cookie: ana, method: "PATCH", body }), 409);
  });
  await check("reopening keeps title and formatting", async () => {
    const reopened = await json(await call(path, { cookie: ana }));
    assert.equal(reopened.title, title);
    assert.equal(reopened.version, 2);
    assert.deepEqual(reopened.content, content);
  });
  await check("Ana shares with Bruno", async () =>
    expectStatus(await call(`${path}/shares/bruno`, { cookie: ana, method: "PUT" }), 204),
  );
  const bruno = await check("Bruno signs in", () => signIn("bruno"));
  await check("Bruno lists it as shared", async () => {
    const list = await json(await call("/api/documents", { cookie: bruno }));
    assert.ok(list.shared.some((d) => d.id === id), "not under shared");
    assert.ok(!list.owned.some((d) => d.id === id), "listed as his own");
  });
  await check("Bruno gets 403 on sharing", async () =>
    expectStatus(await call(`${path}/shares/carla`, { cookie: bruno, method: "PUT" }), 403),
  );
  const carla = await check("Carla signs in", () => signIn("carla"));
  await check("Carla gets 404", async () => expectStatus(await call(path, { cookie: carla }), 404));
} catch {
  // Already reported by the check that failed; the later ones depend on it.
  process.exitCode = 1;
} finally {
  if (id) {
    await check(`Ana deletes "${title}" (${id})`, async () =>
      expectStatus(await call(`/api/documents/${encodeURIComponent(id)}`, { cookie: ana, method: "DELETE" }), 204),
    ).catch(() => {});
  }
}

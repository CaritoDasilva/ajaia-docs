import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Autosaver, discardAllSavers, discardSaver, hasUnsaved, openSaver, peekSaver } from "@/components/editor/autosaver";
import { detail, doc, fakeBrowser, fakeServer, offline, status, wait } from "./helpers";

let server: ReturnType<typeof fakeServer>;
let browser: ReturnType<typeof fakeBrowser>;
let saver: Autosaver;
beforeEach(() => {
  vi.useFakeTimers();
  browser = fakeBrowser();
  server = fakeServer();
  saver = new Autosaver("d1", detail());
});
afterEach(() => {
  saver.stop();
  discardSaver("d1");
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("keepalive limit", () => {
  const overhead = JSON.stringify({ version: 1, title: "" }).length;
  const sent = async (title: string) => {
    saver.change({ title });
    await saver.flush();
    const { init } = server.calls[0];
    return { keepalive: init.keepalive, bytes: Buffer.byteLength(String(init.body)) };
  };

  it("keeps a body just under 60 000 bytes alive past the page", async () => {
    expect(await sent("x".repeat(59_999 - overhead))).toEqual({ keepalive: true, bytes: 59_999 });
  });

  it("does not ask for keepalive from 60 000 bytes, which the browser could refuse", async () => {
    expect(await sent("x".repeat(60_000 - overhead))).toEqual({ keepalive: false, bytes: 60_000 });
    expect(saver.getState().status).toBe("saved");
  });

  it("measures bytes, not characters", async () => {
    const result = await sent("é".repeat(30_000));
    expect(result.keepalive).toBe(false);
  });
});

describe("closing the page", () => {
  it("warns only while something is unsaved", async () => {
    expect(browser.warnsOnClose()).toBe(false);
    const release = server.hold();
    saver.change({ title: "A" });
    expect(browser.warnsOnClose()).toBe(true); // waiting to be sent
    await wait(800);
    expect(browser.warnsOnClose()).toBe(true); // sent, not confirmed
    await release();
    expect(browser.warnsOnClose()).toBe(false);
  });

  it.each([
    ["retrying", offline],
    ["refused", status(400)],
    ["in conflict", status(409)],
  ])("keeps warning while %s", async (_, reply) => {
    server.reply(reply);
    saver.change({ title: "A" });
    await saver.flush();
    expect(browser.warnsOnClose()).toBe(true);
  });

  it.each([
    ["the page is hidden away", () => browser.pageHide()],
    ["the tab goes to the background", () => browser.visibility("hidden")],
    ["the network comes back", () => browser.online()],
  ])("sends without waiting when %s", async (_, happen) => {
    saver.change({ title: "A" });
    happen();
    await wait(0);
    expect(server.patches()).toEqual([{ version: 1, title: "A" }]);
  });

  it("does not send just because the tab becomes visible", async () => {
    saver.change({ title: "A" });
    browser.visibility("visible");
    await wait(0);
    expect(server.calls).toHaveLength(0);
  });

  it("skips the backoff when the network comes back", async () => {
    server.reply(offline, offline, offline);
    saver.change({ title: "A" });
    await saver.flush();
    await wait(3000); // next try would be 4 s from now
    browser.online();
    await wait(0);
    expect(server.stored.title).toBe("A");
  });

  it("stops listening once saved", async () => {
    const flush = vi.spyOn(saver, "flush"); // before the first edit, so this is what gets registered
    saver.change({ title: "A" });
    browser.pageHide();
    await wait(0);
    expect(flush).toHaveBeenCalledTimes(1);
    browser.pageHide();
    browser.online();
    browser.visibility("hidden");
    expect(flush).toHaveBeenCalledTimes(1);
  });
});

describe("stop", () => {
  it("drops unsaved changes and ignores later ones", async () => {
    saver.change({ title: "dropped" });
    saver.stop();
    expect(saver.dirty).toBe(false);
    expect(browser.warnsOnClose()).toBe(false);
    saver.change({ title: "ignored" });
    await saver.flush();
    await wait(60_000);
    expect(server.calls).toHaveLength(0);
    expect(saver.local.title).toBe("dropped");
  });
});

describe("one saver per document", () => {
  it("is created on first opening and reused for the same or an older version", () => {
    expect(peekSaver("d1")).toBeUndefined();
    const first = openSaver("d1", detail({ version: 3 }));
    expect(peekSaver("d1")).toBe(first);
    expect(openSaver("d1", detail({ version: 3 }))).toBe(first);
    expect(openSaver("d1", detail({ version: 2 }))).toBe(first);
  });

  it("is replaced when clean and the server has something newer", () => {
    const first = openSaver("d1", detail());
    const second = openSaver("d1", detail({ version: 2, title: "Newer" }));
    expect(second).not.toBe(first);
    expect(second.local.title).toBe("Newer");
    expect(peekSaver("d1")).toBe(second);
  });

  it("is kept while it has unsaved text, so leaving and coming back loses nothing", () => {
    const first = openSaver("d1", detail());
    first.change({ content: doc("unsaved") });
    const again = openSaver("d1", detail({ version: 9 }));
    expect(again).toBe(first);
    expect(again.local.content).toEqual(doc("unsaved"));
  });

  it("is stopped and forgotten when discarded", async () => {
    const first = openSaver("d1", detail());
    first.change({ title: "dropped" });
    discardSaver("d1");
    await wait(60_000);
    expect(peekSaver("d1")).toBeUndefined();
    expect(server.calls).toHaveLength(0);
    expect(browser.warnsOnClose()).toBe(false);
    expect(() => discardSaver("never-opened")).not.toThrow();
  });
});

describe("switching user", () => {
  it("knows whether any document has unsaved changes", () => {
    expect(hasUnsaved()).toBe(false);
    openSaver("d1", detail());
    const other = openSaver("d2", detail({ id: "d2" }));
    expect(hasUnsaved()).toBe(false);
    other.change({ title: "unsaved" });
    expect(hasUnsaved()).toBe(true);
    discardAllSavers();
  });

  it("stops and forgets every saver, so nothing is sent afterwards", async () => {
    openSaver("d1", detail()).change({ title: "A" });
    openSaver("d2", detail({ id: "d2" })).change({ title: "B" });
    discardAllSavers();
    browser.online();
    await wait(60_000);
    expect(peekSaver("d1")).toBeUndefined();
    expect(peekSaver("d2")).toBeUndefined();
    expect(hasUnsaved()).toBe(false);
    expect(server.calls).toHaveLength(0);
    expect(browser.warnsOnClose()).toBe(false);
  });

  it("stays stopped when a request that was already on its way fails", async () => {
    const release = server.hold(offline);
    const first = openSaver("d1", detail());
    first.change({ title: "A" });
    void first.flush();
    discardAllSavers();
    await release();
    await wait(60_000);
    expect(first.dirty).toBe(false);
    expect(server.calls).toHaveLength(1);
  });
});

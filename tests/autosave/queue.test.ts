import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Autosaver } from "@/components/editor/autosaver";
import { detail, doc, fakeBrowser, fakeServer, wait } from "./helpers";

let server: ReturnType<typeof fakeServer>;
let saver: Autosaver;
beforeEach(() => {
  vi.useFakeTimers();
  fakeBrowser();
  server = fakeServer();
  saver = new Autosaver("d1", detail());
});
afterEach(() => {
  saver.stop();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("debounce", () => {
  it("starts clean, with the loaded text", () => {
    expect(saver.getState()).toEqual({ status: "saved", problem: null });
    expect(saver.dirty).toBe(false);
    expect(saver.version).toBe(1);
    expect(saver.local).toEqual({ title: "Start", content: doc("start") });
  });

  it("saves 800 ms after the last edit, as one request with everything", async () => {
    saver.change({ title: "A" });
    expect(saver.getState().status).toBe("saving");
    expect(saver.dirty).toBe(true);
    await wait(500);
    saver.change({ content: doc("one") });
    await wait(500);
    saver.change({ content: doc("two") });
    await wait(799);
    expect(server.calls).toHaveLength(0);
    await wait(1);

    expect(server.patches()).toEqual([{ version: 1, title: "A", content: doc("two") }]);
    expect(server.calls[0]).toMatchObject({ method: "PATCH", url: "/api/documents/d1" });
    expect(server.calls[0].init.headers).toEqual({ "Content-Type": "application/json" });
    expect(saver.getState().status).toBe("saved");
    expect(saver.dirty).toBe(false);
    expect(saver.version).toBe(2);
    expect(saver.local).toEqual({ title: "A", content: doc("two") });
  });

  it("escapes the document id in the address", async () => {
    saver = new Autosaver("a/b?c", detail());
    saver.change({ title: "A" });
    await wait(800);
    expect(server.calls[0].url).toBe("/api/documents/a%2Fb%3Fc");
  });
});

describe("max wait", () => {
  const typeFor = async (ms: number) => {
    for (let t = 0; t < ms; t += 500) {
      saver.change({ title: `t${Date.now()}` });
      await wait(500);
    }
  };

  it("saves 5 s after the first unsaved edit even if typing never stops", async () => {
    const start = Date.now();
    await typeFor(4500);
    saver.change({ title: "latest" });
    await wait(499);
    expect(server.calls).toHaveLength(0);
    await wait(1);
    expect(server.calls.map((c) => [c.at - start, c.body.title])).toEqual([[5000, "latest"]]);
  });

  it("counts the 5 s again after each save", async () => {
    const start = Date.now();
    await typeFor(12_000);
    expect(server.calls.map((c) => c.at - start)).toEqual([5000, 10_000]);
  });
});

describe("flush", () => {
  it("sends at once and leaves no timer behind", async () => {
    saver.change({ title: "A" });
    await saver.flush();
    expect(server.patches()).toEqual([{ version: 1, title: "A" }]);
    await wait(60_000);
    expect(server.calls).toHaveLength(1);
  });

  it("sends nothing when there is nothing to save", async () => {
    await saver.flush();
    expect(server.calls).toHaveLength(0);
    expect(saver.getState().status).toBe("saved");
  });
});

describe("one request at a time", () => {
  it("holds newer edits until the answer, then sends them on the new version", async () => {
    const release = server.hold();
    saver.change({ title: "first" });
    await wait(800);
    saver.change({ title: "second" });
    saver.change({ content: doc("more") });
    await wait(10_000); // their debounce is long over
    await saver.flush();
    expect(server.calls).toHaveLength(1);
    expect(saver.dirty).toBe(true);

    const states: string[] = [];
    saver.subscribe(() => states.push(saver.getState().status));
    await release();

    expect(server.patches()[1]).toEqual({ version: 2, title: "second", content: doc("more") });
    expect(states).toEqual(["saving", "saved"]); // never claims "saved" in between
    expect(server.mostOpen()).toBe(1);
    expect(saver.version).toBe(3);
  });

  it("keeps the debounce of an edit made just before the answer", async () => {
    const release = server.hold();
    saver.change({ title: "first" });
    await wait(800);
    saver.change({ title: "second" });
    await release();
    expect(server.calls).toHaveLength(1);
    expect(saver.getState().status).toBe("saving");
    expect(saver.dirty).toBe(true);
    await wait(800);
    expect(server.patches()[1]).toEqual({ version: 2, title: "second" });
    expect(saver.getState().status).toBe("saved");
  });

  it("stops telling a listener that unsubscribed", async () => {
    const listener = vi.fn();
    const unsubscribe = saver.subscribe(listener);
    saver.change({ title: "A" });
    expect(listener).toHaveBeenCalledTimes(1);
    unsubscribe();
    await wait(800);
    expect(listener).toHaveBeenCalledTimes(1);
  });
});

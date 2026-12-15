import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Autosaver } from "@/components/editor/autosaver";
import { detail, doc, fakeBrowser, fakeServer, lostReply, offline, status, wait } from "./helpers";

const RETRYING = { status: "error", problem: "We will keep trying. Keep this page open." };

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

/** Make an edit and send it now. */
const save = async (title: string) => {
  saver.change({ title });
  await saver.flush();
};

describe("retry", () => {
  it.each([
    ["no network", offline],
    ["500", status(500)],
    ["503", status(503)],
  ])("backs off 1, 2, 4, 8, then 15 s at most (%s)", async (_, failure) => {
    server.reply(...Array(7).fill(failure));
    await save("A");
    expect(saver.getState()).toEqual(RETRYING);
    for (const [index, delay] of [1000, 2000, 4000, 8000, 15_000, 15_000, 15_000].entries()) {
      await wait(delay - 1);
      expect(server.calls).toHaveLength(index + 1);
      await wait(1);
      expect(server.calls).toHaveLength(index + 2);
    }
    expect(server.patches().every((p) => p.version === 1 && p.title === "A")).toBe(true);
    expect(saver.getState().status).toBe("saved"); // the eighth attempt got through
    expect(saver.dirty).toBe(false);
    expect(server.stored.title).toBe("A");
  });

  it("starts from 1 s again after a success", async () => {
    server.reply(offline, offline);
    await save("A");
    await wait(3000);
    expect(saver.getState().status).toBe("saved");

    server.reply(offline);
    await save("B");
    await wait(1000);
    expect(server.stored.title).toBe("B");
  });

  it("does not send early for edits made while waiting, and newer edits win", async () => {
    server.reply(offline, offline);
    await save("old");
    await wait(1000); // second failure, next try in 2 s
    saver.change({ title: "new" });
    saver.change({ content: doc("typed offline") });
    await wait(1999);
    expect(server.calls).toHaveLength(2);
    expect(saver.getState()).toEqual(RETRYING);
    await wait(1);
    expect(server.patches()[2]).toEqual({ version: 1, title: "new", content: doc("typed offline") });
  });

  it("keeps edits made while the failing request was in flight", async () => {
    const release = server.hold(offline);
    saver.change({ title: "sent" });
    await wait(800);
    saver.change({ title: "typed during the request" });
    await release();
    await wait(1000);
    expect(server.stored.title).toBe("typed during the request");
    expect(saver.getState().status).toBe("saved");
  });
});

describe("refused by the server (4xx)", () => {
  it.each([
    [400, "Title is too long", "Title is too long"],
    [401, "Choose a user first", "Choose a user on the home page, then try again."],
    [404, "gone", "This document was removed or is no longer shared with you. Copy your text to keep it."],
    [413, "This document is too large to save", "This document is too large to save"],
  ])("does not retry a %i on its own and says why", async (code, message, shown) => {
    server.reply(status(code, message));
    await save("A");
    await wait(120_000);
    expect(server.calls).toHaveLength(1);
    expect(saver.getState()).toEqual({ status: "error", problem: shown });
    expect(saver.dirty).toBe(true);
  });

  it("sends the same text again on 'Try again'", async () => {
    server.reply(status(401));
    await save("A");
    await saver.flush();
    expect(server.patches()[1]).toEqual({ version: 1, title: "A" });
    expect(saver.getState()).toEqual({ status: "saved", problem: null });
  });

  it("sends again after the next edit", async () => {
    server.reply(status(400));
    await save("A");
    saver.change({ content: doc("fixed") });
    await wait(800);
    expect(server.patches()[1]).toEqual({ version: 1, title: "A", content: doc("fixed") });
  });

  it("ends the retry loop when a refusal follows network failures, and still accepts edits", async () => {
    server.reply(offline, status(404));
    await save("A");
    await wait(1000);
    await wait(120_000);
    expect(server.calls).toHaveLength(2);
    saver.change({ title: "B" });
    await wait(800);
    expect(server.stored.title).toBe("B");
  });
});

describe("version conflict (409)", () => {
  it("stops without overwriting and keeps the unsaved text", async () => {
    server.someoneElseSaves({ title: "Theirs" });
    await save("Mine");

    expect(saver.getState()).toEqual({ status: "conflict", problem: null });
    expect(server.calls).toHaveLength(1); // no request of ours was in doubt, so no lookup
    saver.change({ content: doc("still typing") });
    await saver.flush();
    await wait(120_000);
    expect(server.calls).toHaveLength(1);
    expect(server.stored.title).toBe("Theirs");
    expect(saver.local).toEqual({ title: "Mine", content: doc("still typing") });
    expect(saver.getState().status).toBe("conflict");
    expect(saver.dirty).toBe(true);
  });

  it("cancels the pending debounce", async () => {
    const release = server.hold();
    server.someoneElseSaves({ title: "Theirs" });
    saver.change({ title: "A" });
    await wait(800);
    saver.change({ title: "B" }); // schedules a save while the 409 is on its way
    await release();
    expect(vi.getTimerCount()).toBe(0);
    expect(server.calls).toHaveLength(1);
  });
});

describe("409 after a lost reply", () => {
  it.each([
    ["title", { title: "Mine" }],
    ["content", { content: doc("mine") }],
    ["title and content", { title: "Mine", content: doc("mine") }],
  ])("recognises its own earlier save (%s) and carries on", async (_, patch) => {
    server.reply(lostReply);
    saver.change(patch);
    await saver.flush();
    expect(server.stored.version).toBe(2);
    await wait(1000);

    expect(server.calls.map((c) => c.method)).toEqual(["PATCH", "PATCH", "GET", "PATCH"]);
    expect(server.calls[2].init.cache).toBe("no-store");
    expect(server.patches()[2]).toEqual({ version: 2, ...patch });
    expect(saver.getState()).toEqual({ status: "saved", problem: null });
    expect(saver.version).toBe(3);
    expect(server.stored).toMatchObject(patch);
    expect(saver.dirty).toBe(false);
  });

  it("sends what was typed after the lost save", async () => {
    server.reply(lostReply);
    await save("first");
    saver.change({ title: "second", content: doc("later") });
    await wait(1000);
    expect(server.stored).toMatchObject({ title: "second", content: doc("later"), version: 3 });
    expect(saver.getState().status).toBe("saved");
  });

  it("forgets the failure count, so a later failure waits 1 s again", async () => {
    server.reply(lostReply);
    await save("A");
    await wait(1000);
    server.reply(offline);
    await save("B");
    await wait(1000);
    expect(server.stored.title).toBe("B");
  });

  it("no longer counts a request as in doubt once a later one is confirmed", async () => {
    server.reply(offline);
    await save("Mine");
    await wait(1000); // confirmed by the retry
    server.someoneElseSaves({ content: doc("theirs") }); // the title is still "Mine"
    saver.change({ content: doc("mine") });
    await wait(800);
    expect(saver.getState().status).toBe("conflict");
    expect(server.calls.map((c) => c.method)).toEqual(["PATCH", "PATCH", "PATCH"]);
    expect(server.stored.content).toEqual(doc("theirs"));
  });

  it("is a conflict when the newer version holds something else", async () => {
    server.reply(offline);
    await save("Mine");
    server.someoneElseSaves({ title: "Theirs" });
    await wait(1000);
    expect(saver.getState().status).toBe("conflict");
    expect(server.stored.title).toBe("Theirs");
    await wait(120_000);
    expect(server.calls.map((c) => c.method)).toEqual(["PATCH", "PATCH", "GET"]);
  });

  it("is a conflict when someone saved after its own lost save", async () => {
    server.reply(lostReply);
    await save("Mine");
    server.someoneElseSaves({ content: doc("theirs") }); // two versions ahead, title still matches
    await wait(1000);
    expect(saver.getState().status).toBe("conflict");
    expect(server.stored.content).toEqual(doc("theirs"));
  });

  it("retries when the lookup itself fails, then reconciles", async () => {
    server.reply(lostReply, (handle) => handle(), offline);
    await save("Mine");
    await wait(1000); // 409, then the lookup fails
    expect(saver.getState()).toEqual(RETRYING);
    await wait(2000);
    expect(saver.getState().status).toBe("saved");
    expect(server.stored).toMatchObject({ title: "Mine", version: 3 });
  });

  it("reports a lost access found by the lookup, and stops", async () => {
    server.reply(lostReply, (handle) => handle(), status(404));
    await save("Mine");
    await wait(1000);
    await wait(120_000);
    expect(server.calls.map((c) => c.method)).toEqual(["PATCH", "PATCH", "GET"]);
    expect(saver.getState().status).toBe("error");
    expect(saver.getState().problem).toContain("removed or is no longer shared");
    expect(saver.dirty).toBe(true);
  });
});

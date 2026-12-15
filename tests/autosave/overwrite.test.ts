import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Autosaver } from "@/components/editor/autosaver";
import { detail, doc, fakeBrowser, fakeServer, offline } from "./helpers";

describe("a field we did not send", () => {
  let browser: ReturnType<typeof fakeBrowser>;
  beforeEach(() => {
    vi.useFakeTimers();
    browser = fakeBrowser();
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("is never overwritten by reconciling a failed save", async () => {
    const server = fakeServer();
    server.reply(offline, offline);
    const saver = new Autosaver("d1", detail());
    saver.change({ title: "Renamed" });
    await vi.advanceTimersByTimeAsync(800);
    saver.change({ title: "Start" });
    await vi.advanceTimersByTimeAsync(1000);
    // Someone else saves new text; the title still equals the one we failed to send.
    await fetch("/api/documents/d1", { method: "PATCH", body: JSON.stringify({ version: 1, content: doc("theirs") }) });
    await vi.advanceTimersByTimeAsync(5000);
    expect(saver.getState().status).toBe("conflict");
    expect(server.calls.filter((c) => c.method === "PATCH" && c.body.version === 2)).toHaveLength(0);
    expect(browser.warnsOnClose()).toBe(true);
  });
});

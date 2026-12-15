import { vi } from "vitest";
import type { DocNode, DocumentDetail } from "@/lib/contracts";

export const doc = (text: string): DocNode => ({
  type: "doc",
  content: [{ type: "paragraph", content: [{ type: "text", text }] }],
});

export const detail = (over: Partial<DocumentDetail> = {}): DocumentDetail => ({
  id: "d1",
  title: "Start",
  ownerId: "ana",
  ownerName: "Ana",
  updatedAt: "2026-01-01T00:00:00.000Z",
  content: doc("start"),
  version: 1,
  role: "owner",
  sharedWith: [],
  ...over,
});

/** `window` and `document` with real event dispatch, so listeners behave as in a browser. */
export function fakeBrowser() {
  const window = new EventTarget();
  const document = Object.assign(new EventTarget(), { visibilityState: "visible" });
  vi.stubGlobal("window", window);
  vi.stubGlobal("document", document);
  const fire = (target: EventTarget, type: string) => {
    const event = new Event(type, { cancelable: true });
    target.dispatchEvent(event);
    return event;
  };
  return {
    document,
    /** True when the browser would ask before closing the page. */
    warnsOnClose: () => fire(window, "beforeunload").defaultPrevented,
    pageHide: () => fire(window, "pagehide"),
    online: () => fire(window, "online"),
    visibility(state: "visible" | "hidden") {
      document.visibilityState = state;
      fire(document, "visibilitychange");
    },
  };
}

type Reply = (handle: () => Response) => Response | Promise<Response>;

/** Never reaches the server. */
export const offline: Reply = () => {
  throw new TypeError("fetch failed");
};
/** The server does the work, but the answer is lost on the way back. */
export const lostReply: Reply = (handle) => {
  handle();
  throw new TypeError("connection reset");
};
export const status =
  (code: number, message = `status ${code}`): Reply =>
  () =>
    Response.json({ error: { code: "test", message } }, { status: code });

/** One stored document with the same version rule as the real PATCH route. */
export function fakeServer(initial: DocumentDetail = detail()) {
  const stored = { ...initial };
  const calls: { method: string; url: string; body: any; init: RequestInit; at: number }[] = [];
  const replies: Reply[] = [];
  let open = 0;
  let mostOpen = 0;

  vi.stubGlobal("fetch", async (url: string, init: RequestInit = {}) => {
    const method = init.method ?? "GET";
    const body = typeof init.body === "string" ? JSON.parse(init.body) : undefined;
    calls.push({ method, url, body, init, at: Date.now() });
    const handle = () => {
      if (method === "PATCH") {
        const { version, ...patch } = body;
        if (version !== stored.version) return status(409, "Someone saved a newer version.")(handle) as Response;
        Object.assign(stored, patch, { version: stored.version + 1 });
      }
      return Response.json(stored);
    };
    open += 1;
    mostOpen = Math.max(mostOpen, open);
    try {
      return await (replies.shift() ?? ((h) => h()))(handle);
    } finally {
      open -= 1;
    }
  });

  return {
    stored,
    calls,
    patches: () => calls.filter((c) => c.method === "PATCH").map((c) => c.body),
    mostOpen: () => mostOpen,
    /** How the next requests are answered, in order. After these, normally. */
    reply(...next: Reply[]) {
      replies.push(...next);
    },
    /** Keep the next request unanswered until the returned function is called. */
    hold(then: Reply = (handle) => handle()) {
      let release!: () => void;
      const gate = new Promise<void>((resolve) => (release = resolve));
      replies.push(async (handle) => {
        await gate;
        return then(handle);
      });
      return async () => {
        release();
        await vi.advanceTimersByTimeAsync(0);
      };
    },
    /** A save made by someone else. */
    someoneElseSaves(change: Partial<DocumentDetail>) {
      Object.assign(stored, change, { version: stored.version + 1 });
    },
  };
}

export const wait = (ms: number) => vi.advanceTimersByTimeAsync(ms);

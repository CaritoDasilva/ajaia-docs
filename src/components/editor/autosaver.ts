// Save queue for one document: one request at a time, always on top of the latest version.
// It lives outside React, so unsaved text survives leaving the editor and coming back.
import type { DocumentDetail } from "@/lib/contracts";
import { ApiClientError, api } from "@/components/api-client";

export type Patch = Partial<Pick<DocumentDetail, "title" | "content">>;
export type SaveStatus = "saved" | "saving" | "error" | "conflict";
export type SaveState = { status: SaveStatus; problem: string | null };

const DEBOUNCE_MS = 800;
const MAX_WAIT_MS = 5000; // save even if the user never stops typing
const MAX_RETRY_MS = 15000;
const KEEPALIVE_LIMIT = 60_000; // browsers refuse keepalive bodies above 64 KB

// The whole document has to match: a field we did not send may hold someone else's change.
const matches = (server: DocumentDetail, expected: Required<Patch>) =>
  server.title === expected.title && JSON.stringify(server.content) === JSON.stringify(expected.content);

export class Autosaver {
  local: Required<Patch>; // what the user sees, saved or not
  version: number;

  private confirmed: Required<Patch>; // the document as the server last showed it at `version`
  private pending: Patch | null = null;
  private saving = false;
  private stopped = false;
  private timer: ReturnType<typeof setTimeout> | null = null;
  private dirtySince = 0;
  private failures = 0;
  private unconfirmed: Patch[] = []; // sent at `version`, but no answer came back
  private state: SaveState = { status: "saved", problem: null };
  private listeners = new Set<() => void>();
  private guarding = false;
  private readonly url: string;

  constructor(id: string, detail: DocumentDetail) {
    this.url = `/api/documents/${encodeURIComponent(id)}`;
    this.version = detail.version;
    this.local = { title: detail.title, content: detail.content };
    this.confirmed = this.local;
  }

  get dirty() {
    return this.saving || this.pending !== null;
  }

  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => void this.listeners.delete(listener);
  };

  getState = () => this.state;

  change(patch: Patch) {
    if (this.stopped) return;
    this.local = { ...this.local, ...patch };
    if (!this.pending) this.dirtySince = Date.now();
    this.pending = { ...this.pending, ...patch };
    this.guard();
    if (this.state.status === "conflict") return;
    if (this.failures > 0 && this.timer) return; // offline: the retry that is waiting will include this
    if (this.state.status === "saved") this.setState("saving");
    this.schedule(Math.max(0, Math.min(DEBOUNCE_MS, this.dirtySince + MAX_WAIT_MS - Date.now())));
  }

  /** Send what is waiting now. Does nothing while another save is running. */
  flush = async (): Promise<void> => {
    if (this.stopped || this.saving || !this.pending || this.state.status === "conflict") return;
    this.clearTimer();
    const batch = this.pending;
    this.pending = null;
    this.saving = true;
    try {
      const body = JSON.stringify({ version: this.version, ...batch });
      const keepalive = new TextEncoder().encode(body).length < KEEPALIVE_LIMIT; // survives closing the tab
      const saved = await api<DocumentDetail>(this.url, { method: "PATCH", body, keepalive });
      this.accept(saved);
    } catch (error) {
      if (this.stopped) return; // discarded while this request was on its way
      this.pending = { ...batch, ...(this.pending as Patch | null) }; // newer edits win
      this.dirtySince = Date.now();
      await this.fail(error as ApiClientError, batch);
      return;
    }
    this.saving = false;
    if (!this.pending) {
      this.setState("saved");
      this.guard();
    } else {
      this.setState("saving");
      if (!this.timer) await this.flush();
    }
  };

  /** Drop unsaved changes. Only for when the user asks to load the latest version. */
  stop() {
    this.stopped = true;
    this.clearTimer();
    this.pending = null;
    this.saving = false;
    this.guard();
  }

  private accept(server: DocumentDetail) {
    this.version = server.version;
    this.confirmed = { title: server.title, content: server.content };
    this.failures = 0;
    this.unconfirmed = [];
  }

  private async fail(error: ApiClientError, batch: Patch): Promise<void> {
    if (error.status === 409) {
      // Our own earlier save may have arrived although its answer was lost. Check before calling it a conflict.
      if (this.unconfirmed.length > 0) {
        try {
          const server = await api<DocumentDetail>(this.url, { cache: "no-store" });
          if (server.version === this.version + 1 && this.unconfirmed.some((p) => matches(server, { ...this.confirmed, ...p }))) {
            this.accept(server);
            this.saving = false;
            return this.flush();
          }
        } catch (lookup) {
          return this.fail(lookup as ApiClientError, batch);
        }
      }
      this.saving = false;
      this.clearTimer();
      this.setState("conflict");
      return;
    }
    this.saving = false;
    if (error.status >= 400 && error.status < 500) {
      // Trying again on its own would not help. The next edit or "Try again" will.
      this.clearTimer();
      this.setState("error", problemFor(error));
      return;
    }
    this.unconfirmed.push(batch);
    this.failures += 1;
    this.setState("error", "We will keep trying. Keep this page open.");
    this.schedule(Math.min(1000 * 2 ** (this.failures - 1), MAX_RETRY_MS));
  }

  private schedule(delay: number) {
    this.clearTimer();
    this.timer = setTimeout(() => {
      this.timer = null;
      void this.flush();
    }, delay);
  }

  private clearTimer() {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
  }

  private setState(status: SaveStatus, problem: string | null = null) {
    this.state = { status, problem };
    this.listeners.forEach((listener) => listener());
  }

  // While something is unsaved: warn before the page closes and send what we can.
  private guard() {
    if (this.dirty === this.guarding) return;
    this.guarding = this.dirty;
    const method = this.guarding ? "addEventListener" : "removeEventListener";
    window[method]("beforeunload", this.warn);
    window[method]("pagehide", this.flush);
    window[method]("online", this.flush);
    document[method]("visibilitychange", this.onHidden);
  }

  private warn = (event: Event) => event.preventDefault();

  private onHidden = () => {
    if (document.visibilityState === "hidden") void this.flush();
  };
}

function problemFor(error: ApiClientError): string {
  if (error.status === 401) return "Choose a user on the home page, then try again.";
  if (error.status === 404) return "This document was removed or is no longer shared with you. Copy your text to keep it.";
  return error.message;
}

const savers = new Map<string, Autosaver>();

/** The saver for a document. One with unsaved or newer changes is reused, so nothing is lost. */
export function openSaver(id: string, detail: DocumentDetail): Autosaver {
  const existing = savers.get(id);
  if (existing && (existing.dirty || existing.version >= detail.version)) return existing;
  const saver = new Autosaver(id, detail);
  savers.set(id, saver);
  return saver;
}

export const peekSaver = (id: string) => savers.get(id);

export function discardSaver(id: string) {
  savers.get(id)?.stop();
  savers.delete(id);
}

export const hasUnsaved = () => [...savers.values()].some((saver) => saver.dirty);

/** For a change of user: nothing typed by the previous one may be shown to or sent as the next. */
export function discardAllSavers() {
  savers.forEach((saver) => saver.stop());
  savers.clear();
}

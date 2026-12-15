"use client";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import type { DocumentDetail, User } from "@/lib/contracts";
import { ApiClientError, api } from "@/components/api-client";
import { DocumentEditor } from "./DocumentEditor";
import { EditorBar } from "./EditorBar";
import { SharePanel } from "./SharePanel";
import { discardSaver, peekSaver } from "./autosaver";
import styles from "./editor.module.css";

type Load =
  | { state: "loading" }
  | { state: "ready"; detail: DocumentDetail }
  | { state: "not_found" }
  | { state: "error"; message: string };

export function EditorPage({ id }: { id: string }) {
  const [load, setLoad] = useState<Load>({ state: "loading" });
  const [attempt, setAttempt] = useState(0);
  const [revision, setRevision] = useState(0); // a new number rebuilds the editor
  const retry = useCallback(() => {
    setLoad({ state: "loading" });
    setAttempt((n) => n + 1);
  }, []);

  // Fetch first and only then drop the unsaved text, so a failed reload loses nothing.
  const reload = useCallback(async () => {
    const detail = await api<DocumentDetail>(`/api/documents/${encodeURIComponent(id)}`, { cache: "no-store" });
    discardSaver(id);
    setLoad({ state: "ready", detail });
    setRevision((n) => n + 1);
  }, [id]);

  const setSharedWith = useCallback((sharedWith: User[]) => {
    setLoad((current) =>
      current.state === "ready" ? { state: "ready", detail: { ...current.detail, sharedWith } } : current,
    );
  }, []);

  useEffect(() => {
    let cancelled = false;
    api<DocumentDetail>(`/api/documents/${encodeURIComponent(id)}`, { cache: "no-store" })
      .then((detail) => {
        if (!cancelled) setLoad({ state: "ready", detail });
      })
      .catch((error: ApiClientError) => {
        if (cancelled) return;
        if (error.status === 404) setLoad({ state: "not_found" });
        else if (error.status === 401) setLoad({ state: "error", message: "Choose a user on the home page first." });
        else setLoad({ state: "error", message: error.message });
      });
    return () => {
      cancelled = true;
    };
  }, [id, attempt]);

  const back = (
    <Link
      href="/"
      className={styles.back}
      aria-label="All documents"
      title="All documents"
      onClick={(event) => {
        if (event.ctrlKey || event.metaKey || event.shiftKey) return; // opens elsewhere: this page stays
        const status = peekSaver(id)?.getState().status;
        const stuck = status === "error" || status === "conflict";
        if (!stuck) return;
        if (window.confirm("Your latest changes are not saved. Leave this page anyway?")) discardSaver(id);
        else event.preventDefault();
      }}
    >
      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M15 18l-6-6 6-6" />
      </svg>
    </Link>
  );

  if (load.state === "ready") {
    return (
      <DocumentEditor
        key={revision}
        detail={load.detail}
        onReload={reload}
        barStart={back}
        barEnd={<SharePanel detail={load.detail} onSharedWith={setSharedWith} />}
      />
    );
  }

  return (
    <>
      <EditorBar start={back} />
      <main className={styles.main}>
        {load.state === "loading" && <p className="muted">Loading document...</p>}
        {load.state === "not_found" && (
          <div className="card">
            <h1 className={styles.heading}>Document not found</h1>
            <p>This document does not exist, or you do not have access to it.</p>
          </div>
        )}
        {load.state === "error" && (
          <div className="card">
            <p className="error" role="alert">
              Could not open the document. {load.message}
            </p>
            <button type="button" onClick={retry}>
              Try again
            </button>
          </div>
        )}
      </main>
    </>
  );
}

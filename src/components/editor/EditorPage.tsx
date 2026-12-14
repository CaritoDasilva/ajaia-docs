"use client";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import type { DocumentDetail } from "@/lib/contracts";
import { ApiClientError, api } from "@/components/api-client";
import { DocumentEditor } from "./DocumentEditor";
import { peekSaver } from "./autosaver";
import styles from "./editor.module.css";

type Load =
  | { state: "loading" }
  | { state: "ready"; detail: DocumentDetail }
  | { state: "not_found" }
  | { state: "error"; message: string };

export function EditorPage({ id }: { id: string }) {
  const [load, setLoad] = useState<Load>({ state: "loading" });
  const [attempt, setAttempt] = useState(0);
  const retry = useCallback(() => {
    setLoad({ state: "loading" });
    setAttempt((n) => n + 1);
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

  return (
    <main>
      <p>
        <Link
          href="/"
          onClick={(event) => {
            const status = peekSaver(id)?.getState().status;
            const stuck = status === "error" || status === "conflict";
            if (stuck && !window.confirm("Your latest changes are not saved. Leave this page anyway?")) {
              event.preventDefault();
            }
          }}
        >
          &larr; All documents
        </Link>
      </p>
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
      {load.state === "ready" && <DocumentEditor key={attempt} detail={load.detail} />}
    </main>
  );
}

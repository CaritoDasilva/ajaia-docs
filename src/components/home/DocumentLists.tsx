"use client";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import type { DocumentList, DocumentSummary } from "@/lib/contracts";
import { api, ApiClientError } from "@/components/api-client";
import { peekSaver } from "@/components/editor/autosaver";
import styles from "./home.module.css";

type LoadState =
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "ready"; data: DocumentList };

export function DocumentLists() {
  const [state, setState] = useState<LoadState>({ status: "loading" });

  const load = useCallback(async () => {
    setState({ status: "loading" });
    try {
      const data = await api<DocumentList>("/api/documents");
      setState({ status: "ready", data });
    } catch (e) {
      setState({
        status: "error",
        message: e instanceof ApiClientError ? e.message : "Could not load your documents.",
      });
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  if (state.status === "loading") return <p className="muted">Loading your documents…</p>;

  if (state.status === "error") {
    return (
      <div className="card">
        <p className="error" role="alert">{state.message}</p>
        <button type="button" onClick={() => void load()}>
          Try again
        </button>
      </div>
    );
  }

  const { owned, shared } = state.data;
  return (
    <>
      <DocumentSection
        title="My documents"
        documents={owned}
        emptyText="You have no documents yet. Create one or upload a file."
      />
      <DocumentSection
        title="Shared with me"
        documents={shared}
        emptyText="Nothing has been shared with you yet."
        showOwner
      />
    </>
  );
}

function DocumentSection({
  title,
  documents,
  emptyText,
  showOwner = false,
}: {
  title: string;
  documents: DocumentSummary[];
  emptyText: string;
  showOwner?: boolean;
}) {
  return (
    <section className={styles.section} aria-label={title}>
      <h2 className={styles.sectionTitle}>{title}</h2>
      {documents.length === 0 ? (
        <p className={styles.empty}>{emptyText}</p>
      ) : (
        <ul className={styles.list}>
          {documents.map((doc) => {
            const saver = peekSaver(doc.id); // a rename may still be on its way to the server
            return (
              <li key={doc.id} className={styles.item}>
                <Link href={`/documents/${doc.id}`} className={styles.itemLink}>
                  {saver?.dirty ? saver.local.title : doc.title}
                </Link>
                <span className={styles.meta}>
                  {showOwner && `Owner: ${doc.ownerName} · `}
                  Last changed {formatDate(doc.updatedAt)}
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

function formatDate(iso: string): string {
  const date = new Date(iso);
  return Number.isNaN(date.getTime())
    ? "at an unknown time"
    : date.toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" });
}

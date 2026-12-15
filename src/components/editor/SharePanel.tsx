"use client";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import type { DocumentDetail, User } from "@/lib/contracts";
import { api } from "@/components/api-client";
import { ShareDialog } from "@/components/share/ShareDialog";
import { ToastViewport, useToast } from "@/components/toast/ToastProvider";
import styles from "./editor.module.css";

type Props = {
  detail: DocumentDetail;
  onSharedWith: (sharedWith: User[]) => void;
};

/** Owners get a "Share" button; everyone else is told whose document it is. */
export function SharePanel({ detail, onSharedWith }: Props) {
  const [open, setOpen] = useState(false);
  const [users, setUsers] = useState<User[] | null>(null);
  const [error, setError] = useState<string | null>(null); // the list of people could not be loaded
  const toast = useToast();
  const isOwner = detail.role === "owner";
  const buttonRef = useRef<HTMLButtonElement>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    api<{ users: User[] }>("/api/session", { cache: "no-store" })
      .then((body) => {
        if (cancelled) return;
        setUsers(body.users.filter((user) => user.id !== detail.ownerId));
        setError(null);
      })
      .catch(() => {
        if (!cancelled) setError("Could not load the list of people. Close this and try again.");
      });
    return () => {
      cancelled = true;
    };
  }, [open, detail.ownerId]);

  // Only the access list is taken from the answer: the text on screen is never replaced here.
  // Answers can arrive out of order, so an older request only waits for the newest one.
  const latestRefresh = useRef<Promise<void> | null>(null);
  const refresh = useCallback(() => {
    const request: Promise<void> = api<DocumentDetail>(`/api/documents/${encodeURIComponent(detail.id)}`, {
      cache: "no-store",
    }).then(
      (latest) => {
        if (latestRefresh.current !== request) return latestRefresh.current!;
        onSharedWith(latest.sharedWith);
      },
      () => {
        if (latestRefresh.current !== request) return latestRefresh.current!;
        toast.error("Could not refresh the list. Reload the page to see who has access.");
      },
    );
    latestRefresh.current = request;
    return request;
  }, [detail.id, onSharedWith, toast]);

  if (!isOwner) return <p className={styles.sharedBy}>Shared by {detail.ownerName}</p>;

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        aria-haspopup="dialog"
        onClick={() => {
          dialogRef.current?.showModal();
          setOpen(true);
        }}
      >
        Share
      </button>
      {/* Escape closes a modal dialog by itself; both ways of closing end up in onClose. */}
      <dialog
        ref={dialogRef}
        className={styles.share}
        aria-labelledby={titleId}
        onClose={() => {
          setOpen(false);
          buttonRef.current?.focus();
        }}
      >
        <div className={styles.shareHeader}>
          <h2 id={titleId}>Share this document</h2>
          <button type="button" className={styles.close} aria-label="Close" onClick={() => dialogRef.current?.close()}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
        </div>
        {open && (
          <>
            {error && (
              <p className="error" role="alert">
                {error}
              </p>
            )}
            {users ? (
              <ShareDialog documentId={detail.id} users={users} sharedWith={detail.sharedWith} onChange={refresh} />
            ) : (
              !error && <p className="muted">Loading people...</p>
            )}
          </>
        )}
        <ToastViewport dialogOpen={open} />
      </dialog>
    </>
  );
}

"use client";
import { useCallback, useEffect, useState } from "react";
import type { DocumentDetail, User } from "@/lib/contracts";
import { api } from "@/components/api-client";
import { ShareDialog } from "@/components/share/ShareDialog";
import styles from "./editor.module.css";

type Props = {
  detail: DocumentDetail;
  onSharedWith: (sharedWith: User[]) => void;
};

/** Owners get a "Share" button; everyone else is told whose document it is. */
export function SharePanel({ detail, onSharedWith }: Props) {
  const [open, setOpen] = useState(false);
  const [users, setUsers] = useState<User[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const isOwner = detail.role === "owner";

  useEffect(() => {
    if (!open) return;
    api<{ users: User[] }>("/api/session", { cache: "no-store" })
      .then((body) => {
        setUsers(body.users.filter((user) => user.id !== detail.ownerId));
        setError(null);
      })
      .catch(() => setError("Could not load the list of people. Close this and try again."));
  }, [open, detail.ownerId]);

  // Only the access list is taken from the answer: the text on screen is never replaced here.
  const refresh = useCallback(() => {
    api<DocumentDetail>(`/api/documents/${encodeURIComponent(detail.id)}`, { cache: "no-store" })
      .then((latest) => {
        onSharedWith(latest.sharedWith);
        setError(null);
      })
      .catch(() => setError("Could not refresh the list. Reload the page to see who has access."));
  }, [detail.id, onSharedWith]);

  if (!isOwner) return <p className="muted">Shared by {detail.ownerName}</p>;

  return (
    <>
      <button type="button" aria-expanded={open} onClick={() => setOpen((value) => !value)}>
        Share
      </button>
      {open && (
        <section className={`card ${styles.share}`} aria-label="Share this document">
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
        </section>
      )}
    </>
  );
}

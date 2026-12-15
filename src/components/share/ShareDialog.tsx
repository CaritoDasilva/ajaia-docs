"use client";
import { useState } from "react";
import type { User } from "@/lib/contracts";
import { api, ApiClientError } from "@/components/api-client";
import { useToast } from "@/components/toast/ToastProvider";
import styles from "./share.module.css";

export type ShareDialogProps = {
  documentId: string;
  users: User[]; // every user except the owner
  sharedWith: User[];
  onChange: () => void | Promise<void>; // called after access was granted or removed; resolves once shown
};

export function ShareDialog({ documentId, users, sharedWith, onChange }: ShareDialogProps) {
  const [busyIds, setBusyIds] = useState<ReadonlySet<string>>(new Set());
  const toast = useToast();
  const sharedIds = new Set(sharedWith.map((user) => user.id));

  async function changeAccess(user: User, grant: boolean) {
    setBusyIds((ids) => new Set(ids).add(user.id));
    try {
      const url = `/api/documents/${encodeURIComponent(documentId)}/shares/${encodeURIComponent(user.id)}`;
      await api<void>(url, { method: grant ? "PUT" : "DELETE" });
      toast.success(grant ? `Access given to ${user.name}` : `Access removed for ${user.name}`);
      await onChange();
    } catch (e) {
      toast.error(
        e instanceof ApiClientError
          ? e.message
          : grant
            ? `Could not give ${user.name} access. Try again.`
            : `Could not remove ${user.name}'s access. Try again.`,
      );
    } finally {
      setBusyIds((ids) => new Set([...ids].filter((id) => id !== user.id)));
    }
  }

  return (
    <div className={styles.body}>
      <p className="muted">
        People with access can read and edit this document. They cannot share it or delete it.
      </p>
      {users.length === 0 ? (
        <p className="muted">There are no other users to share with.</p>
      ) : (
        <ul className={styles.list} aria-label="Teammates">
          {users.map((user) => {
            const hasAccess = sharedIds.has(user.id);
            const busy = busyIds.has(user.id);
            return (
              <li key={user.id} className={styles.row}>
                <span className={styles.avatar} aria-hidden="true">{user.name.charAt(0).toUpperCase()}</span>
                <span className={styles.person}>
                  <span className={styles.name}>{user.name}</span>
                  <span className={styles.detail}>
                    {user.email} · {hasAccess ? "Can edit" : "No access"}
                  </span>
                </span>
                <span className={styles.actions}>
                  {hasAccess ? (
                    <button type="button" disabled={busy} onClick={() => void changeAccess(user, false)}>
                      {busy ? "Removing…" : "Remove access"}
                    </button>
                  ) : (
                    <button type="button" className="primary" disabled={busy} onClick={() => void changeAccess(user, true)}>
                      {busy ? "Giving access…" : "Give access"}
                    </button>
                  )}
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

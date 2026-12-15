"use client";
import { useState } from "react";
import type { User } from "@/lib/contracts";
import { api, ApiClientError } from "@/components/api-client";
import { discardAllSavers, hasUnsaved } from "@/components/editor/autosaver";
import { useToast } from "@/components/toast/ToastProvider";
import styles from "./home.module.css";

export function UserSwitcher({
  user,
  users,
  onSwitch,
}: {
  user: User | null;
  users: User[];
  onSwitch: (user: User) => void;
}) {
  const [busy, setBusy] = useState(false);
  const toast = useToast();

  async function choose(userId: string) {
    if (hasUnsaved() && !window.confirm("You have unsaved changes that will be discarded. Switch anyway?")) return;
    setBusy(true);
    try {
      const body = await api<{ user: User }>("/api/session", {
        method: "POST",
        body: JSON.stringify({ userId }),
      });
      discardAllSavers();
      onSwitch(body.user);
    } catch (e) {
      toast.error(e instanceof ApiClientError ? e.message : "Could not switch user. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className={styles.switcher} aria-labelledby="user-switcher-title">
      <h2 id="user-switcher-title" className="sr-only">
        Who are you?
      </h2>
      <div className={styles.switcherRow}>
        {busy && <span className="muted">Switching…</span>}
        <label htmlFor="user-select" className="muted">Current user</label>
        <select
          id="user-select"
          value={user?.id ?? ""}
          disabled={busy}
          onChange={(event) => void choose(event.target.value)}
        >
          {!user && <option value="">Choose a user</option>}
          {users.map((option) => (
            <option key={option.id} value={option.id}>
              {option.name}
            </option>
          ))}
        </select>
      </div>
    </section>
  );
}

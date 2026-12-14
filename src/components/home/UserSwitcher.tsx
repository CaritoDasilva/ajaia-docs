"use client";
import { useState } from "react";
import type { User } from "@/lib/contracts";
import { api, ApiClientError } from "@/components/api-client";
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
  const [error, setError] = useState<string | null>(null);

  async function choose(userId: string) {
    setBusy(true);
    setError(null);
    try {
      const body = await api<{ user: User }>("/api/session", {
        method: "POST",
        body: JSON.stringify({ userId }),
      });
      onSwitch(body.user);
    } catch (e) {
      setError(e instanceof ApiClientError ? e.message : "Could not switch user. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className={styles.switcher} aria-labelledby="user-switcher-title">
      <h2 id="user-switcher-title" className={styles.sectionTitle}>
        Who are you?
      </h2>
      <p className={styles.note}>Sign-in is simulated for this demo. Pick a user; no password is needed.</p>
      <div className="row">
        <label htmlFor="user-select">Current user</label>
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
        {busy && <span className="muted">Switching…</span>}
      </div>
      {error && <p className="error" role="alert">{error}</p>}
    </section>
  );
}

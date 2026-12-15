"use client";
import { useCallback, useEffect, useState } from "react";
import type { User } from "@/lib/contracts";
import { api, ApiClientError } from "@/components/api-client";
import { DocumentLists } from "./DocumentLists";
import { ImportControl } from "./ImportControl";
import { NewDocumentButton } from "./NewDocumentButton";
import { UserSwitcher } from "./UserSwitcher";
import styles from "./home.module.css";

type Session = { user: User | null; users: User[] };

export function HomeView() {
  const [session, setSession] = useState<Session | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  const loadSession = useCallback(async () => {
    setLoadError(null);
    try {
      setSession(await api<Session>("/api/session"));
    } catch (e) {
      setLoadError(e instanceof ApiClientError ? e.message : "Could not load users.");
    }
  }, []);

  useEffect(() => {
    void loadSession();
  }, [loadSession]);

  if (!session) {
    if (!loadError) return <p className="muted">Loading…</p>;
    return (
      <div className="card">
        <p className="error" role="alert">{loadError}</p>
        <button type="button" onClick={() => void loadSession()}>
          Try again
        </button>
      </div>
    );
  }

  return (
    <>
      <header className={styles.header}>
        <h1>Documents</h1>
      </header>
      <UserSwitcher
        user={session.user}
        users={session.users}
        onSwitch={(user) => setSession((current) => (current ? { ...current, user } : current))}
      />
      {session.user ? (
        <>
          <div className={`row spread ${styles.actions}`}>
            <NewDocumentButton />
            <ImportControl />
          </div>
          <DocumentLists key={session.user.id} />
        </>
      ) : (
        <p className="muted">Choose a user to see documents.</p>
      )}
    </>
  );
}

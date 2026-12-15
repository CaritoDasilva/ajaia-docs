"use client";
import Link from "next/link";
import { useCallback, useEffect, useState, type ReactNode } from "react";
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
    return (
      <>
        <TopBar />
        <main className={styles.page}>
          {loadError ? (
            <div className="card">
              <p className="error" role="alert">{loadError}</p>
              <button type="button" onClick={() => void loadSession()}>
                Try again
              </button>
            </div>
          ) : (
            <p className="muted">Loading…</p>
          )}
        </main>
      </>
    );
  }

  return (
    <>
      <TopBar>
        <UserSwitcher
          user={session.user}
          users={session.users}
          onSwitch={(user) => setSession((current) => (current ? { ...current, user } : current))}
        />
      </TopBar>
      <main className={styles.page}>
        <div className={styles.header}>
          <div>
            <h1 className={styles.title}>Documents</h1>
            <p className={styles.note}>Sign-in is simulated for this demo. Pick a user; no password is needed.</p>
          </div>
          {session.user && (
            <ImportControl>
              <NewDocumentButton />
            </ImportControl>
          )}
        </div>
        {session.user ? (
          <DocumentLists key={session.user.id} />
        ) : (
          <p className={styles.empty}>Choose a user to see documents.</p>
        )}
      </main>
    </>
  );
}

function TopBar({ children }: { children?: ReactNode }) {
  return (
    <header className={styles.topbar}>
      <Link href="/" className={styles.brand}>Ajaia Docs</Link>
      {children}
    </header>
  );
}

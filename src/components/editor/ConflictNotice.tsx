"use client";
import { useState } from "react";

export function ConflictNotice({ onReload }: { onReload: () => Promise<void> }) {
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);

  async function reload() {
    setBusy(true);
    setFailed(false);
    try {
      await onReload();
    } catch {
      setFailed(true);
      setBusy(false);
    }
  }

  return (
    <div className="card" role="alert">
      <p>
        <strong>Someone else saved a newer version of this document.</strong>
      </p>
      <p>
        Your latest changes were not saved, so theirs are not overwritten. Your text is still below: copy anything you
        want to keep, then reload. Reloading removes your unsaved changes.
      </p>
      <button type="button" className="primary" disabled={busy} onClick={reload}>
        Reload latest version
      </button>
      {failed && <p className="error">Could not load the latest version. Your text is still here. Try again.</p>}
    </div>
  );
}

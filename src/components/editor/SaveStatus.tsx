"use client";
import type { SaveState } from "./autosaver";
import styles from "./editor.module.css";

const LABELS = { saved: "Saved", saving: "Saving...", error: "Could not save", conflict: "Could not save" };

export function SaveStatus({ state, onRetry }: { state: SaveState; onRetry: () => void }) {
  return (
    <p className={styles.status} role="status">
      <span className={state.status === "saved" || state.status === "saving" ? "muted" : "error"}>
        {LABELS[state.status]}
        {state.problem && `. ${state.problem}`}
      </span>
      {state.status === "error" && (
        <button type="button" onClick={onRetry}>
          Try again
        </button>
      )}
    </p>
  );
}

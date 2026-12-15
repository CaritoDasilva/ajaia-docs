import type { ReactNode } from "react";
import styles from "./editor.module.css";

/** The editor's top bar: back link, title and save status, then the share control. */
export function EditorBar({ start, end, children }: { start: ReactNode; end?: ReactNode; children?: ReactNode }) {
  return (
    <header className={styles.bar}>
      {start}
      <div className={styles.barMain}>{children}</div>
      {end}
    </header>
  );
}

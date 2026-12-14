"use client";
import { MAX_TITLE } from "@/lib/contracts";
import styles from "./editor.module.css";

type Props = {
  value: string;
  readOnly: boolean;
  onChange: (value: string) => void;
  onCommit: () => void; // blur or Enter
};

export function TitleInput({ value, readOnly, onChange, onCommit }: Props) {
  return (
    <input
      className={styles.title}
      aria-label="Document title"
      value={value}
      maxLength={MAX_TITLE}
      readOnly={readOnly}
      onChange={(event) => onChange(event.target.value)}
      onBlur={onCommit}
      onKeyDown={(event) => {
        if (event.key === "Enter" && !event.nativeEvent.isComposing) event.currentTarget.blur();
      }}
    />
  );
}

"use client";
import { useId, useRef, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { fileProblem } from "@/lib/check-file";
import { MAX_UPLOAD_BYTES, UPLOAD_EXTENSIONS } from "@/lib/contracts";
import { api, ApiClientError } from "@/components/api-client";
import { useToast } from "@/components/toast/ToastProvider";
import { useMounted } from "@/components/use-mounted";
import styles from "./home.module.css";

/** The home actions: the upload control, the buttons passed as children, and the upload limits. */
export function ImportControl({ children }: { children?: ReactNode }) {
  const router = useRouter();
  const mounted = useMounted();
  const inputId = useId();
  const limitsId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const toast = useToast();

  async function upload(file: File) {
    const problem = fileProblem(file, UPLOAD_EXTENSIONS, MAX_UPLOAD_BYTES);
    if (problem) {
      toast.error(problem);
      if (inputRef.current) inputRef.current.value = "";
      return;
    }
    setBusy(true);
    try {
      const form = new FormData();
      form.append("file", file);
      const { id } = await api<{ id: string }>("/api/import", { method: "POST", body: form });
      toast.success("File imported");
      if (mounted.current) router.push(`/documents/${id}`);
    } catch (e) {
      toast.error(e instanceof ApiClientError ? e.message : "Could not import this file. Try again.");
      setBusy(false);
    } finally {
      // Clear the picker so the same file can be chosen again after an error.
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  return (
    <div className={styles.actions}>
      <div className={styles.buttons}>
        <div>
          <input
            ref={inputRef}
            id={inputId}
            className={`sr-only ${styles.fileInput}`}
            type="file"
            accept=".txt,.md,.docx"
            aria-describedby={limitsId}
            disabled={busy}
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) void upload(file);
            }}
          />
          <label htmlFor={inputId} className={styles.fileButton}>
            Upload file<span className="sr-only"> as a new document</span>
          </label>
        </div>
        {children}
      </div>
      <p id={limitsId} className={styles.limits}>
        Supported types: .txt, .md and .docx. Maximum size 1 MB. Images and tables are not kept.
      </p>
      {busy && <p className={styles.limits} role="status">Importing…</p>}
    </div>
  );
}

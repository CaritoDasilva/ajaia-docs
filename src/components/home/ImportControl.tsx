"use client";
import { useId, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { pickFile } from "@/lib/check-file";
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
  const [busy, setBusy] = useState(false);
  const toast = useToast();

  async function upload(file: File) {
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
    }
  }

  return (
    <div className={styles.actions}>
      <div className={styles.buttons}>
        <div>
          <input
            id={inputId}
            className={`sr-only ${styles.fileInput}`}
            type="file"
            accept=".txt,.md,.docx"
            aria-describedby={limitsId}
            disabled={busy}
            onChange={(event) => {
              const { file, problem } = pickFile(event.target, UPLOAD_EXTENSIONS, MAX_UPLOAD_BYTES);
              if (problem) toast.error(problem);
              else if (file) void upload(file);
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

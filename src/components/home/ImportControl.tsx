"use client";
import { useId, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { api, ApiClientError } from "@/components/api-client";

export function ImportControl() {
  const router = useRouter();
  const inputId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function upload(file: File) {
    setBusy(true);
    setError(null);
    try {
      const form = new FormData();
      form.append("file", file);
      const { id } = await api<{ id: string }>("/api/import", { method: "POST", body: form });
      router.push(`/documents/${id}`);
    } catch (e) {
      setError(e instanceof ApiClientError ? e.message : "Could not import this file. Try again.");
      setBusy(false);
    } finally {
      // Clear the picker so the same file can be chosen again after an error.
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  return (
    <div>
      <label htmlFor={inputId}>Upload a file as a new document</label>
      <p className="muted">
        Supported types: .txt, .md and .docx. Maximum size 1 MB. Images and tables are not kept.
      </p>
      <input
        ref={inputRef}
        id={inputId}
        type="file"
        accept=".txt,.md,.docx"
        disabled={busy}
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (file) void upload(file);
        }}
      />
      {busy && <span className="muted"> Importing…</span>}
      {error && <p className="error" role="alert">{error}</p>}
    </div>
  );
}

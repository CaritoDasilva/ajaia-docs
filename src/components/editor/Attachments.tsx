"use client";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import type { DocumentDetail, User } from "@/lib/contracts";
import { api, ApiClientError } from "@/components/api-client";
import { useToast } from "@/components/toast/ToastProvider";
import { useMounted } from "@/components/use-mounted";
import { fileProblem } from "@/lib/check-file";
import { ATTACHMENT_EXTENSIONS, MAX_ATTACHMENT_BYTES, MAX_ATTACHMENTS, type Attachment } from "@/lib/contracts";
import styles from "./editor.module.css";

const size = (bytes: number) =>
  bytes < 1024 ? `${bytes} B` : bytes < 1024 * 1024 ? `${Math.ceil(bytes / 1024)} KB` : "1 MB";

const message = (e: unknown, fallback: string) => (e instanceof ApiClientError ? e.message : fallback);

/** Files kept next to the document. They are not part of its text. */
export function Attachments({ documentId, role }: { documentId: string; role: DocumentDetail["role"] }) {
  const base = `/api/documents/${encodeURIComponent(documentId)}/attachments`;
  const headingId = useId();
  const limitsId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [list, setList] = useState<Attachment[] | null>(null);
  const [userId, setUserId] = useState<string | null>(null); // only needed to know what a non-owner may remove
  const [error, setError] = useState<string | null>(null); // the list could not be loaded
  const [uploading, setUploading] = useState(false);
  const [removing, setRemoving] = useState<ReadonlySet<string>>(new Set());
  const sending = useRef(false);
  const latest = useRef(0); // answers can arrive out of order: only the newest load counts
  const mounted = useMounted();
  const toast = useToast();

  const load = useCallback(async () => {
    const request = ++latest.current;
    setError(null);
    try {
      const [body, session] = await Promise.all([
        api<{ attachments: Attachment[] }>(base, { cache: "no-store" }),
        role === "owner" ? null : api<{ user: User | null }>("/api/session", { cache: "no-store" }),
      ]);
      if (!mounted.current || request !== latest.current) return;
      setUserId(session?.user?.id ?? null);
      setList(body.attachments);
    } catch (e) {
      if (mounted.current && request === latest.current) setError(message(e, "Check your connection."));
    }
  }, [base, role, mounted]);

  useEffect(() => {
    void load();
  }, [load]);

  async function attach(file: File) {
    if (sending.current) return;
    const problem = fileProblem(file, ATTACHMENT_EXTENSIONS, MAX_ATTACHMENT_BYTES);
    if (problem) {
      toast.error(problem);
      if (inputRef.current) inputRef.current.value = "";
      return;
    }
    sending.current = true;
    setUploading(true);
    try {
      const form = new FormData();
      form.append("file", file);
      const { attachment } = await api<{ attachment: Attachment }>(base, { method: "POST", body: form });
      if (!mounted.current) return;
      toast.success("File attached");
      setList((current) => current && [attachment, ...current.filter((item) => item.id !== attachment.id)]);
      void load();
    } catch (e) {
      if (mounted.current) toast.error(message(e, "Could not attach this file. Try again."));
    } finally {
      sending.current = false;
      if (mounted.current) setUploading(false);
    }
  }

  async function remove(attachment: Attachment) {
    setRemoving((ids) => new Set(ids).add(attachment.id));
    try {
      await api<void>(`${base}/${encodeURIComponent(attachment.id)}`, { method: "DELETE" });
      if (!mounted.current) return;
      toast.success("Attachment removed");
      setList((current) => current && current.filter((item) => item.id !== attachment.id));
      // The row and its button are gone: keep keyboard users in this section.
      document.getElementById(headingId)?.focus();
      void load();
    } catch (e) {
      if (!mounted.current) return;
      toast.error(message(e, "Could not remove this attachment. Try again."));
      void load(); // someone else may have removed it already
    } finally {
      if (mounted.current) setRemoving((ids) => new Set([...ids].filter((id) => id !== attachment.id)));
    }
  }

  return (
    <section className={`card ${styles.attachments}`} aria-labelledby={headingId}>
      <h2 id={headingId} tabIndex={-1}>
        Attachments
      </h2>
      <input
        ref={inputRef}
        type="file"
        hidden
        accept={ATTACHMENT_EXTENSIONS.join(",")}
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = "";
          if (file) void attach(file);
        }}
      />
      <button type="button" aria-describedby={limitsId} disabled={uploading} onClick={() => inputRef.current?.click()}>
        {uploading ? "Attaching…" : "Attach file"}
      </button>
      <p id={limitsId} className={styles.limits}>
        {ATTACHMENT_EXTENSIONS.join(", ")}. Up to 1 MB each, {MAX_ATTACHMENTS} files per document.
      </p>
      {error !== null && (
        <div role="alert">
          <p className="error">Could not load the attachments. {error}</p>
          <button type="button" onClick={() => void load()}>
            Try again
          </button>
        </div>
      )}
      {list === null ? (
        error === null && <p className="muted" role="status">Loading attachments...</p>
      ) : list.length === 0 ? (
        <p className="muted">No files attached yet.</p>
      ) : (
        <ul className={styles.files} aria-labelledby={headingId}>
          {list.map((item) => (
            <li key={item.id}>
              <span className={styles.fileInfo}>
                <span className={styles.fileName}>{item.name}</span>
                <span className={styles.limits}>
                  {size(item.size)} · {item.uploadedByName}
                </span>
              </span>
              <a href={`${base}/${encodeURIComponent(item.id)}`} download aria-label={`Download ${item.name}`}>
                Download
              </a>
              {(role === "owner" || item.uploadedById === userId) && (
                <button
                  type="button"
                  aria-label={`Remove ${item.name}`}
                  disabled={removing.has(item.id)}
                  onClick={() => void remove(item)}
                >
                  {removing.has(item.id) ? "Removing…" : "Remove"}
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { api, ApiClientError } from "@/components/api-client";

export function NewDocumentButton() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function create() {
    setBusy(true);
    setError(null);
    try {
      // The API expects a JSON body; an empty object uses the default title.
      const { id } = await api<{ id: string }>("/api/documents", {
        method: "POST",
        body: JSON.stringify({}),
      });
      router.push(`/documents/${id}`);
    } catch (e) {
      setError(e instanceof ApiClientError ? e.message : "Could not create a document. Try again.");
      setBusy(false);
    }
  }

  return (
    <div>
      <button type="button" className="primary" disabled={busy} onClick={() => void create()}>
        {busy ? "Creating…" : "New document"}
      </button>
      {error && <p className="error" role="alert">{error}</p>}
    </div>
  );
}

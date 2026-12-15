"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { api, ApiClientError } from "@/components/api-client";
import { useToast } from "@/components/toast/ToastProvider";

export function NewDocumentButton() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const toast = useToast();

  async function create() {
    setBusy(true);
    try {
      // The API expects a JSON body; an empty object uses the default title.
      const { id } = await api<{ id: string }>("/api/documents", {
        method: "POST",
        body: JSON.stringify({}),
      });
      router.push(`/documents/${id}`);
    } catch (e) {
      toast.error(e instanceof ApiClientError ? e.message : "Could not create a document. Try again.");
      setBusy(false);
    }
  }

  return (
    <div>
      <button type="button" className="primary" disabled={busy} onClick={() => void create()}>
        {busy ? "Creating…" : "New document"}
      </button>
    </div>
  );
}

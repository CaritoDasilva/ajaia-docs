"use client";
import type { Editor } from "@tiptap/react";
import { useEffect, useId, useRef, useState } from "react";
import { MAX_UPLOAD_BYTES, UPLOAD_EXTENSIONS, type DocNode } from "@/lib/contracts";
import { fileProblem } from "@/lib/check-file";
import { api, ApiClientError } from "@/components/api-client";
import { useToast } from "@/components/toast/ToastProvider";
import { useMounted } from "@/components/use-mounted";
import styles from "./editor.module.css";

/** Adds the text of a file to the open document, at the cursor. Autosave then saves it like typing. */
export function ImportIntoDraft({ editor, disabled }: { editor: Editor; disabled: boolean }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const limitsId = useId();
  const [busy, setBusy] = useState(false);
  const sending = useRef(false);
  const placedCursor = useRef(false);
  useEffect(() => {
    const placed = () => void (placedCursor.current = true);
    editor.on("focus", placed);
    return () => void editor.off("focus", placed);
  }, [editor]);
  const blocked = useRef(disabled); // read when the answer arrives, not when the file was chosen
  useEffect(() => {
    blocked.current = disabled;
  }, [disabled]);
  const mounted = useMounted();
  const toast = useToast();

  async function add(file: File) {
    if (sending.current || blocked.current) return;
    const problem = fileProblem(file, UPLOAD_EXTENSIONS, MAX_UPLOAD_BYTES);
    if (problem) {
      toast.error(problem);
      if (inputRef.current) inputRef.current.value = "";
      return;
    }
    sending.current = true;
    setBusy(true);
    try {
      const form = new FormData();
      form.append("file", file);
      const { content } = await api<{ content: DocNode }>("/api/convert", { method: "POST", body: form });
      if (!mounted.current || editor.isDestroyed) return;
      if (blocked.current) {
        toast.error("The file was not added: editing is turned off for this document.");
        return;
      }
      const nodes = editor.schema.nodeFromJSON(content);
      nodes.check(); // content the editor cannot hold must not switch it to "unreadable"
      // A single position, the end of any selection, so selected text is never replaced.
      // Until the user has placed the cursor it sits at the top; the file then goes after the text.
      const end = editor.state.doc.content.size;
      // An empty document is replaced, so no blank line is left above the file.
      const at = editor.isEmpty ? { from: 0, to: end } : placedCursor.current ? editor.state.selection.to : end;
      const added = editor.chain().focus().insertContentAt(at, nodes.content).run();
      if (added) toast.success("File content added");
      else toast.error("Could not add this file. Try again.");
    } catch (e) {
      if (mounted.current) toast.error(e instanceof ApiClientError ? e.message : "Could not add this file. Try again.");
    } finally {
      sending.current = false;
      if (mounted.current) setBusy(false);
    }
  }

  return (
    <div className={styles.importRow}>
      <input
        ref={inputRef}
        type="file"
        hidden
        accept={UPLOAD_EXTENSIONS.join(",")}
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = ""; // the same file can be chosen again
          if (file) void add(file);
        }}
      />
      <button type="button" aria-describedby={limitsId} disabled={disabled || busy} onClick={() => inputRef.current?.click()}>
        {busy ? "Importing…" : "Import file"}
      </button>
      <span id={limitsId} className={styles.limits}>
        .txt, .md or .docx, up to 1 MB. Added at the cursor. Images and tables are not kept.
      </span>
    </div>
  );
}

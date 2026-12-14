"use client";
import { EditorContent, useEditor } from "@tiptap/react";
import { useState } from "react";
import { EMPTY_DOC, type DocumentDetail } from "@/lib/contracts";
import { editorExtensions } from "@/lib/editor/extensions";
import { Toolbar } from "./Toolbar";
import styles from "./editor.module.css";

export function DocumentEditor({ detail }: { detail: DocumentDetail }) {
  // Content this version of the app cannot read must never be saved back: saving would drop it.
  const [unreadable, setUnreadable] = useState(false);
  const editor = useEditor({
    extensions: editorExtensions,
    content: detail.content.content?.length ? detail.content : EMPTY_DOC,
    immediatelyRender: false,
    enableContentCheck: true,
    onContentError: () => setUnreadable(true),
    editorProps: { attributes: { class: styles.content, "aria-label": "Document text" } },
  });

  if (!editor) return <p className="muted">Loading editor...</p>;

  return (
    <>
      <h1 className={styles.heading}>{detail.title}</h1>
      {unreadable ? (
        <p className="error" role="alert">
          Part of this document cannot be shown, so editing is turned off to keep it safe.
        </p>
      ) : (
        <>
          <Toolbar editor={editor} disabled={false} />
          <EditorContent editor={editor} />
        </>
      )}
    </>
  );
}

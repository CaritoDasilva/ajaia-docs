"use client";
import { EditorContent, useEditor } from "@tiptap/react";
import { useRef, useState } from "react";
import { EMPTY_DOC, type DocumentDetail } from "@/lib/contracts";
import { editorExtensions } from "@/lib/editor/extensions";
import { Autosaver } from "./autosaver";
import { TitleInput } from "./TitleInput";
import { Toolbar } from "./Toolbar";
import styles from "./editor.module.css";

export function DocumentEditor({ detail }: { detail: DocumentDetail }) {
  // Content this version of the app cannot read must never be saved back: saving would drop it.
  const [unreadable, setUnreadable] = useState(false);
  const [saver] = useState(() => new Autosaver(detail.id, detail));
  const [title, setTitle] = useState(detail.title);
  const savedTitle = useRef(detail.title); // last title handed to the saver

  function commitTitle() {
    const next = title.trim();
    if (!next) return setTitle(savedTitle.current); // an empty title is restored
    setTitle(next);
    if (next === savedTitle.current) return;
    savedTitle.current = next;
    saver.change({ title: next });
    void saver.flush();
  }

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
      <TitleInput value={title} readOnly={false} onChange={setTitle} onCommit={commitTitle} />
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

"use client";
import { EditorContent, useEditor } from "@tiptap/react";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { EMPTY_DOC, type DocNode, type DocumentDetail } from "@/lib/contracts";
import { editorExtensions } from "@/lib/editor/extensions";
import { openSaver } from "./autosaver";
import { SaveStatus } from "./SaveStatus";
import { TitleInput } from "./TitleInput";
import { Toolbar } from "./Toolbar";
import styles from "./editor.module.css";

export function DocumentEditor({ detail }: { detail: DocumentDetail }) {
  // Content this version of the app cannot read must never be saved back: saving would drop it.
  const [unreadable, setUnreadable] = useState(false);
  const [saver] = useState(() => openSaver(detail.id, detail));
  const save = useSyncExternalStore(saver.subscribe, saver.getState, saver.getState);
  const [title, setTitle] = useState(saver.local.title);

  function commitTitle() {
    const next = title.trim();
    if (!next) return setTitle(saver.local.title); // an empty title is restored
    setTitle(next);
    if (next === saver.local.title) return;
    saver.change({ title: next });
    void saver.flush();
  }

  // Leaving does not blur the title field, so commit it (and send everything) on the way out.
  const leave = useRef(() => {});
  useEffect(() => {
    leave.current = () => {
      commitTitle();
      void saver.flush();
    };
  });
  useEffect(() => {
    const beforeUnload = (event: BeforeUnloadEvent) => {
      const typed = document.activeElement?.getAttribute("aria-label") === "Document title";
      leave.current();
      if (typed && saver.dirty) event.preventDefault();
    };
    window.addEventListener("beforeunload", beforeUnload);
    return () => {
      window.removeEventListener("beforeunload", beforeUnload);
      leave.current();
    };
  }, [saver]);

  const editor = useEditor({
    extensions: editorExtensions,
    content: saver.local.content.content?.length ? saver.local.content : EMPTY_DOC,
    immediatelyRender: false,
    enableContentCheck: true,
    onContentError: () => setUnreadable(true),
    onUpdate: ({ editor, transaction }) => {
      if (transaction.docChanged) saver.change({ content: editor.getJSON() as DocNode });
    },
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
          <SaveStatus state={save} onRetry={() => void saver.flush()} />
          <Toolbar editor={editor} disabled={false} />
          <EditorContent editor={editor} />
        </>
      )}
    </>
  );
}

"use client";
import { EditorContent, useEditor } from "@tiptap/react";
import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { EMPTY_DOC, type DocNode, type DocumentDetail } from "@/lib/contracts";
import { useToast } from "@/components/toast/ToastProvider";
import { editorExtensions } from "@/lib/editor/extensions";
import { Attachments } from "./Attachments";
import { openSaver } from "./autosaver";
import { ConflictNotice } from "./ConflictNotice";
import { EditorBar } from "./EditorBar";
import { ImportIntoDraft } from "./ImportIntoDraft";
import { SaveStatus } from "./SaveStatus";
import { TitleInput } from "./TitleInput";
import { Toolbar } from "./Toolbar";
import styles from "./editor.module.css";

type Props = {
  detail: DocumentDetail;
  onReload: () => Promise<void>; // replaces the unsaved text with the latest saved version
  barStart: ReactNode;
  barEnd: ReactNode;
};

export function DocumentEditor({ detail, onReload, barStart, barEnd }: Props) {
  // Content this version of the app cannot read must never be saved back: saving would drop it.
  const [unreadable, setUnreadable] = useState(false);
  const [saver] = useState(() => openSaver(detail.id, detail));
  const save = useSyncExternalStore(saver.subscribe, saver.getState, saver.getState);
  const [title, setTitle] = useState(saver.local.title);

  const committedTitle = useRef(saver.local.title);

  // Typing counts as a change right away, so the status never says "Saved" over a new title.
  function typeTitle(value: string) {
    setTitle(value);
    const next = value.trim();
    if (next) saver.change({ title: next });
  }

  function commitTitle() {
    const next = title.trim() || committedTitle.current; // an empty title is restored
    setTitle(next);
    if (next === committedTitle.current && next === saver.local.title) return;
    committedTitle.current = next;
    if (next !== saver.local.title) saver.change({ title: next });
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

  // Changes save on their own. The button and Ctrl/Cmd+S send them right away and report the result.
  const toast = useToast();
  const stopReport = useRef(() => {});
  useEffect(() => () => stopReport.current(), []);
  function saveNow() {
    if (unreadable) return;
    const before = saver.getState();
    commitTitle();
    void saver.flush();
    stopReport.current();
    let unsubscribe = () => {};
    // flush() returns at once while another save is running, so watch the state for the outcome.
    const report = () => {
      const state = saver.getState();
      if (state.status === "saved" && !saver.dirty) toast.success("Document saved");
      else if (state.status === "error" && state !== before) toast.error(`Could not save. ${state.problem}`);
      else if (state.status !== "conflict") return; // still saving; a conflict has its own notice
      unsubscribe();
    };
    unsubscribe = saver.subscribe(report);
    stopReport.current = unsubscribe;
    report();
  }
  const saveShortcut = useRef(saveNow);
  useEffect(() => {
    saveShortcut.current = saveNow;
  });
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      // AltGr arrives as Ctrl+Alt on some keyboards, and there it types a character.
      if (!(event.ctrlKey || event.metaKey) || event.altKey || event.key.toLowerCase() !== "s") return;
      event.preventDefault(); // not the browser's "save page"
      saveShortcut.current();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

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

  const conflict = save.status === "conflict";
  useEffect(() => {
    editor?.setEditable(!conflict, false);
  }, [editor, conflict]);

  return (
    <>
      <EditorBar
        start={barStart}
        end={
          <>
            <button type="button" className="primary" title="Save (Ctrl+S)" disabled={!editor || unreadable || conflict} onClick={saveNow}>
              Save
            </button>
            {barEnd}
          </>
        }
      >
        {editor && (
          <>
            <TitleInput value={title} readOnly={conflict} onChange={typeTitle} onCommit={commitTitle} />
            {!unreadable && <SaveStatus state={save} onRetry={() => void saver.flush()} />}
          </>
        )}
      </EditorBar>
      <main className={styles.main}>
        {!editor ? (
          <p className="muted">Loading editor...</p>
        ) : unreadable ? (
          <>
            <p className="error" role="alert">
              Part of this document cannot be shown, so editing is turned off to keep it safe.
            </p>
            <ImportIntoDraft editor={editor} disabled />
          </>
        ) : (
          <>
            {conflict && <ConflictNotice onReload={onReload} />}
            <Toolbar editor={editor} disabled={conflict} />
            <ImportIntoDraft editor={editor} disabled={conflict} />
            <EditorContent editor={editor} />
          </>
        )}
        {editor && <Attachments documentId={detail.id} role={detail.role} />}
      </main>
    </>
  );
}

"use client";
import { isolateLines } from "@/lib/editor/lines";
import { useEditorState, type Editor } from "@tiptap/react";
import { Fragment, type ReactNode } from "react";
import styles from "./editor.module.css";

/** Headings and lists work on whole paragraphs, so limit them to the current line first. */
const onLine = (editor: Editor) =>
  editor
    .chain()
    .focus()
    .command(({ tr }) => {
      isolateLines(tr);
      return true;
    });

type Tool = {
  id: string;
  label: string;
  icon: ReactNode;
  isActive: (editor: Editor) => boolean;
  run: (editor: Editor) => void;
};

const heading = (level: 1 | 2 | 3): Tool => ({
  id: `h${level}`,
  label: `Heading ${level}`,
  icon: `H${level}`,
  isActive: (e) => e.isActive("heading", { level }),
  run: (e) => onLine(e).toggleHeading({ level }).run(),
});

function ListIcon({ path }: { path: string }) {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={path} />
    </svg>
  );
}

const TOOLS: Tool[] = [
  { id: "bold", icon: "B", label: "Bold", isActive: (e) => e.isActive("bold"), run: (e) => e.chain().focus().toggleBold().run() },
  { id: "italic", icon: "I", label: "Italic", isActive: (e) => e.isActive("italic"), run: (e) => e.chain().focus().toggleItalic().run() },
  { id: "underline", icon: "U", label: "Underline", isActive: (e) => e.isActive("underline"), run: (e) => e.chain().focus().toggleUnderline().run() },
  heading(1),
  heading(2),
  heading(3),
  { id: "bullet", icon: <ListIcon path="M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01" />, label: "Bulleted list", isActive: (e) => e.isActive("bulletList"), run: (e) => onLine(e).toggleBulletList().run() },
  { id: "ordered", icon: <ListIcon path="M10 6h10M10 12h10M10 18h10M4 5l1-.5V9M3.5 15.5c.5-1 2.5-1 2.5.3 0 .9-2.5 2.7-2.5 2.7H6" />, label: "Numbered list", isActive: (e) => e.isActive("orderedList"), run: (e) => onLine(e).toggleOrderedList().run() },
];

const GROUPS = [["bold", "italic", "underline"], ["h1", "h2", "h3"], ["bullet", "ordered"]];

export function Toolbar({ editor, disabled }: { editor: Editor; disabled: boolean }) {
  const active = useEditorState({ editor, selector: ({ editor }) => TOOLS.map((tool) => tool.isActive(editor)) });

  return (
    <div className={styles.toolbar} role="toolbar" aria-label="Text formatting">
      {GROUPS.map((group) => (
        <span key={group[0]} className={styles.toolGroup}>
          {TOOLS.map((tool, i) => (
            <Fragment key={tool.id}>
              {group.includes(tool.id) && (
                <button
                  type="button"
                  className={styles[tool.id]}
                  aria-label={tool.label}
                  title={tool.label}
                  aria-pressed={active[i]}
                  disabled={disabled}
                  onMouseDown={(event) => event.preventDefault()} // keep the text selection
                  onClick={() => tool.run(editor)}
                >
                  {tool.icon}
                </button>
              )}
            </Fragment>
          ))}
        </span>
      ))}
    </div>
  );
}

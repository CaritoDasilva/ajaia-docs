"use client";
import { useEditorState, type Editor } from "@tiptap/react";
import styles from "./editor.module.css";

type Tool = {
  id: string;
  label: string;
  isActive: (editor: Editor) => boolean;
  run: (editor: Editor) => void;
};

const heading = (level: 1 | 2 | 3): Tool => ({
  id: `h${level}`,
  label: `Heading ${level}`,
  isActive: (e) => e.isActive("heading", { level }),
  run: (e) => e.chain().focus().toggleHeading({ level }).run(),
});

const TOOLS: Tool[] = [
  { id: "bold", label: "Bold", isActive: (e) => e.isActive("bold"), run: (e) => e.chain().focus().toggleBold().run() },
  { id: "italic", label: "Italic", isActive: (e) => e.isActive("italic"), run: (e) => e.chain().focus().toggleItalic().run() },
  { id: "underline", label: "Underline", isActive: (e) => e.isActive("underline"), run: (e) => e.chain().focus().toggleUnderline().run() },
  heading(1),
  heading(2),
  heading(3),
  { id: "bullet", label: "Bulleted list", isActive: (e) => e.isActive("bulletList"), run: (e) => e.chain().focus().toggleBulletList().run() },
  { id: "ordered", label: "Numbered list", isActive: (e) => e.isActive("orderedList"), run: (e) => e.chain().focus().toggleOrderedList().run() },
];

export function Toolbar({ editor, disabled }: { editor: Editor; disabled: boolean }) {
  const active = useEditorState({ editor, selector: ({ editor }) => TOOLS.map((tool) => tool.isActive(editor)) });

  return (
    <div className={styles.toolbar} role="toolbar" aria-label="Text formatting">
      {TOOLS.map((tool, i) => (
        <button
          key={tool.id}
          type="button"
          aria-pressed={active[i]}
          disabled={disabled}
          onMouseDown={(event) => event.preventDefault()} // keep the text selection
          onClick={() => tool.run(editor)}
        >
          {tool.label}
        </button>
      ))}
    </div>
  );
}

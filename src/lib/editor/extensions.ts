// One schema for the browser editor AND the server-side import, so nothing is lost between them.
import StarterKit from "@tiptap/starter-kit";

export const editorExtensions = [StarterKit.configure({ heading: { levels: [1, 2, 3] } })];

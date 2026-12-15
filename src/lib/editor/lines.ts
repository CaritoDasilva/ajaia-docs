import { TextSelection, type Transaction } from "@tiptap/pm/state";

/**
 * Turns the line(s) under the selection into their own paragraph. Imported files
 * and Shift+Enter keep several lines in one paragraph, so without this a heading
 * or a list applied to one line would change all of them.
 */
export function isolateLines(tr: Transaction): void {
  const { from, to, $from, $to } = tr.selection;
  let before: number | undefined;
  $from.parent.forEach((child, offset) => {
    const pos = $from.start() + offset;
    if (child.type.name === "hardBreak" && pos < from) before = pos;
  });
  let after: number | undefined;
  $to.parent.forEach((child, offset) => {
    const pos = $to.start() + offset;
    if (after === undefined && child.type.name === "hardBreak" && pos >= to) after = pos;
  });
  if (before === undefined && after === undefined) return;

  // The later break first, so the earlier position stays valid.
  if (after !== undefined) tr.delete(after, after + 1).split(after);
  if (before !== undefined) tr.delete(before, before + 1).split(before);
  const shift = before === undefined ? 0 : 1;
  tr.setSelection(TextSelection.create(tr.doc, from + shift, to + shift));
}

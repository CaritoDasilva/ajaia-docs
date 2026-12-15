import { getSchema } from "@tiptap/core";
import { EditorState, TextSelection } from "@tiptap/pm/state";
import { describe, expect, it } from "vitest";
import { editorExtensions } from "../../src/lib/editor/extensions";
import { isolateLines } from "../../src/lib/editor/lines";
import { txtToDoc } from "../../src/lib/import/txt";

const schema = getSchema(editorExtensions);

/** Puts the selection on the given words of an imported text file and isolates those lines. */
function run(text: string, first: string, last = first) {
  const doc = schema.nodeFromJSON(txtToDoc(text));
  const find = (word: string) => {
    let at = -1;
    doc.descendants((node, pos) => {
      const i = node.text?.indexOf(word) ?? -1;
      if (i >= 0) at = pos + i;
    });
    return at;
  };
  const selection = TextSelection.create(doc, find(first), find(last) + last.length);
  const tr = EditorState.create({ doc, selection }).tr;
  isolateLines(tr);
  const paragraphs: string[] = [];
  tr.doc.forEach((node) => paragraphs.push(node.textBetween(0, node.content.size, "", "/")));
  return { paragraphs, selected: tr.doc.textBetween(tr.selection.from, tr.selection.to, "", "/") };
}

describe("isolateLines", () => {
  it("separates a middle line from the lines around it and keeps the selection", () => {
    expect(run("one\ntwo\nthree", "two")).toEqual({ paragraphs: ["one", "two", "three"], selected: "two" });
  });

  it("handles the first and the last line", () => {
    expect(run("one\ntwo\nthree", "one").paragraphs).toEqual(["one", "two/three"]);
    expect(run("one\ntwo\nthree", "three").paragraphs).toEqual(["one/two", "three"]);
  });

  it("keeps several selected lines together", () => {
    expect(run("one\ntwo\nthree\nfour", "two", "three").paragraphs).toEqual(["one", "two/three", "four"]);
  });

  it("leaves a paragraph without line breaks alone", () => {
    expect(run("only one line", "one")).toEqual({ paragraphs: ["only one line"], selected: "one" });
  });
});

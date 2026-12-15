import { describe, expect, it } from "vitest";
import { fileProblem, pickFile } from "../../src/lib/check-file";
import { routeIds } from "../../src/lib/params";

describe("routeIds", () => {
  it("passes ids this app can produce", () => {
    const params = { id: "0b9c2f4e-8a1d-4c55-9a53-2f6d0c1e7b10", userId: "ana" };
    expect(routeIds(params)).toBe(params);
  });

  it.each(["", "a".repeat(65), "a b", "../x", "a'--"])("answers 404 for %j", (id) => {
    expect(() => routeIds({ id: "ana", userId: id })).toThrow(expect.objectContaining({ status: 404 }));
  });
});

describe("fileProblem", () => {
  const types = [".txt", ".md"];

  it("accepts an allowed file, whatever the case of its extension", () => {
    expect(fileProblem({ name: "Notes.MD", size: 10 }, types, 100)).toBeNull();
  });

  it.each([
    [{ name: "a.exe", size: 1 }, "Only .txt, .md files are allowed"],
    [{ name: "noextension", size: 1 }, "Only .txt, .md files are allowed"],
    [{ name: "a.txt", size: 0 }, "This file is empty"],
    [{ name: "a.txt", size: 101 }, "Files must be 1 MB or smaller"],
  ])("explains why %j is refused", (file, problem) => {
    expect(fileProblem(file, types, 100)).toBe(problem);
  });
});

describe("pickFile", () => {
  const input = (...files: { name: string; size: number }[]) => ({ files, value: "C:\\fakepath" });

  it("returns an allowed file and clears the input", () => {
    const chosen = input({ name: "a.txt", size: 1 });
    expect(pickFile(chosen, [".txt"], 100)).toEqual({ file: { name: "a.txt", size: 1 }, problem: null });
    expect(chosen.value).toBe("");
  });

  it("returns only the reason for a refused file", () => {
    expect(pickFile(input({ name: "a.exe", size: 1 }), [".txt"], 100)).toEqual({
      file: null,
      problem: "Only .txt files are allowed",
    });
  });

  it("returns nothing when the picker was cancelled", () => {
    expect(pickFile(input(), [".txt"], 100)).toEqual({ file: null, problem: null });
    expect(pickFile({ files: null, value: "" }, [".txt"], 100)).toEqual({ file: null, problem: null });
  });
});

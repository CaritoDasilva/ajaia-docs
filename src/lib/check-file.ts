/** Why the server would refuse this file, or null. Checked in the browser to fail before uploading. */
export function fileProblem(
  file: { name: string; size: number },
  extensions: readonly string[],
  maxBytes: number,
): string | null {
  const dot = file.name.lastIndexOf(".");
  if (dot < 0 || !extensions.includes(file.name.slice(dot).toLowerCase())) {
    return `Only ${extensions.join(", ")} files are allowed`;
  }
  if (file.size === 0) return "This file is empty";
  if (file.size > maxBytes) return "Files must be 1 MB or smaller";
  return null;
}

/**
 * The file just chosen in a file input, or why it is refused. Clears the input,
 * so choosing the same file again still fires a change.
 */
export function pickFile<F extends { name: string; size: number }>(
  input: { files: ArrayLike<F> | null; value: string },
  extensions: readonly string[],
  maxBytes: number,
): { file: F | null; problem: string | null } {
  const file = input.files?.[0] ?? null; // read before clearing: that empties the list
  input.value = "";
  const problem = file && fileProblem(file, extensions, maxBytes);
  return { file: problem ? null : file, problem };
}

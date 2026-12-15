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

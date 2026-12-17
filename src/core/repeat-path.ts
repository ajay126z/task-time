export const DEFAULT_REPEAT_NOTE = "TaskTime Repeats.md";

/** Vault-relative Markdown files only. Never turn an absolute or parent path into a vault path. */
export function repeatNotePath(value: unknown): string {
  if (typeof value !== "string") return "";
  const path = value.trim();
  if (!path || /[\\:*?"<>|\p{Cc}]/u.test(path)) return "";
  if (path.split("/").some(part => !part || part.startsWith(".") || part.endsWith(".") || part !== part.trim())) return "";
  if (/\.md$/i.test(path)) return path;
  if (path.split("/").pop()?.includes(".")) return "";
  return path + ".md";
}

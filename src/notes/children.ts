import { fencedLines } from "./note";
export interface ChildItem {
  /** Line offset in the parent's raw Markdown; never persisted separately. */
  line: number;
  text: string;
  depth: number;
  marker: string;
  checked?: boolean;
}
export function readChildItems(raw: string[]): ChildItem[] {
  const fenced = fencedLines(raw.map((line) => line.trimStart()));
  const items: ChildItem[] = [];
  const levels: number[] = [];
  for (let line = 1; line < raw.length; line++) {
    if (fenced.has(line)) continue;
    const match = raw[line].match(/^(\s+)([-*+]|\d+[.)])\s+(?:\[([ xX])\]\s+)?(.*)$/);
    if (!match) continue;
    const indent = match[1].replace(/\t/g, "    ").length;
    while (levels.length && levels[levels.length - 1] > indent) levels.pop();
    if (!levels.length || levels[levels.length - 1] < indent) levels.push(indent);
    items.push({ line, text: match[4], depth: levels.length - 1, marker: match[2],
      ...(match[3] !== undefined ? { checked: match[3].toLowerCase() === "x" } : {}),
    });
  }
  return items;
}
export function toggleChild(raw: string[], line: number, done: boolean): string[] {
  if (!readChildItems(raw).some((item) => item.line === line && item.checked !== undefined)) throw new Error("This checklist item changed. Refresh before trying again.");
  return raw.map((text, index) => index === line
    ? text.replace(/^(\s+(?:[-*+]|\d+[.)])\s+\[)[ xX](\])/, `$1${done ? "x" : " "}$2`) : text);
}

/** Dialog Markdown stays inside its parent; untouched drafts are never normalized. */
export function nestedLines(markdown: string): string[] {
  const lines = markdown.replace(/\r\n?/g, "\n").split("\n");
  while (lines.length && !lines[lines.length - 1].trim()) lines.pop();
  if (!lines.some(line => line.trim())) return [];
  return lines.map(line => line.trim() ? `  ${line}` : "");
}

export function nestedDraft(raw: string[]): string {
  return raw.slice(1).map(line => line.replace(/^(?: {2}|\t)/, "")).join("\n");
}

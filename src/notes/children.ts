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
export const childIndent = "    ";

// Infer the outer level once so a deeper four-space line in a legacy list
// keeps its two-space offset relative to a two-space sibling.
function outerIndent(raw: string[], fallback = childIndent) {
  const children = raw.slice(1).filter(line => line.trim());
  if (children.length && children.every(line => line.startsWith("\t"))) return "\t";
  const spaces = children.map(line => line.match(/^ {2,}(?=\S)/)?.[0]).filter((s): s is string => !!s);
  return spaces.reduce((a, b) => a.length <= b.length ? a : b, spaces[0] ?? fallback);
}

export function nestedLines(markdown: string, raw: string[] = [], unit = childIndent): string[] {
  const lines = markdown.replace(/\r\n?/g, "\n").split("\n");
  while (lines.length && !lines[lines.length - 1].trim()) lines.pop();
  if (!lines.some(line => line.trim())) return [];
  const indent = outerIndent(raw, unit);
  return lines.map(line => line.trim() ? indent + line : "");
}

export function nestedDraft(raw: string[]): string {
  const indent = outerIndent(raw);
  return raw.slice(1).map(line => line.startsWith(indent) ? line.slice(indent.length)
    : line.replace(/^(?: {2}|\t)/, "")).join("\n");
}

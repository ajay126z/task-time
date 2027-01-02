import type { Activity, TimedTaskFormat } from "../core/types";
import { formatClock, toTime } from "../domain/plan";
export const DEFAULT_NOTE_HEADING = "TaskTime";

export type NoteBlock = Omit<Activity, "id">;

export type ClockFormat = "24h" | "12h";

const ITEM_RE = /^\s*(?:[-*+]|\d+[.)])\s+(?:\[([ xX])\]\s+)?(.+?)\s*$/;
const RANGE_RE =
  /^(\d{1,2}:\d{2}\s*(?:[AaPp][Mm])?)\s*(?:-|–|—|\bto\b)\s*(\d{1,2}:\d{2}\s*(?:[AaPp][Mm])?)\s*(.*)$/u;

function parseClock(token: string): number | null {
  const m = token.trim().match(/^(\d{1,2}):(\d{2})\s*([AaPp][Mm])?$/);
  if (!m) return null;
  const minutes = Number(m[2]);
  if (minutes > 59) return null;
  let hours = Number(m[1]);
  const suffix = m[3]?.toLowerCase();
  if (suffix) {
    if (hours < 1 || hours > 12) return null;
    hours = (hours % 12) + (suffix === "pm" ? 12 : 0);
  } else if (hours > 24 || (hours === 24 && minutes !== 0)) {
    return null; // 24:00 is allowed as an end-of-day timestamp
  }
  return hours * 60 + minutes;
}

export function parseNoteBlock(line: string, overnight = false): NoteBlock | null {
  const item = line.match(ITEM_RE);
  if (!item) return null;
  const done = item[1] === "x" || item[1] === "X";
  let rest = item[2];

  const prefix = rest.match(/^((?:#[\p{L}\p{N}_/-]+\s+)+)/u)?.[1] ?? "";
  if (prefix) rest = rest.slice(prefix.length);
  const range = rest.match(RANGE_RE);
  if (!range) return null;
  const start = parseClock(range[1]);
  let end = parseClock(range[2]);
  if (start === null || start >= 1440 || end === null) return null;
  if (overnight && end < start) end += 1440;
  if (end <= start) return null;

  rest = (prefix ? `${prefix.trim()} ` : "") + range[3];

  rest = rest.replace(/\s*<!--\s*tasktime:(?:(?!-->).)*-->\s*$/, "");

  const name = rest.trim();
  if (!name) return null;

  const timing = { name, start, duration: end - start };
  return item[1] === undefined ? { ...timing, plainBullet: true } : { ...timing, done };
}

export function formatNoteRange(block: NoteBlock, fmt: ClockFormat): string {
  const start = fmt === "12h" ? formatClock(block.start, "12h") : toTime(block.start);
  const endMin = block.start + block.duration;
  // 24:00 is unambiguous in both clock formats; 12h would give "12:00 AM".
  const end = endMin === 1440
    ? "24:00"
    : fmt === "12h" ? formatClock(endMin, "12h") : toTime(endMin);
  return `${start} - ${end}`;
}

function timedMarker(done: boolean, format: TimedTaskFormat): string {
  return done ? "[x] " : format === "bullet" ? "" : "[ ] ";
}

export function serializeNoteBlock(block: NoteBlock, fmt: ClockFormat, format: TimedTaskFormat = "checkbox"): string {
  const name = block.name.replace(/\s+/g, " ").trim() || "Activity";
  return `- ${timedMarker(!!block.done, format)}${formatNoteRange(block, fmt)} ${name}`;
}

function headingLevel(line: string): number {
  return line.match(/^(#{1,6})\s+/)?.[1].length ?? 0;
}

function isHeading(line: string, text: string): boolean {
  const m = line.match(/^#{1,6}\s+(.*?)\s*#*\s*$/);
  return !!m && m[1].toLowerCase() === text.trim().toLowerCase();
}

export function splitEol(text: string): { lines: string[]; eol: string } {
  if (text === "") return { lines: [], eol: "\n" };
  return { lines: text.split(/\r?\n/), eol: text.includes("\r\n") ? "\r\n" : "\n" };
}

/** Lines of the managed section body (excluding heading), or null. */
export function sectionLines(lines: string[], heading: string, includeSubheadings = true): { start: number; end: number } | null {
  const code = fencedLines(lines);
  const i = lines.findIndex((l, index) => !code.has(index) && isHeading(l, heading));
  if (i === -1) return null;
  const level = headingLevel(lines[i]);
  let end = lines.length;
  for (let j = i + 1; j < lines.length; j++) {
    if (code.has(j)) continue;
    const l = headingLevel(lines[j]);
    if (l && (!includeSubheadings || l <= level)) { end = j; break; }
  }
  return { start: i, end };
}


export function fencedLines(lines: string[]): Set<number> {
  const code = new Set<number>();
  let fence: { char: string; length: number } | null = null;
  lines.forEach((line, i) => {
    const marker = line.match(/^ {0,3}(`{3,}|~{3,})(.*)$/);
    if (marker) {
      code.add(i);
      if (!fence) fence = { char: marker[1][0], length: marker[1].length };
      else if (marker[1][0] === fence.char && marker[1].length >= fence.length && !marker[2].trim()) fence = null;
    } else if (fence) code.add(i);
  });
  return code;
}

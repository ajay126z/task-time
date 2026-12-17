import { repeatLink, withoutRepeatLink, withRepeatLink } from "./repeat-link";
import { readChildItems } from "./children";
import type { Activity, HeadingLevel, TimedTaskFormat } from "../core/types";
import { fencedLines, formatNoteRange, parseNoteBlock, sectionLines, serializeNoteBlock, splitEol } from "./note";
import type { ClockFormat } from "./note";

export interface NoteEntry extends Activity {
  line: number;
  end: number;
  raw: string[];
}
/** IDs identify an exact entry in this read, only in memory. */
export function readEntries(text: string, heading: string): NoteEntry[] {
  return readAllEntries(text, heading).filter((entry) => !entry.allDay);
}
/** Untimed top-level checkboxes anywhere in the Daily Note; timed entries use the configured heading. */
export function readAllEntries(text: string, heading: string): NoteEntry[] {
  const { lines } = splitEol(text);
  const section = sectionLines(lines, heading);

  const fenced = fencedLines(lines);
  const entries: NoteEntry[] = [];
  let frontmatterEnd = -1;
  if (lines[0]?.trim() === "---") {
    frontmatterEnd = lines.findIndex((line, index) => index > 0 && /^(---|\.\.\.)\s*$/.test(line));
    if (frontmatterEnd < 0) return [];
  }
  for (let i = frontmatterEnd + 1; i < lines.length; i++) {
    // Indented content belongs to the parent Markdown item, never a second task.
    if (fenced.has(i) || /^\s/.test(lines[i])) continue;
    const timed = parseNoteBlock(lines[i]);
    const checkbox = withoutRepeatLink(lines[i]).match(/^(?:[-*+]|\d+[.)])\s+\[([ xX])\]\s+(.+?)\s*$/);
    // An unsupported or invalid timed line is not silently reclassified as all-day.
    const timedPrefix = checkbox && /^(?:#[\p{L}\p{N}_/-]+\s+)*\d{1,2}:\d{2}/u.test(checkbox[2]);
    const parsed = timed && section && i > section.start && i < section.end ? timed
      : !timed && checkbox && !timedPrefix ? { name: checkbox[2], done: checkbox[1].toLowerCase() === "x", allDay: true, start: 0, duration: 0 } : null;
    if (!parsed) continue;
    let end = i + 1;
    let scan = end;
    while (scan < lines.length) {
      if (!lines[scan].trim()) { scan++; continue; }
      if (!/^(?:\t| {2,})/.test(lines[scan])) break;
      end = ++scan;
    }
    // IDs include the complete entry to reject stale UI events after a refresh.
    const raw = lines.slice(i, end);
    entries.push({ ...parsed, children: readChildItems(raw), id: `${i}:${raw.join("\n")}`, line: i, end, raw });
    i = end - 1;
  }
  return entries;
}
/** Allow unrelated edits, but never guess if the original task changed or became ambiguous. */
export function locateEntry(text: string, heading: string, original: NoteEntry): NoteEntry {
  const matches = readAllEntries(text, heading).filter((entry) => entry.raw.join("\n") === original.raw.join("\n"));
  if (matches.length !== 1) throw new Error("The task changed or is ambiguous in its Daily Note. Refresh before editing it.");
  return matches[0];
}
export function replaceEntry(text: string, entry: NoteEntry, replacement: string[] | null): string {
  const { lines, eol } = splitEol(text);
  lines.splice(entry.line, entry.end - entry.line, ...(replacement ?? []));
  return lines.join(eol);
}
export function editedLines(entry: NoteEntry, change: Activity, fmt: ClockFormat, format: TimedTaskFormat = entry.plainBullet ? "bullet" : "checkbox"): string[] {
  // A move or resize does not reinterpret child checklists, Tasks fields or prose.
  let line = change.allDay ? `- [${change.done ? "x" : " "}] ${change.name}` : serializeNoteBlock(change, fmt, format);
  if (change.allDay && !entry.allDay && change.name === entry.name) {
    // Remove only the scheduling range; preserve tags, list style, status and metadata verbatim.
    line = entry.raw[0].replace(/\d{1,2}:\d{2}\s*(?:[AaPp][Mm])?\s*(?:-|–|—|\bto\b)\s*\d{1,2}:\d{2}(?:\s*[AaPp][Mm])?\s*/, "");
    if (!/^(?:[-*+]|\d+[.)])\s+\[[ xX]\]/.test(line)) line = line.replace(/^((?:[-*+]|\d+[.)])\s+)/, "$1[ ] ");
  }
  if (change.name === entry.name && !!change.allDay === !!entry.allDay) {
    // Preserve leading tags, list style, block references and metadata positions.
    line = entry.raw[0];
    if (change.start !== entry.start || change.duration !== entry.duration) {
      const range = formatNoteRange(change, fmt);
      line = line.replace(/\d{1,2}:\d{2}\s*(?:[AaPp][Mm])?\s*(?:-|–|—|\bto\b)\s*\d{1,2}:\d{2}(?:\s*[AaPp][Mm])?/, () => range);
    }
    const convert = !change.allDay && !!entry.plainBullet !== (format === "bullet");
    if (convert || !!change.done !== !!entry.done) {
      // Replace only the status marker, retaining the original list prefix and range.
      const marker = !change.allDay && format === "bullet" ? "" : `[${change.done ? "x" : " "}] `;
      line = line.replace(/^((?:[-*+]|\d+[.)])\s+)(?:\[[ xX]\]\s+)?/, `$1${marker}`);
    }
  }
  const link = repeatLink(entry.raw[0]);
  if (link && !repeatLink(line)) line = withRepeatLink(line, link);
  return [line, ...entry.raw.slice(1)];
}
export function appendEntry(text: string, heading: string, raw: string[],
  format: { level: HeadingLevel; separator: boolean } = { level: 2, separator: false }): string {
  const { lines, eol } = splitEol(text);
  const section = sectionLines(lines, heading);
  if (!section) {
    const gap = text && !text.endsWith(eol + eol) ? (text.endsWith(eol) ? eol : eol + eol) : "";
    // Never start a blank note with a frontmatter delimiter or repeat a template divider.
    const last = format.separator ? text.trimEnd().split("\n").pop()?.trim() : "";
    const divider = last && !/^-{3,}$/.test(last) ? "---" + eol + eol : "";
    return text + gap + divider + "#".repeat(format.level) + " " + heading + eol + raw.join(eol) + eol;
  }
  let at = section.end;
  while (at > section.start + 1 && !lines[at - 1].trim()) at--;
  lines.splice(at, 0, ...raw);
  return lines.join(eol);
}

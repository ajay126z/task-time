import { readAllEntries } from "./note-store";
import type { NoteEntry } from "./note-store";
import { sectionLines, splitEol } from "./note";
/** Weekly tasks are scoped to the configured heading; dates in task text remain text. */
export function readWeeklyEntries(text: string, heading: string): NoteEntry[] {
  const section = sectionLines(splitEol(text).lines, heading);
  if (!section) return [];
  return readAllEntries(text, heading).filter(entry => entry.line > section.start && entry.line < section.end);
}
export function locateWeeklyEntry(text: string, heading: string, original: NoteEntry): NoteEntry {
  const matches = readWeeklyEntries(text, heading).filter(entry => entry.raw.join("\n") === original.raw.join("\n"));
  if (matches.length !== 1) throw new Error("The weekly task changed or is ambiguous. Refresh before moving it.");
  return matches[0];
}

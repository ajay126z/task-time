import type { Activity } from "../core/types";
import { fencedLines } from "../notes/note";
import { nestedDraft } from "../notes/children";
import type { NoteEntry } from "../notes/note-store";

export interface ActivityPreset {
  fromSelection?: boolean;
  start: number;
  duration: number;
  allDay?: boolean;
  name?: string;
  plainBullet?: boolean;
  nested?: string;
}

/** Only copy user content, never the original identity, completion or repeat linkage. */
export function duplicatePreset(task: Activity, start: number, siblings: Activity[] = []): ActivityPreset & { name: string } {
  const stripId = (text: string) => text.replace(/[ \t]+\^[\w-]+[ \t]*$/gm, "");
  const nested = task.repeat?.nested ?? nestedDraft((task as Partial<NoteEntry>).raw ?? []);
  const lines = nested.split("\n");
  const fenced = fencedLines(lines.map(line => line.trimStart()));
  const base = stripId(task.name);
  let name = base;
  if (task.allDay) {
    name = base + " (copy)";
    for (let i = 2; siblings.some(a => a.name === name); i++) name = base + " (copy " + i + ")";
  }
  return {
    name,
    start, duration: task.allDay ? 30 : task.duration, allDay: !!task.allDay,
    plainBullet: !!task.plainBullet,
    nested: lines.map((line, i) => fenced.has(i) ? line :
      stripId(line).replace(/^(\s*(?:[-*+]|\d+[.)])\s+\[)[xX]\]/, "$1 ]")).join("\n"),
  };
}

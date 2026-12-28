import type { TaskTimeData } from "../core/types";
import { replaceCategoryTags } from "../domain/activity-colors";
import { readAllEntries } from "./note-store";
import { readWeeklyEntries } from "./weekly-store";
import { parseRepeatRules } from "./repeat-rules";

export type CategorySource = "daily" | "weekly" | "rules";

export function updateCategoryText(text: string, source: CategorySource, data: TaskTimeData,
  replacements: ReadonlyMap<string, string>) {
  // Preserve even mixed line endings and the original Markdown list syntax.
  const lines = text.split("\n");
  const indices: number[] = [];
  if (source === "rules") {
    for (const rule of parseRepeatRules(text)) {
      if (rule.pending) throw new Error("Finish repeat recovery before updating category tags.");
      let i = rule.fieldStart;
      while (lines[i]?.trim()) i++;
      while (i < lines.length && !lines[i].trim()) i++;
      if (lines[i]?.trimEnd() !== rule.template.raw[0].trimEnd()) throw new Error("Cannot locate repeat template.");
      indices.push(i);
    }
  } else {
    const entries = source === "daily" ? readAllEntries(text, data.noteHeading) : readWeeklyEntries(text, data.weeklyTaskHeading);
    for (const entry of entries) indices.push(entry.line);
  }
  for (const i of indices) lines[i] = replaceCategoryTags(lines[i], replacements);
  return lines.join("\n");
}

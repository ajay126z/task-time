import type { TaskTimeData } from "../core/types";
import { sectionLines, splitEol } from "./note";
import { parseRepeatRules, type RepeatRule } from "./repeat-rules";

export type RepeatFormat = Pick<TaskTimeData, "repeatHeading" | "repeatHeadingLevel" | "repeatHeadingSeparator">;

/** Place new templates only. Existing rules remain discoverable anywhere in the note. */
export function insertRepeatRule(text: string, block: string, rule: RepeatRule, format: RepeatFormat) {
  const rules = parseRepeatRules(text);
  if (rules.some(item => item.id === rule.id)) throw new Error("That rule ID already exists. Choose another ID.");
  const { lines, eol } = splitEol(text);
  const heading = format.repeatHeading.replaceAll("{title}", () => rule.template.name);
  const body = lines[0]?.trim() === "---" ? lines.findIndex((line, i) => i > 0 && /^(---|\.\.\.)\s*$/.test(line)) + 1 : 0;
  const section = heading ? sectionLines(lines.slice(body), heading, false) : null;
  const start = section ? body + section.start + 1 : body;
  let at = section ? body + section.end : lines.length;
  // Keep the divider belonging to the following heading in front of it.
  if (at < lines.length) {
    while (at > start && !lines[at - 1].trim()) at--;
    if (at > start && /^-{3,}$/.test(lines[at - 1].trim())) {
      at--;
      while (at > start && !lines[at - 1].trim()) at--;
    }
  }
  // Slice the original so edits outside this section keep their line endings.
  let offset = text.length;
  if (at < lines.length) {
    offset = 0;
    for (let i = 0; i < at; i++) offset = text.indexOf("\n", offset) + 1;
  }
  const before = text.slice(0, offset);
  const last = before.trimEnd().split("\n").pop()?.trim();
  const divider = format.repeatHeadingSeparator && lines.slice(start, at).some(line => line.trim()) &&
    last && !/^-{3,}$/.test(last) ? "---" + eol + eol : "";
  const header = heading && !section ? "#".repeat(format.repeatHeadingLevel) + " " + heading + eol + eol : "";
  const gap = !before || /\n\r?\n$/.test(before) ? "" : before.endsWith("\n") ? eol : eol + eol;
  const tail = eol + (at < lines.length && lines[at].trim() ? eol : "") + text.slice(offset);
  const after = before + gap + divider + header + block.replaceAll("\n", eol) + tail;
  const parsed = parseRepeatRules(after);
  if (parsed.length !== rules.length + 1 || !parsed.some(item => item.id === rule.id)) {
    throw new Error("Check for an unclosed Markdown fence in the rules note.");
  }
  return after;
}

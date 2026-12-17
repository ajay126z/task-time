import { validActivityInput } from "../domain/activity-input";

export interface RepeatLink { id: string; date: string }
export const ruleId = /^[A-Za-z0-9][A-Za-z0-9_-]{0,79}$/;
export const isRepeatDate = (date: string) => validActivityInput(date, 0, 10);
export const occurrenceKey = (link: RepeatLink) => `${link.id}@${link.date}`;

// Keep Obsidian block IDs at the very end of a line.
const suffix = /\s+<!-- tasktime:repeat=([A-Za-z0-9_-]+);date=(\d{4}-\d{2}-\d{2}) -->(?=(?:\s+\^[\w-]+)?\s*$)/;
export function repeatLink(line: string): RepeatLink | undefined {
  if (!line.includes("<!-- tasktime:repeat=") || line.indexOf("<!-- tasktime:repeat=") !== line.lastIndexOf("<!-- tasktime:repeat=")) return undefined;
  const match = line.match(suffix);
  return match && ruleId.test(match[1]) && isRepeatDate(match[2]) ? { id: match[1], date: match[2] } : undefined;
}
export function withoutRepeatLink(line: string): string {
  return repeatLink(line) ? line.replace(suffix, "") : line;
}
export function withRepeatLink(line: string, link: RepeatLink): string {
  if (!ruleId.test(link.id) || !isRepeatDate(link.date) || line.includes("<!-- tasktime:repeat=")) {
    throw new Error("Invalid or duplicate repeat reference.");
  }
  const comment = ` <!-- tasktime:repeat=${link.id};date=${link.date} -->`;
  return line.replace(/(?:\s+\^[\w-]+)?\s*$/, tail => comment + tail);
}

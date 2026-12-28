import { categoryDisplay, compactBlockTitle } from "./activity-colors";
import type { ActivityColor, TaskPriority, TaskTimeData } from "../core/types";
export const DEFAULT_PRIORITY_TAGS = { high: "#priority/high", medium: "#priority/medium", low: "#priority/low" };

type Tags = Record<TaskPriority, string>;
const levels = ["high", "medium", "low"] as const;
export const TASKS_EMOJIS = { highest: "🔺", high: "⏫", medium: "🔼", low: "🔽", lowest: "⏬" };
const emojiLevels = Object.entries(TASKS_EMOJIS);
const precedence = [...Object.values(TASKS_EMOJIS), ...levels];

// Match standalone markers, leaving text inside links, comments and code alone.
function markers(title: string, tags: Tags) {
  const matches = [];
  const parts = /\[\[[^\]]*\]\]|<!--.*?-->|`[^`]*`|\[[^\]]*\]\([^)]*\)|\S+/gu;
  for (const match of title.matchAll(parts)) {
    const word = match[0].replace(/[\uFE0E\uFE0F]$/u, "");
    const emoji = emojiLevels.find(([, value]) => value === word);
    const level = emoji?.[0] ?? levels.find(key => tags[key] === word);
    if (word && level && (match.index === 0 || /\s/.test(title[match.index - 1]))) {
      matches.push({ level, value: emoji?.[1] ?? level, start: match.index, end: match.index + match[0].length });
    }
  }
  return matches;
}

export function priorityChoice(title: string, tags: Tags) {
  if (tags === NO_PRIORITY_TAGS) return;
  const found = markers(title, tags);
  for (const value of precedence) {
    const choice = found.find(item => item.value === value);
    if (choice) return choice;
  }
}

export function priorityFromTitle(title: string, tags: Tags) {
  return priorityChoice(title, tags)?.level;
}

function withoutPriority(title: string, tags: Tags) {
  for (const { start, end } of markers(title, tags).reverse()) {
    title = title.slice(0, start) + title.slice(end).trimStart();
  }
  return title.trim();
}

export function withPriority(title: string, choice: string, tags: Tags): string {
  if (tags === NO_PRIORITY_TAGS) return title;
  const marker = levels.find(level => level === choice);
  const value = marker ? tags[marker] : emojiLevels.find(([, emoji]) => emoji === choice)?.[1];
  if (choice && !value) return title;
  const clean = withoutPriority(title, tags);
  if (!value) return clean;
  // Keep block references at the end of the line.
  const suffix = clean.match(/(?:^|\s)(\^[\w-]+)$/)?.[1];
  return suffix ? [clean.slice(0, -suffix.length).trimEnd(), value, suffix].filter(Boolean).join(" ")
    : [clean, value].filter(Boolean).join(" ");
}

export function displayTaskName(title: string, tags?: Tags, event = false, colors?: ActivityColor[], showTags = true): string {
  const name = event || !tags || tags === NO_PRIORITY_TAGS ? title : withoutPriority(title, tags) || title;
  if (!showTags) return compactBlockTitle(name) || (event ? "Event" : "Task");
  return categoryDisplay(name, colors);
}

const NO_PRIORITY_TAGS: Record<TaskPriority, string> = { high: "", medium: "", low: "" };
/** Configuration affects presentation only; never remove tags from note text. */
export function effectivePriorityTags(settings: Pick<TaskTimeData, "prioritiesEnabled" | "priorityTags">): Record<TaskPriority, string> {
  return settings.prioritiesEnabled ? settings.priorityTags : NO_PRIORITY_TAGS;
}

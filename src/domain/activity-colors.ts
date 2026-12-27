import type { Activity, ActivityColor } from "../core/types";

const examples = [
  { tag: "#work", color: "#4789e6" }, { tag: "#meeting", color: "#9968da" },
  { tag: "#health", color: "#26976c" }, { tag: "#personal", color: "#d2a426" },
  { tag: "#break", color: "#e7833c" },
];

export function validActivityTag(value: string) {
  return /^#[\p{L}\p{N}_-]+(?:\/[\p{L}\p{N}_-]+)*$/u.test(value) && !/^#\d+$/.test(value);
}

export function activityColors(raw: unknown): ActivityColor[] {
  const result: ActivityColor[] = [];
  const seen = new Set<string>();
  const items: unknown[] = Array.isArray(raw) ? raw : examples;
  for (const item of items) {
    if (!item || typeof item !== "object" || !("tag" in item) || !("color" in item)) continue;
    const { tag, color } = item;
    if (typeof tag !== "string" || !validActivityTag(tag) || seen.has(tag.toLowerCase())) continue;
    if (typeof color !== "string" || !/^#[0-9a-f]{6}$/i.test(color)) continue;
    seen.add(tag.toLowerCase());
    result.push({ tag, color });
  }
  return result;
}

/** Mask links, comments and inline code without moving token offsets. */
function tagTokens(title: string) {
  const visible = title.replace(/<!--.*?-->|\[\[.*?\]\]|\[[^\]]*\]\([^)]*\)|`[^`]*`/gu, part => " ".repeat(part.length));
  return [...visible.matchAll(/#[\p{L}\p{N}_/-]+/gu)].filter(({ index, 0: word }) =>
    (!index || /\s/.test(title[index - 1])) && (index + word.length === title.length || /\s/.test(title[index + word.length])));
}

/** Match whole tags in the title only. Settings order determines precedence. */
export function activityColor(title: string, rules: ActivityColor[]) {
  const words = new Set(tagTokens(title).map(match => match[0].toLowerCase()));
  return rules.find(rule => words.has(rule.tag.toLowerCase()));
}

/** Explicit dropdown changes replace configured categories only. */
export function withCategory(title: string, tag: string, rules: ActivityColor[]) {
  if (tag && !rules.some(rule => rule.tag === tag)) return title;
  const categories = new Set(rules.map(rule => rule.tag.toLowerCase()));
  for (const match of tagTokens(title).reverse()) {
    if (!categories.has(match[0].toLowerCase())) continue;
    title = title.slice(0, match.index) + title.slice(match.index + match[0].length).trimStart();
  }
  const clean = title.trim();
  const id = clean.match(/(?:^|\s)(\^[\w-]+)$/u)?.[1];
  return [id ? clean.slice(0, -id.length).trimEnd() : clean, tag, id].filter(Boolean).join(" ");
}

/** Count the union of scheduled minutes per tag per visible date, independent of tile size. */
export function activitySummary(days: string[], plans: Record<string, Activity[]>, rules: ActivityColor[], from: number, to: number) {
  const colors = new Map<Activity, ActivityColor>();
  const totals = new Map<string, number>();
  for (const day of days) {
    const lastEnd = new Map<string, number>();
    for (const a of [...(plans[day] ?? [])].sort((x, y) => x.start - y.start)) {
      if (a.allDay || a.start >= to || a.start + a.duration <= from) continue;
      const rule = activityColor(a.name, rules);
      if (!rule) continue;
      colors.set(a, rule);
      const start = Math.max(from, a.start, lastEnd.get(rule.tag) ?? from);
      const end = Math.min(to, a.start + a.duration);
      if (end <= start) continue;
      totals.set(rule.tag, (totals.get(rule.tag) ?? 0) + end - start);
      lastEnd.set(rule.tag, end);
    }
  }
  return { colors, totals };
}

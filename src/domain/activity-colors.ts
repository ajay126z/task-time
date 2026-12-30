import type { Activity, ActivityColor } from "../core/types";

const examples = [
  { tag: "#task/work", color: "#4789e6" }, { tag: "#task/meeting", color: "#9968da" },
  { tag: "#task/health", color: "#26976c" }, { tag: "#task/personal", color: "#d2a426" },
  { tag: "#task/break", color: "#e7833c" },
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
    const aliases: unknown[] = "aliases" in item && Array.isArray(item.aliases) ? item.aliases : [];
    const name = "name" in item && typeof item.name === "string" ? item.name.trim() : "";
    const icon = "icon" in item && typeof item.icon === "string" && /^[\w:.-]{1,128}$/.test(item.icon) ? item.icon : "";
    result.push({ tag, color, ...(icon && { icon }), ...(name && !/[\r\n]/.test(name) ? { name } : {}), aliases: aliases.filter((a): a is string => typeof a === "string" && validActivityTag(a)) });
  }
  // Explicit tags take precedence when an old name is reused by another category.
  for (const rule of result) {
    rule.aliases = rule.aliases?.filter(tag => {
      if (seen.has(tag.toLowerCase())) return false;
      seen.add(tag.toLowerCase());
      return true;
    });
    if (!rule.aliases?.length) delete rule.aliases;
  }
  return result;
}

export function categoryLabel({ name, tag }: Pick<ActivityColor, "name" | "tag">) {
  if (name?.trim()) return name.trim();
  const words = tag.slice(1).split("/").pop()!.replace(/[-_]+/g, " ");
  return words.charAt(0).toUpperCase() + words.slice(1);
}

export function categoryRoot(value: unknown) {
  const tag = typeof value === "string" ? normalizeActivityTag(value) : "";
  return validActivityTag(tag) && !tag.includes("/") ? tag : "";
}

/** Suggest a nested tag only until the user takes ownership of the tag field. */
export function suggestActivityTag(name: string, root = "#task") {
  const slug = name.trim().toLowerCase().replace(/[^\p{L}\p{N}_]+/gu, "-").replace(/^-|-$/g, "");
  return slug ? (categoryRoot(root) || "#task") + "/" + slug : "";
}

export function normalizeActivityTag(input: string) {
  const tag = input.trim();
  return tag && !tag.startsWith("#") ? "#" + tag : tag;
}

/** Build the whole batch before changing any saved rules. */
export function categoryBatch(rows: (ActivityColor & { original?: ActivityColor })[]) {
  const seen = new Set<string>();
  const rules: ActivityColor[] = [];
  for (const { original, name, tag: input, color, icon } of rows) {
    const tag = normalizeActivityTag(input);
    if (!tag && !original && !name?.trim()) continue;
    if (name && /[\r\n]/.test(name)) return { error: "Enter a single line for the category name." };
    if (!validActivityTag(tag)) return { error: "Enter a single tag such as #task/work in each category." };
    if (tag !== original?.tag && tag.split("/").length > 3) {
      return { error: "Use at most two levels below the root, such as #task/work/meetings." };
    }
    if (seen.has(tag.toLowerCase())) return { error: "Duplicate category tag " + tag };
    seen.add(tag.toLowerCase());
    rules.push({ tag, name, color, icon, aliases: original ? [original.tag, ...original.aliases ?? []] : [] });
  }
  return { rules: activityColors(rules) };
}

function ruleTags(rule: ActivityColor) {
  return [rule.tag, ...rule.aliases ?? []].map(tag => tag.toLowerCase());
}

/** Mask links, comments and inline code without moving token offsets. */
function tagTokens(title: string) {
  const visible = title.replace(/<!--.*?-->|\[\[.*?\]\]|\[[^\]]*\]\([^)]*\)|`[^`]*`/gu, part => " ".repeat(part.length));
  return [...visible.matchAll(/#[\p{L}\p{N}_/-]+/gu)].filter(({ index, 0: word }) =>
    (!index || /\s/.test(title[index - 1])) && (index + word.length === title.length || /\s/.test(title[index + word.length])));
}

/** Preserve Markdown links, code, issue numbers and inline hashes in compact labels. */
export function compactBlockTitle(title: string) {
  for (const match of tagTokens(title).reverse()) {
    if (/^#\d+$/.test(match[0])) continue;
    title = title.slice(0, match.index) + title.slice(match.index + match[0].length).trimStart();
  }
  return title.trim();
}

/** Replace only complete, unmasked tokens. Never re-scan a replacement. */
export function replaceCategoryTags(line: string, replacements: ReadonlyMap<string, string>) {
  for (const match of tagTokens(line).reverse()) {
    const tag = replacements.get(match[0].toLowerCase());
    if (tag) line = line.slice(0, match.index) + tag + line.slice(match.index + match[0].length);
  }
  return line;
}

/** Match whole tags in the title only. Settings order determines precedence. */
export function activityColor(title: string, rules: ActivityColor[]) {
  const words = new Set(tagTokens(title).map(match => match[0].toLowerCase()));
  return rules.find(rule => ruleTags(rule).some(tag => words.has(tag)));
}

/** Explicit dropdown changes replace configured categories only. */
export function withCategory(title: string, tag: string, rules: ActivityColor[]) {
  if (tag && !rules.some(rule => rule.tag === tag)) return title;
  const categories = new Set(rules.flatMap(ruleTags));
  for (const match of tagTokens(title).reverse()) {
    if (!categories.has(match[0].toLowerCase())) continue;
    title = title.slice(0, match.index) + title.slice(match.index + match[0].length).trimStart();
  }
  const clean = title.trim();
  const id = clean.match(/(?:^|\s)(\^[\w-]+)$/u)?.[1];
  return [id ? clean.slice(0, -id.length).trimEnd() : clean, tag, id].filter(Boolean).join(" ");
}

/** Render category names once. Keep the Markdown title intact for editing. */
export function categoryParts(title: string, rules?: ActivityColor[]) {
  if (!rules?.length) return { name: title, categories: [] };
  const tokens = tagTokens(title);
  const labels = new Map<string, ActivityColor>();
  for (const match of tokens.reverse()) {
    const rule = rules.find(r => ruleTags(r).includes(match[0].toLowerCase()));
    if (!rule) continue;
    labels.set(categoryLabel(rule), rule);
    title = title.slice(0, match.index) + title.slice(match.index + match[0].length).trimStart();
  }
  const name = labels.size ? title.trim() : title;
  const categories = [...labels.values()].reverse().filter(rule => categoryLabel(rule).toLowerCase() !== name.toLowerCase());
  return { name, categories };
}

export function categoryDisplay(title: string, rules?: ActivityColor[]) {
  const { name, categories } = categoryParts(title, rules);
  return [name, ...categories.map(categoryLabel)].filter(Boolean).join(" · ");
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

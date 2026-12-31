import type { ActivityColor } from "../core/types";

export interface CategoryNode {
  parent?: CategoryNode;
  segment: string;
  removed: boolean;
  tag: string;
}

export type DropZone = "before" | "inside" | "after" | "outside";
export function dropZone(fraction: number, outdent: boolean): DropZone {
  return outdent ? "outside" : fraction < .25 ? "before" : fraction > .75 ? "after" : "inside";
}

/** A flat, parent-first draft. A destination is an insertion slot in the list after extraction. */
export function destination<T extends CategoryNode & { parent?: T }>(list: T[], source: T, target: T, zone: DropZone, expanded: boolean) {
  const children = (item: T) => list.filter(x => x.parent === item);
  if (!list.includes(source) || !list.includes(target) || source.removed || target.removed || target.parent === source || (target === source && zone !== "outside")) return;
  const group = [source, ...children(source)];
  const rest = list.filter(item => !group.includes(item));
  let parent: T | undefined = target.parent;
  let at = rest.indexOf(target);
  if (zone === "outside") {
    if (!parent) return;
    at = rest.indexOf(parent) + 1 + rest.filter(x => x.parent === parent).length;
    parent = undefined;
  } else if (zone === "inside") {
    if (target.parent) return;
    parent = target;
    at += 1 + rest.filter(x => x.parent === target).length;
  } else if (zone === "after") {
    at++;
    if (expanded && children(target).length) parent = target;
    else at += children(target).length;
  }
  if (parent && (parent.removed || group.length > 1 || parent.tag.split("/").length !== 2)) return;
  if (rest.some(x => !x.removed && x.parent === parent && x.segment.trim().toLowerCase() === source.segment.trim().toLowerCase())) return;
  rest.splice(at, 0, ...group);
  return { parent, order: rest, group };
}

/** Preflight all old paths before saving. Chained replacements would be unsafe to retry. */
export function stageCategories(rules: ActivityColor[], originals: (ActivityColor | undefined)[]) {
  const live = new Set(rules.map(rule => rule.tag.toLowerCase()));
  const seen = new Set<string>();
  return rules.map((rule, index) => {
    const old = originals[index];
    const pendingTags = (old ? [old.tag, ...old.pendingTags ?? []] : []).filter(tag => {
      const key = tag.toLowerCase();
      if (tag === rule.tag) return false;
      if ((live.has(key) && key !== rule.tag.toLowerCase()) || seen.has(key)) {
        throw new Error("Tag " + tag + " is still in use. Finish moving it before reusing it.");
      }
      seen.add(key);
      return true;
    });
    const id = old?.id ?? crypto.randomUUID();
    const staged: ActivityColor = { ...rule, id };
    if (pendingTags.length) staged.pendingTags = pendingTags;
    else delete staged.pendingTags;
    return staged;
  });
}

export function remapShortcuts(tags: string[], rules: ActivityColor[]) {
  const paths = new Map<string, string>();
  for (const rule of rules) {
    for (const tag of [rule.tag, ...rule.pendingTags ?? []]) paths.set(tag.toLowerCase(), rule.tag);
  }
  return [...new Set(tags.map(tag => paths.get(tag.toLowerCase())).filter((tag): tag is string => !!tag))];
}

/** A filter can point to one category or the entire branch, including its direct bookings. */
export function remapFilter(key: string | undefined, before: ActivityColor[], after: ActivityColor[]) {
  if (!key) return key;
  const path = key.replace("/*", "");
  const previous = before.find(rule => rule.tag === path);
  if (!previous) return key;
  const next = after.find(rule => previous.id ? rule.id === previous.id :
    rule.tag === path || rule.pendingTags?.includes(path));
  if (!next) return undefined;
  const group = key.endsWith("/*") && after.some(rule => rule.tag.toLowerCase().startsWith(next.tag.toLowerCase() + "/"));
  return next.tag + (group ? "/*" : "");
}

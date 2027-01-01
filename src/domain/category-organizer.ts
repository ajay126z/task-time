import { categoryDepth } from "./activity-colors";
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

export function below(node: CategoryNode, ancestor: CategoryNode) {
  for (let p = node.parent; p; p = p.parent) if (p === ancestor) return true;
  return false;
}

export function level(node: CategoryNode) {
  let depth = 1;
  for (let p = node.parent; p; p = p.parent) depth++;
  return depth;
}

/** Extract the whole subtree before computing the insertion slot. */
export function destination<T extends CategoryNode & { parent?: T }>(list: T[], source: T, target: T, zone: DropZone, expanded: boolean, depth = 2) {
  if (!list.includes(source) || !list.includes(target) || source.removed || target.removed ||
      below(target, source) || (target === source && zone !== "outside")) return;
  const group = list.filter(item => item === source || below(item, source));
  const rest = list.filter(item => !group.includes(item));
  const after = (node: T) => rest.indexOf(node) + 1 + rest.filter(item => below(item, node)).length;
  let parent: T | undefined = target.parent;
  let at = rest.indexOf(target);
  if (zone === "outside") {
    if (!parent) return;
    while (parent.parent) parent = parent.parent;
    at = after(parent);
    parent = undefined;
  } else if (zone === "inside") {
    parent = target;
    at = after(target);
  } else if (zone === "after") {
    if (expanded && rest.some(item => item.parent === target)) {
      parent = target;
      at++;
    } else at = after(target);
  }
  if (parent && (parent.removed || parent.tag.split("/").length !== level(parent) + 1)) return;
  const height = Math.max(...group.map(level)) - level(source) + 1;
  if (parent !== source.parent && height + (parent ? level(parent) : 0) > categoryDepth(depth)) return;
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

/** Fill the first eight slots until the user customizes Favorites. Never trim existing choices. */
export function updatedHiddenCategories(hidden: string[], order: string[], rules: ActivityColor[], originals: (ActivityColor | undefined)[]) {
  const next = remapShortcuts(hidden, rules);
  let slots = hidden.length || order.length ? 0 : 8 - originals.filter(Boolean).length;
  rules.forEach((rule, i) => {
    if (!originals[i] && slots-- <= 0) next.push(rule.tag);
  });
  return next;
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

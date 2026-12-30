import type { ActivityColor } from "../core/types";
import { categoryLabel, categoryTree } from "./activity-colors";

interface Amount { tag: string; name: string; color?: string; minutes: number; previous?: number }
export interface CategoryGroup extends Amount {
  previous: number;
  children: CategoryGroup[];
}

/** Aggregate after overlap clipping. Group keys cannot collide with real Markdown tags. */
export function categoryGroups(items: Amount[], rules: ActivityColor[]) {
  const leaves = new Map(items.map(item => [item.tag, { ...item, previous: item.previous ?? 0, children: [] }]));
  const groups: CategoryGroup[] = [];
  for (const { rule, children } of categoryTree(rules)) {
    if (!children.length) continue;
    const members: CategoryGroup[] = [];
    for (const child of [...children, rule]) {
      const item = leaves.get(child.tag);
      if (!item) continue;
      leaves.delete(child.tag);
      members.push(child === rule ? { ...item, name: item.name + " only" } : item);
    }
    if (members.length) groups.push({
      tag: rule.tag + "/*", name: categoryLabel(rule), color: rule.color, children: members,
      minutes: members.reduce((sum, item) => sum + item.minutes, 0),
      previous: members.reduce((sum, item) => sum + item.previous, 0),
    });
  }
  return [...groups, ...leaves.values()].sort((a, b) => b.minutes - a.minutes || b.previous - a.previous);
}

export function groupMinutes(item: CategoryGroup, amounts: ReadonlyMap<string, number>) {
  if (!item.children.length) return amounts.get(item.tag) ?? 0;
  return item.children.reduce((sum, child) => sum + (amounts.get(child.tag) ?? 0), 0);
}

/** Keep the legend to one level at a time, with the parent as a way back. */
export function legendBranch(groups: CategoryGroup[], selected?: string) {
  return groups.find(group => group.children.length &&
    (group.tag === selected || group.children.some(child => child.tag === selected)));
}

export function categoryMatches(filter: string | undefined, tag: string | undefined) {
  if (!filter) return true;
  if (!filter.endsWith("/*")) return filter === tag;
  const parent = filter.slice(0, -2).toLowerCase();
  const value = tag?.toLowerCase();
  return value === parent || (!!value && value.startsWith(parent + "/") && value.split("/").length === 3);
}

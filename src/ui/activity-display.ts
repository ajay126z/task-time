import type { Activity, ActivityDisplay, ActivityColor, TaskPriority } from "../core/types";
import { activityColor } from "../domain/activity-colors";
import { displayTaskName } from "../domain/priority";
import { addCategoryIcon } from "./category-icon";
import { renderTaskTitle, type OpenTaskLink } from "./task-links";

/** Use title words rather than tag paths or the target of an aliased wikilink. */
export function blockInitials(title: string): string {
  const clean = title.replace(/\[\[([^\]]+)\]\]/gu, (_, link: string) =>
    link.split("|")[1] ?? link.split("/").pop() ?? link).replace(/(?:^|\s)#[^\s]+/gu, " ");
  const words = clean.match(/[\p{L}\p{N}][\p{L}\p{N}\p{M}]*/gu);
  if (!words) return Array.from(clean.trim() || title.trim())[0] ?? "";
  return words.slice(0, 2).map(word => word.match(/^.\p{M}*/u)?.[0]).join("").toLocaleUpperCase();
}

export function indicator(activity: Pick<Activity, "done" | "plainBullet">, options: Partial<ActivityDisplay>) {
  if (activity.plainBullet) return options.showBlockEventDiamond ? "◆" : "";
  switch (options.blockTaskStatus) {
    case "checkbox": return activity.done ? "☑" : "☐";
    case "dot": return activity.done ? "●" : "○";
    case "none": return "";
    default: return activity.done ? "✓" : "";
  }
}


type Entry = Pick<Activity, "name" | "plainBullet" | "done">;
type Options = Partial<ActivityDisplay> & { priorityTags?: Record<TaskPriority, string>; activityColors?: ActivityColor[] };

export function decorateTitle(host: HTMLElement, entry: Entry, options: Options) {
  if (entry.done && !entry.plainBullet && options.strikeCompletedTitles) host.addClass("tt-strike");
  if (options.blockLabelMode === "none" || options.blockLabelMode === "text") return false;
  const rule = options.activityColors && activityColor(entry.name, options.activityColors);
  if (!rule?.icon || !addCategoryIcon(host, rule.icon)) return false;
  host.addClass("tt-title-icon");
  host.style.setProperty("--tt-icon-color", rule.color);
  return true;
}

export function calendarTitle(host: HTMLElement, entry: Entry, options: Options, open?: OpenTaskLink, readable = false) {
  const mode = options.blockLabelMode ?? "both";
  if (!readable && mode === "none") {
    host.addClass("tt-no-label");
    return;
  }
  if (readable && entry.done && options.softenCompletedBlocks) host.addClass("tt-soft");
  const title = displayTaskName(entry.name, options.priorityTags, entry.plainBullet, options.activityColors, options.showBlockTags);
  if (readable || mode !== "icon") renderTaskTitle(host, title, open);
  const icon = decorateTitle(host, entry, options);
  const status = indicator(entry, options);
  if (status && mode !== "none") host.setAttribute("data-tt-status", status);
  if (!icon && !readable) {
    const initials = blockInitials(title);
    if (mode === "icon") host.textContent = initials;
    else host.setAttribute("data-tt-initials", initials);
  }
}

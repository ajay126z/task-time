import { compactHours, mobileUI } from "../mobile";
import { setIcon } from "obsidian";
import { categoryGroups, groupMinutes, type CategoryGroup } from "../../domain/category-groups";
import { cycleStats, scheduledChange, weekAllocation, type cyclePeriod } from "../../domain/cycle";
import { formatDuration, parseKey } from "../../domain/plan";
import { weekNumber } from "../../domain/weekly";
import type { PlannerContext } from "./context";
import type { CycleDisplay, drawCycle } from "./cycle";
import { iconButton } from "./icon-button";
import { PlannerTaskLists } from "./task-lists";

type Stats = ReturnType<typeof cycleStats>;
const short = new Intl.DateTimeFormat(undefined, { day: "numeric", month: "short" });
const long = new Intl.DateTimeFormat(undefined, { weekday: "short", day: "numeric", month: "short", year: "numeric" });

export function changeLabel(change: ReturnType<typeof scheduledChange>) {
  if (change === undefined) return "";
  return change === "new" ? "New" : (change > 0 ? "+" : "") + change + "%";
}

export function shareLabel(minutes: number, total: number) {
  const percent = Math.round(100 * minutes / total);
  return percent === 0 ? "<1%" : percent === 100 && minutes < total ? ">99%" : percent + "%";
}

export function drawAllocation(root: HTMLElement, stats: Stats, days?: string[], highlight?: { tag?: string; toggle(tag: string): void }, scope = days ? "Week" : "Cycle", display?: CycleDisplay, offset = 0) {
  const items = days ? weekAllocation(stats, days).sort((a, b) => b.minutes - a.minutes) : stats.allocation;
  const total = items.reduce((sum, item) => sum + item.minutes, 0);
  if (!total) {
    if (days) root.createDiv({ cls: "tasktime-cycle-caption", text: "No scheduled time in the selected hours." });
    return;
  }
  const groups = days ? categoryGroups(items, stats.rules) : stats.groups;
  const compact = root.classList.contains("tasktime-cycle-overview");
  const section = root.createDiv({ cls: "tasktime-cycle-distribution" });
  section.createEl("h5", { text: compact ? "Categories" : scope + " by category" });
  if (compact) {
    section.addClass("is-compact-distribution");
    const strip = section.createDiv({ cls: "tasktime-allocation-strip", attr: { "aria-hidden": "true" } });
    for (const group of groups) {
      if (!group.minutes) continue;
      const part = strip.createSpan();
      part.style.setProperty("--tt-weight", String(group.minutes));
      if (group.color) part.style.setProperty("--tt-tint", group.color);
    }
  }
  const open = display ? display.openGroups ??= new Set<string>() : new Set<string>();
  function renderItem(host: HTMLElement, item: CategoryGroup, parent?: CategoryGroup) {
    const base = parent?.minutes ?? total;
    const row = host.createDiv({ cls: "tasktime-cycle-allocation" });
    if (item.color) row.style.setProperty("--tt-tint", item.color);
    const label = row.createSpan({ cls: "tasktime-tree-label" });
    const name = label.createEl(highlight || parent || item.children.length ? "button" : "span", { cls: "tasktime-cycle-category", text: item.name });
    if (highlight) {
      name.setAttribute("aria-pressed", String(highlight.tag === item.tag));
      name.setAttribute("aria-label", "Filter daily and weekly hours by " + item.name);
      name.setAttribute("data-tt-nav", "week-category-" + stats.filters.findIndex(entry => entry.tag === item.tag));
      name.onclick = () => highlight.toggle(item.tag);
    }
    if (!compact) {
      const line = row.createDiv({ attr: { "aria-hidden": "true" } });
      line.style.setProperty("--tt-share", (100 * item.minutes / base) + "%");
    }
    const duration = formatDuration(item.minutes).replace("hr", "h");
    if (compact && !mobileUI(root.ownerDocument)) {
      const label = row.createSpan({ cls: "tasktime-cycle-duration" });
      label.createSpan({ cls: "tasktime-full-time", text: duration });
      label.createSpan({ cls: "tasktime-short-time", text: compactHours(item.minutes) });
    } else row.createSpan({ cls: "tasktime-cycle-duration", text: duration });
    row.createSpan({ cls: "tasktime-cycle-share", text: shareLabel(item.minutes, base) });
    if (!parent && !item.children.length) {
      label.addClass("is-leaf");
      return;
    }
    const key = scope + item.tag;
    const body = host.createDiv({ cls: "tasktime-tree-body" });
    const combined = compact && !highlight;
    const toggle = combined ? name : label.createEl("button", { cls: "tasktime-tree-toggle", type: "button",
      attr: { "aria-label": (!item.children.length ? "Statistics for " : "Subcategories of ") + item.name } });
    if (!compact) label.prepend(toggle);
    const chevron = combined ? name.createSpan({ attr: { "aria-hidden": "true" } }) : toggle;
    const sync = () => {
      body.hidden = !open.has(key);
      toggle.setAttribute("aria-expanded", String(!body.hidden));
      if (compact) setIcon(chevron, body.hidden ? "chevron-right" : "chevron-down");
      else toggle.textContent = body.hidden ? "▸" : "▾";
      if (!highlight) name.setAttribute("aria-expanded", String(!body.hidden));
      if (!body.hidden && !body.children.length) populate();
    };
    toggle.onclick = () => {
      if (body.hidden) open.add(key);
      else open.delete(key);
      sync();
    };
    sync();
    if (!highlight && !combined) name.onclick = () => toggle.click();
    function populate() {
      if (item.children.length || !parent) {
        body.createDiv({ cls: "tasktime-cycle-caption", text: "Share of " + item.name });
        for (const child of item.children) renderItem(body, child, item);
        return;
      }
      body.createDiv({ cls: "tasktime-cycle-caption", text: shareLabel(item.minutes, base) + " of " + parent.name +
        " · " + shareLabel(item.minutes, total) + " of " + scope.toLowerCase() });
      if (days) return;
      const dates = [...stats.rows.keys()];
      const weeks = Math.ceil((dates.length + offset) / 7);
      body.createDiv({ cls: "tasktime-cycle-caption", text: "Average per displayed week · " + formatDuration(Math.round(item.minutes / weeks)) });
      for (let start = -offset; start < dates.length; start += 7) {
        const week = dates.slice(Math.max(0, start), start + 7);
        const minutes = week.reduce((sum, day) => {
          const entry = stats.rows.get(day)!;
          return sum + (entry.included ? groupMinutes(item, entry.categories) : 0);
        }, 0);
        const detail = body.createDiv({ cls: "tasktime-tree-week" });
        detail.createSpan({ text: short.format(parseKey(week[0])) + " – " + short.format(parseKey(week[week.length - 1])) });
        detail.createEl("progress", { attr: { value: String(minutes), max: String(item.minutes) } });
        detail.createSpan({ text: formatDuration(minutes) });
      }
    }
  }
  for (const group of groups) {
    renderItem(section, group);
  }
}

/** Closing a drill-down always returns to the whole period, without selecting a fallback week. */
export function clearCycleSelection(context: PlannerContext, display: CycleDisplay) {
  const { plugin, date } = context;
  const changed = plugin.data.cyclePanelMode !== "overview";
  plugin.data.cyclePanelMode = "overview";
  display.scroll = context.contentEl.querySelector(".tasktime-clock-pane")?.scrollTop;
  display.weekClick = undefined;
  context.selectDate(date);
  if (changed) void plugin.persist();
  context.contentEl.querySelector<HTMLElement>('[data-cycle-date="' + date + '"]')?.focus({ preventScroll: true });
}

export function drawCyclePanel(root: HTMLElement, context: PlannerContext, period: ReturnType<typeof cyclePeriod>,
  stats: ReturnType<typeof drawCycle>, display: CycleDisplay, today: string, now: number) {
  const { plugin, date } = context;
  const data = plugin.data;
  const tasks = data.cyclePanelMode === "tasks";
  // The focused week is a fallback for Tasks, never an implicit selection in Overview.
  const selection = display.selection ?? (tasks ? "week" : undefined);
  if (tasks && data.continuousCycleAgenda && selection !== "week") return;
  const overview = tasks ? undefined : root.createDiv({ cls: "tasktime-cycle-overview" });
  const summary = overview?.createDiv({ cls: "tasktime-cycle-summary" }) ?? root;
  const dates = short.format(parseKey(period.start)) + " – " + short.format(parseKey(period.end));
  const header = summary.createDiv({ cls: "tasktime-cycle-panel-head" });
  if (selection === "week") {
    const picker = header.createEl("select", { cls: "tasktime-cycle-week-picker", attr: {
      "aria-label": "Choose week", "data-tt-nav": "cycle-week-picker",
    } });
    for (let i = 0; i < period.weeks; i++) {
      const start = period.days[Math.max(0, i * 7 - period.offset)];
      const end = period.days[Math.min(period.days.length, (i + 1) * 7 - period.offset) - 1];
      const number = data.showCycleWeekNumbers ? weekNumber(start, data.weekStartsOn).week : i + 1;
      picker.createEl("option", { value: start, text: "Week " + number + " · " + short.format(parseKey(start)) + " – " + short.format(parseKey(end)) });
      if (date >= start && date <= end) picker.value = start;
    }
    picker.onchange = () => context.selectDate(picker.value, "week");
  } else header.createEl("h4", { text: selection ? long.format(parseKey(date)) : dates });
  if (tasks && data.hideCycleWeekNumbers && selection === "day") {
    iconButton(header, "calendar-range", "Show selected week", () => context.selectDate(date, "week"));
  }
  if (selection) {
    iconButton(header, "arrow-up-right", "Open " + selection, () => {
      context.mode = selection;
      context.selectDate(date);
    }).addClass("tasktime-cycle-open");
  }
  if (display.selection) {
    iconButton(header, "x", "Clear selection", () => clearCycleSelection(context, display));
  }
  if (tasks) {
    const lists = new PlannerTaskLists(context);
    if (selection === "day") {
      lists.drawTaskListHeader(root, date, "Tasks");
      lists.drawAllDay(root, date);
      lists.drawList(root, plugin.getPlan(date), today === date ? now : null);
    } else {
      if (data.weeklyTasksEnabled && !data.hideWeeklyNoteTasks) lists.drawWeeklyNoteTasks(root);
      lists.drawWeekList(root, now, today, header);
    }
    return;
  }

  const days = selection === "week" ? context.displayedDays : selection === "day" ? [date] : period.days;
  const highlight = display.metric === "weekly" && data.cycleLayout === "grid" ? {
    tag: display.category,
    toggle(tag: string) {
      display.category = display.category === tag ? undefined : tag;
      context.render();
    },
  } : undefined;
  const rows = days.map(day => stats.rows.get(day)!).filter(row => selection === "day" || row.included);
  if (!selection) {
    if (rows.length !== days.length) {
      const counted = rows.length + " of " + days.length + " days counted";
      summary.createDiv({ cls: "tasktime-cycle-caption", text: counted });
    }
  } else if (selection === "day" && !rows[0].included) summary.createDiv({ cls: "tasktime-cycle-caption", text: "Excluded from cycle totals" });
  const totals = summary.createDiv({ cls: "tasktime-cycle-totals" });
  for (const [label, key] of [["Scheduled", "booked"], ["Available", "free"]] as const) {
    const box = totals.createDiv();
    box.createSpan({ text: label });
    box.createEl("strong", { text: formatDuration(rows.reduce((sum, row) => sum + row[key], 0)).replace("hr", "h") });
  }
  let done = 0, total = 0;
  for (const day of days) {
    const status = stats.statuses.get(day);
    if (!status) continue;
    done += status.done;
    total += status.total;
  }
  const completion = totals.createDiv({ attr: { "aria-label": done + " completed, " + (total - done) + " remaining daily tasks" } });
  completion.createSpan({ text: "Tasks done" });
  completion.createEl("strong", { text: total ? done + "/" + total : "—" });
  if (selection) {
    const start = period.days.indexOf(days[0]);
    const length = selection === "week" ? 7 : 1;
    if (days.length === length && start >= length) {
      const previous = period.days.slice(start - length, start).map(day => stats.rows.get(day)!);
      const booked = (items: typeof rows) => items.reduce((sum, row) =>
        sum + (selection === "day" || row.included ? row.booked : 0), 0);
      const current = booked(rows), prior = booked(previous);
      const difference = current - prior;
      const delta = selection === "week" && highlight ? changeLabel(scheduledChange(current, prior)) : "";
      const change = difference ? formatDuration(Math.abs(difference)) + (difference > 0 ? " more" : " less") : "No change";
      summary.createDiv({ cls: "tasktime-cycle-caption", text: "Scheduled vs previous " + selection + " · " + change + (delta ? " (" + delta + ")" : "") });
    }
  }
  if (data.activityColorsEnabled) {
    // Show the selected day's own allocation even when weekends are excluded from cycle totals.
    const source = selection === "day" && !rows[0].included
      ? cycleStats(days, { ...data, excludeCycleWeekends: false }, today, now, day => plugin.getPlan(day)) : stats;
    drawAllocation(overview ?? root, source, selection ? days : undefined, highlight, selection === "day" ? "Day" : undefined, display, period.offset);
  }
}

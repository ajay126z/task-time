import { renderCyclePeriodMenu } from "./cycle-nav";
import { cyclePeriod, shiftCycle } from "../../domain/cycle";
import { bindDateSwipe } from "./mobile-navigation";
import { mobileUI } from "../mobile";
import { weekStep } from "./week-display";
import { setIcon } from "obsidian";
import { addDays, dateKey, parseKey } from "../../domain/plan";
import { shiftMonth } from "../calendar/month";
import type { TaskTimeData } from "../../core/types";
import type { PlannerContext } from "./context";
import { iconButton, plannerTooltip } from "./icon-button";

type NavContext = Pick<PlannerContext, "displayedDays" | "date" | "mode" | "plugin" | "selectDate" | "focusNow" | "weekScroll" | "contentEl">;
const weekdayFormat = new Intl.DateTimeFormat(undefined, { weekday: "short" });
const dateFormat = new Intl.DateTimeFormat(undefined, { day: "numeric", month: "short", year: "numeric" });
const shortDate = new Intl.DateTimeFormat(undefined, { day: "numeric", month: "short" });
const numericDate = new Intl.DateTimeFormat(undefined, { month: "numeric", day: "numeric" });
const monthFormat = new Intl.DateTimeFormat(undefined, { month: "long", year: "numeric" });
const shortMonth = new Intl.DateTimeFormat(undefined, { month: "short", year: "numeric" });

/** Fit the visible caption only. The native picker always targets the exact selected date. */
export function updatePeriodNav(root: HTMLElement, date: string, mode: NavContext["mode"],
  period?: { start: string; end: string; label?: string }, kind?: TaskTimeData["cyclePeriod"]) {
  const value = parseKey(date);
  const picker = root.querySelector<HTMLInputElement>(".tasktime-date-picker");
  const label = root.querySelector<HTMLElement>(".tasktime-date-label");
  if (!picker || !label) return;
  picker.value = date;
  const selected = dateFormat.format(value);
  let captions = [selected, date];
  const range = period && (mode === "week" || kind === "weeks");
  let detail = "";
  if (range) {
    const start = parseKey(period.start), end = parseKey(period.end);
    detail = dateFormat.formatRange(start, end);
    const compact = shortDate.format(start) + " – " + shortDate.format(end);
    captions = mode === "week" ? [compact] : [detail, compact];
    captions.push(shortDate.formatRange(start, end).replace(/\s*–\s*/u, "–"),
      numericDate.format(start) + "–" + numericDate.format(end));
  } else if (period && kind === "month") {
    captions = [monthFormat.format(value), shortMonth.format(value), date.slice(0, 7)];
  } else if (period?.label && kind === "quarter") {
    captions = [period.label + " · " + date.slice(0, 4)];
  } else if (period && kind === "year") {
    captions = [date.slice(0, 4)];
  } else if (mode === "day") {
    const weekday = weekdayFormat.format(value) + " ";
    captions = [weekday + selected, weekday + shortDate.format(value)];
  }
  if (period) detail = (detail || captions[0]) + " · Selected " + selected;
  else detail = captions[0];
  picker.setAttribute("aria-label", "Jump to date · " + detail);
  picker.title = detail;
  const symbol = root.querySelector<HTMLElement>(".tasktime-date-symbol");
  if (symbol) symbol.hidden = false;
  for (const caption of captions) {
    label.textContent = caption;
    if (!label.clientWidth || label.scrollWidth <= label.clientWidth) break;
    // Prefer readable endpoints over a decorative icon in a crowded toolbar.
    if (symbol && range && (mode === "week" || caption !== captions[0])) {
      symbol.hidden = true;
      if (label.scrollWidth <= label.clientWidth) break;
    }
  }
}

/** Toolbar arrows, touch swipes and hotkeys use the same displayed-page boundary. */
export function movePeriod(context: NavContext, step: number) {
  const { mode, date } = context;
  if (mode === "cycle") {
    const data = context.plugin.data;
    return context.selectDate(data.cyclePeriod === "month" ? shiftMonth(date, step) : shiftCycle(date, data, step));
  }
  const count = mode === "week" ? weekStep(context.plugin.data) : 1;
  const anchor = mode === "week" && count < 7 ? context.displayedDays[0] : date;
  context.selectDate(addDays(anchor, step * count));
}

export function renderPeriodNav(context: NavContext, tools: HTMLElement, date: string, isToday: boolean, minimal = false) {
  const nav = tools.createDiv({ cls: "tasktime-date-nav", attr: { role: "group", "aria-label": "Date navigation" } });
  const { mode } = context;
  const cycle = mode === "cycle" ? cyclePeriod(date, context.plugin.data) : undefined;
  const count = mode === "week" ? weekStep(context.plugin.data) : 1;
  const shortWeek = mode === "week" && count < 7;
  const anchor = shortWeek ? context.displayedDays[0] : date;
  const period = cycle && context.plugin.data.cyclePeriod === "month" ? "month" : shortWeek ? (count === 1 ? "day" : `${count} days`) : mode;
  const move = (step: number) => movePeriod(context, step);
  if (mobileUI(nav.ownerDocument)) bindDateSwipe(nav, move);
  const previous = iconButton(nav, "chevron-left", `Previous ${period}`, () => move(-1));
  previous.addClass("tasktime-previous-period");
  previous.setAttribute("data-tt-nav", "previous");
  const label = isToday && mode === "day" ? "Return to the current time" : "Return to today";
  const center = nav.createEl("button", { cls: "tasktime-today", attr: { "aria-label": label } });
  center.setAttribute("data-tt-nav", "today");
  center.textContent = "Today";
  const today = dateKey(new Date());
  const current = cycle ? cycle.days.includes(today) : mode === "week" ? context.displayedDays.includes(today)
    : isToday;
  if (current) center.setAttribute("aria-current", "date");
  center.onclick = () => {
    if (mode === "day" && (minimal || context.plugin.data.dayLayout !== "circle")) {
      context.focusNow = true;
      context.weekScroll = null;
    }
    if (cycle) context.selectDate(dateKey(new Date()), "day");
    else context.selectDate(dateKey(new Date()));
  };
  plannerTooltip(center, label);
  const next = iconButton(nav, "chevron-right", `Next ${period}`, () => move(1));
  next.addClass("tasktime-next-period");
  next.setAttribute("data-tt-nav", "next");
  nav.onkeydown = event => {
    if (event.target !== center && event.target !== next && event.target !== previous || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    if (!["ArrowLeft", "ArrowRight", "Home"].includes(event.key)) return;
    event.preventDefault();
    event.stopPropagation();
    if (event.key === "Home") center.click();
    else move(event.key === "ArrowLeft" ? -1 : 1);
  };
  if (!minimal) nav.createSpan({ cls: "tasktime-action-separator", attr: { "aria-hidden": "true" } });
  const jump = nav.createDiv({ cls: "tasktime-jump" });
  setIcon(jump.createSpan({ cls: "tasktime-date-symbol", attr: { "aria-hidden": "true" } }), "calendar-days");
  jump.createSpan({ cls: "tasktime-date-label", attr: { "aria-hidden": "true" } });

  const picker = jump.createEl("input", { cls: "tasktime-date-picker", attr: { type: "date", "aria-label": "Jump to date" } });
  picker.onchange = () => {
    if (/^\d{4}-\d{2}-\d{2}$/.test(picker.value) && dateKey(parseKey(picker.value)) === picker.value) {
      if (cycle) context.selectDate(picker.value, "day");
      else context.selectDate(picker.value);
    }
  };
  if (cycle) {
    nav.addClass("tasktime-cycle-nav");
    renderCyclePeriodMenu(context, tools);
  }
  const days = mode === "week" ? context.displayedDays : [];
  const week = days.length > 1 ? { start: days[0], end: days[days.length - 1] } : undefined;
  return () => updatePeriodNav(nav, anchor, mode, cycle ?? week, cycle ? context.plugin.data.cyclePeriod : undefined);
}

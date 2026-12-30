import { renderCyclePeriodMenu } from "./cycle-nav";
import { cyclePeriod, shiftCycle } from "../../domain/cycle";
import { bindDateSwipe } from "./mobile-navigation";
import { mobileUI } from "../mobile";
import { weekStep } from "./week-display";
import { setIcon } from "obsidian";
import { addDays, dateKey, parseKey } from "../../domain/plan";
import { weekNumber } from "../../domain/weekly";
import { shiftMonth } from "../calendar/month";
import type { PlannerContext } from "./context";
import { iconButton, plannerTooltip } from "./icon-button";

type NavContext = Pick<PlannerContext, "insights" | "displayedDays" | "date" | "mode" | "plugin" | "selectDate" | "focusNow" | "weekScroll" | "contentEl">;
const weekdayFormat = new Intl.DateTimeFormat(undefined, { weekday: "short" });
const monthFormat = new Intl.DateTimeFormat(undefined, { month: "short" });

export function updatePeriodNav(root: HTMLElement, date: string, mode: NavContext["mode"], first: number, cycleLabel?: string) {
  const value = parseKey(date);
  const center = root.querySelector<HTMLElement>(".tasktime-today");
  if (center) center.textContent = cycleLabel ?? (mode === "day" ? weekdayFormat.format(value)
    : mode === "week" ? `W${String(weekNumber(date, first).week).padStart(2, "0")}` : monthFormat.format(value));
  const label = root.querySelector<HTMLElement>(".tasktime-date-label");
  if (label) label.textContent = date;
  const picker = root.querySelector<HTMLInputElement>(".tasktime-date-picker");
  if (picker) picker.value = date;
}

/** Toolbar arrows, touch swipes and hotkeys use the same displayed-page boundary. */
export function movePeriod(context: NavContext, step: number) {
  const { mode, date } = context;
  if (mode === "cycle") return context.selectDate(shiftCycle(date, context.plugin.data, step));
  const count = mode !== "week" ? 1 : context.insights?.open && context.plugin.data.weekBlockScope !== "displayed"
    ? 7 : weekStep(context.plugin.data);
  const anchor = mode === "week" && count < 7 ? context.displayedDays[0] : date;
  context.selectDate(mode === "month" ? shiftMonth(date, step) : addDays(anchor, step * count));
}

export function renderPeriodNav(context: NavContext, tools: HTMLElement, date: string, isToday: boolean, minimal = false) {
  const nav = tools.createDiv({ cls: "tasktime-date-nav", attr: { role: "group", "aria-label": "Date navigation" } });
  const { mode } = context;
  const cycle = mode === "cycle" ? cyclePeriod(date, context.plugin.data) : undefined;
  const count = mode !== "week" ? 1 : context.insights?.open && context.plugin.data.weekBlockScope !== "displayed"
    ? 7 : weekStep(context.plugin.data);
  const shortWeek = mode === "week" && count < 7;
  const anchor = shortWeek ? context.displayedDays[0] : date;
  const period = shortWeek ? (count === 1 ? "day" : `${count} days`) : mode;
  const move = (step: number) => movePeriod(context, step);
  if (mobileUI(nav.ownerDocument)) bindDateSwipe(nav, move);
  const previous = iconButton(nav, "chevron-left", `Previous ${period}`, () => move(-1));
  previous.addClass("tasktime-previous-period");
  previous.setAttribute("data-tt-nav", "previous");
  const label = isToday && mode === "day" ? "Return to the current time" : "Return to today";
  const center = nav.createEl("button", { cls: "tasktime-today", attr: { "aria-label": label } });
  center.setAttribute("data-tt-nav", "today");
  const today = dateKey(new Date());
  const current = cycle ? cycle.days.includes(today) : mode === "week" ? context.displayedDays.includes(today)
    : mode === "month" ? date.slice(0, 7) === today.slice(0, 7) : isToday;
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
  if (minimal) {
    const days = context.displayedDays;
    const short = new Intl.DateTimeFormat(undefined, { day: "numeric", month: "short" });
    center.textContent = mode === "week" && days.length > 1
      ? short.format(parseKey(days[0])) + " – " + short.format(parseKey(days[days.length - 1]))
      : weekdayFormat.format(parseKey(anchor)) + ", " + short.format(parseKey(anchor));
    center.setAttribute("aria-label", center.textContent + " · " + label);
    return;
  }
  nav.createSpan({ cls: "tasktime-action-separator", attr: { "aria-hidden": "true" } });
  const jump = nav.createDiv({ cls: "tasktime-jump" });
  setIcon(jump.createSpan({ cls: "tasktime-date-symbol", attr: { "aria-hidden": "true" } }), "calendar-days");
  jump.createSpan({ cls: "tasktime-date-label", attr: { "aria-hidden": "true" } });
  plannerTooltip(jump, "Jump to date");
  const picker = jump.createEl("input", { cls: "tasktime-date-picker", attr: { type: "date", "aria-label": "Jump to date" } });
  picker.onchange = () => {
    if (/^\d{4}-\d{2}-\d{2}$/.test(picker.value) && dateKey(parseKey(picker.value)) === picker.value) {
      if (cycle) context.selectDate(picker.value, "day");
      else context.selectDate(picker.value);
    }
  };
  updatePeriodNav(nav, anchor, mode, context.plugin.data.weekStartsOn, cycle?.label);
  if (cycle) {
    nav.addClass("tasktime-cycle-nav");
    center.setAttribute("aria-label", cycle.label + " · Return to today");
    renderCyclePeriodMenu(context, tools);
  }
}

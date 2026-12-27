import { bindDateSwipe } from "./mobile-navigation";
import { mobileUI } from "../mobile";
import { weekStep } from "./week-display";
import { setTooltip } from "obsidian";
import { addDays, dateKey, parseKey } from "../../domain/plan";
import { weekNumber } from "../../domain/weekly";
import { shiftMonth } from "../calendar/month";
import type { PlannerContext } from "./context";
import { iconButton } from "./icon-button";

type NavContext = Pick<PlannerContext, "displayedDays" | "date" | "mode" | "plugin" | "selectDate" | "focusNow" | "weekScroll">;
const weekdayFormat = new Intl.DateTimeFormat(undefined, { weekday: "short" });
const monthFormat = new Intl.DateTimeFormat(undefined, { month: "short" });

export function updatePeriodNav(root: HTMLElement, date: string, mode: NavContext["mode"], first: number) {
  const value = parseKey(date);
  const center = root.querySelector<HTMLElement>(".tasktime-today");
  if (center) center.textContent = mode === "day" ? weekdayFormat.format(value)
    : mode === "week" ? `W${String(weekNumber(date, first).week).padStart(2, "0")}` : monthFormat.format(value);
  const label = root.querySelector<HTMLElement>(".tasktime-date-label");
  if (label) label.textContent = date;
  const picker = root.querySelector<HTMLInputElement>(".tasktime-date-picker");
  if (picker) picker.value = date;
}

export function renderPeriodNav(context: NavContext, tools: HTMLElement, date: string, isToday: boolean) {
  const nav = tools.createDiv({ cls: "tasktime-date-nav", attr: { role: "group", "aria-label": "Date navigation" } });
  const { mode } = context;
  const count = mode === "week" ? weekStep(context.plugin.data) : 1;
  const shortWeek = mode === "week" && count < 7;
  const anchor = shortWeek ? context.displayedDays[0] : date;
  const period = shortWeek ? (count === 1 ? "day" : `${count} days`) : mode;
  const move = (step: number) => context.selectDate(mode === "month" ? shiftMonth(context.date, step)
    : addDays(shortWeek ? anchor : context.date, step * count));
  if (mobileUI(nav.ownerDocument)) bindDateSwipe(nav, move);
  iconButton(nav, "chevron-left", `Previous ${period}`, () => move(-1)).addClass("tasktime-previous-period");
  const label = isToday && mode === "day" ? "Return to the current time" : "Return to today";
  const center = nav.createEl("button", { cls: "tasktime-today", attr: { "aria-label": label } });
  const today = dateKey(new Date());
  const current = mode === "week" ? context.displayedDays.includes(today)
    : mode === "month" ? date.slice(0, 7) === today.slice(0, 7) : isToday;
  if (current) center.setAttribute("aria-current", "date");
  center.onclick = () => {
    if (mode === "day" && context.plugin.data.dayLayout !== "circle") {
      context.focusNow = true;
      context.weekScroll = null;
    }
    context.selectDate(dateKey(new Date()));
  };
  setTooltip(center, label);
  iconButton(nav, "chevron-right", `Next ${period}`, () => move(1)).addClass("tasktime-next-period");
  nav.createSpan({ cls: "tasktime-action-separator", attr: { "aria-hidden": "true" } });
  const jump = nav.createDiv({ cls: "tasktime-jump" });
  jump.createSpan({ cls: "tasktime-date-label", attr: { "aria-hidden": "true" } });
  setTooltip(jump, "Jump to date");
  const picker = jump.createEl("input", { cls: "tasktime-date-picker", attr: { type: "date", "aria-label": "Jump to date" } });
  picker.onchange = () => {
    if (/^\d{4}-\d{2}-\d{2}$/.test(picker.value) && dateKey(parseKey(picker.value)) === picker.value) context.selectDate(picker.value);
  };
  updatePeriodNav(nav, anchor, mode, context.plugin.data.weekStartsOn);
}

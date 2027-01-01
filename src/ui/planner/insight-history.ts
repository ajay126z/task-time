import { categoryGroups, type CategoryGroup } from "../../domain/category-groups";
import { cycleStats } from "../../domain/cycle";
import { formatDuration, parseKey } from "../../domain/plan";
import { compareCategories, trendMinutes, trendPeriods, type insightPeriods, type InsightSummary, type TrendTotals } from "../../domain/time-insights";
import type { PlannerContext } from "./context";

type Periods = ReturnType<typeof insightPeriods>;
type Load = { days: Set<string>; windows: string[][]; status: "loading" | "ready" | "failed"; totals?: TrendTotals[] };
const range = new Intl.DateTimeFormat(undefined, { year: "numeric", month: "short", day: "numeric" });
const month = new Intl.DateTimeFormat(undefined, { month: "short" });
const short = new Intl.DateTimeFormat(undefined, { month: "numeric", day: "numeric" });
const hours = (minutes: number) => formatDuration(minutes).replace("hr", "h");

function observations(current: InsightSummary, previous: InsightSummary, selected?: CategoryGroup) {
  const notes: string[] = [];
  const name = selected?.name ?? "Scheduled time";
  const a = selected?.minutes ?? current.scheduled, b = selected?.previous ?? previous.scheduled;
  if (current.counted && previous.counted && (a || b)) {
    const daily = current.counted !== previous.counted;
    const diff = daily ? Math.round(a / current.counted) - Math.round(b / previous.counted) : a - b;
    if (diff) notes.push(name + (diff > 0 ? " increased by " : " decreased by ") +
      hours(Math.abs(diff)) + (daily ? " per counted day." : "."));
    else notes.push(name + " averaged " + hours(Math.round(a / current.counted)) + " per counted day in both periods.");
  }
  if (current.scheduled && previous.scheduled) {
    const categories = selected ? [selected] : categoryGroups(compareCategories(current, previous), current.rules);
    const shift = categories.map(item => ({
      name: item.name, from: Math.round(1000 * item.previous / previous.scheduled) / 10,
      to: Math.round(1000 * item.minutes / current.scheduled) / 10,
    })).sort((x, y) => Math.abs(y.to - y.from) - Math.abs(x.to - x.from))[0];
    if (shift && shift.from !== shift.to) notes.push(shift.name + " went from " + shift.from + "% to " +
      shift.to + "% of scheduled time.");
  }
  return notes;
}

/** Historical reads are independent of the two-period comparison and cancellable. */
export class InsightHistory {
  private open = false;
  private load?: Load;
  private point = 5;
  private signature = "";

  reset() {
    this.load = undefined;
    this.point = 5;
  }

  close() {
    this.open = false;
    this.reset();
  }

  includes(changed: ReadonlySet<string>) {
    if (!this.load || ![...changed].some(day => this.load?.days.has(day))) return false;
    this.load.totals = undefined;
    return this.open && this.load.status === "ready";
  }

  draw(panel: HTMLElement, context: PlannerContext, periods: Periods, loaded: Set<string>,
    current: InsightSummary, previous: InsightSummary, selected: CategoryGroup | undefined,
    unit: string, amount: (value: number, base: number) => string) {
    const host = panel.createDiv({ cls: "tasktime-history" });
    const toggle = host.createEl("button", { text: "Historical trends", attr: {
      "data-tt-nav": "insight-history", "aria-expanded": String(this.open),
    } });
    toggle.createSpan({ text: this.open ? "⌃" : "⌄", attr: { "aria-hidden": "true" } });
    toggle.onclick = () => {
      this.open = !this.open;
      if (!this.open && this.load?.status === "loading") this.reset();
      context.render();
    };
    if (!this.open) return;
    const { plugin } = context;
    const data = plugin.data;
    const signature = JSON.stringify([periods.mode, periods.cycle.start, periods.current.length, data.cyclePeriod,
      data.cycleWeeks, data.weekStartsOn, data.excludeCycleWeekends, data.weekendDays, current.from, current.to,
      data.categoryDepth, data.activityColors, data.activityColorsEnabled, data.timedTaskFormat]);
    if (!this.load || this.signature !== signature) {
      this.signature = signature;
      const windows = trendPeriods(periods, data);
      const days = new Set(windows.flat());
      const missing = [...days].filter(day => !loaded.has(day));
      const load: Load = { windows, days, status: missing.length ? "loading" : "ready" };
      this.load = load;
      if (missing.length) {
        const finish = (status: Load["status"]) => {
          if (this.load !== load) return;
          load.status = status;
          context.render();
        };
        // Release the task-service queue between batches for long annual histories.
        const active = () => this.load === load;
        const read = async () => {
          for (let i = 0; i < missing.length && active(); i += 120) {
            await plugin.syncInsightDays(missing.slice(i, i + 120), active);
          }
        };
        void read().then(() => finish("ready"), () => finish("failed"));
      }
    }
    const load = this.load;
    if (load.status !== "ready") {
      host.createDiv({ cls: "tasktime-insight-caption", attr: { role: "status" },
        text: load.status === "loading" ? "Reading earlier cycles…" : "Could not read earlier cycles." });
      if (load.status === "failed") host.createEl("button", { text: "Retry" }).onclick = () => { this.reset(); context.render(); };
      return;
    }
    // Retain only aggregates. Historical totals do not require remaining-time estimates.
    load.totals ??= load.windows.slice(0, -1).map(days => {
      const stats = days.length === previous.days.length && days.every((day, i) => day === previous.days[i])
        ? previous : cycleStats(days, data, periods.cycle.start, 0, day => plugin.getPlan(day));
      return { scheduled: stats.scheduled, capacity: stats.capacity, allocation: stats.allocation };
    });
    const points = [...load.totals, current].map((stats, i) => {
      const days = load.windows[i];
      const minutes = trendMinutes(stats, selected?.tag);
      const base = selected ? stats.scheduled : stats.capacity;
      const value = unit === "percent" ? (base ? minutes / base : 0) : minutes;
      const start = parseKey(days[0]);
      const label = data.cyclePeriod === "year" ? days[0].slice(0, 4) :
        data.cyclePeriod === "quarter" ? "Q" + (1 + Math.floor(start.getMonth() / 3)) + " ’" + days[0].slice(2, 4) :
        data.cyclePeriod === "month" ? month.format(start) : short.format(start);
      const dates = range.formatRange(start, parseKey(days[days.length - 1]));
      return { value, label, dates, text: amount(minutes, base) };
    });
    const title = selected?.name ?? "Scheduled time";
    host.createDiv({ cls: "tasktime-insight-caption", text: title + " · " +
      (periods.mode === "progress" ? "Up to " + current.counted + " counted days per cycle" : "6 full cycles") });
    const chart = host.createDiv({ cls: "tasktime-trend", attr: { role: "group", "aria-label": title } });
    if (selected?.color) chart.style.setProperty("--tt-tint", selected.color);
    const max = Math.max(...points.map(point => point.value));
    points.forEach((point, index) => {
      const text = point.dates + " · " + point.text;
      const bar = chart.createEl("button", { attr: { title: text, "aria-label": text, "aria-pressed": String(this.point === index),
        "data-tt-nav": "insight-point-" + index } });
      bar.createSpan({ cls: "tasktime-trend-bar" }).style.setProperty("--tt-share", (max ? 100 * point.value / max : 0) + "%");
      bar.createSpan({ text: point.label });
      bar.onclick = () => { this.point = index; context.render(); };
    });
    const point = points[this.point];
    host.createDiv({ cls: "tasktime-trend-value", text: point.dates + " · " + point.text });
    const notes = observations(current, previous, selected);
    const peak = points.find(item => item.value === max);
    if (max && peak && points.filter(item => item.value === max).length === 1) {
      host.createDiv({ cls: "tasktime-insight-caption", text: "Highest " + (unit === "percent" ? "share" : "total") +
        " across six cycles · " + peak.text + " (" + peak.dates + ")" });
    }
    if (!max) host.createDiv({ cls: "tasktime-insight-caption", text: "No scheduled time in these cycles." });
    if (notes.length) {
      host.createDiv({ cls: "tasktime-insight-caption", text: "Compared with " +
        range.formatRange(parseKey(previous.days[0]), parseKey(previous.days[previous.days.length - 1])) });
      const list = host.createEl("ul", { cls: "tasktime-observations" });
      for (const text of notes) list.createEl("li", { text });
    }
  }
}

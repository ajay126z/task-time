import { categoryGroups } from "../../domain/category-groups";
import { compareCategories, insightPeriods, insightSummary, type InsightSummary } from "../../domain/time-insights";
import { formatDuration, parseKey, toTime } from "../../domain/plan";
import { displayTaskName } from "../../domain/priority";
import { formatBlocks } from "../../domain/time-blocks";
import type { PlannerContext } from "./context";
import { iconButton } from "./icon-button";

type Unit = "hours" | "blocks" | "percent";
const range = new Intl.DateTimeFormat(undefined, { day: "numeric", month: "short", year: "numeric" });
const short = new Intl.DateTimeFormat(undefined, { day: "numeric", month: "short" });
const dates = (days: string[]) => range.formatRange(parseKey(days[0]), parseKey(days[days.length - 1]));
const pct = (minutes: number, total: number) => total ? Math.round(1000 * minutes / total) / 10 : 0;
const duration = (minutes: number) => formatDuration(minutes).replace("hr", "h");
const sign = (amount: number) => amount > 0 ? "+" : amount < 0 ? "−" : "";

/** Per-pane state. Only the setting enabling the panel is persisted. */
export class TimeInsights {
  open = false;
  private unit: Unit = "hours";
  private expanded?: string;
  private groups = new Set<string>();
  private request?: { key: string; days: Set<string>; status: "loading" | "ready" | "failed" };

  close() {
    this.open = false;
    this.request = undefined;
    this.expanded = undefined;
  }

  includes(changed: ReadonlySet<string>) {
    return this.request && [...changed].some(day => this.request?.days.has(day));
  }

  draw(root: HTMLElement, context: PlannerContext, today: string, now: number) {
    const { date, plugin } = context;
    const data = plugin.data;
    const periods = insightPeriods(date, data);
    const key = [periods.previous[0], ...periods.current, data.noteSource, data.journalName, data.noteHeading, data.repeatNotePath, data.repeatsEnabled].join("|");
    const panel = root.createDiv({ cls: "tasktime-insights", attr: { role: "region", "aria-label": "Time insights" } });
    const head = panel.createDiv({ cls: "tasktime-insight-heading" });
    head.createEl("h3", { text: "Time insights" });
    const close = () => context.insights?.toggle();
    iconButton(head, "x", "Close time insights", close).setAttribute("data-tt-nav", "insight-close");
    panel.onkeydown = event => {
      if (event.key === "Escape" && !event.defaultPrevented && event.target !== panel.querySelector("select")) {
        event.stopPropagation();
        close();
      }
    };
    panel.createDiv({ cls: "tasktime-insight-range", text: dates(periods.current) });
    panel.createDiv({ cls: "tasktime-insight-caption", text: "Compared with " + dates(periods.previous) });
    if (this.request?.key !== key) {
      const days = new Set([...periods.current, ...periods.previous]);
      const request: NonNullable<TimeInsights["request"]> = { key, days, status: "loading" };
      this.request = request;
      this.expanded = undefined;
      const finish = (status: "ready" | "failed") => {
        if (this.request !== request) return;
        request.status = status;
        context.render();
      };
      void plugin.syncInsightDays(days, () => this.request === request).then(() => finish("ready"), () => finish("failed"));
    }
    if (this.request.status !== "ready") {
      const failed = this.request.status === "failed";
      panel.createDiv({ cls: "tasktime-hint", attr: { role: "status" },
        text: failed ? "Could not read all notes for this comparison." : "Reading scheduled activities…" });
      if (failed) panel.createEl("button", { text: "Retry" }).onclick = () => { this.request = undefined; context.render(); };
      return;
    }

    const summarize = (days: string[]) => insightSummary(days, data, today, now, day => plugin.getPlan(day), day => plugin.getAllDay(day));
    const current = summarize(periods.current), previous = summarize(periods.previous);
    const block = current.duration;
    if (!block && this.unit === "blocks") this.unit = "hours";
    const unit = this.unit;
    const amount = (minutes: number, base: number) => unit === "percent" ? (base ? pct(minutes, base) + "%" : "—")
      : unit === "blocks" && block ? formatBlocks(minutes / block) + " blk" : duration(minutes);
    const delta = (a: number, b: number, base: number, prior: number) => {
      if (unit === "percent" && (!base || !prior)) return "—";
      const diff = unit === "percent" ? Math.round((pct(a, base) - pct(b, prior)) * 10) / 10 : a - b;
      return sign(diff) + (unit === "percent" ? Math.abs(diff) + " pp" : amount(Math.abs(diff), base));
    };
    const tools = panel.createDiv({ cls: "tasktime-insight-heading" });
    tools.createSpan({ cls: "tasktime-insight-caption", text: "Counted days · " +
      [...current.rows.values()].filter(row => row.included).length + "/" + current.days.length + " · " +
      toTime(current.from) + "–" + (current.to === 1440 ? "24:00" : toTime(current.to)) });
    const select = tools.createEl("select", { attr: { "aria-label": "Insights units", "data-tt-nav": "insight-unit" } });
    select.createEl("option", { text: "Hours", value: "hours" });
    if (block) select.createEl("option", { text: block + "m blocks", value: "blocks" });
    select.createEl("option", { text: "Percent", value: "percent" });
    select.value = unit;
    select.onchange = () => {
      this.unit = select.value === "percent" || select.value === "blocks" ? select.value : "hours";
      context.render();
    };
    const cards = panel.createDiv({ cls: "tasktime-insight-cards" });
    const card = (label: string, value: string, previousValue: string) => {
      const box = cards.createDiv();
      box.createSpan({ text: label });
      box.createEl("strong", { text: value });
      box.createSpan({ text: "Previous " + previousValue });
    };
    card("Capacity", unit === "percent" ? duration(current.capacity) : amount(current.capacity, current.capacity),
      unit === "percent" ? duration(previous.capacity) : amount(previous.capacity, previous.capacity));
    for (const [label, field] of [["Scheduled", "scheduled"], ["Unplanned", "unplanned"]] as const) {
      card(label, amount(current[field], current.capacity), amount(previous[field], previous.capacity));
    }
    card("Tasks done", current.done + "/" + current.tasks, previous.done + "/" + previous.tasks);
    if (periods.current[periods.current.length - 1] >= today) {
      panel.createDiv({ cls: "tasktime-insight-caption", text: "Available from now · " + amount(current.futureFree, current.capacity) });
    }
    panel.createEl("h4", { text: "Scheduled time by category" });
    const categories = categoryGroups(compareCategories(current, previous), current.rules)
      .flatMap(group => this.groups.has(group.tag) ? [group, ...group.children] : [group]);
    if (!data.activityColorsEnabled || !data.activityColors.length) panel.createDiv({ cls: "tasktime-insight-caption",
      text: "Enable activity colors in Categories to group entries by tag." });
    if (!categories.length) panel.createDiv({ cls: "tasktime-hint", text: "No scheduled time in either period." });
    else {
      const labels = panel.createDiv({ cls: "tasktime-insight-row tasktime-insight-caption" });
      for (const text of ["Category", "Selected", "Previous", "Change"]) labels.createSpan({ text });
    }
    for (const [index, item] of categories.entries()) {
      const parent = categories.find(group => group.children.includes(item));
      const grouped = item.children.length > 0;
      const expanded = grouped ? this.groups.has(item.tag) : this.expanded === item.tag;
      const button = panel.createEl("button", { cls: "tasktime-insight-row", attr: {
        "aria-expanded": String(expanded), "data-tt-nav": "insight-row-" + index,
      } });
      if (parent) button.addClass("is-subcategory");
      button.createSpan({ text: (grouped ? expanded ? "▾ " : "▸ " : "") + item.name });
      button.createSpan({ text: amount(item.minutes, current.scheduled) });
      button.createSpan({ text: amount(item.previous, previous.scheduled) });
      button.createSpan({ text: delta(item.minutes, item.previous, current.scheduled, previous.scheduled) });
      if (item.color) button.style.setProperty("--tt-tint", item.color);
      button.style.setProperty("--tt-share", pct(item.minutes, current.scheduled) + "%");
      button.onclick = () => {
        if (!grouped) this.expanded = expanded ? undefined : item.tag;
        else if (expanded) this.groups.delete(item.tag);
        else this.groups.add(item.tag);
        context.render();
      };
      if (grouped || !expanded) continue;
      const list = panel.createDiv({ cls: "tasktime-insight-list" });
      if (parent) list.createEl("strong", { text: "Share of " + parent.name + " · " +
        (parent.minutes ? pct(item.minutes, parent.minutes) + "%" : "—") + " · Previous " +
        (parent.previous ? pct(item.previous, parent.previous) + "%" : "—") });
      const show = (summary: InsightSummary, label: string) => {
        const entries = summary.entries.get(item.tag);
        if (!entries?.length) return;
        list.createEl("strong", { text: label });
        for (const { day, activity, minutes } of entries) {
          const row = list.createDiv();
          row.createSpan({ text: short.format(parseKey(day)) + " · " + toTime(activity.start) });
          row.createSpan({ text: displayTaskName(activity.name, context.priorityTags, activity.plainBullet, data.activityColors) });
          row.createSpan({ text: duration(minutes) });
        }
      };
      show(current, "Selected");
      show(previous, "Previous");
    }
    panel.createDiv({ cls: "tasktime-insight-caption", text: unit === "percent"
      ? "Scheduled and unplanned use capacity. Category shares use scheduled time. Change is in percentage points."
      : unit === "blocks" ? "Blocks use scheduled minutes divided by block length, including fractional blocks."
      : "Select a category to see its scheduled activities in both periods." });
  }
}

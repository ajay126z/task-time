import { InsightHistory } from "./insight-history";
import { compactHours, mobileUI } from "../mobile";
import { cycleStats } from "../../domain/cycle";
import { categoryMatches, flattenGroups, categoryGroups } from "../../domain/category-groups";
import { compareCategories, insightPeriods, insightSummary, rangeError, type InsightRange, type Comparison, type InsightSummary } from "../../domain/time-insights";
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
  private comparison?: Comparison;
  private custom?: string;
  private appliedRange?: InsightRange;
  private draftRange?: InsightRange;
  private sortChange = false;
  private readonly history = new InsightHistory();
  private details = false;
  private expanded?: string;
  private highlight?: string;
  private groups = new Set<string>();
  private comparisonKey?: string;
  private request?: { key: string; days: Set<string>; status: "loading" | "ready" | "failed" };

  remapCategories(resolve: (key?: string) => string | undefined) {
    this.highlight = resolve(this.highlight);
    this.expanded = resolve(this.expanded);
    this.groups = new Set([...this.groups].map(resolve).filter((key): key is string => !!key?.endsWith("/*")));
    let path = this.expanded?.replace("/*", "");
    while (path && path.split("/").length > 2) {
      path = path.slice(0, path.lastIndexOf("/"));
      this.groups.add(path + "/*");
    }
  }

  close(keepContext = false) {
    this.open = false;
    this.history.close();
    this.request = undefined;
    if (!keepContext) {
      this.comparisonKey = undefined;
      this.comparison = undefined;
      this.draftRange = undefined;
      this.highlight = undefined;
      this.expanded = undefined;
    }
  }

  includes(changed: ReadonlySet<string>) {
    return this.history.includes(changed) || this.request && [...changed].some(day => this.request?.days.has(day));
  }

  draw(root: HTMLElement, context: PlannerContext, today: string, now: number) {
    const { date, plugin } = context;
    const data = plugin.data;
    const periods = insightPeriods(date, data, today, this.comparison, this.custom, this.appliedRange);
    const { cycle, mode } = periods;
    const days = new Set([...cycle.days, ...periods.previous]);
    const key = [...days, data.noteSource, data.journalName, data.noteHeading, data.repeatNotePath, data.repeatsEnabled].join("|");
    const panel = root.createDiv({ cls: "tasktime-insights", attr: { role: "region", "aria-label": "Time insights" } });
    const head = panel.createDiv({ cls: "tasktime-insight-heading" });
    head.createEl("h3", { text: "Time insights" });
    const close = () => context.insights?.toggle();
    iconButton(head, "x", "Close time insights", close).setAttribute("data-tt-nav", "insight-close");
    panel.onkeydown = event => {
      if (event.key === "Escape" && !event.defaultPrevented && !(event.target as HTMLElement)?.matches?.("select, input")) {
        event.stopPropagation();
        close();
      }
    };
    const tools = panel.createDiv({ cls: "tasktime-insight-heading tasktime-insight-tools" });
    const compare = tools.createEl("select", { attr: { "aria-label": "Compare periods", "data-tt-nav": "insight-compare" } });
    if (cycle.start <= today) compare.createEl("option", { text: "Same progress", value: "progress" });
    compare.createEl("option", { text: "Full period", value: "full" });
    compare.createEl("option", { text: "Previous year", value: "year" });
    compare.createEl("option", { text: "Choose cycle", value: "custom" });
    compare.createEl("option", { text: "Custom range", value: "range" });
    compare.value = mode;
    compare.onchange = () => {
      this.comparison = compare.value as Comparison;
      this.draftRange = undefined;
      context.render();
    };
    if (mode === "custom") {
      const picker = tools.createEl("input", { type: "date", value: periods.customDate, attr: {
        "aria-label": "Choose a date in an earlier cycle", max: periods.maxDate, "data-tt-nav": "insight-date",
      } });
      picker.onchange = () => {
        if (!picker.value || !picker.reportValidity()) return;
        this.custom = picker.value;
        context.render();
      };
    }
    if (mode === "range") {
      const draft = this.draftRange ?? {
        start: periods.previous[0], end: periods.previous[periods.previous.length - 1],
      };
      const fields = panel.createDiv({ cls: "tasktime-insight-dates" });
      const field = (key: keyof InsightRange, text: string) => {
        const label = fields.createEl("label");
        label.createSpan({ text });
        const input = label.createEl("input", { type: "date", value: draft[key], attr: {
          max: periods.maxDate, "data-tt-nav": "insight-" + key, "aria-label": "Comparison " + text.toLowerCase(),
        } });
        input.oninput = () => {
          draft[key] = input.value;
          this.draftRange = draft;
          error.textContent = "";
        };
        return input;
      };
      const start = field("start", "Start date"), end = field("end", "End date");
      const apply = fields.createEl("button", { text: "Apply", attr: { "data-tt-nav": "insight-apply" } });
      const error = fields.createDiv({ cls: "tasktime-insight-error", attr: { role: "alert" } });
      apply.onclick = () => {
        const next = { start: start.value, end: end.value };
        const message = rangeError(next, periods.maxDate);
        if (message) { error.textContent = message; return; }
        this.appliedRange = next;
        this.draftRange = undefined;
        context.render();
      };
      fields.onkeydown = event => {
        if (event.key === "Enter" && event.target !== apply) {
          event.preventDefault();
          apply.click();
        }
      };
    }
    if (!periods.current.length) {
      this.history.reset();
      this.request = undefined;
      panel.createDiv({ cls: "tasktime-hint", text: "No matching counted days yet. Choose Full period to compare schedules." });
      return;
    }
    panel.createDiv({ cls: "tasktime-insight-range", text: dates(periods.current) });
    panel.createDiv({ cls: "tasktime-insight-caption", text: "Compared with " + dates(periods.previous) });
    if (this.request?.key !== key) {
      this.history.reset();
      if (this.comparisonKey !== key) {
        this.highlight = undefined;
        this.expanded = undefined;
        this.comparisonKey = key;
      }
      const request: NonNullable<TimeInsights["request"]> = { key, days, status: "loading" };
      this.request = request;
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
    // Only the remaining dates need another pass for whole-cycle availability.
    const remaining = mode === "progress" ? cycleStats(cycle.days.filter(day => day > periods.current[periods.current.length - 1]),
      data, today, now, day => plugin.getPlan(day)) : undefined;
    const available = current.futureFree + (remaining?.futureFree ?? 0);
    const capacityMinutes = current.capacity + (remaining?.capacity ?? 0);
    const clock = mobileUI(root.ownerDocument) ? compactHours : duration;
    const block = current.duration;
    if (!block && this.unit === "blocks") this.unit = "hours";
    const unit = this.unit;
    const amount = (minutes: number, base: number) => unit === "percent" ? (base ? pct(minutes, base) + "%" : "—")
      : unit === "blocks" && block ? formatBlocks(minutes / block) + " blk" : clock(minutes);
    const delta = (a: number, b: number, base: number, prior: number) => {
      if (unit === "percent" && (!base || !prior)) return "—";
      const diff = unit === "percent" ? Math.round((pct(a, base) - pct(b, prior)) * 10) / 10 : a - b;
      return sign(diff) + (unit === "percent" ? Math.abs(diff) + " pp" : amount(Math.abs(diff), base));
    };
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
    const card = (label: string, value: string, hint: string) => {
      const box = cards.createDiv();
      box.createSpan({ text: label });
      box.createEl("strong", { text: value });
      box.createSpan({ text: hint });
    };
    const completion = (summary: InsightSummary) => summary.tasks ? pct(summary.done, summary.tasks) + "%" : "—";
    const average = (summary: InsightSummary) => summary.counted
      ? duration(Math.round(summary.scheduled / summary.counted)) : "—";
    card("Scheduled", amount(current.scheduled, current.capacity),
      delta(current.scheduled, previous.scheduled, current.capacity, previous.capacity) + " vs prior");
    card("Available", amount(available, capacityMinutes), cycle.end < today ? "Cycle ended" : "Through " + short.format(parseKey(cycle.end)));
    const change = Math.round((pct(current.done, current.tasks) - pct(previous.done, previous.tasks)) * 10) / 10;
    card("Completion", completion(current), current.tasks && previous.tasks ? sign(change) + Math.abs(change) + " pp"
      : current.tasks ? current.done + "/" + current.tasks + " done" : "No tasks");

    const capacity = panel.createEl("button", { cls: "tasktime-insight-capacity", attr: {
      "aria-expanded": String(this.details), "data-tt-nav": "insight-capacity",
    } });
    const utilization = pct(current.scheduled, current.capacity);
    capacity.createSpan({ text: current.capacity ? utilization + "% scheduled" : "No counted hours" });
    capacity.createSpan({ cls: "tasktime-insight-meter" }).style.setProperty("--tt-share", utilization + "%");
    capacity.createSpan({ text: duration(current.capacity) + " capacity" });
    capacity.createSpan({ text: this.details ? "⌃" : "⌄", attr: { "aria-hidden": "true" } });
    capacity.onclick = () => { this.details = !this.details; context.render(); };
    const comparisonRow = (host: HTMLElement, name: string, a: string, b: string) => {
      const row = host.createDiv({ cls: "tasktime-insight-pair" });
      for (const text of [name, a, b]) row.createSpan({ text });
    };
    if (mode === "range") {
      const comparison = panel.createDiv({ cls: "tasktime-insight-daily" });
      comparisonRow(comparison, "Comparison", "Selected", "Previous");
      comparisonRow(comparison, "Counted days", String(current.counted), String(previous.counted));
      comparisonRow(comparison, "Avg per counted day", average(current), average(previous));
      if (!previous.counted) comparison.createDiv({ cls: "tasktime-insight-caption",
        text: "No days in the comparison range count under your Cycle settings." });
    } else comparisonRow(panel, "Avg per counted day", average(current), "vs " + average(previous));
    if (this.details) {
      const detail = panel.createDiv({ cls: "tasktime-insight-details" });
      comparisonRow(detail, "Metric", "Selected", "Previous");
      if (mode !== "range") comparisonRow(detail, "Counted days", String(current.counted), String(previous.counted));
      comparisonRow(detail, "Capacity", duration(current.capacity), duration(previous.capacity));
      comparisonRow(detail, "Elapsed", duration(current.blocks.elapsed), duration(previous.blocks.elapsed));
      comparisonRow(detail, "Scheduled", amount(current.scheduled, current.capacity), amount(previous.scheduled, previous.capacity));
      comparisonRow(detail, "Unplanned", amount(current.unplanned, current.capacity), amount(previous.unplanned, previous.capacity));
      comparisonRow(detail, "Tasks done", current.done + "/" + current.tasks, previous.done + "/" + previous.tasks);
      comparisonRow(detail, "Completion", completion(current), completion(previous));
      detail.createDiv({ cls: "tasktime-insight-caption", text: toTime(current.from) + "–" +
        (current.to === 1440 ? "24:00" : toTime(current.to)) + " · " +
        (data.excludeCycleWeekends ? "Weekends excluded" : "All days") });
    }
    const heading = panel.createDiv({ cls: "tasktime-insight-heading tasktime-insight-distribution" });
    heading.createEl("h4", { text: "Time distribution" });
    const groups = categoryGroups(compareCategories(current, previous), current.rules);
    const difference = (item: typeof groups[number]) => unit === "percent"
      ? Math.abs(pct(item.minutes, current.scheduled) - pct(item.previous, previous.scheduled))
      : Math.abs(item.minutes - item.previous);
    if (this.sortChange) {
      groups.sort((a, b) => difference(b) - difference(a));
      for (const group of flattenGroups(groups)) group.children.sort((a, b) => difference(b) - difference(a));
    }
    if (groups.length > 1) {
      const sort = heading.createEl("select", { attr: { "aria-label": "Sort categories", "data-tt-nav": "insight-sort" } });
      sort.createEl("option", { text: "Scheduled time", value: "time" });
      sort.createEl("option", { text: "Largest change", value: "change" });
      sort.value = this.sortChange ? "change" : "time";
      sort.onchange = () => { this.sortChange = sort.value === "change"; context.render(); };
    }
    const categories = flattenGroups(groups, this.groups);
    const selected = categories.find(item => item.tag === this.highlight);
    const strip = (label: string, field: "minutes" | "previous", total: number) => {
      const line = panel.createDiv({ cls: "tasktime-insight-strip" });
      line.createSpan({ text: label });
      const track = line.createDiv({ cls: "tasktime-insight-track", attr: { "aria-hidden": "true" } });
      for (const item of categories) {
        if (item.children.length && this.groups.has(item.tag)) continue;
        if (!item[field]) continue;
        const part = track.createSpan({ attr: { title: item.name + " · " + duration(item[field]) + " · " + pct(item[field], total) + "%" } });
        part.style.setProperty("--tt-weight", String(item[field]));
        if (item.color) part.style.setProperty("--tt-tint", item.color);
        if (selected && selected !== item && (!selected.children.length || !categoryMatches(selected.tag, item.tag))) part.addClass("is-muted");
      }
      line.createSpan({ text: selected ? amount(selected[field], total) : unit === "blocks" ? amount(total, total) : clock(total) });
    };
    if (categories.length) {
      if (selected) panel.createDiv({ cls: "tasktime-insight-caption", text: "Highlighting " + selected.name });
      strip("Selected", "minutes", current.scheduled);
      strip("Previous", "previous", previous.scheduled);
    }
    this.history.draw(panel, context, periods, this.request.days, current, previous, selected, unit, amount);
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
      if (parent) {
        button.addClass("is-subcategory");
        button.style.setProperty("--tt-level", String(parent.tag.split("/").length - 2));
      }
      button.title = item.name + " · " + duration(item.minutes) + " vs " + duration(item.previous);
      button.createSpan({ text: (grouped ? expanded ? "▾ " : "▸ " : "") + item.name });
      button.createSpan({ text: amount(item.minutes, current.scheduled) });
      button.createSpan({ text: amount(item.previous, previous.scheduled) });
      button.createSpan({ text: delta(item.minutes, item.previous, current.scheduled, previous.scheduled) });
      if (item.color) button.style.setProperty("--tt-tint", item.color);
      if (selected === item) button.addClass("is-highlighted");
      button.onclick = () => {
        this.highlight = expanded ? undefined : item.tag;
        if (grouped && expanded && categoryMatches(item.tag, this.expanded)) this.expanded = undefined;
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
          row.createSpan({ text: displayTaskName(activity.name, context.priorityTags, activity.plainBullet, current.rules) });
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

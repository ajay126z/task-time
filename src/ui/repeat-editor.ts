import { Setting } from "obsidian";
import { dayCodes, firstOccurrence, lastOccurrence } from "../domain/recurrence";
import { parseKey } from "../domain/plan";
import { previewDates, seriesBlock, type Pattern } from "../notes/repeat-pattern";

export class RepeatEditor {
  private preset = "";
  private frequency: Pattern["frequency"] = "weekly";
  private interval = 1;
  private selected = new Set<string>();
  private end = "";
  private until = "";
  private count = 10;
  private controls: HTMLElement;
  private summary: HTMLElement;
  private endDate?: HTMLInputElement;

  private lastDay = false;
  private daysTouched = false;
  constructor(root: HTMLElement, private date: () => string, private first: number, private initial?: Pattern, private ruleOnly = false, private existing = false) {
    if (initial) {
      this.preset = "custom";
      this.frequency = initial.frequency;
      this.interval = initial.interval;
      this.selected = new Set(initial.days);
      this.lastDay = !!initial.lastDay;
      this.end = initial.count ? "count" : initial.until ? "until" : "";
      this.until = initial.until ?? "";
      this.count = initial.count ?? 10;
    }
    if (ruleOnly) this.preset = "custom";
    else new Setting(root).setName("Repeat").addDropdown(dd => {
      if (!initial) dd.addOption("", "Does not repeat");
      dd.addOption("daily", "Daily").addOption("weekdays", "Weekdays")
        .addOption("weekly", "Weekly").addOption("monthly", "Monthly").addOption("custom", "Custom")
        .setValue(this.preset).onChange(value => { this.preset = value; this.render(); });
    });
    this.controls = root.createDiv({ cls: "tasktime-repeat-options" });
    this.summary = root.createDiv({ cls: "tasktime-hint tasktime-repeat-summary" });
    if (initial || ruleOnly) this.render(); else this.refresh();
  }

  get enabled() { return !!this.preset; }

  pattern() {
    if (!this.preset) return;
    const custom = this.preset === "custom";
    const frequency = custom ? this.frequency : this.preset === "daily" || this.preset === "monthly" ? this.preset : "weekly";
    const start = dayCodes[parseKey(this.date()).getDay()];
    const ordered = Array.from({ length: 7 }, (_, i) => dayCodes[(this.first + i) % 7]);
    const days = this.preset === "weekdays" ? dayCodes.slice(1, 6) : custom ? ordered.filter(day => this.selected.has(day)) : [start];
    if (frequency === "weekly" && !days.length) throw new Error("Select at least one weekday.");
    const pattern = { frequency, lastDay: frequency === "monthly" && this.lastDay, interval: custom ? this.interval : 1, days: frequency === "weekly" ? days : [],
      weekStart: dayCodes[this.first], until: this.end === "until" ? this.until : undefined,
      count: this.end === "count" ? this.count : undefined };
    const { rule } = seriesBlock(pattern, { id: "preview", date: this.date() }, ["- [ ] Preview"]);
    return { ...rule, firstDate: firstOccurrence(rule), lastDate: lastOccurrence(rule) };
  }

  refresh() {
    if (this.ruleOnly && !this.daysTouched && this.frequency === "weekly") {
      const start = dayCodes[parseKey(this.date()).getDay()];
      if (start && !this.selected.has(start)) {
        this.selected = new Set([start]);
        this.render();
        return;
      }
    }
    if (this.endDate) this.endDate.min = this.date();
    this.summary.toggle(!!this.preset);
    try {
      const rule = this.pattern();
      if (!rule) return;
      const format = (date: string) => parseKey(date).toLocaleDateString(undefined, { weekday: "short" }) + " " + date;
      const lines = ["First occurrence · " + format(rule.firstDate),
        "Last occurrence · " + (rule.lastDate ? format(rule.lastDate) : "No end date")];
      const next = previewDates(rule).slice(1).filter(date => date !== rule.lastDate);
      if (next.length) lines.push("Next · " + next.join(" · "));
      if (this.initial) lines.push("Saved and skipped dates stay fixed.");
      else if (!this.ruleOnly) lines.push(this.existing && rule.firstDate !== rule.start
        ? "This entry stays on its date and does not count toward the schedule."
        : "Only the first occurrence is saved now.");
      this.summary.setText(lines.join("\n"));
    } catch (error) { this.summary.setText(error instanceof Error ? error.message : String(error)); }
  }

  private render() {
    const root = this.controls;
    root.empty();
    this.endDate = undefined;
    if (this.preset === "custom") {
      new Setting(root).setName("Every").addText(t => {
        t.inputEl.type = "number";
        t.inputEl.min = "1";
        t.setValue(String(this.interval)).onChange(v => { this.interval = Number(v); this.refresh(); });
      }).addDropdown(dd => dd.addOption("daily", "Days").addOption("weekly", "Weeks").addOption("monthly", "Months")
        .setValue(this.frequency).onChange(v => { this.frequency = v as Pattern["frequency"]; this.render(); }));
      if (this.frequency === "weekly") {
        const start = dayCodes[parseKey(this.date()).getDay()];
        if (start && !this.selected.size && !this.daysTouched) this.selected.add(start);
        if (this.ruleOnly) new Setting(root).setName("Week starts on").addDropdown(dd => {
          for (const [index, code] of dayCodes.entries()) dd.addOption(String(index), code);
          dd.setValue(String(this.first)).onChange(value => { this.first = Number(value); this.render(); });
        });
        const row = root.createDiv({ cls: "tasktime-repeat-days" });
        for (let i = 0; i < 7; i++) {
          const day = dayCodes[(this.first + i) % 7];
          const button = row.createEl("button", { text: day, attr: { type: "button", "aria-pressed": String(this.selected.has(day)) } });
          button.onclick = () => {
            this.daysTouched = true;
            if (this.selected.has(day)) this.selected.delete(day); else this.selected.add(day);
            button.setAttribute("aria-pressed", String(this.selected.has(day)));
            this.refresh();
          };
        }
      }
    }
    if (this.preset === "monthly" || (this.preset === "custom" && this.frequency === "monthly")) {
      new Setting(root).setName("Monthly on").addDropdown(dd => dd.addOption("date", "Same date")
        .addOption("last", "Last day of month").setValue(this.lastDay ? "last" : "date")
        .onChange(value => { this.lastDay = value === "last"; this.refresh(); }));
    }
    if (this.preset) {
      const ends = new Setting(root).setName("Ends").addDropdown(dd => dd.addOption("", "Never")
        .addOption("until", "On date").addOption("count", "After occurrences")
        .setValue(this.end).onChange(v => { this.end = v; this.render(); }));
      if (this.end) ends.addText(t => {
        const until = this.end === "until";
        if (until) this.endDate = t.inputEl;
        t.inputEl.type = until ? "date" : "number";
        t.inputEl.min = until ? this.date() : "1";
        t.setValue(until ? this.until : String(this.count)).onChange(v => {
          if (until) this.until = v; else this.count = Number(v);
          this.refresh();
        });
      });
    }
    this.refresh();
  }
}

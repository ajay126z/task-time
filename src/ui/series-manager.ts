import { Modal, Notice, Setting } from "obsidian";
import type TaskTimePlugin from "../main";
import { dateKey, formatClock } from "../domain/plan";
import { validOccurrence } from "../domain/recurrence";
import { activeSegment, history, type SeriesSnapshot } from "../notes/series";
import { previewDates } from "../notes/repeat-pattern";
import type { RepeatRule } from "../notes/repeat-rules";
import { confirmAction } from "./confirm-action";

export class SeriesManager extends Modal {
  constructor(private plugin: TaskTimePlugin, private snapshot: SeriesSnapshot) { super(plugin.app); }

  onOpen() {
    const root = this.contentEl;
    root.empty();
    root.addClass("tasktime-series");
    const { rules } = this.snapshot;
    const today = dateKey(new Date());
    new Setting(root).setName("Manage repeats").setHeading()
      .addButton(b => b.setButtonText("Open rules").onClick(() => {
        const file = this.app.vault.getFileByPath(this.snapshot.path);
        if (!file) { new Notice("Rules note missing."); return; }
        this.close();
        void this.app.workspace.getLeaf(false).openFile(file);
      }));
    if (!rules.length) root.createEl("p", { text: "Choose Repeat in a daily task or event dialog to start a series." });
    const parents = new Set(rules.map(r => r.previous));
    for (const rule of rules.filter(r => !parents.has(r.id))) this.card(root, rule, today);
  }

  private card(root: HTMLElement, rule: RepeatRule, today: string) {
    const { rules } = this.snapshot;
    const chain = history(rules, rule);
    const pending = chain.some(r => r.pending);
    const next = previewDates(rule, today, 1, true)[0];
    const first = previewDates(rule, today, 1)[0];
    const status = pending ? "Review recovery" : rule.stop ? "Stops " + rule.stop : first ? "Active" : "Ended";
    const time = rule.template.allDay ? "All-day" : formatClock(rule.template.start, this.plugin.data.clockFormat);
    const unit = { daily: "day", weekly: "week", monthly: "month" }[rule.frequency];
    const cadence = rule.interval === 1 ? "Every " + unit : "Every " + rule.interval + " " + unit + "s";
    const detail = rule.lastDay ? "last day" : rule.days.join(", ");
    const box = root.createDiv({ cls: "tasktime-series-card" });
    box.createEl("strong", { text: rule.template.name });
    box.createDiv({ cls: "tasktime-hint", text: [time, cadence, detail, status, next && "Next planned " + next].filter(Boolean).join(" · ") });
    if (!pending && !rule.stop) {
      let date = next ?? first ?? rule.start;
      const row = new Setting(box).setName("Occurrence").addText(input => {
        input.inputEl.type = "date";
        input.inputEl.min = rule.start;
        input.setValue(date).onChange(value => { date = value; });
      });
      const act = async (action: "edit" | "skip" | "stop") => {
        if (!validOccurrence(rule, date)) { new Notice("Choose an occurrence in this schedule."); return; }
        const edit = { snapshot: this.snapshot, rule, date };
        if (action === "edit") {
          this.close();
          this.plugin.editSeries(edit);
          return;
        }
        if (action === "stop" && !await confirmAction(this.app, "Stop repeating?", "Remove planned entries from " + date + " onward? Saved entries will remain.", "Stop repeating")) return;
        if (await this.plugin.manageDate(edit, action)) this.reload();
      };
      row.addButton(b => b.setButtonText("Edit from here").onClick(() => void act("edit")))
        .addButton(b => b.setButtonText("Skip").onClick(() => void act("skip")))
        .addButton(b => b.setButtonText("Stop…").onClick(() => void act("stop")));
    }
    const entries = chain.flatMap(owner => [...owner.saved.keys(), ...owner.skipped].map(date => ({ owner, date })))
      .sort((a, b) => a.date.localeCompare(b.date));
    const details = box.createEl("details");
    details.createEl("summary", { text: "Exceptions (" + entries.length + ") · History (" + chain.length + ")" });
    details.ontoggle = () => {
      if (!details.open || details.childElementCount > 1) return;
      for (const { owner, date } of entries) {
        const target = owner.saved.get(date);
        const active = activeSegment(rules, owner, date);
        const desc = target ? target === date ? "Saved" : "Moved to " + target : active ? "Skipped" : "Skipped · outside current schedule";
        const row = new Setting(details).setName(date).setDesc(desc);
        if (target) {
          if (!pending) row.addButton(b => b.setButtonText("Edit entry").onClick(() => {
            this.close(); void this.plugin.editException(this.snapshot, owner.id, date, target);
          }));
          row.addButton(b => b.setButtonText("Open note").onClick(() => {
            this.close(); void this.plugin.openDailyNote(target);
          }));
        } else if (active && !pending) row.addButton(b => b.setButtonText("Restore").onClick(() => {
          void this.plugin.manageDate({ snapshot: this.snapshot, rule: owner, date }, "undo").then(ok => { if (ok) this.reload(); });
        }));
      }
      for (const segment of chain) details.createDiv({ cls: "tasktime-hint", text: segment.start + " · " + segment.template.name +
        " · " + segment.frequency + (segment.stop ? " · before " + segment.stop : "") });
    };
  }

  private reload() { this.close(); void this.plugin.manageRepeats(); }
  onClose() { this.contentEl.empty(); }
}

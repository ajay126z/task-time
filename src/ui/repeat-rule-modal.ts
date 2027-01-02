import { App, Modal, Notice, Setting } from "obsidian";
import type { Activity } from "../core/types";
import { dateKey, toMinutes } from "../domain/plan";
import { validActivityInput } from "../domain/activity-input";
import { ruleId, type OccurrenceRef } from "../notes/occurrence";
import type { Pattern } from "../notes/repeat-pattern";
import { NestedEditor } from "./nested-editor";
import { NoteLinkSuggest } from "./note-link-suggest";
import { RepeatEditor } from "./repeat-editor";

type SaveRule = (link: OccurrenceRef, pattern: Pattern, item: Omit<Activity, "id">, nested: string) => Promise<boolean>;

/** Create a Markdown template without materializing even the first occurrence. */
export class RepeatRuleModal extends Modal {
  private suggest?: NoteLinkSuggest;
  private children?: NestedEditor;

  constructor(app: App, private first: number, private path: string, private saveRule: SaveRule, private defaultType: "task" | "event", private showNotifications = true) {
    super(app);
  }

  onOpen() {
    this.contentEl.addClass("tasktime-dialog");
    const root = this.contentEl;
    root.createEl("h3", { text: "Create repeat rule" });
    root.createEl("p", { cls: "tasktime-hint", text: "Append to " + this.path + ". No Daily Notes will be created." });
    let name = "", id = "", date = dateKey(new Date()), kind: string = this.defaultType, start = "09:00", end = "09:30", nested = "";
    let saving = false;
    const suggestId = () => name.toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 80).replace(/^-|-$/g, "");
    const idField = new Setting(root).setName("Rule ID").setDesc("Unique within this note. Leave blank to use the suggested ID.");
    let idInput: HTMLInputElement;
    idField.addText(t => {
      idInput = t.inputEl;
      t.setPlaceholder("team-meeting").onChange(value => { id = value.trim(); });
    });
    new Setting(root).setClass("tasktime-primary-field").setName("Name").addText(t => {
      const update = (value: string) => { name = value.trim(); idInput.placeholder = suggestId() || "Enter a rule ID"; };
      t.setPlaceholder("Team meeting").onChange(update);
      this.suggest = new NoteLinkSuggest(this.app, t.inputEl, update, () => this.path);
    });
    new Setting(root).setName("Start date").addText(t => {
      t.inputEl.type = "date";
      t.setValue(date).onChange(value => { date = value; repeat.refresh(); });
    });
    new Setting(root).setClass("tasktime-primary-field").setName("Type").addDropdown(dd => dd.addOption("task", "Task")
      .addOption("event", "Event").addOption("all", "All-day task").setValue(kind)
      .onChange(value => { kind = value; time.settingEl.toggle(value !== "all"); }));
    const time = new Setting(root).setName("Time").addText(t => {
      t.inputEl.type = "time";
      t.inputEl.setAttribute("aria-label", "Start time");
      t.setValue(start).onChange(value => { start = value; });
    }).addText(t => {
      t.inputEl.type = "time";
      t.inputEl.setAttribute("aria-label", "End time");
      t.setValue(end).onChange(value => { end = value; });
    });
    const repeat = new RepeatEditor(root, () => date, this.first, undefined, true);
    new Setting(root).setName("Subtasks and notes");
    this.children = new NestedEditor(this.app, root.createDiv({ cls: "tasktime-nested-editor" }), "", value => { nested = value; });

    const save = async () => {
      if (saving) return;
      const key = id || suggestId();
      if (!name) { new Notice("Enter a name."); return; }
      if (!ruleId.test(key)) { new Notice("Use up to 80 letters, digits, underscores or hyphens. Start with a letter or digit."); return; }
      const allDay = kind === "all";
      const minutes = allDay ? 0 : toMinutes(start);
      const duration = allDay ? 0 : (end === "00:00" ? 1440 : toMinutes(end)) - minutes;
      if (!validActivityInput(date, minutes, allDay ? 10 : duration)) {
        new Notice("Choose a valid start date and a time range of at least 10 minutes ending by midnight.");
        return;
      }
      saving = true;
      try {
        const pattern = repeat.pattern();
        if (!pattern) throw new Error("Choose a repeat schedule.");
        if (await this.saveRule({ id: key, date }, pattern, { name, start: minutes, duration, allDay, plainBullet: kind === "event" }, nested)) {
          this.close();
          if (this.showNotifications) new Notice("Added " + key + " to " + this.path);
        }
      } catch (error) { new Notice(error instanceof Error ? error.message : String(error)); }
      finally { saving = false; }
    };
    new Setting(root).addButton(b => b.setButtonText("Cancel").onClick(() => this.close()))
      .addButton(b => b.setButtonText("Create rule").setCta().onClick(() => void save()));
  }

  onClose() { this.suggest?.destroy(); this.children?.destroy(); this.contentEl.empty(); }
}

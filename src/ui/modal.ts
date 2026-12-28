import { history, remainingPattern, type SeriesEdit } from "../notes/series";
import { dayCodes } from "../domain/recurrence";
import { RepeatEditor } from "./repeat-editor";
import { confirmAction } from "./confirm-action";
import type { ActivityPreset } from "../domain/duplicate";
import { mobileUI, presentTaskSheet } from "./mobile";
import { NestedEditor } from "./nested-editor";
import { nestedDraft } from "../notes/children";
import { NoteLinkSuggest } from "./note-link-suggest";
import { activityColor, categoryLabel, withCategory } from "../domain/activity-colors";
import { enabledActivityColors } from "./activity-tint";
import { priorityChoice, TASKS_EMOJIS, withPriority } from "../domain/priority";
import { validActivityInput } from "../domain/activity-input";
import { App, Modal, Notice, Setting } from "obsidian";
import type { ButtonComponent, TextComponent } from "obsidian";
import type TaskTimePlugin from "../main";
import type { NoteEntry } from "../notes/note-store";
import type { Activity } from "../core/types";
import { findOverlap, toMinutes, toTime } from "../domain/plan";


export class ActivityModal extends Modal {
  private name: string;
  private start: string;
  private duration: string;
  private selectedDate: string;
  private done: boolean;
  private event: boolean;
  private repeats?: RepeatEditor;
  private saving = false;
  private releaseSheet?: () => void;
  private noteSuggest?: NoteLinkSuggest;
  private nestedEditor?: NestedEditor;
  private nested: string;
  private originalNested: string;
  private allDay: boolean;

  constructor(app: App, private plugin: TaskTimePlugin, private date: string, private existing?: Activity, preset?: ActivityPreset, private onSaved?: () => void, private onClosed?: () => void, private weekly = false, private series?: SeriesEdit) {
    super(app);
    this.nested = this.originalNested = existing?.repeat?.nested ?? nestedDraft((existing as Partial<NoteEntry> | undefined)?.raw ?? []);
    if (!existing && preset?.nested) this.nested = preset.nested;
    this.name = existing?.name ?? preset?.name ?? "";
    this.allDay = existing ? !!existing.allDay : preset?.allDay ?? false;
    this.done = !!existing?.done;
    this.event = existing ? !!existing.plainBullet : !weekly && (preset?.plainBullet ?? plugin.data.timedTaskFormat === "bullet");
    const start = existing?.start ?? preset?.start ?? 9 * 60;
    this.duration = String(existing?.duration ?? preset?.duration ?? 30);
    this.selectedDate = date;
    this.start = toTime(start);

  }

  onOpen() {
    this.contentEl.addClass("tasktime-dialog");
    const { contentEl } = this;
    const mobile = mobileUI(contentEl.ownerDocument);
    this.releaseSheet?.();
    this.noteSuggest?.destroy();
    this.nestedEditor?.destroy();
    contentEl.empty();
    const heading = contentEl.createEl("h3");
    let submit: ButtonComponent;
    let typeSetting: Setting | undefined;
    let completedSetting: Setting | undefined;
    let prioritySetting: Setting | undefined;
    let syncPriority: (() => void) | undefined;
    const updateType = () => {
      const event = this.event && !this.allDay;
      prioritySetting?.settingEl.toggle(!event);
      typeSetting?.settingEl.toggle(!this.allDay);
      typeSetting?.setDesc(event && this.existing?.done ? "Saving as an event removes the completed checkbox." : "");
      if (typeSetting) completedSetting?.settingEl.toggle(!event);
      const kind = event ? "event" : this.weekly ? "weekly task" : "task";
      if (this.series) {
        heading.textContent = "Edit this and following occurrences";
        submit.setButtonText("Update series");
        return;
      }
      heading.textContent = `${this.existing ? "Edit" : "Add"} ${kind}`;
      submit.setButtonText(this.existing ? "Save" : `Add ${kind}`);
    };

    let nameInput: TextComponent | null = null;
    let syncCategory: (() => void) | undefined;
    const updateName = (value: string) => { this.name = value; syncPriority?.(); syncCategory?.(); };
    new Setting(contentEl).setName("Name").addText((t) => {
      nameInput = t;
      t.setPlaceholder("Deep work").setValue(this.name).onChange(updateName);
      this.noteSuggest = new NoteLinkSuggest(this.app, t.inputEl, updateName);
      if (!mobile || !this.name) window.setTimeout(() => {
        if (t.inputEl.isConnected) t.inputEl.focus();
      }, 0);
    });

    const rules = enabledActivityColors(this.plugin.data);
    if (rules?.length) {
      new Setting(contentEl).setName("Category").setDesc("Changing this replaces the configured category tags in the name.").addDropdown(dd => {
        dd.addOption("", "None");
        for (const rule of rules) dd.addOption(rule.tag, categoryLabel(rule));
        syncCategory = () => { dd.setValue(activityColor(this.name, rules)?.tag ?? ""); };
        syncCategory();
        dd.onChange(tag => {
          updateName(withCategory(this.name, tag, rules));
          nameInput?.setValue(this.name);
        });
      });
    }
    if (this.plugin.data.prioritiesEnabled) {
      const { priorityTags: tags, priorityFormat } = this.plugin.data;
      prioritySetting = new Setting(contentEl).setName("Priority").addDropdown(dd => {
        dd.addOption("", "None");
        if (priorityFormat !== "emoji") for (const level of ["high", "medium", "low"] as const) {
          if (tags[level]) dd.addOption(level, level[0].toUpperCase() + level.slice(1) + " · " + tags[level]);
        }
        if (priorityFormat !== "tags") for (const [level, emoji] of Object.entries(TASKS_EMOJIS)) {
          dd.addOption(emoji, emoji + " " + level[0].toUpperCase() + level.slice(1));
        }
        let current: HTMLOptionElement | undefined;
        syncPriority = () => {
          const choice = priorityChoice(this.name, tags);
          current?.remove();
          current = undefined;
          // Keep an existing marker visible without offering it for new selections.
          if (choice && priorityFormat !== "both" &&
              !Array.from(dd.selectEl.options).some(option => option.value === choice.value)) {
            current = dd.selectEl.createEl("option", { text: "Current · " + choice.level, value: choice.value });
            current.disabled = true;
          }
          dd.setValue(choice?.value ?? "");
        };
        syncPriority();
        dd.onChange(value => {
          updateName(withPriority(this.name, value, tags));
          nameInput?.setValue(this.name);
        });
      });
    }
    if (this.weekly) contentEl.createEl("p", { cls: "tasktime-hint", text: `Week of ${this.date} · ${this.plugin.data.weeklyTaskHeading}. Save to the weekly note; schedule on a day later.` });
    if (!this.weekly) {
      new Setting(contentEl).setName("Date")
        .setDesc(this.series ? "First date of the new schedule. Earlier dates stay unchanged." : "Choose any date for this task.")
        .addText((t) => {
          t.inputEl.type = "date";
          t.setValue(this.selectedDate).onChange((value) => { this.selectedDate = value; this.repeats?.refresh(); });
        });

      if (!this.existing) {
        new Setting(contentEl).setName("All-day").setDesc("Create an untimed checkbox in this Daily Note. Turn off to choose a time.")
          .addToggle((toggle) => toggle.setValue(this.allDay).onChange((value) => {
            this.allDay = value;
            updateType();
            startSetting.settingEl.style.display = value ? "none" : "";
            durationSetting.settingEl.style.display = value ? "none" : "";
          }));
      }
      const startSetting = new Setting(contentEl).setName("Start").addText((t) => {
        t.inputEl.type = "time";
        t.setValue(this.start).onChange((v) => (this.start = v));
      });
      const durationSetting = new Setting(contentEl).setName("Duration (minutes)").setDesc("At least 10 minutes; the block must end by midnight.").addText((t) => {
        t.inputEl.type = "number";
        t.inputEl.min = "10";
        t.inputEl.max = "1440";
        t.inputEl.step = "1";
        t.setValue(this.duration).onChange((v) => (this.duration = v));
      });

      startSetting.settingEl.style.display = this.allDay ? "none" : "";
      durationSetting.settingEl.style.display = this.allDay ? "none" : "";

    }

    if (!this.weekly && this.plugin.data.repeatsEnabled) {
      if (this.series) {
        const { rule, snapshot, date } = this.series;
        const chain = history(snapshot.rules, rule);
        const saved = chain.flatMap(r => [...r.generated]).filter(d => d >= date).length;
        const skips = chain.flatMap(r => [...r.skipped]).filter(d => d >= date).length;
        contentEl.createEl("p", { cls: "tasktime-hint", text: "Replace the schedule from " + date + " · " + saved + " saved and " + skips + " skipped dates will stay unchanged." });
        this.repeats = new RepeatEditor(contentEl, () => this.selectedDate, dayCodes.indexOf(rule.weekStart), remainingPattern(rule, date));
      } else if (this.existing?.repeat) {
        const occurrence = this.existing;
        new Setting(contentEl).setName("This occurrence").setDesc(this.existing.repeat.description)
          .addButton(b => b.setButtonText("Edit this and following…").onClick(() => {
            if (this.saving) return;
            void this.switchScope(occurrence);
          }));
      } else if (this.plugin.data.repeatNotePath) {
        this.repeats = new RepeatEditor(contentEl, () => this.selectedDate, this.plugin.data.weekStartsOn, undefined, false, !!this.existing);
      } else contentEl.createEl("p", { cls: "tasktime-hint", text: "To repeat, choose or create a rules note in TaskTime settings." });
    }
    const canChooseType = this.existing ? !this.allDay : !this.weekly;
    if (canChooseType && this.plugin.data.timedTaskFormat === "mixed") {
      typeSetting = new Setting(contentEl).setName("Type").addDropdown(dd => dd
        .addOption("task", "Task (checkbox)").addOption("event", "Event (plain bullet)")
        .setValue(this.event ? "event" : "task").onChange(value => {
          this.event = value === "event";
          updateType();
        }));
    }
    if (!this.series && this.existing && (!this.existing.plainBullet || typeSetting)) {
      completedSetting = new Setting(contentEl).setName("Completed").setDesc("Turn off to mark unfinished.")
        .addToggle((toggle) => toggle.setValue(this.done).onChange((done) => { this.done = done; }));
    }


    new Setting(contentEl).setName("Subtasks and bullet lists")
      .setDesc("Edit items below. Drag the grip to reorder; use arrows to move or nest items. Changes are applied when you save the task.");
    this.nestedEditor = new NestedEditor(this.app, contentEl.createDiv({ cls: "tasktime-nested-editor" }), this.nested, value => { this.nested = value; });

    const row = new Setting(contentEl);
    if (this.existing && !this.series) row.addButton((b) => b.setButtonText(this.existing?.repeat ? "Skip" : "Delete").setDestructive().onClick(() => void this.remove()));
    row.addButton((b) => b.setButtonText("Cancel").onClick(() => this.close()));
    row.addButton(b => { submit = b.setCta().onClick(() => void this.save()); });
    updateType();

    if (mobile) this.releaseSheet = presentTaskSheet(this, row.settingEl);
    else contentEl.createEl("p", {
      cls: "tasktime-hint",
      text: this.existing
        ? "Tip: Mod+Enter saves."
        : "Tip: Mod+Enter adds this entry.",
    });

    contentEl.addEventListener("keydown", (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key === "Enter") {
        event.preventDefault();
        void this.save();
      }
    });
  }

  private async switchScope(item: Activity) {
    const changed = this.name !== item.name || this.nested !== this.originalNested ||
      this.selectedDate !== this.date || this.done !== !!item.done || this.event !== !!item.plainBullet ||
      this.start !== toTime(item.start) || Number(this.duration) !== item.duration;
    if (changed && !await confirmAction(this.app, "Switch to the series template?",
      "Discard unsaved edits to this occurrence and open the series template?", "Switch")) return;
    this.close();
    await this.plugin.editFollowing(item);
  }

  private build(copyDate: string): Omit<Activity, "id"> | null {
    if (!validActivityInput(this.selectedDate, 0, 10)) {
      new Notice("Choose a valid date."); return null;
    }
    const name = this.name.trim();
    if (!name) { new Notice("Give the activity a name."); return null; }
    if (this.allDay) return { name, start: 0, duration: 0, allDay: true };
    const start = toMinutes(this.start);
    const duration = Number(this.duration);
    if (!validActivityInput(this.selectedDate, start, duration)) {
      new Notice("Choose a valid date, start time and duration of at least 10 minutes, ending by midnight.");
      return null;
    }
    const sameSlot = this.selectedDate === this.date && this.existing?.start === start && this.existing.duration === duration;
    if (!this.series && !this.weekly && !sameSlot) {
      const clash = findOverlap(this.plugin.getPlan(copyDate), start, duration, copyDate === this.date ? this.existing?.id : undefined);
      if (clash) { new Notice(`Overlaps with “${clash.name}”. Choose another time.`); return null; }
    }
    return { name, start, duration, allDay: false, ...(this.event || this.existing ? { plainBullet: this.event } : {}) };
  }

  private async save() {
    if (this.saving) return;
    let pattern;
    try { pattern = this.repeats?.pattern(); }
    catch (error) { new Notice(error instanceof Error ? error.message : String(error)); return; }
    const built = this.build(pattern && !this.existing ? pattern.firstDate : this.selectedDate);
    if (!built) return;
    if (!this.series && pattern && this.existing && this.date !== this.selectedDate) {
      new Notice("Move this entry to its new date before making it repeat."); return;
    }
    this.saving = true;
    const nested = this.nested === this.originalNested ? [] : [this.nested] as [string];
    const edited = this.existing ? { ...this.existing, ...built, done: !built.plainBullet && this.done } : undefined;
    if (this.series && (!pattern || !edited)) {
      this.saving = false;
      new Notice("Repeat settings changed. Reopen Manage repeats.");
      return;
    }
    const ok = this.series && pattern && edited
      ? await this.plugin.reviseSeries(this.series, this.selectedDate, pattern, edited, ...nested)
      : pattern
      ? await this.plugin.startSeries(this.selectedDate, edited ?? { ...built, id: "" }, pattern, ...nested)
      : this.weekly
      ? edited ? await this.plugin.saveWeeklyTask(this.date, edited, ...nested) : await this.plugin.addWeeklyTask(this.date, built.name, ...nested)
      : edited
      ? await this.plugin.saveActivityEdit(this.date, this.selectedDate, edited, ...nested)
      : await this.plugin.addActivity(this.selectedDate, built, ...nested);
    this.saving = false;
    if (ok) { this.close(); this.onSaved?.(); }
  }

  private async remove() {
    if (this.saving || !this.existing) return;
    this.saving = true;
    try {
      if (this.existing.repeat) {
        if (await this.plugin.skipOccurrence(this.existing)) this.close();
        return;
      }
      const kind = this.existing.plainBullet ? "event" : "task";
      if (!await confirmAction(this.app, `Delete ${kind}?`, `Delete this ${kind} and its nested items from its ${this.weekly ? "weekly" : "daily"} note?`)) return;
      const ok = this.weekly ? await this.plugin.deleteWeeklyTask(this.date, this.existing.id) : await this.plugin.deleteActivity(this.date, this.existing.id);
      if (ok) this.close();
    } finally { this.saving = false; }
  }

  onClose() { this.releaseSheet?.(); this.releaseSheet = undefined; this.noteSuggest?.destroy(); this.nestedEditor?.destroy(); this.contentEl.empty(); this.onClosed?.(); }
}

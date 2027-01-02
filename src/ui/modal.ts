import { timerLabels } from "./timer-labels";
import { currentFocusTask } from "../domain/focus";
import { currentTimerTask } from "../domain/activity-timer";
import { newEntryType } from "../core/config";
import { history, remainingPattern, type SeriesEdit } from "../notes/series";
import { dayCodes } from "../domain/recurrence";
import { RepeatEditor } from "./repeat-editor";
import { confirmAction } from "./confirm-action";
import type { ActivityPreset } from "../domain/duplicate";
import { mobileUI, presentTaskSheet } from "./mobile";
import { renderDurationFields } from "./duration-fields";
import { NestedEditor } from "./nested-editor";
import { nestedDraft } from "../notes/children";
import { weeklyKey } from "../domain/weekly";
import { NoteLinkSuggest } from "./note-link-suggest";
import { categoryShortcuts, editorCategoryTitle, renderCategories } from "./editor-categories";
import { enabledActivityColors } from "./activity-tint";
import { priorityChoice, TASKS_EMOJIS, withPriority } from "../domain/priority";
import { validActivityInput } from "../domain/activity-input";
import { App, Modal, Notice, Scope, Setting, setIcon } from "obsidian";
import type { ButtonComponent, DropdownComponent, TextComponent, ToggleComponent } from "obsidian";
import type TaskTimePlugin from "../main";
import type { NoteEntry } from "../notes/note-store";
import type { Activity } from "../core/types";
import { findOverlap, formatClock, formatDuration, toMinutes, toTime } from "../domain/plan";


type ErrorField = "title" | "date" | "timing" | "advanced" | "save";

export class ActivityModal extends Modal {
  private name: string;
  private start: string;
  private duration: string;
  private selectedDate: string;
  private done: boolean;
  private event: boolean;
  private repeats?: RepeatEditor;
  private saving = false;
  private setBusy?: (busy: boolean) => void;
  private showError?: (field: ErrorField, message: string) => void;
  private clearError?: () => void;
  private releaseSheet?: () => void;
  private editorEvents?: AbortController;
  private noteSuggest?: NoteLinkSuggest;
  private nestedEditor?: NestedEditor;
  private nested: string;
  private originalNested: string;
  private allDay: boolean;
  private readonly selectedTime: boolean;

  constructor(app: App, private plugin: TaskTimePlugin, private date: string, private existing?: Activity, preset?: ActivityPreset, private onSaved?: () => void, private onClosed?: () => void, private weekly = false, private series?: SeriesEdit) {
    super(app);
    // Handle the picker before the parent modal's Escape binding.
    this.scope = new Scope(this.scope);
    this.scope.register([], "Escape", event => {
      const trigger = this.contentEl.querySelector<HTMLButtonElement>('.tasktime-category-trigger[aria-expanded="true"]');
      if (!trigger || event.isComposing) return;
      event.preventDefault();
      event.stopPropagation();
      trigger.click();
      trigger.focus();
      return false;
    });
    this.nested = this.originalNested = existing?.repeat?.nested ?? nestedDraft((existing as Partial<NoteEntry> | undefined)?.raw ?? []);
    if (!existing && preset?.nested) this.nested = preset.nested;
    this.name = existing?.name ?? preset?.name ?? "";
    this.allDay = existing ? !!existing.allDay : preset?.allDay ?? false;
    this.done = !!existing?.done;
    this.event = existing ? !!existing.plainBullet : !weekly && (preset?.plainBullet ?? newEntryType(plugin.data) === "event");
    const start = existing?.start ?? preset?.start ?? 9 * 60;
    this.duration = String(existing?.duration ?? preset?.duration ?? 30);
    this.selectedDate = date;
    this.selectedTime = !existing && !!preset?.fromSelection;
    this.start = toTime(start);

  }

  onOpen() {
    this.contentEl.addClass("tasktime-dialog", "tasktime-editor");
    const { contentEl } = this;
    const mobile = mobileUI(contentEl.ownerDocument);
    this.editorEvents?.abort();
    this.editorEvents = new AbortController();
    const { signal } = this.editorEvents;
    this.releaseSheet?.();
    this.noteSuggest?.destroy();
    this.nestedEditor?.destroy();
    contentEl.empty();
    const header = contentEl.createEl("h3");
    const item = this.existing;
    const canTime = () => !this.weekly && !this.series && this.plugin.data.activityTimerEnabled &&
      !this.plugin.activityTimer.active && !!item && currentTimerTask(this.date, item, new Date());
    const canFocus = () => !this.weekly && !this.series && !!item && currentFocusTask(this.date, item, new Date());
    const showFocus = canFocus();
    const heading = showFocus ? header.createSpan() : header;
    let focusButton: HTMLButtonElement | undefined;
    let timer: HTMLButtonElement | undefined;
    let submit: ButtonComponent;
    let typeSetting: Setting | undefined;
    let typePicker: DropdownComponent | undefined;
    let allDayToggle: ToggleComponent | undefined;
    let scheduleSection: HTMLDetailsElement | undefined;
    let refreshSchedule: (() => void) | undefined;
    let completedSetting: Setting | undefined;
    let prioritySetting: Setting | undefined;
    let syncPriority: (() => void) | undefined;
    const updateType = () => {
      const event = this.event && !this.allDay;
      const priority = !!prioritySetting && !event;
      advanced.toggle(priority || repeatEnabled);
      advancedTitle.setText(priority && repeatEnabled ? "Priority and repeat" : priority ? "Priority" : "Repeat");
      prioritySetting?.settingEl.toggle(!event);
      typePicker?.setValue(event ? "event" : "task");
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
    let syncCategory: ((name: string) => void) | undefined;
    const updateName = (value: string) => { this.clearError?.(); this.name = value; syncPriority?.(); syncCategory?.(value); };
    const rules = enabledActivityColors(this.plugin.data);
    const categoryTitle = editorCategoryTitle(this.name, rules ? this.plugin.data.activityColors : []);
    this.name = categoryTitle.initialName;
    const actions = showFocus ? header.createSpan({ cls: "tasktime-editor-live-actions" }) : undefined;
    if (item && actions) {
      header.addClass("tasktime-editor-timer-heading");
      focusButton = actions.createEl("button", { cls: "tasktime-editor-focus", type: "button",
        attr: { "aria-label": "Open focus mode", title: "Show the scheduled countdown" } });
      setIcon(focusButton.createSpan(), "focus");
      focusButton.createSpan({ text: "Focus mode" });
      focusButton.onclick = () => {
        if (this.saving) return;
        if (!canFocus()) {
          actions.hide();
          new Notice("This activity is no longer in progress.");
          return;
        }
        if (this.hasEdits(item, categoryTitle.initialName) || this.repeats?.enabled) {
          new Notice("Save your changes before opening Focus mode.");
          return;
        }
        this.close();
        this.plugin.openFocus(item.id);
      };
    }
    if (item && actions && canTime()) {
      timer = actions.createEl("button", { cls: "tasktime-editor-timer", type: "button" });
      setIcon(timer.createSpan(), "timer");
      timer.createSpan({ text: timerLabels.setup });
      timer.onclick = async () => {
        if (this.saving) return;
        if (!canTime()) {
          timer?.hide();
          new Notice("This entry is no longer available for timing.");
          return;
        }
        if (this.hasEdits(item, categoryTitle.initialName) || this.repeats?.enabled) {
          new Notice("Save your changes and reopen the entry before starting a timer.");
          return;
        }
        row.controlEl.inert = contentEl.inert = true;
        try {
          await this.plugin.activityTimer.fromEditor(item, () => {
            if (signal.aborted || !header.isConnected) return;
            this.releaseEditor();
            this.containerEl.removeClass("tasktime-sheet-host");
            this.modalEl.removeClass("tasktime-sheet");
            contentEl.removeClass("tasktime-editor");
            contentEl.inert = false;
            contentEl.scrollTop = 0;
            return this;
          });
        } catch {
          new Notice("Could not prepare the timer. Try again.");
        } finally {
          if (!signal.aborted) row.controlEl.inert = contentEl.inert = false;
        }
      };
    }
    const typeName = (value: string) => { categoryTitle.typed(); updateName(value); };
    const title = contentEl.createDiv({ cls: "tasktime-editor-title" });
    new Setting(title).setName("Name").addText((t) => {
      nameInput = t;
      t.setPlaceholder("Deep work").setValue(this.name).onChange(typeName);
      this.noteSuggest = new NoteLinkSuggest(this.app, t.inputEl, typeName, () => this.plugin.notePath(this.weekly ? weeklyKey(this.date) : this.selectedDate));
      if (!mobile || !this.name) window.setTimeout(() => {
        if (t.inputEl.isConnected) t.inputEl.focus();
      }, 0);
    }).settingEl.addClass("tasktime-primary-field");

    const identity = contentEl.createDiv({ cls: "tasktime-editor-identity" });
    const canChooseType = this.existing ? !this.allDay : !this.weekly;
    if (canChooseType && this.plugin.data.timedTaskFormat === "mixed") {
      typeSetting = new Setting(identity).setName("Type").addDropdown(dd => {
        typePicker = dd;
        dd.addOption("task", "Task").addOption("event", "Event")
          .onChange(value => {
            this.event = value === "event";
            if (this.event && this.allDay) {
              this.allDay = false;
              allDayToggle?.setValue(false);
              if (scheduleSection) scheduleSection.open = true;
              refreshSchedule?.();
            }
            updateType();
          });
      });
      typeSetting.settingEl.addClass("tasktime-primary-field");
    }
    if (!this.series && this.existing && (!this.existing.plainBullet || typeSetting)) {
      completedSetting = new Setting(identity).setName("Completed")
        .addToggle((toggle) => toggle.setValue(this.done).onChange((done) => {
          this.done = done;
          focusButton?.toggle(!done && canFocus());
          timer?.toggle(!done && canTime());
        }));
    }
    if (rules?.length) {
      const { quickCategoryOrder, hiddenQuickCategories } = this.plugin.data;
      const shortcuts = categoryShortcuts(rules, quickCategoryOrder, hiddenQuickCategories);
      syncCategory = renderCategories(contentEl, rules, shortcuts, tag => {
        updateName(categoryTitle.choose(this.name, tag));
        nameInput?.setValue(this.name); this.noteSuggest?.refreshLabel();
      });
      syncCategory(this.name);
    }
    if (this.weekly) contentEl.createEl("p", { cls: "tasktime-hint", text: `Week of ${this.date} · ${this.plugin.data.weeklyTaskHeading}. Save to the weekly note; schedule on a day later.` });
    if (!this.weekly) {
      scheduleSection = contentEl.createEl("details", { cls: "tasktime-editor-section tasktime-editor-when" });
      scheduleSection.open = !this.selectedTime;
      const when = scheduleSection.createEl("summary");
      const schedule = scheduleSection.createDiv({ cls: "tasktime-editor-schedule" });
      const dateRow = schedule.createDiv({ cls: "tasktime-editor-date" });
      new Setting(dateRow).setName("Date")
        .setDesc(this.series ? "First date of the new schedule. Earlier dates stay unchanged." : "")
        .addText(t => {
          t.inputEl.type = "date";
          t.setValue(this.selectedDate).onChange(value => { this.selectedDate = value; refreshSchedule?.(); this.repeats?.refresh(); });
        });

      const timing = schedule.createDiv({ cls: "tasktime-editor-timing" });
      refreshSchedule = () => {
        timing.toggle(!this.allDay);
        const from = toMinutes(this.start), minutes = Number(this.duration);
        const format = this.plugin.data.clockFormat;
        const end = from + minutes === 1440 ? "midnight" : formatClock(from + minutes, format);
        const range = this.allDay ? "All-day" : validActivityInput(this.selectedDate, from, minutes)
          ? formatClock(from, format) + "–" + end + " · " + formatDuration(minutes) : "Check schedule";
        when.setText("Schedule · " + (this.selectedDate || "Choose date") + " · " + range);
      };
      if (!this.existing) {
        new Setting(dateRow).setName("All-day").addToggle(toggle => {
          allDayToggle = toggle;
          toggle.setValue(this.allDay).onChange(value => {
            this.allDay = value;
            refreshSchedule?.();
            updateType();
          });
        });
      }
      refreshSchedule();
      if (!this.existing || !this.allDay) {
        renderDurationFields(timing, this.plugin.data.clockFormat, this.start, this.duration, (start, duration) => {
          this.clearError?.();
          this.start = start;
          this.duration = duration;
          refreshSchedule?.();
        });
      }
    }

    const repeatEnabled = !this.weekly && this.plugin.data.repeatsEnabled;
    const advanced = contentEl.createEl("details", { cls: "tasktime-editor-section tasktime-editor-advanced" });
    const advancedTitle = advanced.createEl("summary");
    advanced.open = !!this.series || !!this.existing?.repeat ||
      (!this.selectedTime && this.plugin.data.prioritiesEnabled && !this.event && !!priorityChoice(this.name, this.plugin.data.priorityTags));
    if (this.plugin.data.prioritiesEnabled) {
      const { priorityTags: tags, priorityFormat } = this.plugin.data;
      prioritySetting = new Setting(advanced).setName("Priority").addDropdown(dd => {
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
          nameInput?.setValue(this.name); this.noteSuggest?.refreshLabel();
        });
      });
    }
    if (repeatEnabled) {
      if (this.series) {
        const { rule, snapshot, date } = this.series;
        const chain = history(snapshot.rules, rule);
        const saved = chain.flatMap(r => [...r.generated]).filter(d => d >= date).length;
        const skips = chain.flatMap(r => [...r.skipped]).filter(d => d >= date).length;
        advanced.createEl("p", { cls: "tasktime-hint", text: "Replace the schedule from " + date + " · " + saved + " saved and " + skips + " skipped dates will stay unchanged." });
        this.repeats = new RepeatEditor(advanced, () => this.selectedDate, dayCodes.indexOf(rule.weekStart), remainingPattern(rule, date));
      } else if (this.existing?.repeat) {
        const occurrence = this.existing;
        new Setting(advanced).setName("This occurrence").setDesc(this.existing.repeat.description)
          .addButton(b => b.setButtonText("Edit this and following…").onClick(() => {
            if (this.saving) return;
            void this.switchScope(occurrence);
          }));
      } else if (this.plugin.data.repeatNotePath) {
        this.repeats = new RepeatEditor(advanced, () => this.selectedDate, this.plugin.data.weekStartsOn, undefined, false, !!this.existing);
      } else advanced.createEl("p", { cls: "tasktime-hint", text: "To repeat, choose or create a rules note in TaskTime settings." });
    }
    const children = contentEl.createEl("details", { cls: "tasktime-editor-section tasktime-editor-children" });
    children.open = !!this.nested.trim();
    const summary = children.createEl("summary");
    const countItems = () => {
      const count = this.nestedEditor?.itemCount;
      summary.setText("Subtasks and notes" + (count ? " · " + count : ""));
    };
    this.nestedEditor = new NestedEditor(this.app, children.createDiv({ cls: "tasktime-nested-editor" }), this.nested, value => {
      this.nested = value;
      countItems();
    });
    countItems();

    const saveError = contentEl.createDiv({ cls: "tasktime-editor-error", attr: { role: "alert" } });
    let alert = saveError;
    let invalid: HTMLElement | undefined;
    this.clearError = () => {
      if (alert !== saveError) alert.remove();
      saveError.empty();
      alert = saveError;
      invalid?.removeClass("is-invalid");
      invalid = undefined;
    };
    this.showError = (field, message) => {
      this.clearError?.();
      if (field === "advanced") advanced.open = true;
      if (scheduleSection && (field === "date" || field === "timing")) scheduleSection.open = true;
      const target = field === "save" ? contentEl : contentEl.querySelector<HTMLElement>(".tasktime-editor-" + field) ?? contentEl;
      if (target !== contentEl) {
        invalid = target;
        target.addClass("is-invalid");
        alert = target.createDiv({ cls: "tasktime-editor-error", attr: { role: "alert" } });
      }
      alert.setText(message);
      alert.scrollIntoView({ block: "nearest" });
    };
    contentEl.addEventListener("input", () => this.clearError?.(), { signal });
    contentEl.addEventListener("change", () => this.clearError?.(), { signal });

    const row = new Setting(contentEl);
    row.settingEl.addClass("tasktime-editor-actions");
    if (this.existing && !this.series) row.addButton((b) => b.setButtonText(this.existing?.repeat ? "Skip" : "Delete").setDestructive().onClick(() => void this.remove()));
    row.addButton(b => {
      b.setButtonText("Cancel").onClick(() => this.close());
      if (mobile) row.controlEl.prepend(b.buttonEl);
    });
    row.addButton(b => {
      submit = b.setCta().onClick(() => void this.save());
      if (mobile) row.controlEl.prepend(b.buttonEl);
    });
    updateType();
    this.setBusy = busy => {
      submit.setDisabled(busy);
      contentEl.inert = busy;
      if (busy) submit.setButtonText("Saving…");
      else updateType();
    };

    if (mobile) {
      // Keep the visual and keyboard order together, independent of mobile Setting styles.
      row.controlEl.removeClass("setting-item-control");
      this.releaseSheet = presentTaskSheet(this, row.controlEl);
      row.settingEl.remove();
    } else row.setDesc("Ctrl / ⌘ + Enter to save");

    contentEl.addEventListener("keydown", (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.isComposing || event.repeat || this.saving) return;
      if (event.key === "Escape") {
        event.stopPropagation();
        event.preventDefault();
        this.close();
        return;
      }
      const plain = !event.altKey && !event.shiftKey && event.target === nameInput?.inputEl;
      if (event.key === "Enter" && (event.metaKey || event.ctrlKey || plain)) {
        event.preventDefault();
        void this.save();
      }
    }, { signal });
  }

  private hasEdits(item: Activity, initialName: string) {
    return this.name !== initialName || this.nested !== this.originalNested ||
      this.selectedDate !== this.date || this.done !== !!item.done || this.event !== !!item.plainBullet ||
      this.start !== toTime(item.start) || Number(this.duration) !== item.duration;
  }

  private async switchScope(item: Activity) {
    if (this.hasEdits(item, item.name) && !await confirmAction(this.app, "Switch to the series template?",
      "Discard unsaved edits to this occurrence and open the series template?", "Switch")) return;
    this.close();
    await this.plugin.editFollowing(item);
  }

  private fail(field: ErrorField, message: string) {
    if (this.showError) this.showError(field, message);
    else new Notice(message);
    return null;
  }

  private build(copyDate: string): Omit<Activity, "id"> | null {
    if (!validActivityInput(this.selectedDate, 0, 10)) {
      return this.fail("date", "Choose a valid date.");
    }
    const name = this.name.trim();
    if (!name) { return this.fail("title", "Give the activity a name."); }
    if (this.allDay) return { name, start: 0, duration: 0, allDay: true };
    const start = toMinutes(this.start);
    const duration = Number(this.duration);
    if (!validActivityInput(this.selectedDate, start, duration)) {
      return this.fail("timing", "Choose a start and at least 10 whole minutes, ending by midnight.");
    }
    const sameSlot = this.selectedDate === this.date && this.existing?.start === start && this.existing.duration === duration;
    if (!this.series && !this.weekly && !sameSlot) {
      const clash = findOverlap(this.plugin.getPlan(copyDate), start, duration, copyDate === this.date ? this.existing?.id : undefined);
      if (clash) { return this.fail("timing", `Overlaps with “${clash.name}”. Choose another time.`); }
    }
    return { name, start, duration, allDay: false, ...(this.event || this.existing ? { plainBullet: this.event } : {}) };
  }

  private async save() {
    if (this.saving) return;
    this.clearError?.();
    let ok: boolean | undefined;
    try {
      ok = await this.writeDraft();
    } catch (error) {
      this.fail("save", "Could not save. " + (error instanceof Error ? error.message : String(error)));
    } finally {
      if (this.saving) this.setBusy?.(false);
      this.saving = false;
    }
    if (ok === false) this.fail("save", "Not saved. Your changes are still here. Review them and try again.");
    if (ok) { this.close(); this.onSaved?.(); }
  }

  private async writeDraft() {
    let pattern;
    try { pattern = this.repeats?.pattern(); }
    catch (error) { this.fail("advanced", error instanceof Error ? error.message : String(error)); return; }
    const built = this.build(pattern && !this.existing ? pattern.firstDate : this.selectedDate);
    if (!built) return;
    if (!this.series && pattern && this.existing && this.date !== this.selectedDate) {
      this.fail("advanced", "Move this entry to its new date before making it repeat."); return;
    }
    const nested = this.nested === this.originalNested ? [] : [this.nested] as [string];
    const edited = this.existing ? { ...this.existing, ...built, done: !built.plainBullet && this.done } : undefined;
    if (this.series && (!pattern || !edited)) {
      this.fail("advanced", "Repeat settings changed. Reopen Manage repeats.");
      return;
    }
    this.saving = true;
    this.setBusy?.(true);
    return this.series && pattern && edited
      ? await this.plugin.reviseSeries(this.series, this.selectedDate, pattern, edited, ...nested)
      : pattern
      ? await this.plugin.startSeries(this.selectedDate, edited ?? { ...built, id: "" }, pattern, ...nested)
      : this.weekly
      ? edited ? await this.plugin.saveWeeklyTask(this.date, edited, ...nested) : await this.plugin.addWeeklyTask(this.date, built.name, ...nested)
      : edited
      ? await this.plugin.saveActivityEdit(this.date, this.selectedDate, edited, ...nested)
      : await this.plugin.addActivity(this.selectedDate, built, ...nested);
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

  private releaseEditor() {
    if (this.editorEvents?.signal.aborted) return;
    this.editorEvents?.abort();
    this.releaseSheet?.();
    this.releaseSheet = undefined;
    this.noteSuggest?.destroy();
    this.nestedEditor?.destroy();
    this.contentEl.empty();
    this.onClosed?.();
  }

  onClose() { this.releaseEditor(); }
}

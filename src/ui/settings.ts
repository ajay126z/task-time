import { AppearancePreviews } from "./appearance-preview";
import { blockSettings } from "./block-settings";
import { repeatSettings } from "./repeat-settings";
import { parseSlices } from "../domain/day-slices";
import { BLOCK_DURATIONS, normalizeBlockRange, normalizeBlockDuration, HEADING_LEVELS, normalizeHeadingLevel, normalizeWeekDaysShown, WEEK_DAY_COUNTS } from "../core/config";
import { toMinutes, toTime } from "../domain/plan";
import { configuredHours, validHours } from "../domain/hours";
import { App, Notice, PluginSettingTab } from "obsidian";
import type { Setting, SettingDefinitionGroup, SettingDefinitionItem, SettingDefinitionPage } from "obsidian";
import { dailyJournals, weeklyJournals } from "../integrations/journals";
import type TaskTimePlugin from "../main";
import { DEFAULT_NOTE_HEADING } from "../notes/note";

export class TaskTimeSettingTab extends PluginSettingTab {
  // Obsidian may reuse preview rows when it rebuilds conditional settings.
  private readonly previews = new AppearancePreviews(() => this.plugin.data);
  constructor(app: App, private plugin: TaskTimePlugin) { super(app, plugin); }

  hide() {
    this.previews.clear();
    super.hide();
  }

  getSettingDefinitions(): SettingDefinitionItem[] {
    const d = this.plugin.data;
    const previews = this.previews;
    const notes: SettingDefinitionPage[] = [];
    const calendar: SettingDefinitionPage[] = [];
    const time: SettingDefinitionPage[] = [];
    let sections: SettingDefinitionGroup[];
    let current: SettingDefinitionGroup;
    const page = (category: SettingDefinitionPage[], name: string, displayValue: () => string, desc?: string) => {
      sections = [];
      category.push({ type: "page", name, desc, displayValue, items: sections });
    };
    const group = (heading: string) => {
      current = { type: "group", heading, items: [] };
      sections.push(current);
    };
    const row = (name: string, desc: string, render: (setting: Setting) => void) => {
      current.items!.push({ name, desc, render: setting => {
        setting.settingEl.addClass("tasktime-setting");
        render(setting);
      } });
    };
    const weekdays = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
    const bounds = configuredHours(d);
    const enabled = (on: boolean) => on ? "On" : "Off";
    const reload = async () => { this.plugin.resetNoteCache(); await this.plugin.persist(); };
    const rebuild = async () => { await reload(); this.update(); };
    const journal = (weekly: boolean) => row(weekly ? "Weekly journal" : "Daily journal", "Choose the journal that supplies tasks.", setting => {
      setting.setDesc("Loading journals…");
      void (weekly ? weeklyJournals(this.app) : dailyJournals(this.app)).then(names => {
        if (!setting.settingEl.isConnected) return;
        setting.setDesc(names.length ? weekly ? "Its week start must match TaskTime." : "Only this daily journal supplies daily tasks." : "Create a journal in Journals, then reopen these settings.");
        setting.addDropdown(dd => {
          const selected = weekly ? d.weeklyJournalName : d.journalName;
          dd.addOption("", weekly ? "Choose a weekly journal" : "Choose a daily journal");
          if (selected && !names.includes(selected)) dd.addOption(selected, `${selected} (unavailable)`);
          for (const name of names) dd.addOption(name, name);
          dd.setValue(selected).onChange(async value => {
            if (weekly) d.weeklyJournalName = value; else d.journalName = value;
            await reload();
          });
        });
      }).catch((error: unknown) => {
        if (setting.settingEl.isConnected) setting.setDesc(error instanceof Error ? error.message : String(error));
      });
    });

    const headingOptions = (kind: "daily" | "weekly") => {
      const label = kind === "daily" ? "Daily" : "Weekly";
      const level = `${kind}HeadingLevel` as const;
      const separator = `${kind}HeadingSeparator` as const;
      row(`${label} heading level`, "Used when creating a section. Existing headings keep their level.", setting => {
        setting.addDropdown(dd => {
          for (const n of HEADING_LEVELS) dd.addOption(String(n), `H${n} (${"#".repeat(n)})`);
          dd.setValue(String(d[level])).onChange(async value => {
            d[level] = normalizeHeadingLevel(Number(value));
            await this.plugin.persist();
          });
        });
      });
      row(`Add separator before ${kind} heading`, "Insert --- between existing note content and a new task section.", setting => {
        setting.addToggle(toggle => toggle.setValue(d[separator]).onChange(async value => {
          d[separator] = value;
          await this.plugin.persist();
        }));
      });
    };

    page(notes, "Daily notes", () => d.noteSource === "journals" ? "Journals" : "Daily Notes",
      "Source, schedule heading and task format");
    group("Note source");
    row("Daily-note source", "Planner edits are saved directly to your Daily Notes. Switching sources reloads the schedule.", setting => {
      setting.addDropdown(dd => dd.addOption("daily", "Daily Notes / Periodic Notes").addOption("journals", "Journals")
        .setValue(d.noteSource).onChange(async value => { d.noteSource = value === "journals" ? "journals" : "daily"; await rebuild(); }));
    });
    if (d.noteSource === "journals") journal(false);
    row("Sync now", "Reload the daily notes currently known to the planner.", setting => { setting.addButton(button => button.setButtonText("Sync").onClick(() => void this.plugin.syncAll())); });
    group("Schedule section");
    row("Daily schedule heading", "Timed entries come from this heading. All-day checkboxes can appear anywhere in the note.", setting => {
      setting.addText(text => text.setPlaceholder(DEFAULT_NOTE_HEADING).setValue(d.noteHeading).onChange(async value => {
        d.noteHeading = value.replace(/^#+\s*/, "").trim() || DEFAULT_NOTE_HEADING; await reload();
      }));
    });
    headingOptions("daily");
    group("Tasks and events");
    row("Timed task format", "Mixed shows checkbox tasks and events together. A diamond marks each event. Events have no completion status. Switching leaves notes unchanged.", setting => {
      setting.addDropdown(dd => dd.addOption("mixed", "Mixed (tasks and events)")
        .addOption("checkbox", "Checkbox (- [ ])").addOption("bullet", "Plain bullet (-)")
        .setValue(d.timedTaskFormat).onChange(async value => {
          d.timedTaskFormat = value === "checkbox" || value === "bullet" ? value : "mixed";
          await reload();
        }));
    });

    page(notes, "Weekly notes", () => !d.weeklyTasksEnabled ? "Off" : d.weeklyNoteSource === "journals" ? "Journals" : "Periodic Notes",
      "Weekly task list and note source");
    group("Weekly Tasks");
    row("Enable Weekly Tasks", "Read a weekly note's task list in Week view and move tasks between weekly and daily notes.", setting => {
      setting.addToggle(toggle => toggle.setValue(d.weeklyTasksEnabled).onChange(async value => { d.weeklyTasksEnabled = value; await rebuild(); }));
    });
    if (d.weeklyTasksEnabled) {
      row("Weekly note source", "Choose the provider for weekly tasks.", setting => {
        setting.addDropdown(dd => dd.addOption("periodic", "Periodic Notes / Calendar").addOption("journals", "Journals")
          .setValue(d.weeklyNoteSource).onChange(async value => { d.weeklyNoteSource = value === "journals" ? "journals" : "periodic"; await rebuild(); }));
      });
      if (d.weeklyNoteSource === "journals") journal(true);
      group("Task section");
      row("Weekly tasks heading", "Read tasks and nested details under this heading. Date metadata stays unchanged.", setting => {
        setting.addText(text => text.setValue(d.weeklyTaskHeading).onChange(async value => { d.weeklyTaskHeading = value.replace(/^#+\s*/, "").trim() || "Tasks"; await reload(); }));
      });
      headingOptions("weekly");
    }

    notes.push({
      type: "page", name: "Repeating tasks and events", desc: "Templates, automatic copies and recovery",
      displayValue: () => {
        if (!d.repeatsEnabled) return "Off";
        if (!d.repeatNotePath) return "Choose note";
        if (!this.plugin.app.vault.getFileByPath(d.repeatNotePath)) return "Missing note";
        return d.autoGenerateRepeats || d.generateFutureRepeats ? "Automatic" : "Manual";
      },
      items: repeatSettings(this.plugin, () => this.update()),
    });

    page(notes, "Priorities", () => enabled(d.prioritiesEnabled), "Priority tags and Tasks emojis");
    group("Priorities");
    row("Enable priorities", "Use configured tags or Tasks emojis (🔺 ⏫ 🔼 🔽 ⏬) on checkbox tasks. Disabling keeps both in your notes.", setting => {
      setting.addToggle(toggle => toggle.setValue(d.prioritiesEnabled).onChange(async value => { d.prioritiesEnabled = value; await this.plugin.persist(); this.update(); }));
    });
    if (d.prioritiesEnabled) row("Priority format", "Choose which markers to offer in task dialogs. Existing tags and emojis are still recognized.", setting => {
      setting.addDropdown(dd => dd.addOption("both", "Tags and Tasks emojis").addOption("tags", "Tags only")
        .addOption("emoji", "Tasks emojis only").setValue(d.priorityFormat).onChange(async value => {
          d.priorityFormat = value === "tags" || value === "emoji" ? value : "both";
          await this.plugin.persist();
          this.update();
        }));
    });
    if (d.prioritiesEnabled && d.priorityFormat !== "emoji") for (const priority of ["high", "medium", "low"] as const) {
      row(`${priority[0].toUpperCase()}${priority.slice(1)} priority`, "Choose a unique tag, or leave empty to hide this tag option.", setting => {
        setting.addText(text => text.setValue(d.priorityTags[priority]).onChange(async value => {
          const tag = value.trim();
          if (tag && !/^#[\p{L}\p{N}_/-]+$/u.test(tag)) return;
          if (tag && Object.entries(d.priorityTags).some(([key, other]) => key !== priority && other === tag)) return;
          d.priorityTags[priority] = tag; await this.plugin.persist();
        }));
      });
    }
    page(calendar, "Toolbar and grid", () => d.gridInterval + " min", "View controls, grid spacing and contrast");
    group("Toolbar");
    row("Desktop view options", "Automatic uses the dropdown in panes up to 400 px wide and individual buttons in wider panes. Mobile always uses the dropdown.", setting => {
      setting.addDropdown(dd => dd.addOption("auto", "Automatic").addOption("buttons", "Individual buttons")
        .addOption("menu", "Dropdown menu").setValue(d.desktopViewOptions).onChange(async value => {
          d.desktopViewOptions = value === "buttons" || value === "menu" ? value : "auto";
          await this.plugin.persist();
        }));
    });

    group("Calendar grid");
    row("Grid preview", "Three hours in light and dark themes.", setting => previews.mount("grid", setting));
    row("Grid line interval", "Time divisions in Day and Week calendars. Does not change task times or drag snapping.", setting => {
      setting.addDropdown(dd => {
        for (const value of [10, 15, 30, 60]) dd.addOption(String(value), `${value} minutes`);
        dd.setValue(String(d.gridInterval)).onChange(async value => { d.gridInterval = Number(value) as 10 | 15 | 30 | 60; previews.paint("grid"); await this.plugin.persist(); });
      });
    });
    for (const [name, key] of [["Light mode line visibility", "gridLightVisibility"], ["Dark mode line visibility", "gridDarkVisibility"]] as const) {
      row(name, "Set to 0 to hide lines or 100 for maximum contrast. Hour lines remain stronger than minor divisions.", setting => {
        setting.addSlider(slider => slider.setLimits(0, 100, 1).setValue(d[key]).onChange(async value => { d[key] = value; previews.paint("grid"); await this.plugin.persist(); }));
      });
    }

    page(calendar, "Day view", () => d.ringHours + "-hour ring", "Clock, time format and timeline");
    group("Clock and timeline");
    row("Clock preview", "Sample morning schedule at 09:25.", setting => previews.mount("clock", setting));
    row("Show horizontal timeline in Day", "Show the collapsible timeline beneath the Clock view.", setting => {
      setting.addToggle(toggle => toggle.setValue(d.showDayTimeline).onChange(async value => { d.showDayTimeline = value; await this.plugin.persist(); }));
    });
    row("Clock ring", "Show separate AM/PM halves or the entire day on one ring.", setting => {
      setting.addDropdown(dd => dd.addOption("12", "12 hours (AM/PM)").addOption("24", "24 hours (full day)").setValue(String(d.ringHours))
        .onChange(async value => { d.ringHours = value === "24" ? 24 : 12; previews.paint("clock"); await this.plugin.persist(); }));
    });
    row("Clock ticks", "Set the interval between tick marks independently of the timeline grid.", setting => {
      setting.addDropdown(dd => {
        for (const minutes of BLOCK_DURATIONS) dd.addOption(String(minutes), minutes === 60 ? "Hours only" : minutes + " minutes");
        dd.setValue(String(d.clockTickInterval)).onChange(async value => {
          d.clockTickInterval = normalizeBlockDuration(Number(value));
          previews.paint("clock");
          await this.plugin.persist();
        });
      });
    });
    row("Clock numbers", "Choose how many hour labels to show on the ring.", setting => {
      setting.addDropdown(dd => dd.addOption("1", "Every hour").addOption("3", "Every 3 hours").addOption("0", "None")
        .setValue(String(d.clockLabelInterval)).onChange(async value => {
          d.clockLabelInterval = value === "0" ? 0 : value === "3" ? 3 : 1;
          previews.paint("clock");
          await this.plugin.persist();
        }));
    });
    row("Clock format", "Time label format.", setting => {
      setting.addDropdown(dd => dd.addOption("24h", "24-hour").addOption("12h", "12-hour").setValue(d.clockFormat)
        .onChange(async value => { d.clockFormat = value === "12h" ? "12h" : "24h"; previews.paint("clock"); await this.plugin.persist(); }));
    });

    page(calendar, "Week view", () => weekdays[d.weekStartsOn] + " start", "Visible days, weekends and layout");
    group("Week layout");
    row("Week starts on", "First day of the planning week.", setting => {
      setting.addDropdown(dd => {
        for (const [index, name] of weekdays.entries()) {
          dd.addOption(String(index), name);
        }
        dd.setValue(String(d.weekStartsOn)).onChange(value => {
          d.weekStartsOn = Number(value);
          void this.plugin.persist().catch((error: unknown) => new Notice(error instanceof Error ? error.message : String(error)));
        });
      });
    });
    for (const [key, label] of [["weekDaysShown", "Days shown on desktop"], ["mobileWeekDaysShown", "Days shown on mobile"]] as const) {
      row(label, "Show consecutive days from your week start, or choose Workweek to hide your selected weekend days.", setting => {
        setting.addDropdown(dd => {
          for (const count of WEEK_DAY_COUNTS) {
            dd.addOption(String(count), count === 1 ? "1 day" : `${count} days`);
            if (count === 7) dd.addOption("workweek", "Workweek");
          }
          dd.setValue(String(d[key])).onChange(async value => {
            d[key] = normalizeWeekDaysShown(value === "workweek" ? value : Number(value), key === "mobileWeekDaysShown" ? 3 : 7);
            await this.plugin.persist();
          });
        });
      });
    }
    row("Weekend days", "Select days to shade or exclude in Week and Month. Workweek hides these days. Leave at least one working day.", setting => {
      setting.controlEl.addClass("tasktime-weekend-picker");
      for (let offset = 0; offset < 7; offset++) {
        const day = (d.weekStartsOn + offset) % 7;
        const name = weekdays[day];
        setting.addButton(button => {
          button.setButtonText(name.slice(0, 3));
          button.buttonEl.setAttribute("aria-label", name);
          button.buttonEl.setAttribute("aria-pressed", String(d.weekendDays.includes(day)));
          button.onClick(() => {
            const selected = d.weekendDays.includes(day);
            if (!selected && d.weekendDays.length === 6) {
              new Notice("Leave at least one working day.");
              return;
            }
            d.weekendDays = selected ? d.weekendDays.filter(value => value !== day) : [...d.weekendDays, day];
            button.buttonEl.setAttribute("aria-pressed", String(!selected));
            void this.plugin.persist().catch((error: unknown) => new Notice(error instanceof Error ? error.message : String(error)));
          });
        });
      }
    });
    row("Shade weekends", "Shade selected weekend days in Week calendars, Week task lists and the Month calendar. Block counts follow their own settings.", setting => {
      setting.addToggle(toggle => toggle.setValue(d.shadeWeekends).onChange(async value => {
        d.shadeWeekends = value;
        await this.plugin.persist();
      }));
    });
    row("Enable horizontal Week view", "Turning it off switches an active horizontal layout to Vertical.", setting => {
      setting.addToggle(toggle => toggle.setValue(d.enableWeekHorizontal).onChange(async value => {
        d.enableWeekHorizontal = value; if (!value && d.weekLayout === "horizontal") d.weekLayout = "vertical"; await this.plugin.persist();
      }));
    });

    page(calendar, "Month view", () => d.continuousMonthAgenda ? "Continuous" : "Selected day", "Agenda and week numbers");
    group("Calendar and agenda");
    row("Continuous Month agenda", "Scroll through the month and highlight the focused date. Turn off to show only the selected day's tasks.", setting => {
      setting.addToggle(toggle => toggle.setValue(d.continuousMonthAgenda).onChange(async value => { d.continuousMonthAgenda = value; await this.plugin.persist(); }));
    });
    row("Show week numbers in Month", "Show week numbers and links that open Week view.", setting => {
      setting.addToggle(toggle => toggle.setValue(d.showMonthWeeks).onChange(async value => { d.showMonthWeeks = value; await this.plugin.persist(); }));
    });

    page(time, "Day hours", () => d.dayHoursEnabled ? toTime(configuredHours(d).from) + "–" + toTime(configuredHours(d).to) : "All hours",
      "Visible hours and shading");
    group("Time range");
    row("Enable day hours", "Use a custom time range in Day and Week. Turn off to show all hours without shading and hide the timer.", setting => {
      setting.addToggle(toggle => toggle.setValue(d.dayHoursEnabled).onChange(async value => {
        d.dayHoursEnabled = value;
        await this.plugin.persist();
        this.update();
      }));
    });
    if (d.dayHoursEnabled) {
      row("Hide hours outside day hours", "Show only the configured hours. Otherwise hours outside the range are shaded grey. Hidden tasks remain in notes and task lists.", setting => {
        setting.addToggle(toggle => toggle.setValue(d.hideOutsideHours).onChange(async value => { d.hideOutsideHours = value; await this.plugin.persist(); }));
      });
      const draft = { start: toTime(bounds.from), end: toTime(bounds.to % 1440) };
      for (const key of ["start", "end"] as const) {
        const label = key === "start" ? "Start time" : "End time";
        row(label, key === "start" ? "Pick a time or type the exact minute." : "Midnight (00:00) ends the day at 24:00.", setting => {
          setting.addText(field => {
            field.inputEl.type = "time";
            field.inputEl.setAttribute("aria-label", label);
            // Keep exact typed minutes valid even when they fall between picker steps.
            const syncStep = (value: string) => { field.inputEl.step = toMinutes(value) % 5 ? "60" : "300"; };
            syncStep(draft[key]);
            field.setValue(draft[key]).onChange(value => { draft[key] = value; syncStep(value); });
          });
        });
      }
      row("Save day hours", "Apply the start and end times together.", setting => {
        setting.addButton(button => button.setButtonText("Save day hours").onClick(async () => {
          if (![draft.start, draft.end].every(value => /^([01]\d|2[0-3]):[0-5]\d$/.test(value))) {
            new Notice("Enter a valid start and end time.");
            return;
          }
          const from = toMinutes(draft.start);
          const to = draft.end === "00:00" ? 1440 : toMinutes(draft.end);
          const times = { startHour: Math.floor(from / 60), startMinute: from % 60, endHour: Math.floor(to / 60), endMinute: to % 60 };
          if (!validHours(times)) { new Notice("End time must be later than start time."); return; }
          Object.assign(d, times);
          await this.plugin.persist();
          new Notice("Day hours saved.");
        }));
      });
    }

    page(time, "Time blocks", () => enabled(d.timeBlocksEnabled), "Block appearance, activity colors, duration, progress and day slices");
    group("Time blocks");
    row("Block preview", "Two sample hours with 10-minute tiles.", setting => previews.mount("blocks", setting));
    row("Block shape", "Choose the shape of tiles in the Day and Week Blocks layouts.", setting => {
      setting.addDropdown(dd => dd.addOption("rectangle", "Rectangle").addOption("square", "Square")
        .addOption("circle", "Circle").setValue(d.blockShape).onChange(async value => {
          d.blockShape = value === "circle" || value === "square" ? value : "rectangle";
          previews.paint("blocks");
          await this.plugin.persist();
        }));
    });
    blockSettings(this.plugin, group, row, () => this.update(), draft => previews.paint("blocks", draft));
    group("Progress summary");
    row("Enable time blocks", "Show progress and free blocks in Day, Week and Month.", setting => {
      setting.addToggle(toggle => toggle.setValue(d.timeBlocksEnabled).onChange(async value => {
        d.timeBlocksEnabled = value;
        await this.plugin.persist();
        this.update();
      }));
    });
    if (d.timeBlocksEnabled) {
      group("Block duration and calculation range");
      for (const [mode, label, desc] of [
        ["day", "Day", "Sets the Day strip, day slices and Blocks layout. With Off, the layout uses 10 minutes."],
        ["week", "Week", "Sets the Week strip and Blocks layout. With Off, the layout uses 60 minutes."],
        ["month", "Month", "Applies to the month summary and date tooltips."],
      ] as const) {
        row(`${label} blocks`, desc, setting => {
          setting.addDropdown(dd => {
            dd.addOption("0", "Off");
            for (const duration of BLOCK_DURATIONS) dd.addOption(String(duration), `${duration} minutes`);
            dd.setValue(String(d.blockDurations[mode])).onChange(async value => {
              const previous = d.blockDurations[mode];
              d.blockDurations[mode] = value === "0" ? 0 : normalizeBlockDuration(Number(value));
              await this.plugin.persist();
              if (Boolean(previous) !== Boolean(d.blockDurations[mode])) this.update();
            });
          });
        });
        if (d.blockDurations[mode]) {
          row(`${label} block calculation range`, "When day hours are disabled, all 24 hours count.", setting => {
            setting.addDropdown(dd => dd
              .addOption("calendar", "Follow calendar visibility")
              .addOption("day-hours", "Always use day hours")
              .addOption("full-day", "Always use 24 hours")
              .setValue(d.timeBlockCalculationRanges[mode]).onChange(async value => {
                d.timeBlockCalculationRanges[mode] = normalizeBlockRange(value);
                await this.plugin.persist();
              }));
          });
        }
      }
      if (d.blockDurations.week || d.blockDurations.month) group("Counting rules");
      if (d.blockDurations.week) row("Week block calculation scope", "Count displayed dates, all seven days or only working days in the week containing the first displayed date.", setting => {
        setting.addDropdown(dd => dd
          .addOption("displayed", "Displayed days")
          .addOption("full-week", "Full calendar week")
          .addOption("workweek", "Exclude weekends")
          .setValue(d.weekBlockScope).onChange(async value => {
            d.weekBlockScope = value === "full-week" || value === "workweek" ? value : "displayed";
            await this.plugin.persist();
          }));
      });
      if (d.blockDurations.month) row("Month block calculation scope", "Choose whether your selected weekend days count, regardless of weekend shading.", setting => {
        setting.addDropdown(dd => dd
          .addOption("full-month", "Full month")
          .addOption("weekdays", "Exclude weekends")
          .setValue(d.excludeMonthBlockWeekends ? "weekdays" : "full-month").onChange(async value => {
            d.excludeMonthBlockWeekends = value === "weekdays";
            await this.plugin.persist();
          }));
      });
      if (d.blockDurations.day) group("Day slices");
      if (d.blockDurations.day) row("Enable day slices", "Group blocks into named parts of the day in all Day layouts.", setting => {
        setting.addToggle(toggle => toggle.setValue(d.daySlicesEnabled).onChange(async value => {
          d.daySlicesEnabled = value;
          await this.plugin.persist();
          this.update();
        }));
      });
      if (d.blockDurations.day && d.daySlicesEnabled) {
        row("Day slices", "Enter one start time and name per line, starting at 00:00. Each block belongs to the slice where it starts.", setting => {
          let draft = d.daySliceSchedule;
          setting.addTextArea(field => {
            field.inputEl.rows = 7;
            field.inputEl.setAttribute("aria-label", "Day slices");
            field.setValue(draft).onChange(value => { draft = value; });
          });
          setting.addButton(button => button.setButtonText("Save slices").onClick(() => {
            if (!parseSlices(draft)) {
              new Notice("Start at 00:00 and use increasing times with names, one per line, such as 07:00 Morning.");
              return;
            }
            d.daySliceSchedule = draft.trim();
            void this.plugin.persist();
          }));
        });
      }
    }

    return [
      { type: "group", heading: "Notes and tasks", items: notes },
      { type: "group", heading: "Calendar views", items: calendar },
      { type: "group", heading: "Time", items: time },
    ];
  }
}

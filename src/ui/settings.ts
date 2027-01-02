import { mobileMenuTrigger, oncePerOpening, showPlannerMenu } from "./planner/icon-button";
import type { Menu } from "obsidian";
import { compactSettings } from "./mobile-settings";
import { mobileUI } from "./mobile";
import { timerLabels } from "./timer-labels";
import { dateKey, parseKey } from "../domain/plan";
import { weekStart } from "../domain/weekly";
import { resetGroup, type Section } from "./settings-sections";
import { displayViews, type DisplayView } from "../core/types";
import { AppearancePreviews } from "./appearance-preview";
import { activityDisplaySettings, blockSettings, activitySettings } from "./block-settings";
import { repeatSettings } from "./repeat-settings";
import { parseSlices } from "../domain/day-slices";
import { calendarPeriodLabels, CALENDAR_PERIODS, normalizeCyclePeriod, MAX_CYCLE_WEEKS, normalizeCycleWeeks, BLOCK_DURATIONS, normalizeBlockRange, normalizeBlockDuration, HEADING_LEVELS, normalizeHeadingLevel, normalizeWeekDaysShown, WEEK_DAY_COUNTS } from "../core/config";
import { toMinutes, toTime } from "../domain/plan";
import { configuredHours, validHours } from "../domain/hours";
import { App, Notice, Platform, PluginSettingTab } from "obsidian";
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
    const mobile = Platform.isMobile || mobileUI(this.containerEl?.ownerDocument);
    const previews = this.previews;
    const general: SettingDefinitionPage[] = [];
    const views: SettingDefinitionPage[] = [];
    const planning: SettingDefinitionPage[] = [];
    const advanced: SettingDefinitionPage[] = [];
    const editable = new Map<Section, SettingDefinitionGroup[]>();
    let sections: SettingDefinitionGroup[];
    let current: SettingDefinitionGroup;
    const page = (category: SettingDefinitionPage[], name: Section | "Troubleshooting", displayValue: () => string, desc?: string) => {
      sections = [];
      category.push({ type: "page", name, desc, displayValue, items: sections });
      if (name !== "Troubleshooting") editable.set(name, sections);
      return sections;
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
    const rangeRow = (mode: "day" | "week" | "cycle", name: string) => {
      row(name, "When day hours are disabled, all 24 hours count.", setting => {
        setting.addDropdown(dd => dd
          .addOption("calendar", "Follow calendar visibility")
          .addOption("day-hours", "Always use day hours")
          .addOption("full-day", "Always use 24 hours")
          .setValue(mode === "cycle" ? d.cycleRange : d.timeBlockCalculationRanges[mode])
          .onChange(async value => {
            const range = normalizeBlockRange(value);
            if (mode === "cycle") d.cycleRange = range;
            else d.timeBlockCalculationRanges[mode] = range;
            await this.plugin.persist();
          }));
      });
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
            previews.paint(kind);
            await this.plugin.persist();
          });
        });
      });
      row(`Add separator before ${kind} heading`, "Insert --- between existing note content and a new task section.", setting => {
        setting.addToggle(toggle => toggle.setValue(d[separator]).onChange(async value => {
          d[separator] = value;
          previews.paint(kind);
          await this.plugin.persist();
        }));
      });
    };

    page(general, "Notes and storage", () => d.timedTaskFormat, "Daily and weekly Markdown sections and entry format. Choose note providers in Integrations.");
    group("Getting started");
    row("Plan your first day", "See an example using your heading, time format and task type. Opening the guide leaves your notes unchanged.", setting => {
      setting.addButton(button => button.setButtonText("Open guide").onClick(() => this.plugin.openGuide()));
    });
    group("Schedule section");
    row("Daily schedule heading", "New timed entries are written here. Renaming this setting leaves existing headings unchanged. All-day checkboxes can appear anywhere in the note.", setting => {
      setting.addText(text => text.setPlaceholder(DEFAULT_NOTE_HEADING).setValue(d.noteHeading).onChange(async value => {
        d.noteHeading = value.replace(/^#+\s*/, "").trim() || DEFAULT_NOTE_HEADING; previews.paint("daily"); await reload();
      }));
    });
    headingOptions("daily");
    row("Daily Markdown preview", "Example of a new section below existing text.", setting => previews.mount("daily", setting));
    group("Tasks and events");
    row("Timed task format", "Mixed shows checkbox tasks and events together. A diamond marks each event. Events have no completion status. Switching leaves notes unchanged.", setting => {
      setting.addDropdown(dd => dd.addOption("mixed", "Mixed (tasks and events)")
        .addOption("checkbox", "Checkbox (- [ ])").addOption("bullet", "Plain bullet (-)")
        .setValue(d.timedTaskFormat).onChange(async value => {
          d.timedTaskFormat = value === "checkbox" || value === "bullet" ? value : "mixed";
          previews.paint("daily");
          await rebuild();
        }));
    });
    if (d.timedTaskFormat === "mixed") {
      row("Default entry type", "Choose how new entries start. You can change the type in the dialog. Events always have a time.", setting => {
        setting.addDropdown(dd => dd.addOption("task", "Task").addOption("event", "Event")
          .setValue(d.defaultEntryType).onChange(async value => {
            d.defaultEntryType = value === "event" ? "event" : "task";
            previews.paint("daily");
            await this.plugin.persist();
          }));
      });
    }

    group("Weekly Tasks");
    row("Enable Weekly Tasks", "Read a weekly note's task list in Week view and move tasks between weekly and daily notes.", setting => {
      setting.addToggle(toggle => toggle.setValue(d.weeklyTasksEnabled).onChange(async value => { d.weeklyTasksEnabled = value; await rebuild(); }));
    });
    if (d.weeklyTasksEnabled) {
      row("Weekly tasks heading", "Read tasks and nested details under this heading. Date metadata stays unchanged.", setting => {
        setting.addText(text => text.setValue(d.weeklyTaskHeading).onChange(async value => { d.weeklyTaskHeading = value.replace(/^#+\s*/, "").trim() || "Tasks"; previews.paint("weekly"); await reload(); }));
      });
      headingOptions("weekly");
      row("Weekly Markdown preview", "Example of a new weekly section.", setting => previews.mount("weekly", setting));
    }

    page(general, "Calendar preferences", () => weekdays[d.weekStartsOn] + (mobile ? "" : " start"), "Week start, weekends and time format");
    group("Dates and times");
    row("Calendar preview", "Week order and weekend shading.", setting => previews.mount("calendar", setting));
    row("Week starts on", "First day of the planning week.", setting => {
      setting.addDropdown(dd => {
        for (const [index, name] of weekdays.entries()) {
          dd.addOption(String(index), name);
        }
        dd.setValue(String(d.weekStartsOn)).onChange(value => {
          d.weekStartsOn = Number(value);
          if (mobile) this.update();
          previews.paint("calendar");
          void this.plugin.persist().catch((error: unknown) => new Notice(error instanceof Error ? error.message : String(error)));
        });
      });
    });
    row("Weekend days", "Select days to shade or exclude in Week and Cycle. Workweek hides these days. Leave at least one working day.", setting => {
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
            previews.paint("calendar");
            button.buttonEl.setAttribute("aria-pressed", String(!selected));
            void this.plugin.persist().catch((error: unknown) => new Notice(error instanceof Error ? error.message : String(error)));
          });
        });
      }
    });
    row("Shade weekends", "Shade selected weekend days in Week calendars, Week task lists and Cycle calendars. Block counts follow their own settings.", setting => {
      setting.addToggle(toggle => toggle.setValue(d.shadeWeekends).onChange(async value => {
        d.shadeWeekends = value;
        previews.paint("calendar");
        await this.plugin.persist();
      }));
    });
    row("Clock format", "Changes calendar labels and the time format written when saving entries. Existing lines are unchanged until edited.", setting => {
      setting.addDropdown(dd => dd.addOption("24h", "24-hour").addOption("12h", "12-hour").setValue(d.clockFormat)
        .onChange(async value => { d.clockFormat = value === "12h" ? "12h" : "24h"; previews.paint("calendar"); await this.plugin.persist(); }));
    });

    page(general, "Appearance", () => d.gridInterval + " min", "Tooltips, notifications, view controls and grid");
    group("Activity display");
    const scope = previews.view;
    row("Configure appearance", scope === "all" ? "Shared defaults for all layouts. Custom layouts keep their own settings."
      : "Preview and configure " + displayViews[scope] + ".", setting => {
      setting.settingEl.addClass("tasktime-block-preview-row");
      // One menu owns activation even if the settings page rebuilds during dismissal.
      const label = (key: typeof scope) => key === "all" ? "All views"
        : displayViews[key] + (d.activityDisplayOverrides[key] ? " · Custom" : "");
      const button = setting.controlEl.createEl("button", { cls: "tasktime-appearance-picker", text: label(scope),
        attr: { type: "button", "aria-label": "Configure appearance · " + label(scope), "aria-haspopup": "menu",
          "aria-expanded": "false", "data-scope": scope } });
      const populate = (menu: Menu) => {
        const keys: (typeof scope)[] = ["all", ...Object.keys(displayViews) as DisplayView[]];
        for (const key of keys) menu.addItem(item => item.setTitle(label(key)).setChecked(key === scope)
          .onClick(oncePerOpening(() => {
            if (key === previews.view) return;
            previews.view = key;
            this.update();
          })));
      };
      button.onclick = mobile ? mobileMenuTrigger(button, this.containerEl, populate) : () => showPlannerMenu(button, populate);
      previews.mount("activity", setting);
    });
    activityDisplaySettings(this.plugin, row, scope, () => this.update(), () => {
      previews.paint("activity");
      previews.paint("blocks");
      previews.paint("clock");
    });
    group("Feedback");
    row("Show planner tooltips", "Show task and event details on hover or keyboard focus, plus hints on planner controls. Drag previews stay visible.", setting => {
      setting.addToggle(toggle => toggle.setValue(d.showPlannerTooltips).onChange(async value => {
        d.showPlannerTooltips = value;
        await this.plugin.persist();
      }));
    });
    row("Show notifications", "Show confirmations for schedule changes, completion and settings saves. Turning this off also hides Undo popups. Toolbar Undo, errors and confirmation dialogs remain available.", setting => {
      setting.addToggle(toggle => toggle.setValue(d.showNotifications).onChange(async value => {
        d.showNotifications = value;
        await this.plugin.persist();
      }));
    });
    group("Activity notifications");
    for (const [key, label] of [["notifyAtStart", "Notify at start"], ["notifyAtEnd", "Notify at end"]] as const) {
      row(label, "Only while Obsidian is running. Excludes completed and all-day tasks.", setting => {
        setting.addToggle(toggle => toggle.setValue(d[key]).onChange(async value => {
          d[key] = value;
          await this.plugin.persist();
        }));
      });
    }
    row("Notify for", "Choose which timed entries trigger start or end notices.", setting => {
      setting.addDropdown(dd => dd.addOption("both", "Tasks and events").addOption("tasks", "Tasks").addOption("events", "Events")
        .setValue(d.notificationType).onChange(async value => {
          d.notificationType = value === "tasks" || value === "events" ? value : "both";
          await this.plugin.persist();
        }));
    });
    group("Focus mode");
    row("Open Focus mode in full screen", "Fill the Obsidian window when you open Focus mode. Turn off to use the compact dialog.", setting => {
      setting.addToggle(toggle => toggle.setValue(d.focusFullScreen).onChange(async value => {
        d.focusFullScreen = value;
        await this.plugin.persist();
      }));
    });
    if (!mobile) group("Desktop workspace");
    if (!mobile) row("Task panel position", "Automatic places tasks on the right at 900 px or wider. Left and Right move below the calendar under 700 px. Mobile always uses the bottom.", setting => {
      setting.addDropdown(dd => dd.addOption("auto", "Automatic").addOption("right", "Right")
        .addOption("left", "Left").addOption("bottom", "Bottom").setValue(d.desktopTaskPanel)
        .onChange(async value => {
          d.desktopTaskPanel = value === "left" || value === "right" || value === "bottom" ? value : "auto";
          await this.plugin.persist();
        }));
    });
    if (!mobile) row("Desktop view options", "Automatic groups view controls in the eye menu below 960 px and shows individual buttons in wider panes. Mobile always uses the dropdown.", setting => {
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
        setting.addSlider(slider => {
          const output = mobile ? setting.controlEl.createEl("output", { text: d[key] + "%" }) : undefined;
          slider.setLimits(0, 100, 1).setValue(d[key]).onChange(async value => {
            d[key] = value;
            output?.setText(value + "%");
            previews.paint("grid");
            await this.plugin.persist();
          });
        });
      });
    }

    page(views, "Day", () => d.ringHours + (mobile ? " hr" : "-hour ring"), "Clock and timeline");
    group("Now and Next");
    for (const layout of ["circle", "vertical", "blocks"] as const) {
      const name = layout === "circle" ? "Clock" : layout === "vertical" ? "Vertical" : "Blocks";
      row("Now and Next in " + name, layout === "blocks" ? "Show today’s activities outside Minimal Blocks." : "Show the current and next activities today.", setting => {
        setting.addToggle(toggle => toggle.setValue(d.nowNext[layout]).onChange(async value => {
          d.nowNext[layout] = value;
          await this.plugin.persist();
        }));
      });
    }
    row("Now and Next position", "Applies to all Day layouts.", setting => {
      setting.addDropdown(dd => dd.addOption("above", "Above calendar").addOption("below", "Below calendar")
        .setValue(d.nowNextPosition).onChange(async value => {
          d.nowNextPosition = value === "below" ? "below" : "above";
          await this.plugin.persist();
        }));
    });
    row("Show Activity Timer button in Now", "Show the timer shortcut for eligible activities and free time when Activity timer is enabled.", setting => {
      setting.addToggle(toggle => toggle.setValue(d.showNowActivityTimer).onChange(async value => {
        d.showNowActivityTimer = value;
        await this.plugin.persist();
      }));
    });
    row("Enable Focus Timer button on Now", "Select the Now label to open Focus. Turn this off to make Now plain text.", setting => {
      setting.addToggle(toggle => toggle.setValue(d.showNowFocusButton).onChange(async value => {
        d.showNowFocusButton = value;
        await this.plugin.persist();
      }));
    });
    group("Clock and timeline");
    row("Clock preview", "Sample morning schedule at 09:25.", setting => previews.mount("clock", setting));
    row("Show horizontal timeline in Day", "Show the collapsible timeline beneath the Clock view.", setting => {
      setting.addToggle(toggle => toggle.setValue(d.showDayTimeline).onChange(async value => { d.showDayTimeline = value; await this.plugin.persist(); }));
    });
    row("Clock ring", "Show separate AM/PM halves or the entire day on one ring.", setting => {
      setting.addDropdown(dd => dd.addOption("12", mobile ? "12 hours" : "12 hours (AM/PM)").addOption("24", mobile ? "24 hours" : "24 hours (full day)").setValue(String(d.ringHours))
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

    page(views, "Week", () => mobile ? (d.mobileWeekDaysShown === "workweek" ? "Workweek" : d.mobileWeekDaysShown + (d.mobileWeekDaysShown === 1 ? " day" : " days")) : "Desktop " + d.weekDaysShown + " · Mobile " + d.mobileWeekDaysShown, "Days shown on desktop and mobile, horizontal layout");
    group("Week layout");
    row("Week preview", "Visible days on desktop and mobile.", setting => previews.mount("week", setting));
    const weekDays = (key: "weekDaysShown" | "mobileWeekDaysShown", label: string) => {
      row(label, "Show consecutive days from your week start, or choose Workweek to hide your selected weekend days.", setting => {
        setting.addDropdown(dd => {
          for (const count of WEEK_DAY_COUNTS) {
            dd.addOption(String(count), count === 1 ? "1 day" : `${count} days`);
            if (count === 7) dd.addOption("workweek", "Workweek");
          }
          dd.setValue(String(d[key])).onChange(async value => {
            d[key] = normalizeWeekDaysShown(value === "workweek" ? value : Number(value), key === "mobileWeekDaysShown" ? 3 : 7);
            previews.paint("week");
            await this.plugin.persist();
          });
        });
      });
    };
    if (!mobile) weekDays("weekDaysShown", "Days shown on desktop");
    weekDays("mobileWeekDaysShown", "Days shown on mobile");
    row("Enable horizontal Week view", "Turning it off switches an active horizontal layout to Vertical.", setting => {
      setting.addToggle(toggle => toggle.setValue(d.enableWeekHorizontal).onChange(async value => {
        d.enableWeekHorizontal = value; if (!value && d.weekLayout === "horizontal") d.weekLayout = "vertical"; await this.plugin.persist();
      }));
    });

    if (mobile) {
      group("Desktop");
      weekDays("weekDaysShown", "Days shown on desktop");
    }

    const weekLabel = (weeks: number) => weeks === 1 ? "1 week" : weeks + " weeks";
    page(views, "Cycle", () => d.cycleEnabled ? d.cyclePeriod === "weeks" ? weekLabel(d.cycleWeeks) : calendarPeriodLabels[d.cyclePeriod] : "Off",
      "Long-term planning, available time and time insights");
    group("Planning period");
    row("Enable Cycle view", "Add Cycle beside Week for calendar months and longer periods. Browsing a cycle reads existing notes without creating new ones.", setting => {
      setting.addToggle(toggle => toggle.setValue(d.cycleEnabled).onChange(async value => {
        d.cycleEnabled = value;
        if (value && !d.cycleAnchor) d.cycleAnchor = weekStart(dateKey(new Date()), d.weekStartsOn);
        await this.plugin.persist();
        this.update();
      }));
    });
    if (d.cycleEnabled) {
      const agenda = () => row("Continuous cycle agenda", "In Tasks, scroll beyond the selected day or week through the end of the cycle.", setting => {
        setting.addToggle(toggle => toggle.setValue(d.continuousCycleAgenda).onChange(async value => {
          d.continuousCycleAgenda = value;
          await this.plugin.persist();
        }));
      });
      if (!mobile) agenda();
      row("Planning period", "Choose a number of weeks or a calendar month, quarter or year.", setting => {
        setting.addDropdown(dd => {
          dd.addOption("weeks", "Custom weeks");
          for (const period of CALENDAR_PERIODS) dd.addOption(period, calendarPeriodLabels[period]);
          dd.setValue(d.cyclePeriod).onChange(async value => {
            d.cyclePeriod = normalizeCyclePeriod(value);
            await this.plugin.persist();
            this.update();
          });
        });
      });
      if (d.cyclePeriod === "weeks") {
        row("Cycle length", "Choose how many full weeks each cycle spans. Changing the length keeps your start date and notes intact.", setting => {
          setting.addDropdown(dd => {
            for (let weeks = 1; weeks <= MAX_CYCLE_WEEKS; weeks++) dd.addOption(String(weeks), weekLabel(weeks));
            dd.setValue(String(d.cycleWeeks)).onChange(async value => {
              d.cycleWeeks = normalizeCycleWeeks(Number(value));
              await this.plugin.persist();
            });
          });
        });
        row("Cycle start date", "Choose a date in the first week. The cycle begins on your configured week start.", setting => {
          setting.addText(input => {
            input.inputEl.type = "date";
            input.setValue(d.cycleAnchor).onChange(async value => {
              if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || dateKey(parseKey(value)) !== value) return;
              d.cycleAnchor = value;
              await this.plugin.persist();
            });
          });
        });
      }
      if (mobile) { group("Display"); agenda(); }
      row("Show activity dots", "Show dots below dates in Calendar and Grid. Task status markers stay visible either way.", setting => {
        setting.addToggle(toggle => toggle.setValue(d.showCycleActivityDots).onChange(async value => {
          d.showCycleActivityDots = value;
          await this.plugin.persist();
        }));
      });
      row("Hide week numbers in Cycle", "Remove the week column from Calendar and Grid. You can still choose a week in Tasks.", setting => {
        setting.addToggle(toggle => toggle.setValue(d.hideCycleWeekNumbers).onChange(async value => {
          d.hideCycleWeekNumbers = value;
          await this.plugin.persist();
          this.update();
        }));
      });
      if (!d.hideCycleWeekNumbers) row("Calendar week numbers", "Replace week positions in the cycle with calendar week numbers.", setting => {
        setting.addToggle(toggle => toggle.setValue(d.showCycleWeekNumbers).onChange(async value => {
          d.showCycleWeekNumbers = value;
          await this.plugin.persist();
        }));
      });
      group("Capacity");
      row("Exclude weekends from Cycle totals", "Weekend dates remain visible. Uses the weekend days in Calendar preferences.", setting => {
        setting.addToggle(toggle => toggle.setValue(d.excludeCycleWeekends).onChange(async value => {
          d.excludeCycleWeekends = value;
          await this.plugin.persist();
        }));
      });
      if (mobile && (!d.timeBlocksEnabled || !d.showCycleBlocks)) rangeRow("cycle", "Cycle calculation range");
      if (mobile) group("Insights");
      row("Enable time insights", "Compare matching days or full cycles with an earlier period. Enable activity colors for category breakdowns.", setting => {
        setting.addToggle(toggle => toggle.setValue(d.timeInsightsEnabled).onChange(async value => {
          d.timeInsightsEnabled = value;
          await this.plugin.persist();
        }));
      });
      // Cycle capacity and Insights still use this range without a block strip.
      if (!mobile && (!d.timeBlocksEnabled || !d.showCycleBlocks)) rangeRow("cycle", "Cycle calculation range");
    }

    page(views, "Blocks", () => d.blockShape, "Tile shape, spacing, density, labels and progress");
    group("Tile appearance");
    row("Block preview", "Try Narrow week to see all-day counts and compact labels. Small blocks show a category icon or title initials.", setting => {
      setting.settingEl.addClass("tasktime-block-preview-row");
      setting.addDropdown(dd => dd.addOption("day", "Day").addOption("week", "Week").addOption("narrow", "Narrow week")
        .setValue(previews.blockPeriod).onChange(value => {
          previews.blockPeriod = value === "week" || value === "narrow" ? value : "day";
          previews.paint("blocks");
        }));
      previews.mount("blocks", setting);
    });
    row("Block shape", "Choose the shape of tiles in the Day and Week Blocks layouts.", setting => {
      setting.addDropdown(dd => dd.addOption("rectangle", "Rectangle").addOption("square", "Square")
        .addOption("circle", "Circle").setValue(d.blockShape).onChange(async value => {
          d.blockShape = value === "circle" || value === "square" ? value : "rectangle";
          previews.paint("blocks");
          await this.plugin.persist();
        }));
    });
    blockSettings(this.plugin, row, () => previews.paint("blocks"));

    page(planning, "Day hours", () => d.dayHoursEnabled ? toTime(configuredHours(d).from) + "–" + toTime(configuredHours(d).to) : "All hours",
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
      row("Day hours preview", "Selected range across a 24-hour day. Save to apply both times.", setting => previews.mount("hours", setting));
      for (const key of ["start", "end"] as const) {
        const label = key === "start" ? "Start time" : "End time";
        row(label, key === "start" ? "Pick a time or type the exact minute." : "Midnight (00:00) ends the day at 24:00.", setting => {
          setting.addText(field => {
            field.inputEl.type = "time";
            field.inputEl.setAttribute("aria-label", label);
            // Keep exact typed minutes valid even when they fall between picker steps.
            const syncStep = (value: string) => { field.inputEl.step = toMinutes(value) % 5 ? "60" : "300"; };
            syncStep(draft[key]);
            field.setValue(draft[key]).onChange(value => { draft[key] = value; syncStep(value); previews.paintHours(draft); });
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
          if (d.showNotifications) new Notice("Day hours saved.");
        }));
      });
    }

    page(planning, "Time blocks", () => enabled(d.timeBlocksEnabled), "Durations, progress, counting rules and day slices");
    group("Progress summary");
    row("Enable time blocks", "Show progress and availability in Day, Week and enabled Cycle views.", setting => {
      setting.addToggle(toggle => toggle.setValue(d.timeBlocksEnabled).onChange(async value => {
        d.timeBlocksEnabled = value;
        await this.plugin.persist();
        this.update();
      }));
    });
    if (d.timeBlocksEnabled) {
      if (!mobile) group("Block duration and calculation range");
      for (const [mode, label, desc] of [
        ["day", "Day", "Sets the Day strip, day slices and Blocks layout. With Off, the layout uses 10 minutes."],
        ["week", "Week", "Sets the Week strip and Blocks layout. With Off, the layout uses 60 minutes."],
      ] as const) {
        if (mobile) group(label);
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
        if (d.dayHoursEnabled && d.blockDurations[mode]) rangeRow(mode, label + " block calculation range");
      }
      const cycleBlocks = () => {
        if (!d.cycleEnabled) return;
        if (mobile) group("Cycle");
        row("Cycle blocks", "Choose the duration of each Cycle block. Off shows calendar progress instead.", setting => {
          setting.addDropdown(dd => {
            dd.addOption("0", "Off");
            for (const size of BLOCK_DURATIONS) dd.addOption(String(size), size + " minutes");
            dd.setValue(d.showCycleBlocks ? String(d.cycleBlockDuration) : "0").onChange(async value => {
              const previous = d.showCycleBlocks;
              d.showCycleBlocks = value !== "0";
              if (d.showCycleBlocks) d.cycleBlockDuration = normalizeBlockDuration(Number(value));
              await this.plugin.persist();
              if (previous !== d.showCycleBlocks) this.update();
            });
          });
        });
        if (d.dayHoursEnabled && d.showCycleBlocks) rangeRow("cycle", "Cycle block calculation range");
      };
      if (!mobile) cycleBlocks();
      if (!mobile && d.blockDurations.week) group("Counting rules");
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
      if (mobile) cycleBlocks();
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
          setting.addButton(button => button.setButtonText("Save slices").onClick(async () => {
            if (!parseSlices(draft)) {
              new Notice("Start at 00:00 and use increasing times with names, one per line, such as 07:00 Morning.");
              return;
            }
            d.daySliceSchedule = draft.trim();
            await this.plugin.persist();
            if (d.showNotifications) new Notice("Day slices saved.");
          }));
        });
      }
    }

    page(planning, timerLabels.feature, () => enabled(d.activityTimerEnabled), "Recording, timer limits and cross-device sync");
    group("Recording");
    row("Enable activity timer", "Record time for a new or scheduled activity and save it to the Daily Note. Turning this off leaves an existing timer available until saved or discarded.", setting => {
      setting.addToggle(toggle => toggle.setValue(d.activityTimerEnabled).onChange(async value => {
        d.activityTimerEnabled = value;
        await this.plugin.persist();
      }));
    });
    if (mobile) group("Synchronization");
    row("Sync activity timer across devices", "Enable on each device and include ActivityTimer.json in the TaskTime plugin folder in your vault sync. Tap Done on any synced device to stop and save there.", setting => {
      setting.addToggle(toggle => toggle.setValue(d.activityTimerSync).onChange(async value => {
        d.activityTimerSync = value;
        await this.plugin.persist();
      }));
    });
    if (mobile) group("Display");
    row("Open activity timer in full screen", "Show the running timer across the Obsidian window. Turn off for a compact dialog.", setting => {
      setting.addToggle(toggle => toggle.setValue(d.activityTimerFullScreen).onChange(async value => {
        d.activityTimerFullScreen = value;
        await this.plugin.persist();
      }));
    });
    row("Keep screen on while timing", "Request an awake screen while a timer runs and Obsidian is visible. May increase battery use.", setting => {
      setting.addToggle(toggle => toggle.setValue(d.activityTimerAwake).onChange(async value => {
        d.activityTimerAwake = value;
        await this.plugin.persist();
      }));
    });
    group("Timer limits");
    row(timerLabels.stopNext, "Finish and save at the next timed task or event when the range is valid. You can override this for each timer.", setting => {
      setting.addToggle(toggle => toggle.setValue(d.activityTimerStopNext).onChange(async value => {
        d.activityTimerStopNext = value;
        await this.plugin.persist();
      }));
    });
    row(timerLabels.maximum, "Stop for review at this limit or midnight, whichever comes first. Defaults to 180 minutes. Applies to new timers.", setting => {
      setting.addText(field => {
        const input = field.inputEl;
        input.type = "number";
        input.min = "10";
        input.max = "1440";
        field.setValue(String(d.activityTimerMinutes));
        input.onchange = () => {
          const minutes = Number(input.value);
          if (!Number.isInteger(minutes) || minutes < 10 || minutes > 1440) {
            new Notice("Enter 10 to 1440 whole minutes.");
            field.setValue(String(d.activityTimerMinutes));
            return;
          }
          d.activityTimerMinutes = minutes;
          void this.plugin.persist();
        };
      });
    });

    page(planning, "Categories", () => d.activityColorsEnabled ? String(d.activityColors.length) : "Off",
      "Activity colors, tags, legend, Paint and Quick add");
    activitySettings(this.plugin, group, row, () => this.update(), draft => previews.paint("categories", draft),
      setting => previews.mount("categories", setting));

    page(planning, "Priorities", () => enabled(d.prioritiesEnabled), "Priority tags and Tasks emojis");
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
    if (mobile && d.prioritiesEnabled && d.priorityFormat !== "emoji") group("Unique tags · leave blank to hide");
    if (d.prioritiesEnabled && d.priorityFormat !== "emoji") for (const priority of ["high", "medium", "low"] as const) {
      row(`${priority[0].toUpperCase()}${priority.slice(1)} priority`, "Choose a unique tag, or leave empty to hide this tag option.", setting => {
        setting.addText(text => text.setValue(d.priorityTags[priority]).onChange(async value => {
          const tag = value.trim();
          const invalid = tag && !/^#[\p{L}\p{N}_/-]+$/u.test(tag);
          const duplicate = tag && Object.entries(d.priorityTags).some(([key, other]) => key !== priority && other === tag);
          setting.setDesc(invalid ? "Enter a tag starting with # and no spaces. Changes have not been saved."
            : duplicate ? "Another priority already uses this tag. Changes have not been saved."
            : mobile ? "" : "Choose a unique tag, or leave empty to hide this tag option.");
          if (invalid || duplicate) return;
          d.priorityTags[priority] = tag; await this.plugin.persist();
        }));
      });
    }
    page(planning, "Repeating activities", () => {
        if (!d.repeatsEnabled) return "Off";
        if (!d.repeatNotePath) return "Choose note";
        if (!this.plugin.app.vault.getFileByPath(d.repeatNotePath)) return "Missing note";
        return d.autoGenerateRepeats || d.generateFutureRepeats ? "Automatic" : "Manual";
      }, "Templates, automatic copies and recovery").push(...repeatSettings(this.plugin, () => this.update(), mobile));

    page(advanced, "Integrations", () => d.noteSource === "journals" ? "Journals" : "Daily Notes",
      "Daily Notes, Periodic Notes, Calendar and Journals");
    group("Daily and weekly notes");
    row("Note source", "One source for daily and weekly notes. Daily Notes uses Periodic Notes or Calendar for weekly notes. Switching reloads the schedule without moving notes.", setting => {
      setting.addDropdown(dd => dd.addOption("daily", "Daily Notes / Periodic Notes").addOption("journals", "Journals")
        .setValue(d.noteSource).onChange(async value => { d.noteSource = value === "journals" ? "journals" : "daily"; await rebuild(); }));
    });
    if (d.noteSource === "journals") {
      journal(false);
      if (d.weeklyTasksEnabled) journal(true);
    }

    page(advanced, "Troubleshooting", () => "", "Check note sources and refresh the planner");
    group("Planner data");
    row("Active sources", "Daily · " + (d.noteSource === "journals" ? d.journalName || "Choose a journal in Integrations" : "Daily Notes / Periodic Notes")
      + (mobile ? "\nWeekly · " : "  ·  Weekly · ") + (!d.weeklyTasksEnabled ? "Off" : d.noteSource === "journals" ? d.weeklyJournalName || "Choose a journal in Integrations" : "Periodic Notes / Calendar"), () => {});
    row("Sync now", "Reread loaded Daily Notes and Weekly Notes without editing Markdown.", setting => {
      setting.addButton(button => button.setButtonText("Sync").onClick(async () => {
        try {
          await this.plugin.syncAll();
          new Notice("Planner refreshed.");
        } catch (error) { new Notice("Refresh failed. " + String(error)); }
      }));
    });

    for (const [name, items] of editable) items.push(resetGroup(this.plugin, name, () => this.update()));
    if (mobile) compactSettings([...general, ...views, ...planning, ...advanced]);
    const cls = mobile ? "tasktime-mobile-index" : undefined;
    return [
      { type: "group", heading: "General", items: general, cls },
      { type: "group", heading: "Views", items: views, cls },
      { type: "group", heading: "Planning", items: planning, cls },
      { type: "group", heading: "Advanced", items: advanced, cls },
    ];
  }
}

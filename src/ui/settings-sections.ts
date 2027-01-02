import { Notice, type SettingDefinitionGroup } from "obsidian";
import { configuration } from "../core/config";
import type { TaskTimeData } from "../core/types";
import type TaskTimePlugin from "../main";
import { confirmAction } from "./confirm-action";

// Only controls owned by each page. Keep toolbar visibility and layout choices intact.
const fields = {
  "Notes and storage": ["noteHeading", "dailyHeadingLevel", "dailyHeadingSeparator", "timedTaskFormat", "defaultEntryType",
    "weeklyTasksEnabled", "weeklyTaskHeading", "weeklyHeadingLevel", "weeklyHeadingSeparator"],
  "Calendar preferences": ["weekStartsOn", "weekendDays", "shadeWeekends", "clockFormat"],
  "Activity timer": ["activityTimerEnabled", "activityTimerSync", "activityTimerFullScreen", "activityTimerAwake", "activityTimerMinutes", "activityTimerStopNext"],
  Appearance: ["blockLabelMode", "blockTaskStatus", "showBlockEventDiamond", "softenCompletedBlocks", "showBlockTags", "strikeCompletedTitles", "activityDisplayOverrides", "focusFullScreen", "showPlannerTooltips", "showNotifications", "notifyAtStart", "notifyAtEnd", "notificationType", "desktopViewOptions", "desktopTaskPanel", "gridInterval", "gridLightVisibility", "gridDarkVisibility"],
  Day: ["nowNext", "nowNextPosition", "showNowActivityTimer", "showNowFocusButton", "showDayTimeline", "ringHours", "clockTickInterval", "clockLabelInterval"],
  Week: ["weekDaysShown", "mobileWeekDaysShown", "enableWeekHorizontal"],
  Cycle: ["cycleEnabled", "cyclePanelMode", "continuousCycleAgenda", "cycleLayout", "timeInsightsEnabled", "cyclePeriod", "cycleWeeks", "cycleAnchor", "excludeCycleWeekends", "showCycleActivityDots", "showCycleWeekNumbers", "hideCycleWeekNumbers"],
  Blocks: ["enableMinimalBlocks", "blockDensity", "blockShape", "blockSpacing", "connectBlocks", "showBlockProgress"],
  "Day hours": ["dayHoursEnabled", "hideOutsideHours", "startHour", "startMinute", "endHour", "endMinute"],
  "Time blocks": ["timeBlocksEnabled", "cycleBlockDuration", "cycleRange", "showCycleBlocks", "blockDurations", "timeBlockCalculationRanges", "weekBlockScope",
    "daySlicesEnabled", "daySliceSchedule"],
  Categories: ["activityColorsEnabled", "activityColors", "categoryRootTag", "categoryDepth", "hideCategoryTagsInNotes", "quickAddFocus", "quickCategoryOrder", "hiddenQuickCategories", "showActivityLegend", "showMobileActivityLegend", "showPaintButton"],
  Priorities: ["prioritiesEnabled", "priorityFormat", "priorityTags"],
  "Repeating activities": ["repeatsEnabled", "showFutureRepeats", "autoGenerateRepeats", "generateFutureRepeats",
    "askForRepeatNote", "generateMissedRepeats", "repeatNotePath", "repeatHeading", "repeatHeadingLevel", "repeatHeadingSeparator"],
  Integrations: ["noteSource", "journalName", "weeklyJournalName"],
} as const satisfies Record<string, readonly (keyof TaskTimeData)[]>;

export type Section = keyof typeof fields;

export function resetGroup(plugin: TaskTimePlugin, section: Section, update: () => void): SettingDefinitionGroup {
  const impact: Partial<Record<Section, string>> = {
    "Activity timer": "Turns off new timers and disconnects sync. The shared recording stays in the plugin folder.",
    Categories: "Custom names, colors, tag mappings and unsaved edits will be discarded.",
    "Repeating activities": "Repeats will turn off and the rules note selection will be cleared.",
    Integrations: "Restores the default note source and clears journal selections.",
    "Notes and storage": "Restores default headings and turns off Weekly Tasks. Existing sections stay in place.",
    "Time blocks": "Restores default durations and replaces custom day slices.",
  };
  const detail = impact[section] ?? "Restores the defaults for this page only.";
  const desc = detail + " Markdown files stay unchanged.";
  return { type: "group", heading: "Defaults", items: [{
    name: "Reset " + section, desc, render: setting => {
      setting.addButton(button => button.setButtonText("Reset").onClick(async () => {
        if (!await confirmAction(plugin.app, "Reset " + section + "?", desc, "Reset")) return;
        const pick = (data: TaskTimeData) => Object.fromEntries(fields[section].map(key => [key, data[key]]));
        const before = pick(plugin.data);
        Object.assign(plugin.data, pick(configuration(null)));
        try {
          if (["Notes and storage", "Integrations", "Repeating activities"].includes(section)) plugin.resetNoteCache();
          await plugin.persist();
          if (plugin.data.showNotifications) new Notice(section + " reset to defaults.");
        } catch (error) {
          Object.assign(plugin.data, before);
          new Notice("Could not reset " + section + ". " + String(error));
        }
        update();
      }));
    },
  }] };
}

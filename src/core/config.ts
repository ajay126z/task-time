import { dateKey, parseKey } from "../domain/plan";
import { activityColors, categoryDepth, categoryRoot } from "../domain/activity-colors";
import { repeatNotePath } from "./repeat-path";
import { DEFAULT_SLICES, parseSlices } from "../domain/day-slices";
import { DEFAULT_WEEKEND } from "../domain/weekly";
import { DEFAULT_HOURS, validHours } from "../domain/hours";
import { displayViews, type ActivityDisplay, type DisplayView } from "./types";
import type { BlockDuration, BlockRange, HeadingLevel, TaskTimeData } from "./types";
import { DEFAULT_PRIORITY_TAGS } from "../domain/priority";
export const DATA_VERSION = 9;
export const DEFAULT_GRID_INTERVAL = 30;
export const MAX_CYCLE_WEEKS = 52;
export const CALENDAR_PERIODS = ["month", "quarter", "year"] as const;
export const calendarPeriodLabels = { month: "Calendar month", quarter: "Calendar quarter", year: "Calendar year" };

export function normalizeCyclePeriod(value: unknown): TaskTimeData["cyclePeriod"] {
  return CALENDAR_PERIODS.find(period => period === value) ?? "weeks";
}
export function normalizeCycleWeeks(value: unknown): number {
  return typeof value === "number" && Number.isInteger(value) && value >= 1 && value <= MAX_CYCLE_WEEKS ? value : 12;
}
export const BLOCK_DURATIONS = [10, 15, 30, 60] as const;
export function normalizeBlockLabelMode(value: unknown): TaskTimeData["blockLabelMode"] {
  return value === "icon" || value === "text" || value === "none" ? value : "both";
}
export function normalizeBlockTaskStatus(value: unknown): TaskTimeData["blockTaskStatus"] {
  return value === "checkbox" || value === "dot" || value === "none" ? value : "completed";
}
// Keep the original keys for saved Block preferences and older plugin versions.
export function displaySettings(d: Partial<ActivityDisplay> & { showBlockLabels?: unknown }): ActivityDisplay {
  return {
    showBlockTags: d.showBlockTags === true,
    blockLabelMode: d.blockLabelMode === undefined && d.showBlockLabels === false
      ? "none" : normalizeBlockLabelMode(d.blockLabelMode),
    blockTaskStatus: normalizeBlockTaskStatus(d.blockTaskStatus),
    showBlockEventDiamond: d.showBlockEventDiamond === true,
    softenCompletedBlocks: d.softenCompletedBlocks !== false,
    strikeCompletedTitles: d.strikeCompletedTitles === true,
  };
}

function displayOverrides(d: Partial<TaskTimeData>) {
  const result: TaskTimeData["activityDisplayOverrides"] = {};
  for (const view of Object.keys(displayViews) as DisplayView[]) {
    const value = d.activityDisplayOverrides?.[view];
    if (value && typeof value === "object" && !Array.isArray(value)) result[view] = displaySettings(value);
  }
  return result;
}

export function activityDisplay(d: TaskTimeData, view: DisplayView): ActivityDisplay {
  return d.activityDisplayOverrides?.[view] ?? displaySettings(d);
}

export function normalizeBlockRange(value: unknown): BlockRange {
  return value === "day-hours" || value === "full-day" ? value : "calendar";
}
export function normalizeBlockDuration(value: unknown): BlockDuration {
  return BLOCK_DURATIONS.find(duration => duration === value) ?? 10;
}
export const HEADING_LEVELS = [1, 2, 3, 4, 5, 6] as const;
export function normalizeRepeatHeading(value: unknown): string {
  return typeof value === "string" ? value.replace(/[\r\n]+/g, " ").trim().replace(/^#+\s*/, "").trim() : "";
}
export function normalizeHeadingLevel(level: unknown): HeadingLevel {
  return HEADING_LEVELS.find(value => value === level) ?? 2;
}
function shortcutTags(value: unknown): string[] {
  return Array.isArray(value) ? [...new Set(value.filter((tag: unknown): tag is string => typeof tag === "string" && tag.startsWith("#")))] : [];
}

function normalizeWeekendDays(value: unknown): number[] {
  if (!Array.isArray(value)) return [...DEFAULT_WEEKEND];
  const days = [0, 1, 2, 3, 4, 5, 6].filter(day => value.includes(day));
  // Workweek needs a date to anchor navigation and weekly note reads.
  return days.length === 7 || (!days.length && value.length) ? [...DEFAULT_WEEKEND] : days;
}
export const WEEK_DAY_COUNTS = [7, 6, 5, 4, 3, 2, 1] as const;
export function normalizeWeekDaysShown(value: unknown, fallback: 3 | 7 = 7): TaskTimeData["weekDaysShown"] {
  if (value === "workweek") return value;
  return WEEK_DAY_COUNTS.find(count => count === value) ?? fallback;
}
export function viewBlockDuration(data: TaskTimeData, mode: keyof TaskTimeData["blockDurations"]) {
  if (!data.timeBlocksEnabled || data.hideTimeBlocks[mode]) return undefined;
  return data.blockDurations[mode] || undefined;
}

export function newEntryType(data: Pick<TaskTimeData, "timedTaskFormat" | "defaultEntryType">): "task" | "event" {
  if (data.timedTaskFormat === "mixed") return data.defaultEntryType;
  return data.timedTaskFormat === "bullet" ? "event" : "task";
}

// Read pre-Cycle fields only at the configuration boundary.
type LegacyMonth = {
  continuousMonthAgenda?: boolean;
  showMonthWeeks?: boolean;
  monthLayout?: string;
  excludeMonthBlockWeekends?: boolean;
  blockDurations?: { month?: BlockDuration | 0 };
  hideTimeBlocks?: { month?: boolean };
  timeBlockCalculationRanges?: { month?: BlockRange };
};

/** Explicit allowlist: task data must never pass through saveData. */
export function configuration(raw: unknown): TaskTimeData {
  const d = (raw && typeof raw === "object" ? raw : {}) as Partial<TaskTimeData> & LegacyMonth & { showBlockLabels?: unknown; blockDuration?: unknown; timeBlocksFollowTimer?: unknown; timeBlockCalculationRange?: unknown };
  // Keep the former shared range (or unchecked timer toggle) for views without a saved choice.
  const sharedRange = d.timeBlockCalculationRange === undefined && d.timeBlocksFollowTimer === false
    ? "full-day" : normalizeBlockRange(d.timeBlockCalculationRange);
  const range = (mode: keyof TaskTimeData["timeBlockCalculationRanges"] | "month") =>
    normalizeBlockRange(d.timeBlockCalculationRanges?.[mode] ?? sharedRange);
  // Existing users keep their single duration in every view until they change it.
  const duration = (mode: keyof TaskTimeData["blockDurations"] | "month", fallback: BlockDuration) => {
    const value = d.blockDurations?.[mode];
    return value === 0 ? 0 : normalizeBlockDuration(value ?? d.blockDuration ?? fallback);
  };
  const legacyMonth = d.cyclePeriod === undefined && (d.monthLayout !== undefined ||
    d.continuousMonthAgenda !== undefined || d.showMonthWeeks !== undefined ||
    d.blockDurations?.month !== undefined || d.timeBlockCalculationRanges?.month !== undefined ||
    d.hideTimeBlocks?.month !== undefined || d.excludeMonthBlockWeekends !== undefined);
  const layout: unknown = d.cycleLayout;
  const monthDuration = duration("month", 60);
  return {
    schemaVersion: DATA_VERSION,
    activityTimerStopNext: d.activityTimerStopNext !== false,
    activityTimerFullScreen: d.activityTimerFullScreen !== false,
    activityTimerAwake: d.activityTimerAwake === true,
    activityTimerSync: d.activityTimerSync === true,
    activityTimerEnabled: d.activityTimerEnabled === true,
    activityTimerMinutes: typeof d.activityTimerMinutes === "number" && Number.isInteger(d.activityTimerMinutes) && d.activityTimerMinutes >= 10 && d.activityTimerMinutes <= 1440
      ? d.activityTimerMinutes : 180,
    focusFullScreen: d.focusFullScreen === true,
    showPlannerTooltips: d.showPlannerTooltips !== false,
    showNotifications: d.showNotifications !== false,
    notifyAtStart: d.notifyAtStart === true,
    notifyAtEnd: d.notifyAtEnd === true,
    notificationType: d.notificationType === "tasks" || d.notificationType === "events" ? d.notificationType : "both",
    desktopTaskPanel: d.desktopTaskPanel === "left" || d.desktopTaskPanel === "right" || d.desktopTaskPanel === "bottom" ? d.desktopTaskPanel : "auto",
    desktopViewOptions: d.desktopViewOptions === "buttons" || d.desktopViewOptions === "menu" ? d.desktopViewOptions : "auto",
    timeInsightsEnabled: d.timeInsightsEnabled === true,
    timeBlocksEnabled: d.timeBlocksEnabled === true,
    blockDensity: d.blockDensity === "compact" || d.blockDensity === "roomy" ? d.blockDensity : "standard",
    showPaintButton: d.showPaintButton !== false,
    ...displaySettings(d),
    activityDisplayOverrides: displayOverrides(d),
    enableMinimalBlocks: d.enableMinimalBlocks === true,
    connectBlocks: d.connectBlocks !== false,
    showBlockProgress: d.showBlockProgress !== false,
    blockSpacing: d.blockSpacing === 4 || d.blockSpacing === 6 ? d.blockSpacing : 2,
    activityColorsEnabled: d.activityColorsEnabled === true,
    quickAddFocus: d.quickAddFocus === "search" ? "search" : "name",
    quickCategoryOrder: shortcutTags(d.quickCategoryOrder),
    hiddenQuickCategories: shortcutTags(d.hiddenQuickCategories),
    hideCategoryTagsInNotes: d.hideCategoryTagsInNotes === true,
    categoryDepth: categoryDepth(d.categoryDepth),
    categoryRootTag: categoryRoot(d.categoryRootTag) || "#task",
    activityColors: activityColors(d.activityColors),
    showActivityLegend: d.showActivityLegend !== false,
    showMobileActivityLegend: d.showMobileActivityLegend === true,
    blockShape: d.blockShape === "circle" || d.blockShape === "square" ? d.blockShape : "rectangle",
    hideTimeBlocks: {
      day: d.hideTimeBlocks?.day === true,
      week: d.hideTimeBlocks?.week === true,
    },
    weekBlockScope: d.weekBlockScope === "full-week" || d.weekBlockScope === "workweek" ? d.weekBlockScope : "displayed",
    timeBlockCalculationRanges: { day: range("day"), week: range("week") },
    daySlicesEnabled: d.daySlicesEnabled === true,
    daySliceSchedule: typeof d.daySliceSchedule === "string" && parseSlices(d.daySliceSchedule) ? d.daySliceSchedule.trim() : DEFAULT_SLICES,
    blockDurations: { day: duration("day", 10), week: duration("week", 60) },
    gridInterval: [10, 15, 30, 60].includes(d.gridInterval ?? 0) ? d.gridInterval! : DEFAULT_GRID_INTERVAL,
    gridLightVisibility: typeof d.gridLightVisibility === "number" && Number.isFinite(d.gridLightVisibility) ? Math.round(Math.max(0, Math.min(100, d.gridLightVisibility))) : 34,
    gridDarkVisibility: typeof d.gridDarkVisibility === "number" && Number.isFinite(d.gridDarkVisibility) ? Math.round(Math.max(0, Math.min(100, d.gridDarkVisibility))) : 40,
    dayHoursEnabled: d.dayHoursEnabled === true,
    hideOutsideHours: d.hideOutsideHours === true,
    showDayTasks: d.showDayTasks === true,
    // A missing settings file is a new install. Older files showed Clock pills below the dial.
    nowNext: {
      circle: d.nowNext?.circle !== false,
      vertical: raw == null || d.nowNext?.vertical === true,
      blocks: raw == null || d.nowNext?.blocks === true,
    },
    showNowActivityTimer: d.showNowActivityTimer !== false,
    showNowFocusButton: d.showNowFocusButton !== false,
    nowNextPosition: raw == null || d.nowNextPosition === "above" ? "above" : "below",
    showWeekTasks: d.showWeekTasks === true,
    hideDayAllDay: d.hideDayAllDay === true,
    hideWeekAllDay: d.hideWeekAllDay === true,
    hideWeeklyNoteTasks: d.hideWeeklyNoteTasks === true,
    showDayTimeline: d.showDayTimeline !== false,
    enableWeekHorizontal: d.enableWeekHorizontal !== false,
    repeatsEnabled: d.repeatsEnabled === true,
    showFutureRepeats: d.showFutureRepeats !== false,
    autoGenerateRepeats: d.autoGenerateRepeats !== false,
    generateFutureRepeats: d.generateFutureRepeats === true,
    askForRepeatNote: d.askForRepeatNote !== false,
    generateMissedRepeats: d.generateMissedRepeats === true,
    repeatNotePath: repeatNotePath(d.repeatNotePath),
    repeatHeading: normalizeRepeatHeading(d.repeatHeading),
    repeatHeadingLevel: normalizeHeadingLevel(d.repeatHeadingLevel),
    repeatHeadingSeparator: d.repeatHeadingSeparator === true,
    weeklyTasksEnabled: d.weeklyTasksEnabled === true,
    weeklyJournalName: typeof d.weeklyJournalName === "string" ? d.weeklyJournalName : "",
    weeklyHeadingLevel: normalizeHeadingLevel(d.weeklyHeadingLevel),
    weeklyHeadingSeparator: d.weeklyHeadingSeparator === true,
    weeklyTaskHeading: typeof d.weeklyTaskHeading === "string" && d.weeklyTaskHeading.replace(/^#+\s*/, "").trim() ? d.weeklyTaskHeading.replace(/^#+\s*/, "").trim() : "Tasks",
    ...(validHours(d as TaskTimeData) ? {
      startHour: d.startHour!, startMinute: d.startMinute ?? 0, endHour: d.endHour!, endMinute: d.endMinute ?? 0,
    } : DEFAULT_HOURS),
    weekDaysShown: normalizeWeekDaysShown(d.weekDaysShown),
    mobileWeekDaysShown: normalizeWeekDaysShown(d.mobileWeekDaysShown, 3),
    weekendDays: normalizeWeekendDays(d.weekendDays),
    shadeWeekends: d.shadeWeekends === true,
    cycleEnabled: d.cycleEnabled === undefined ? legacyMonth : d.cycleEnabled === true,
    cyclePanelMode: d.cyclePanelMode === "tasks" || (legacyMonth && d.cyclePanelMode === undefined) ? "tasks" : "overview",
    cycleLayout: layout === "calendar" || layout === "detailed" || (legacyMonth && layout === undefined) ? "calendar" : "grid",
    continuousCycleAgenda: (d.continuousCycleAgenda ?? d.continuousMonthAgenda) === true,
    hideCyclePanel: d.hideCyclePanel === true,
    cyclePeriod: legacyMonth ? "month" : normalizeCyclePeriod(d.cyclePeriod),
    cycleWeeks: normalizeCycleWeeks(d.cycleWeeks),
    cycleAnchor: typeof d.cycleAnchor === "string" && /^\d{4}-\d{2}-\d{2}$/.test(d.cycleAnchor) && dateKey(parseKey(d.cycleAnchor)) === d.cycleAnchor ? d.cycleAnchor : "",
    cycleRange: d.cycleRange === undefined ? range("month") : normalizeBlockRange(d.cycleRange),
    cycleBlockDuration: BLOCK_DURATIONS.find(value => value === d.cycleBlockDuration)
      ?? (d.cycleBlockDuration === undefined && (legacyMonth || d.blockDurations?.month) ? monthDuration || 60 : 60),
    showCycleBlocks: d.showCycleBlocks !== undefined ? d.showCycleBlocks !== false : (monthDuration !== 0 && !d.hideTimeBlocks?.month),
    excludeCycleWeekends: (d.excludeCycleWeekends ?? d.excludeMonthBlockWeekends ?? !legacyMonth) === true,
    showCycleWeekNumbers: (d.showCycleWeekNumbers ?? d.showMonthWeeks) === true,
    showCycleActivityDots: d.showCycleActivityDots !== false,
    hideCycleWeekNumbers: d.hideCycleWeekNumbers === true || (d.hideCycleWeekNumbers === undefined && d.showCycleWeekNumbers === undefined && d.showMonthWeeks === false),
    weekStartsOn: Number.isInteger(d.weekStartsOn) && d.weekStartsOn! >= 0 && d.weekStartsOn! <= 6 ? d.weekStartsOn! : 1,
    dayLayout: d.dayLayout === "blocks" || d.dayLayout === "vertical" ? d.dayLayout : "circle",
    weekLayout: d.weekLayout === "blocks" || d.weekLayout === "list" ? d.weekLayout : d.weekLayout === "horizontal" && d.enableWeekHorizontal !== false ? "horizontal" : "vertical",
    prioritiesEnabled: d.prioritiesEnabled === true,
    priorityFormat: d.priorityFormat === "tags" || d.priorityFormat === "emoji" ? d.priorityFormat : "both",
    priorityTags: Object.fromEntries((["high", "medium", "low"] as const).map((key) => [key,
      typeof d.priorityTags?.[key] === "string" ? d.priorityTags[key] : DEFAULT_PRIORITY_TAGS[key],
    ])) as TaskTimeData["priorityTags"],
    noteSource: d.noteSource === "journals" ? "journals" : "daily",
    journalName: typeof d.journalName === "string" ? d.journalName : "",
    clockTickInterval: normalizeBlockDuration(d.clockTickInterval),
    clockLabelInterval: d.clockLabelInterval === 0 || d.clockLabelInterval === 3 ? d.clockLabelInterval : 1,
    ringHours: d.ringHours === 24 ? 24 : 12,
    defaultEntryType: d.defaultEntryType === "event" ? "event" : "task",
    timedTaskFormat: d.timedTaskFormat === "checkbox" || d.timedTaskFormat === "bullet" ? d.timedTaskFormat : "mixed",
    clockFormat: d.clockFormat === "12h" ? "12h" : "24h",
    dailyHeadingLevel: normalizeHeadingLevel(d.dailyHeadingLevel),
    dailyHeadingSeparator: d.dailyHeadingSeparator === true,
    noteHeading: typeof d.noteHeading === "string" && d.noteHeading.trim() ? d.noteHeading.replace(/^#+\s*/, "").trim() : "TaskTime",
  };
}
/** One-time human-readable archive before retiring the legacy database. */
export function legacyArchive(raw: unknown): string | null {
  if (!raw || typeof raw !== "object") return null;
  const saved = raw as Record<string, unknown>;
  const keys = ["tasks", "blocks", "plans", "allDay", "synced", "syncedAllDay", "categories"];
  const present = keys.filter((key) => saved[key] && typeof saved[key] === "object" && Object.keys(saved[key]).length);
  if (!present.length) return null;
  const lines = ["# TaskTime legacy recovery", "", "Archived once before switching to a Daily Notes-only planner. This file is not read by the planner. Existing Daily Notes remain authoritative. Plugin-only entries can be copied into a Daily Note if needed.", ""];
  function render(value: unknown, indent: string) {
    if (value && typeof value === "object") {
      for (const [key, child] of Object.entries(value)) {
        lines.push(`${indent}- ${key}:`);
        render(child, indent + "  ");
      }
    } else for (const line of String((value as string | number | boolean | bigint | symbol | null | undefined) ?? "").split(/\r?\n/)) lines.push(`${indent}> ${line}`);
  }
  for (const key of present) { lines.push(`## ${key}`, ""); render(saved[key], ""); lines.push(""); }
  return lines.join("\n");
}

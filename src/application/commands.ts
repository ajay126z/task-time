import { timerLabels } from "../ui/timer-labels";
import { dateKey } from "../domain/plan";
import type TaskTimePlugin from "../main";
import type { PlannerTarget } from "../ui/view";

/** Register once; availability checks never open a view or alter state. */
export function registerPlannerCommands(plugin: TaskTimePlugin, openSidebar: () => Promise<void>) {
  plugin.addCommand({ id: "getting-started", name: "Open getting started guide", callback: () => plugin.openGuide() });
  plugin.addRibbonIcon("clock", "Open TaskTime", () => void openSidebar());
  plugin.addCommand({ id: "open-sidebar", name: "Open weekly planner in sidebar", callback: () => void openSidebar() });
  plugin.addCommand({ id: "open-main-pane", name: "Open weekly planner in main pane", callback: () => void plugin.openInMainPane() });
  plugin.addCommand({
    id: "undo-schedule", name: "Undo last schedule change",
    checkCallback: checking => {
      if (!plugin.canUndoSchedule) return false;
      if (!checking) void plugin.undoSchedule();
      return true;
    },
  });
  plugin.addCommand({ id: "activity-timer", name: timerLabels.feature, checkCallback: checking => {
    if (!plugin.data.activityTimerEnabled && !plugin.activityTimer?.active) return false;
    if (!checking) plugin.activityTimer.open();
    return true;
  } });
  plugin.addCommand({ id: "open-focus", name: "Open focus mode", callback: () => plugin.openFocus() });
  plugin.addCommand({ id: "add-activity", name: "Add timed task for today", callback: () => plugin.openActivityModal(dateKey(new Date())) });
  plugin.addCommand({ id: "sync-daily-notes", name: "Reload Daily Notes", callback: () => void plugin.syncAll() });
  for (const [id, name, run] of [
    ["create-repeat-rule", "Create repeat rule", () => plugin.createRepeatRule()],
    ["manage-repeats", "Manage repeats", () => plugin.manageRepeats()],
    ["add-todays-repeats", "Add today’s repeats to Daily Note", () => plugin.addTodaysRepeats()],
  ] as const) plugin.addCommand({
    id, name,
    checkCallback: checking => {
      if (!plugin.data.repeatsEnabled || !plugin.data.repeatNotePath) return false;
      if (!checking) void run();
      return true;
    },
  });
  plugin.addCommand({
    id: "add-future-repeats", name: "Add repeats to open future Daily Note",
    checkCallback: checking => {
      const data = plugin.data;
      if (!data.repeatsEnabled || !data.generateFutureRepeats || !data.repeatNotePath) return false;
      const file = plugin.app.workspace.getActiveFile();
      if (file?.extension !== "md" || file.path === data.repeatNotePath) return false;
      if (!checking) void plugin.addFutureRepeats(file);
      return true;
    },
  });
  const views: [PlannerTarget, string][] = [
    ["day-blocks", "Open Day: Blocks"], ["week-blocks", "Open Week: Blocks"],
    ["day-clock", "Open Day: Clock"], ["day-timeline", "Open Day: Timeline"], ["day-vertical", "Open Day: Vertical"],
    ["week-vertical", "Open Week: Vertical"], ["week-horizontal", "Open Week: Horizontal"], ["week-list", "Open Week: Tasks list"],
    ["previous", "Previous period"], ["next", "Next period"],
    ["month", "Open Month in Cycle"], ["cycle", "Open Cycle"], ["cycle-month", "Open Cycle calendar month"], ["today", "Go to today in current view"],
  ];
  for (const [target, name] of views) plugin.addCommand({
    id: `planner-${target}`, name,
    checkCallback: (checking) => {
      if ((target === "month" || target === "cycle" || target === "cycle-month") && !plugin.data.cycleEnabled) return false;
      if (target === "week-horizontal" && !plugin.data.enableWeekHorizontal) return false;
      if (target === "day-timeline" && !plugin.data.showDayTimeline) return false;
      if (!checking) void plugin.openPlannerView(target === "month" ? "cycle-month" : target);
      return true;
    },
  });

}

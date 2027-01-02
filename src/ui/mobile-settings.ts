import type { SettingDefinitionPage } from "obsidian";

// Keep the longer help searchable even where the control needs no explanation on a phone.
const help = new Map<string, string>([
  ["Plan your first day", "Try your settings without changing notes."],
  ["Daily schedule heading", "New timed entries go here. Existing headings stay unchanged."],
  ["Weekly tasks heading", "Includes nested tasks. Dates stay unchanged."],
  ["Daily heading level", "New sections only."],
  ["Weekly heading level", "New sections only."],
  ["Add separator before daily heading", "Insert --- before new sections."],
  ["Add separator before weekly heading", "Insert --- before new sections."],
  ["Timed task format", "Mixed combines tasks and events. Existing notes stay unchanged."],
  ["Default entry type", "Events always have a time."],
  ["Enable Weekly Tasks", "Move tasks between daily and weekly notes in Week."],
  ["Week starts on", ""],
  ["Weekend days", "Workweek skips these days. Keep at least one working day."],
  ["Shade weekends", "In Week and Cycle. Counts stay unchanged."],
  ["Clock format", "Applies to labels and new or edited times."],
  ["Configure appearance", "Custom layouts override shared defaults."],
  ["Show category tags", "Affects titles only."],
  ["Show event diamond", ""],
  ["Task status indicator", "A filled dot means complete."],
  ["Soften completed activities", ""],
  ["Strike through completed titles", ""],
  ["Show planner tooltips", "Show details on hover or keyboard focus."],
  ["Show notifications", "Off also hides Undo popups. Toolbar Undo, errors and confirmations remain."],
  ["Open Focus mode in full screen", ""],
  ["Grid line interval", "Day and Week only. Drag snapping stays unchanged."],
  ["Light mode line visibility", "0 hides lines. 100 gives maximum contrast."],
  ["Dark mode line visibility", ""],
  ["Show horizontal timeline in Day", "Below the Clock."],
  ["Clock ring", ""], ["Clock ticks", "Independent of the grid."], ["Clock numbers", ""],
  ["Days shown on mobile", "Workweek skips your weekend days."],
  ["Days shown on desktop", ""],
  ["Enable horizontal Week view", "Off switches Horizontal to Vertical."],
  ["Enable Cycle view", "Browse longer periods without creating notes."],
  ["Planning period", ""], ["Cycle length", "Keeps your start date."],
  ["Cycle start date", "Starts on your week start in the chosen week."],
  ["Show activity dots", "Task status markers stay visible."],
  ["Hide week numbers in Cycle", "You can still select weeks in Tasks."],
  ["Calendar week numbers", "Use calendar numbering instead of cycle positions."],
  ["Exclude weekends from Cycle totals", "Weekend dates stay visible."],
  ["Enable time insights", "Compare periods. Activity colors add category totals."],
  ["Block shape", ""], ["Block density", "Row height in Day and Week."], ["Block spacing", ""],
  ["Enable Minimal Blocks", "Off restores the previous layout."],
  ["Connect consecutive blocks", "Join matching rectangles visually. Entries stay separate."],
  ["Show block progress", "Fill tiles as time passes."],
  ["Enable day hours", "Limit or shade Day and Week. Off also hides the timer."],
  ["Hide hours outside day hours", "Off shades these hours. Hidden tasks stay in notes and lists."],
  ["Day hours preview", "00:00 as the end means midnight."],
  ["Start time", ""], ["End time", ""], ["Save day hours", ""],
  ["Enable time blocks", "Show progress and availability."],
  ["Day blocks", "Off uses 10 minutes in Blocks."],
  ["Week blocks", "Off uses 60 minutes in Blocks."],
  ["Cycle blocks", "Off shows calendar progress."],
  ["Week block calculation scope", "Full weeks start with the week of the first displayed day."],
  ["Enable day slices", "Group Day blocks by name."],
  ["Day slices", "Start at 00:00. Enter one time and name per line in order."],
  ["Enable activity timer", "Record to a Daily Note. Turning off keeps the current timer."],
  ["Sync activity timer across devices", "Enable on each device and sync ActivityTimer.json in the plugin folder. Done stops and saves on that device."],
  ["Open activity timer in full screen", ""],
  ["Keep screen on while timing", "While Obsidian is visible. May use more battery."],
  ["Stop at next scheduled activity", "Saves valid ranges automatically. Adjustable per timer."],
  ["Maximum duration (min)", "New timers stop for review here or at midnight, whichever comes first."],
  ["Enable activity colors", "The first matching tag sets the color."],
  ["Show Paint in Blocks", "Book several slots with one brush."],
  ["Quick Add initial focus", ""],
  ["Hide category tags in notes", "Reading view and Live Preview only. Markdown stays unchanged."],
  ["Show activity legend", "Tap a tag to highlight its activities."],
  ["Maximum category depth", "Save all to apply. Deeper tags stay in notes and count toward visible parents."],
  ["Category list", "Tap a parent before adding a child. Use the pencil to edit or drag the grip to move."],
  ["Enable priorities", "For checkbox tasks. Off preserves tags and emojis."],
  ["Priority format", "Existing tags and emojis remain readable."],
  ["High priority", ""], ["Medium priority", ""], ["Low priority", ""],
  ["Enable repeating tasks and events", "Templates create independent Daily Note entries."],
  ["Manage repeats", "Edit templates, skip or restore dates."],
  ["Choose folder", "Search or type a folder. Blank uses the vault root."],
  ["Note source", "Applies to daily and weekly notes. Switching reloads the schedule without moving notes."],
  ["Sync now", "Refresh loaded notes without changing Markdown."],
]);

const inline = new Set(["Clock format", "Clock ring", "Clock numbers", "Week starts on", "Days shown on desktop",
  "Block shape", "Block spacing", "Cycle length", "Default entry type", "Day blocks", "Week blocks", "Cycle blocks"]);

// Only the focused field needs to follow the on-screen keyboard.
function followKeyboard(row: HTMLElement) {
  let stop: (() => void) | undefined;
  const focus = () => {
    stop?.();
    const doc = row.ownerDocument;
    const field = doc.activeElement;
    const viewport = doc.defaultView?.visualViewport;
    if (!viewport || !field?.matches("textarea, input:not([type=checkbox], [type=range])") || !row.contains(field)) return;
    const reveal = () => {
      if (!field.isConnected || doc.activeElement !== field) return;
      const bounds = field.getBoundingClientRect();
      if (bounds.bottom > viewport.offsetTop + viewport.height - 64 || bounds.top < viewport.offsetTop) {
        field.scrollIntoView({ block: "center" });
      }
    };
    viewport.addEventListener("resize", reveal);
    stop = () => viewport.removeEventListener("resize", reveal);
    reveal();
  };
  const blur = () => { stop?.(); stop = undefined; };
  row.addEventListener("focusin", focus);
  row.addEventListener("focusout", blur);
  return () => {
    blur();
    row.removeEventListener("focusin", focus);
    row.removeEventListener("focusout", blur);
  };
}

export function compactSettings(pages: SettingDefinitionPage[]) {
  for (const page of pages) {
    page.desc = undefined;
    for (const group of page.items ?? []) {
      if (!("type" in group) || group.type !== "group") continue;
      group.cls = "tasktime-mobile-group";
      for (const item of group.items ?? []) {
        if (!("render" in item) || !item.render) continue;
        const short = help.get(item.name);
        if (short !== undefined && typeof item.desc === "string") {
          item.aliases = [...(item.aliases ?? []), item.desc];
          item.desc = short;
        }
        const render = item.render;
        item.render = (setting, parent) => {
          setting.settingEl.addClass("tasktime-mobile-setting");
          if (inline.has(item.name)) setting.settingEl.addClass("tasktime-inline-choice");
          const cleanup = render(setting, parent);
          const { controlEl, settingEl } = setting;
          if (controlEl?.querySelector?.(":scope > textarea")) controlEl.addClass("tasktime-textarea");
          if (controlEl?.querySelector?.(':scope > input[type="range"]')) controlEl.addClass("tasktime-slider");
          if (controlEl?.querySelector?.(":scope > .checkbox-container")) controlEl.addClass("tasktime-toggle");
          if (controlEl?.querySelector?.(':scope > input[type="time"]')) {
            settingEl.addClass("tasktime-time-row");
            settingEl.parentElement?.addClass("tasktime-time-group");
          }
          if (!setting.settingEl.querySelector?.("input:not([type=checkbox], [type=range]), textarea")
            && !setting.settingEl.classList?.contains("tasktime-category-editor")) return cleanup;
          const detach = followKeyboard(setting.settingEl);
          return () => { detach(); cleanup?.(); };
        };
      }
    }
  }
}

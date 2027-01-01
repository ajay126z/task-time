import type { ActivityDisplay, DisplayView } from "../core/types";
import { legendKey } from "./activity-tint";
import type { Setting } from "obsidian";
import { activityDisplay, normalizeBlockLabelMode, normalizeBlockTaskStatus } from "../core/config";
import { categorySettings } from "./category-settings";
import type { ActivityColor } from "../core/types";
import type TaskTimePlugin from "../main";

type Row = (name: string, desc: string, render: (setting: Setting) => void) => void;

export function blockSettings(plugin: TaskTimePlugin, row: Row, preview: () => void) {
  const d = plugin.data;
  row("Enable Minimal Blocks", "Show Minimal Blocks in the Day and Week layout menus. Turning this off restores the previous layout in any pane using Minimal Blocks.", setting => {
    setting.addToggle(toggle => toggle.setValue(d.enableMinimalBlocks).onChange(async value => {
      d.enableMinimalBlocks = value;
      await plugin.persist();
    }));
  });
  row("Block density", "Adjust row height in the Day and Week Blocks layouts.", setting => {
    setting.addDropdown(dd => dd.addOption("compact", "Compact").addOption("standard", "Standard")
      .addOption("roomy", "Roomy").setValue(d.blockDensity).onChange(async value => {
        d.blockDensity = value === "compact" || value === "roomy" ? value : "standard";
        preview();
        await plugin.persist();
      }));
  });
  row("Block spacing", "Set the gap between tiles.", setting => {
    setting.addDropdown(dd => dd.addOption("2", "Small").addOption("4", "Medium").addOption("6", "Large")
      .setValue(String(d.blockSpacing)).onChange(async value => {
        d.blockSpacing = value === "2" ? 2 : value === "6" ? 6 : 4;
        preview();
        await plugin.persist();
      }));
  });
  row("Connect consecutive blocks", "Join matching rectangles across a Day row or down a Week column. Each entry stays editable separately.", setting => {
    setting.addToggle(toggle => toggle.setValue(d.connectBlocks).onChange(async value => {
      d.connectBlocks = value;
      preview();
      await plugin.persist();
    }));
  });
  row("Show block progress", "Fill tiles as time passes. The current tile keeps its outline either way.", setting => {
    setting.addToggle(toggle => toggle.setValue(d.showBlockProgress).onChange(async value => {
      d.showBlockProgress = value;
      preview();
      await plugin.persist();
    }));
  });
}

export function activitySettings(plugin: TaskTimePlugin, group: (name: string) => void, row: Row,
  refresh: () => void, preview: (draft?: ActivityColor) => void, mount: (setting: Setting) => void) {
  const d = plugin.data;
  group("Activity colors");
  const save = async () => { preview(); await plugin.persist(); refresh(); };
  row("Enable activity colors", "Color tasks and events across all planner views by tags in their titles. The first matching rule wins.", setting => {
    setting.addToggle(toggle => toggle.setValue(d.activityColorsEnabled).onChange(async value => {
      d.activityColorsEnabled = value;
      await save();
    }));
  });
  row("Show Paint in Blocks", "Show the Paint button in Day and Week Blocks to schedule the same activity in several time slots.", setting => {
    setting.addToggle(toggle => toggle.setValue(d.showPaintButton).onChange(async value => {
      d.showPaintButton = value;
      await plugin.persist();
    }));
  });
  if (!d.activityColorsEnabled && !d.activityColors.some(rule => rule.pendingTags?.length)) return;
  row("Quick Add initial focus", "Choose where to start typing when Quick Add opens.", setting => {
    setting.addDropdown(dropdown => dropdown.addOption("name", "Name").addOption("search", "Category search")
      .setValue(d.quickAddFocus).onChange(async value => {
        d.quickAddFocus = value === "search" ? "search" : "name";
        await plugin.persist();
      }));
  });
  row("Hide category tags in notes", "Hide configured category tags on tasks and events in Reading view and Live Preview. Edit a line or use Source mode to see the tags. Markdown stays unchanged.", setting => {
    setting.addToggle(toggle => toggle.setValue(d.hideCategoryTagsInNotes).onChange(async value => {
      d.hideCategoryTagsInNotes = value;
      await plugin.persist();
    }));
  });
  row("Category preview", "Try a color below to see it on a sample activity before saving.", mount);
  row("Show activity legend", "Show time by category on the Clock, timelines and Blocks. Select a tag to highlight matching activities.", setting => {
    const key = legendKey(setting.settingEl?.ownerDocument);
    setting.addToggle(toggle => toggle.setValue(d[key]).onChange(async value => {
      d[key] = value;
      preview();
      await plugin.persist();
    }));
  });
  categorySettings(plugin, row, save, refresh, preview);
}

export function activityDisplaySettings(plugin: TaskTimePlugin, row: Row, view: DisplayView | "all",
  rebuild: () => void, preview: () => void) {
  const data = plugin.data;
  if (view === "all") return displayControls(plugin, data, row, preview, view);
  const custom = data.activityDisplayOverrides[view];
  row("Use shared appearance", custom ? "Turn on to reset this layout to the shared appearance and discard its custom settings."
    : "Turn off to customize this layout using a copy of the shared settings.", setting => {
    setting.addToggle(toggle => toggle.setValue(!custom).onChange(async shared => {
      if (shared) delete data.activityDisplayOverrides[view];
      else data.activityDisplayOverrides[view] = { ...activityDisplay(data, view) };
      rebuild();
      await plugin.persist();
    }));
  });
  if (custom) displayControls(plugin, custom, row, preview, view);
}

function displayControls(plugin: TaskTimePlugin, d: ActivityDisplay, row: Row, preview: () => void, view: DisplayView | "all") {
  const readable = view === "lists" || view === "focus";
  if (view !== "clock") row("Show category tags", "Include tags and category names in titles. Colors, tooltips and Markdown stay unchanged.", setting => {
    setting.addToggle(toggle => toggle.setValue(d.showBlockTags).onChange(async value => {
      d.showBlockTags = value;
      preview();
      await plugin.persist();
    }));
  });
  if (readable) {
    row("Show category icons", "Keep the activity name visible alongside its category icon.", setting => {
      setting.addToggle(toggle => toggle.setValue(d.blockLabelMode === "both" || d.blockLabelMode === "icon").onChange(async value => {
        d.blockLabelMode = value ? "both" : "text";
        preview();
        await plugin.persist();
      }));
    });
  } else if (view === "clock") {
    row("Clock labels", "Short arcs prioritize status symbols. Initials appear when an icon is unavailable.", setting => {
      setting.addDropdown(dd => dd.addOption("both", "Category icons").addOption("text", "Initials").addOption("none", "None")
        .setValue(d.blockLabelMode === "icon" ? "both" : d.blockLabelMode).onChange(async value => {
          d.blockLabelMode = normalizeBlockLabelMode(value);
          preview();
          await plugin.persist();
        }));
    });
  } else row("Activity labels", view === "all" ? "Task lists and Focus keep readable names. Minimal Blocks use icons unless labels are off."
    : "Choose how to show category icons and activity names.", setting => {
    setting.addDropdown(dd => dd.addOption("icon", "Icon only").addOption("text", "Text only")
      .addOption("both", "Icon and text").addOption("none", "None")
      .setValue(d.blockLabelMode).onChange(async value => {
        d.blockLabelMode = normalizeBlockLabelMode(value);
        preview();
        await plugin.persist();
      }));
  });
  if (view !== "lists") row("Task status indicator", "Mark completed tasks only, show both states, or hide task symbols. A filled dot means complete.", setting => {
    setting.addDropdown(dd => dd.addOption("completed", "Completed only").addOption("checkbox", "Checkbox")
      .addOption("dot", "Status dot").addOption("none", "None")
      .setValue(d.blockTaskStatus).onChange(async value => {
        d.blockTaskStatus = normalizeBlockTaskStatus(value);
        preview();
        await plugin.persist();
      }));
  });
  row("Show event diamond", "Mark events with a diamond, independently of task status.", setting => {
    setting.addToggle(toggle => toggle.setValue(d.showBlockEventDiamond).onChange(async value => {
      d.showBlockEventDiamond = value;
      preview();
      await plugin.persist();
    }));
  });
  row("Soften completed activities", "Reduce the emphasis on completed tasks. Unfinished tasks keep their color even after their time has passed.", setting => {
    setting.addToggle(toggle => toggle.setValue(d.softenCompletedBlocks).onChange(async value => {
      d.softenCompletedBlocks = value;
      preview();
      await plugin.persist();
    }));
  });
  if (view !== "clock") row("Strike through completed titles", "Draw a line through completed task names.", setting => {
    setting.addToggle(toggle => toggle.setValue(d.strikeCompletedTitles).onChange(async value => {
      d.strikeCompletedTitles = value;
      preview();
      await plugin.persist();
    }));
  });
}

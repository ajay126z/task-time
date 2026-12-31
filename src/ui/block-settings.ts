import { legendKey } from "./activity-tint";
import type { Setting } from "obsidian";
import { normalizeBlockLabelMode, normalizeBlockTaskStatus } from "../core/config";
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
  row("Show tags in block titles", "Include tags and category names on Day and Week timelines and Blocks. Hiding them keeps colors, tooltips and Markdown unchanged.", setting => {
    setting.addToggle(toggle => toggle.setValue(d.showBlockTags).onChange(async value => {
      d.showBlockTags = value;
      preview();
      await plugin.persist();
    }));
  });
  row("Block labels", "Choose titles and category icons for Day and Week tiles. None hides all labels and indicators.", setting => {
    setting.addDropdown(dd => dd.addOption("icon", "Icon only").addOption("text", "Text only")
      .addOption("both", "Icon and text").addOption("none", "None")
      .setValue(d.blockLabelMode).onChange(async value => {
        d.blockLabelMode = normalizeBlockLabelMode(value);
        preview();
        await plugin.persist();
      }));
  });
  row("Task status indicator", "Mark completed tasks only, show both states, or hide task symbols. A filled dot means complete.", setting => {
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
  row("Soften completed blocks", "Lighten the fill of completed tasks. Unfinished tasks keep their color even after their time has passed.", setting => {
    setting.addToggle(toggle => toggle.setValue(d.softenCompletedBlocks).onChange(async value => {
      d.softenCompletedBlocks = value;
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
  row("Show Paint and Quick add", "Show activity controls on the Clock, timelines and Blocks. Blocks opens Quick Add for free time unless you select a paint activity. Turn off to use the category picker on the Clock and timelines too.", setting => {
    setting.addToggle(toggle => toggle.setValue(d.showPaintButton).onChange(async value => {
      d.showPaintButton = value;
      await plugin.persist();
    }));
  });
  if (!d.activityColorsEnabled && !d.activityColors.some(rule => rule.pendingTags?.length)) return;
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

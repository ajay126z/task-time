import { Notice, type Setting } from "obsidian";
import type { ActivityColor } from "../core/types";
import type TaskTimePlugin from "../main";
import { validActivityTag } from "../domain/activity-colors";

export function blockSettings(plugin: TaskTimePlugin, group: (name: string) => void,
  row: (name: string, desc: string, render: (setting: Setting) => void) => void, refresh: () => void, preview: (draft?: ActivityColor) => void) {
  const d = plugin.data;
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
  row("Show Paint and Quick add", "Show activity controls on the Clock, timelines and Blocks. Turn off to pick a category after selecting free time. Without activity colors, the full editor opens.", setting => {
    setting.addToggle(toggle => toggle.setValue(d.showPaintButton).onChange(async value => {
      d.showPaintButton = value;
      await plugin.persist();
    }));
  });
  row("Show block labels", "Show activity names or symbols on tiles. Tooltips and accessible names stay available.", setting => {
    setting.addToggle(toggle => toggle.setValue(d.showBlockLabels).onChange(async value => {
      d.showBlockLabels = value;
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
  group("Activity colors");
  const save = async () => { preview(); await plugin.persist(); refresh(); };
  row("Enable activity colors", "Color tasks and events across all planner views by tags in their titles. The first matching rule wins.", setting => {
    setting.addToggle(toggle => toggle.setValue(d.activityColorsEnabled).onChange(async value => {
      d.activityColorsEnabled = value;
      await save();
    }));
  });
  if (!d.activityColorsEnabled) return;
  row("Show activity legend", "Show time by category on the Clock, timelines and Blocks. Select a tag to highlight matching activities.", setting => {
    setting.addToggle(toggle => toggle.setValue(d.showActivityLegend).onChange(async value => {
      d.showActivityLegend = value;
      preview();
      await plugin.persist();
    }));
  });
  for (const rule of [...d.activityColors, undefined]) {
    row(rule?.tag ?? "Add activity color", rule ? "" : "Use a standalone tag such as #work/focus.", setting => {
      let tag = rule?.tag ?? "", color = rule?.color ?? "#4789e6";
      setting.settingEl.addClass("tasktime-color-rule");
      // Show a local sample even when the grid has scrolled out of sight.
      const badge = setting.descEl.createSpan({ cls: "tasktime-color-sample" });
      const sample = () => {
        const label = validActivityTag(tag) ? tag : "#activity";
        badge.setText(label);
        badge.setCssProps({ "--tt-tint": color });
        preview({ tag: label, color });
      };
      setting.addText(text => text.setPlaceholder("#activity").setValue(tag).onChange(value => { tag = value.trim(); sample(); }));
      setting.addColorPicker(picker => picker.setValue(color).onChange(value => { color = value; sample(); }));
      setting.addButton(button => button.setButtonText(rule ? "Save" : "Add").onClick(async () => {
        if (!validActivityTag(tag)) { new Notice("Enter a single tag such as #work or #work/focus."); return; }
        if (d.activityColors.some(other => other !== rule && other.tag.toLowerCase() === tag.toLowerCase())) {
          new Notice("This activity tag already has a color."); return;
        }
        if (rule) Object.assign(rule, { tag, color });
        else d.activityColors.push({ tag, color });
        await save();
      }));
      if (rule) setting.addExtraButton(button => button.setIcon("trash-2").setTooltip("Remove " + rule.tag).onClick(async () => {
        d.activityColors = d.activityColors.filter(other => other !== rule);
        await save();
      }));
    });
  }
}

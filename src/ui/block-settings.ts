import { Notice, type Setting } from "obsidian";
import type TaskTimePlugin from "../main";
import { validActivityTag } from "../domain/activity-colors";

export function blockSettings(plugin: TaskTimePlugin, group: (name: string) => void,
  row: (name: string, desc: string, render: (setting: Setting) => void) => void, refresh: () => void) {
  const d = plugin.data;
  row("Block density", "Adjust row height in the Day and Week Blocks layouts.", setting => {
    setting.addDropdown(dd => dd.addOption("compact", "Compact").addOption("standard", "Standard")
      .addOption("roomy", "Roomy").setValue(d.blockDensity).onChange(async value => {
        d.blockDensity = value === "compact" || value === "roomy" ? value : "standard";
        await plugin.persist();
      }));
  });
  row("Block spacing", "Set the gap between tiles.", setting => {
    setting.addDropdown(dd => dd.addOption("2", "Small").addOption("4", "Medium").addOption("6", "Large")
      .setValue(String(d.blockSpacing)).onChange(async value => {
        d.blockSpacing = value === "2" ? 2 : value === "6" ? 6 : 4;
        await plugin.persist();
      }));
  });
  group("Activity colors");
  const save = async () => { await plugin.persist(); refresh(); };
  row("Enable activity colors", "Color Day and Week blocks by tags in task and event titles. The first matching rule wins.", setting => {
    setting.addToggle(toggle => toggle.setValue(d.activityColorsEnabled).onChange(async value => {
      d.activityColorsEnabled = value;
      await save();
    }));
  });
  if (!d.activityColorsEnabled) return;
  row("Show activity legend", "Show scheduled time by tag below the grid. Select a tag to highlight it.", setting => {
    setting.addToggle(toggle => toggle.setValue(d.showActivityLegend).onChange(async value => {
      d.showActivityLegend = value;
      await plugin.persist();
    }));
  });
  for (const rule of [...d.activityColors, undefined]) {
    row(rule?.tag ?? "Add activity color", rule ? "" : "Use a standalone tag such as #work/focus.", setting => {
      let tag = rule?.tag ?? "", color = rule?.color ?? "#4789e6";
      setting.settingEl.addClass("tasktime-color-rule");
      setting.addText(text => text.setPlaceholder("#activity").setValue(tag).onChange(value => { tag = value.trim(); }));
      setting.addColorPicker(picker => picker.setValue(color).onChange(value => { color = value; }));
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

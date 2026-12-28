import { Modal, Setting } from "obsidian";
import type TaskTimePlugin from "../main";
import type { TaskTimeData } from "../core/types";
import { serializeNoteBlock } from "../notes/note";

/** Build an example with the same grammar as a saved entry. No vault access. */
export function starterExample(data: TaskTimeData) {
  const lines = ["#".repeat(data.dailyHeadingLevel) + " " + data.noteHeading];
  if (data.timedTaskFormat !== "bullet") {
    lines.push(serializeNoteBlock({ start: 540, duration: 60, name: "Draft proposal" }, data.clockFormat));
  }
  if (data.timedTaskFormat !== "checkbox") {
    lines.push(serializeNoteBlock({ start: 600, duration: 30, name: "Team meeting" }, data.clockFormat, "bullet"));
  }
  lines.push("- [ ] Book train tickets");
  return lines.join("\n");
}

export class GettingStarted extends Modal {
  constructor(private plugin: TaskTimePlugin) { super(plugin.app); }

  onOpen() {
    this.setTitle("Plan your first day");
    const root = this.contentEl;
    const data = this.plugin.data;
    const source = data.noteSource === "journals"
      ? data.journalName ? "Your daily journal is “" + data.journalName + "”." : "Choose your daily journal in Settings → TaskTime → Integrations."
      : "Enable Daily Notes or Periodic Notes. For Journals, select your journal in Settings → TaskTime → Integrations.";
    root.createEl("p", { text: source });
    root.createEl("h3", { text: "Try it in today’s note" });
    root.createEl("p", { text: "Paste this example into your Daily Note. If the heading already exists, paste only the list below it." });
    const example = starterExample(data);
    root.createEl("pre").createEl("code", { text: example });
    root.createEl("p", { text: "Timed entries appear on the calendar. Drag Book train tickets from All-day to a free time to schedule it. Changes are saved in the note." });
    root.createEl("p", { text: "Prefer to start on the calendar? Drag across empty time to choose a duration. On touchscreens, hold before dragging." });
    const status = root.createDiv({ attr: { role: "status" } });
    new Setting(root)
      .addButton(button => button.setButtonText("Copy example").onClick(() => {
        if (!navigator.clipboard) {
          status.setText("Select the example above and copy it manually.");
          return;
        }
        void navigator.clipboard.writeText(example).then(
          () => status.setText("Example copied."),
          () => status.setText("Select the example above and copy it manually.")
        );
      }))
      .addButton(button => button.setButtonText("Open today").setCta().onClick(() => {
        this.close();
        this.plugin.openToday();
      }));
  }

  onClose() { this.contentEl.empty(); }
}

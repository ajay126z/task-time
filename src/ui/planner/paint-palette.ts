import type { Activity } from "../../core/types";
import { activityColor } from "../../domain/activity-colors";
import { paintChoices, type Brush } from "../../domain/block-paint";
import type { PlannerContext } from "./context";
import { iconButton } from "./icon-button";

/** The brush belongs to this pane. Only a finished stroke enters the task service. */
export function paintPalette(root: HTMLElement, context: Pick<PlannerContext, "brush" | "plugin" | "render" | "busy">,
  entries: Activity[]) {
  const { brush, plugin } = context;
  const data = plugin.data;
  const panel = root.createDiv({ cls: "tasktime-paint", attr: { role: "group", "aria-label": "Activity painting" } });
  const row = panel.createDiv({ cls: "tasktime-paint-row" });
  if (!brush.open) {
    const open = row.createEl("button", { cls: "tasktime-paint-open", text: "Paint", attr: { "aria-label": "Paint activities" } });
    open.onclick = () => {
      if (context.busy) return;
      brush.open = true;
      context.render();
    };
    row.createSpan({ text: "Choose an activity to fill free blocks" });
    return;
  }
  const input = row.createEl("input", { cls: "tasktime-paint-name", attr: {
    type: "text", placeholder: "Activity or title #tag", "aria-label": "Activity to paint",
  } });
  input.value = brush.name;
  if (data.timedTaskFormat !== "mixed") brush.event = data.timedTaskFormat === "bullet";
  const type = row.createEl("select", { attr: { "aria-label": "Paint as" } });
  type.createEl("option", { text: "Event", value: "event" });
  type.createEl("option", { text: "Task", value: "task" });
  type.disabled = data.timedTaskFormat !== "mixed";
  const close = iconButton(row, "x", "Stop painting", () => {
    if (context.busy) return;
    brush.open = false;
    context.render();
  });
  close.addClass("tasktime-paint-close");
  const list = panel.createDiv({ cls: "tasktime-paint-choices" });
  const hint = panel.createDiv({ cls: "tasktime-paint-hint", attr: { role: "status" } });
  const rules = data.activityColorsEnabled ? data.activityColors : [];
  const chips = paintChoices(data, entries).map(choice => {
    const button = list.createEl("button", { text: (choice.event ? "◆ " : "□ ") + choice.name,
      attr: { title: choice.name, "aria-label": (choice.event ? "Event · " : "Task · ") + choice.name } });
    const color = activityColor(choice.name, rules)?.color;
    if (color) button.style.setProperty("--tt-tint", color);
    button.onclick = () => {
      brush.name = input.value = choice.name;
      brush.event = choice.event;
      update();
    };
    return { button, choice };
  });
  function update() {
    type.value = brush.event ? "event" : "task";
    const name = brush.name.trim();
    for (const { button, choice } of chips) {
      button.setAttribute("aria-pressed", String(name === choice.name && brush.event === choice.event));
    }
    hint.textContent = name ? "Tap or drag free time to save · × to stop" : "Pick an activity or type a title";
    root.style.setProperty("--tt-brush", activityColor(name, rules)?.color ?? "var(--interactive-accent)");
  }
  input.oninput = () => { brush.name = input.value; update(); };
  type.onchange = () => { brush.event = type.value === "event"; update(); };
  update();
}

export async function saveStroke(brush: Brush, plugin: PlannerContext["plugin"], day: string, start: number, duration: number) {
  const name = brush.name.trim();
  if (!brush.open || brush.saving || !name) return;
  brush.saving = true;
  try {
    return await plugin.addActivity(day, { name, start, duration, plainBullet: brush.event });
  } finally {
    brush.saving = false;
  }
}

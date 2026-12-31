import type { Activity } from "../../core/types";
import { activityColor, categoryDisplay } from "../../domain/activity-colors";
import { paintChoices, type Brush } from "../../domain/block-paint";
import type { PlannerContext } from "./context";
import { addCategoryIcon } from "../category-icon";
import { iconButton } from "./icon-button";

/** The brush belongs to this pane. Only a finished stroke enters the task service. */
export function paintPalette(root: HTMLElement, context: Pick<PlannerContext, "brush" | "plugin" | "render" | "busy">,
  entries: Activity[]) {
  const { brush, plugin } = context;
  const data = plugin.data;
  if (!data.showPaintButton) {
    brush.open = false;
    return;
  }
  const label = "Paint activities";
  const panel = root.createDiv({ cls: "tasktime-paint", attr: { role: "group", "aria-label": label } });
  const choices = paintChoices(data, entries);
  const rules = data.activityColorsEnabled ? data.activityColors : [];
  function choiceButton(list: HTMLElement, choice: typeof choices[number]) {
    const label = categoryDisplay(choice.name, rules);
    const button = list.createEl("button", { text: (choice.event ? "◆ " : "□ ") + label,
      attr: { title: choice.name, "aria-label": (choice.event ? "Event · " : "Task · ") + label } });
    const rule = activityColor(choice.name, rules);
    if (rule) {
      addCategoryIcon(button, rule.icon);
      button.style.setProperty("--tt-tint", rule.color);
    }
    return button;
  }
  const row = panel.createDiv({ cls: "tasktime-paint-row" });
  if (!brush.open) {
    const open = row.createEl("button", { cls: "tasktime-paint-open", text: "Paint", attr: { "aria-label": label } });
    open.onclick = () => {
      if (context.busy) return;
      brush.open = true;
      context.render();
    };
    return;
  }
  const input = row.createEl("input", { cls: "tasktime-paint-name", attr: {
    type: "text", placeholder: "Title or #tag", "aria-label": "Activity to paint",
  } });
  input.value = brush.name;
  if (data.timedTaskFormat !== "mixed") brush.event = data.timedTaskFormat === "bullet";
  const type = row.createEl("select", { attr: { "aria-label": "Paint as" } });
  type.createEl("option", { text: "Task", value: "task" });
  type.createEl("option", { text: "Event", value: "event" });
  type.hidden = data.timedTaskFormat !== "mixed";
  const close = iconButton(row, "x", "Stop painting", () => {
    if (context.busy) return;
    brush.open = false;
    context.render();
  });
  close.addClass("tasktime-paint-close");
  const list = panel.createDiv({ cls: "tasktime-paint-choices" });
  const hint = panel.createDiv({ cls: "tasktime-paint-hint", attr: { role: "status" } });
  const chips = choices.map(choice => {
    const button = choiceButton(list, choice);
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
    hint.textContent = name ? "Tap or drag free time to save" : "Pick an activity or type a title";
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

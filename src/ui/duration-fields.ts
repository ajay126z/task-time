import { Setting, type TextComponent } from "obsidian";
import { formatClock, MIN_ACTIVITY, toMinutes } from "../domain/plan";

const presets = [10, 15, 30, 45, 60, 120];

/** The editable minutes field and the shortcuts share one draft. Never round a calendar selection. */
export function renderDurationFields(parent: HTMLElement, format: "12h" | "24h", start: string,
  duration: string, onChange: (start: string, duration: string) => void) {
  const fields = parent.createDiv({ cls: "tasktime-editor-fields" });
  let minutes: TextComponent;
  new Setting(fields).setName("Start").addText(input => {
    input.inputEl.type = "time";
    input.setValue(start).onChange(value => { start = value; refresh(); });
  });
  new Setting(fields).setName("Duration (minutes)").addText(input => {
    minutes = input;
    input.inputEl.type = "number";
    input.inputEl.min = String(MIN_ACTIVITY);
    input.inputEl.step = "1";
    input.setValue(duration).onChange(value => { duration = value; refresh(); });
  });
  const choices = parent.createDiv({ cls: "tasktime-duration-options",
    attr: { role: "group", "aria-label": "Quick duration" } });
  const buttons = presets.map(value => {
    const button = choices.createEl("button", {
      text: value < 60 ? value + "m" : value / 60 + "h",
      attr: { type: "button", "aria-label": value + " minutes" },
    });
    button.onclick = () => {
      duration = String(value);
      minutes.setValue(duration);
      refresh();
    };
    return { button, value };
  });
  const summary = parent.createDiv({ cls: "tasktime-editor-end", attr: { role: "status", "aria-live": "polite" } });
  function refresh() {
    const from = toMinutes(start);
    const length = Number(duration);
    const available = Number.isFinite(from) ? 1440 - from : 1440;
    minutes.inputEl.max = String(available);
    for (const { button, value } of buttons) {
      button.disabled = value > available;
      button.setAttribute("aria-pressed", String(length === value));
    }
    const error = !Number.isFinite(from) ? "Choose a start time."
      : available < MIN_ACTIVITY ? "Choose an earlier start to fit at least 10 minutes."
      : !Number.isInteger(length) || length < MIN_ACTIVITY ? "Enter at least 10 whole minutes."
      : length > available ? "Only " + available + " minutes left before midnight." : "";
    summary.setAttribute("data-invalid", String(!!error));
    summary.setText(error || ("Ends at " + (length === available ? "midnight" : formatClock(from + length, format))));
    onChange(start, duration);
  }
  refresh();
}

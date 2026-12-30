import { setIcon } from "obsidian";

// Include each built-in category color so it can be restored in a single selection.
const presets = [
  ["Red", "#d74b4b"], ["Orange", "#e7833c"], ["Gold", "#d2a426"], ["Green", "#26976c"],
  ["Teal", "#13999b"], ["Sky", "#39a5d9"], ["Blue", "#4789e6"], ["Indigo", "#5962ce"],
  ["Purple", "#9968da"], ["Pink", "#d65390"], ["Brown", "#9c735b"], ["Slate", "#758399"],
] as const;

export function categoryColorPicker(fields: HTMLElement, row: HTMLElement, initial: string, change: (color: string) => void) {
  const trigger = fields.createEl("button", { cls: "tasktime-color-toggle", type: "button",
    attr: { title: "Choose category color", "aria-expanded": "false" } });
  trigger.createSpan({ cls: "tasktime-color-dot" });
  setIcon(trigger.createSpan(), "chevron-down");
  const panel = row.createDiv({ cls: "tasktime-color-panel" });
  panel.hidden = true;
  const choices = panel.createDiv({ cls: "tasktime-color-presets" });
  choices.createSpan({ text: "Preset colors" });
  const group = choices.createDiv({ cls: "tasktime-swatches", attr: { role: "group", "aria-label": "Common colors" } });
  const swatches = presets.map(([name, color]) => {
    const button = group.createEl("button", { type: "button", cls: "tasktime-color-choice",
      attr: { title: name, "aria-label": name } });
    button.setCssProps({ "--tt-tint": color });
    const dot = button.createSpan({ cls: "tasktime-color-dot" });
    setIcon(dot, "check");
    button.onclick = () => { select(color); close(); };
    return { button, color, name };
  });
  const details = panel.createDiv({ cls: "tasktime-color-details" });
  const badge = details.createSpan({ cls: "tasktime-color-sample" });
  const label = details.createEl("label", { cls: "tasktime-custom-color" });
  label.createSpan({ text: "Custom color" });
  const custom = label.createEl("input", { type: "color", value: initial });
  const code = label.createSpan();
  let value = initial.toLowerCase();
  function sync(color: string) {
    value = color;
    badge.setCssProps({ "--tt-tint": color });
    const selected = swatches.find(item => item.color === color);
    for (const item of swatches) item.button.setAttribute("aria-pressed", String(item === selected));
    trigger.setCssProps({ "--tt-tint": color });
    trigger.setAttribute("aria-label", "Choose category color · " + (selected?.name ?? color));
    custom.value = color;
    code.setText(color);
  }
  function select(color: string) {
    if (color === value) return;
    sync(color);
    change(color);
  }
  function collapse() {
    panel.hidden = true;
    trigger.setAttribute("aria-expanded", "false");
  }
  function close() {
    collapse();
    trigger.focus({ preventScroll: true });
  }
  trigger.onclick = () => {
    if (!panel.hidden) return close();
    row.parentElement?.querySelector<HTMLButtonElement>('.tasktime-color-toggle[aria-expanded="true"]')?.click();
    panel.hidden = false;
    trigger.focus({ preventScroll: true });
    trigger.setAttribute("aria-expanded", "true");
  };
  row.addEventListener("keydown", event => {
    if (event.key === "Escape" && !panel.hidden) {
      event.preventDefault();
      event.stopPropagation();
      close();
    }
  });
  custom.oninput = custom.onchange = () => select(custom.value);
  sync(value);
  return { badge, collapse, sync };
}

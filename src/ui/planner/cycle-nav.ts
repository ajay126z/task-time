import { Modal, Setting, type Menu } from "obsidian";
import { MAX_CYCLE_WEEKS } from "../../core/config";
import { cyclePeriod, shiftCycle } from "../../domain/cycle";
import { dateKey, parseKey } from "../../domain/plan";
import { mobileUI } from "../mobile";
import type { PlannerContext } from "./context";
import { iconButton, mobileMenuTrigger, oncePerOpening, plannerTooltip, showPlannerMenu } from "./icon-button";
import { bindDateSwipe } from "./mobile-navigation";

type Context = Pick<PlannerContext, "plugin" | "date" | "selectDate" | "contentEl">;
const presets = [2, 4, 6, 8, 12, 13, 26, 52];
const short = new Intl.DateTimeFormat(undefined, { day: "numeric", month: "short" });
const weekLabel = (weeks: number) => weeks === 1 ? "1 week" : weeks + " weeks";

function changePeriod(context: Context, weeks: number | null, anchor?: string) {
  const data = context.plugin.data;
  data.cyclePeriod = weeks === null ? "quarter" : "weeks";
  if (weeks !== null) data.cycleWeeks = weeks;
  if (anchor) data.cycleAnchor = anchor;
  context.selectDate(anchor ?? context.date);
  void context.plugin.persist();
}

class CycleOptions extends Modal {
  constructor(private context: Context, private editStart: boolean) { super(context.plugin.app); }

  onOpen() {
    const data = this.context.plugin.data;
    const root = this.contentEl;
    this.setTitle(this.editStart ? "Set cycle start date" : "Custom cycle");
    let weeks = data.cycleWeeks;
    let anchor = data.cycleAnchor || this.context.date;
    if (this.editStart) {
      new Setting(root).setName("First week").setDesc("Choose any date in the first week. This switches to " + weekLabel(weeks) + ".")
        .addText(input => {
          input.inputEl.type = "date";
          input.setValue(anchor).onChange(value => { anchor = value; });
        });
    } else {
      new Setting(root).setName("Cycle length").addDropdown(dd => {
        for (let i = 1; i <= MAX_CYCLE_WEEKS; i++) dd.addOption(String(i), weekLabel(i));
        dd.setValue(String(weeks)).onChange(value => { weeks = Number(value); });
      });
    }
    const error = root.createDiv({ cls: "tasktime-editor-error", attr: { role: "alert" } });
    new Setting(root).addButton(b => b.setButtonText("Cancel").onClick(() => this.close()))
      .addButton(b => b.setButtonText("Apply").setCta().onClick(() => {
        if (this.editStart && (!/^\d{4}-\d{2}-\d{2}$/.test(anchor) || dateKey(parseKey(anchor)) !== anchor)) {
          error.textContent = "Choose a valid date.";
          return;
        }
        this.close();
        changePeriod(this.context, weeks, this.editStart ? anchor : undefined);
      }));
  }
}

export function renderCycleNav(context: Context, tools: HTMLElement) {
  const { plugin, date } = context;
  const data = plugin.data;
  const period = cyclePeriod(date, data);
  const nav = tools.createDiv({ cls: "tasktime-date-nav tasktime-cycle-nav", attr: { role: "group", "aria-label": "Cycle navigation" } });
  const move = (step: number) => context.selectDate(shiftCycle(date, data, step));
  const mobile = mobileUI(nav.ownerDocument);
  if (mobile) bindDateSwipe(nav, move);
  const previous = iconButton(nav, "chevron-left", "Previous cycle", () => move(-1));
  previous.addClass("tasktime-previous-period");
  previous.setAttribute("data-tt-nav", "previous");
  const quarter = data.cyclePeriod === "quarter";
  const label = quarter ? period.label : weekLabel(data.cycleWeeks);
  const trigger = nav.createEl("button", { cls: "tasktime-cycle-period", text: label, attr: {
    "aria-label": "Planning period · " + label, "aria-haspopup": "menu", "aria-expanded": "false", "data-tt-nav": "period",
  } });
  const populate = (menu: Menu) => {
    for (const weeks of presets) menu.addItem(item => item.setTitle(weekLabel(weeks))
      .setChecked(!quarter && weeks === data.cycleWeeks).onClick(oncePerOpening(() => changePeriod(context, weeks))));
    menu.addSeparator();
    menu.addItem(item => item.setTitle("Calendar quarter").setChecked(quarter).onClick(oncePerOpening(() => changePeriod(context, null))));
    menu.addItem(item => item.setTitle("Custom…").setChecked(!quarter && !presets.includes(data.cycleWeeks))
      .onClick(oncePerOpening(() => new CycleOptions(context, false).open())));
    menu.addItem(item => item.setTitle("Set cycle start date…").setIcon("calendar-days")
      .onClick(oncePerOpening(() => new CycleOptions(context, true).open())));
  };
  trigger.onclick = mobile ? mobileMenuTrigger(trigger, context.contentEl, populate) : () => showPlannerMenu(trigger, populate);
  const next = iconButton(nav, "chevron-right", "Next cycle", () => move(1));
  next.addClass("tasktime-next-period");
  next.setAttribute("data-tt-nav", "next");
  const jump = nav.createDiv({ cls: "tasktime-jump" });
  const range = short.format(parseKey(period.start)) + " – " + short.format(parseKey(period.end));
  jump.createSpan({ cls: "tasktime-date-label", text: range });
  plannerTooltip(jump, period.start + " – " + period.end);
  const picker = jump.createEl("input", { cls: "tasktime-date-picker", attr: { type: "date", "aria-label": "Jump to date", "data-tt-nav": "jump" } });
  picker.value = date;
  picker.onchange = () => {
    if (picker.value && dateKey(parseKey(picker.value)) === picker.value) context.selectDate(picker.value, "day");
  };
  const today = nav.createEl("button", { cls: "tasktime-today", text: "Today", attr: { "data-tt-nav": "today" } });
  today.onclick = () => context.selectDate(dateKey(new Date()), "day");
  nav.onkeydown = event => {
    if (event.target === picker || event.altKey || event.metaKey || event.ctrlKey || event.shiftKey) return;
    if (!["Home", "ArrowLeft", "ArrowRight"].includes(event.key)) return;
    event.preventDefault();
    event.stopPropagation();
    if (event.key === "Home") today.click();
    else move(event.key === "ArrowLeft" ? -1 : 1);
  };
}

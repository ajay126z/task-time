import { Modal, Setting, type Menu } from "obsidian";
import { calendarPeriodLabels, CALENDAR_PERIODS, MAX_CYCLE_WEEKS } from "../../core/config";
import { dateKey, parseKey } from "../../domain/plan";
import { mobileUI } from "../mobile";
import type { PlannerContext } from "./context";
import { mobileMenuTrigger, oncePerOpening, showPlannerMenu } from "./icon-button";

type Context = Pick<PlannerContext, "plugin" | "date" | "selectDate" | "contentEl">;
const presets = [2, 4, 6, 8, 12, 13, 26, 52];
const weekLabel = (weeks: number) => weeks === 1 ? "1 week" : weeks + " weeks";

function changePeriod(context: Context, period: number | keyof typeof calendarPeriodLabels, anchor?: string) {
  const data = context.plugin.data;
  data.cyclePeriod = typeof period === "number" ? "weeks" : period;
  if (typeof period === "number") data.cycleWeeks = period;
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

export function renderCyclePeriodMenu(context: Context, tools: HTMLElement) {
  const data = context.plugin.data;
  const weeksMode = data.cyclePeriod === "weeks";
  const mobile = mobileUI(tools.ownerDocument);
  const name = weeksMode ? weekLabel(data.cycleWeeks) :
    { month: "Month", quarter: "Quarter", year: "Year", weeks: "" }[data.cyclePeriod];
  const trigger = tools.createEl("button", { cls: "tasktime-cycle-period", attr: {
    "aria-label": "Planning period · " + (data.cyclePeriod === "weeks" ? weekLabel(data.cycleWeeks) : calendarPeriodLabels[data.cyclePeriod]),
    "aria-haspopup": "menu", "aria-expanded": "false", "data-tt-nav": "period",
  } });
  trigger.createSpan({ cls: "tasktime-period-name", text: name });
  trigger.createSpan({ cls: "tasktime-period-short", text: weeksMode ? data.cycleWeeks + "w" : name === "Quarter" ? "Qtr" : name });
  const populate = (menu: Menu) => {
    for (const weeks of presets) menu.addItem(item => item.setTitle(weekLabel(weeks))
      .setChecked(weeksMode && weeks === data.cycleWeeks).onClick(oncePerOpening(() => changePeriod(context, weeks))));
    menu.addSeparator();
    for (const period of CALENDAR_PERIODS) {
      menu.addItem(item => item.setTitle(calendarPeriodLabels[period])
        .setChecked(data.cyclePeriod === period).onClick(oncePerOpening(() => changePeriod(context, period))));
    }
    menu.addItem(item => item.setTitle("Custom…").setChecked(weeksMode && !presets.includes(data.cycleWeeks))
      .onClick(oncePerOpening(() => new CycleOptions(context, false).open())));
    menu.addItem(item => item.setTitle("Set cycle start date…").setIcon("calendar-days")
      .onClick(oncePerOpening(() => new CycleOptions(context, true).open())));
  };
  trigger.onclick = mobile ? mobileMenuTrigger(trigger, context.contentEl, populate) : () => showPlannerMenu(trigger, populate);
}

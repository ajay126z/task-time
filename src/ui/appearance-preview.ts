import type { Setting } from "obsidian";
import type { Activity, ActivityColor, TaskTimeData } from "../core/types";
import { formatClock } from "../domain/plan";
import { drawDial } from "./calendar/dial";
import { drawWeek } from "./calendar/week";

type Preview = "clock" | "grid" | "blocks";
const sampleDay = "2026-01-05";
const noop = () => undefined;
const readOnly = { onOpen: noop, onMove: noop, onNew: noop, onBusy: noop };

/** Each settings page owns its examples. No vault reads, command handlers or planner state. */
export class AppearancePreviews {
  private hosts = new Map<Preview, HTMLElement>();
  constructor(private data: () => TaskTimeData) {}

  clear() { this.hosts.clear(); }

  mount(key: Preview, setting: Setting) {
    setting.settingEl.addClass("tasktime-example-row");
    // Obsidian reuses setting rows and clears only their standard controls on update.
    const host = setting.settingEl.querySelector<HTMLElement>(".tasktime-example")
      ?? setting.settingEl.createDiv({ cls: "tasktime-example" });
    host.className = "tasktime-example tasktime-example-" + key;
    host.inert = true;
    this.hosts.set(key, host);
    this.paint(key);
  }

  paint(key: Preview, draft?: ActivityColor) {
    const host = this.hosts.get(key);
    if (!host) return;
    host.empty();
    const d = this.data();
    if (key === "grid") {
      for (const theme of ["light", "dark"]) {
        const sample = host.createDiv({ cls: "tasktime-example-grid-" + theme });
        sample.setCssProps({ "--tasktime-grid-light": String(d.gridLightVisibility / 100),
          "--tasktime-grid-dark": String(d.gridDarkVisibility / 100) });
        sample.createSpan({ text: theme === "light" ? "Light" : "Dark" });
        const lines = sample.createDiv({ cls: "tasktime-example-lines" });
        for (let m = 0; m < 180; m += d.gridInterval) {
          const cls = m % 60 === 0 ? " is-major" : m % 30 === 0 ? " is-half-hour" : "";
          const line = lines.createDiv({ cls: "tasktime-tl-grid-line" + cls });
          line.setCssProps({ left: m / 180 * 100 + "%" });
          if (m % 60 === 0) line.createSpan({ text: String(9 + m / 60).padStart(2, "0") });
        }
      }
      return;
    }
    if (key === "clock") {
      drawDial(host, {
        ...readOnly, half: 0, onHalf: noop, nowMin: 565, clockFormat: d.clockFormat, ringHours: d.ringHours,
        clockTickInterval: d.clockTickInterval, clockLabelInterval: d.clockLabelInterval,
        plan: [{ id: "1", name: "Planning", start: 480, duration: 120 },
          { id: "2", name: "Review", start: 630, duration: 60, plainBullet: true }],
      });
      host.createSpan({ text: formatClock(565, d.clockFormat) + " · " + d.ringHours + "-hour ring" });
      return;
    }
    const rules = d.activityColorsEnabled ? d.activityColors.filter(rule => rule.tag !== draft?.tag) : [];
    if (draft) rules.unshift(draft);
    const plan: Activity[] = ["Plan", "Call", "Walk"].map((name, i) => ({
      id: String(i), name: name + (rules[i] ? " " + rules[i].tag : ""),
      start: [540, 580, 620][i], duration: 30, plainBullet: i === 1,
    }));
    drawWeek(host, {
      ...readOnly, onOpenDay: noop, days: [sampleDay], plans: { [sampleDay]: plan }, todayKey: sampleDay,
      showDayHeaders: false, clockFormat: d.clockFormat, nowMin: 585, blockSize: 10, zoom: 0.65,
      hours: { startHour: 9, endHour: 11, hideOutsideHours: true },
      blockShape: d.blockShape, blockSpacing: d.blockSpacing, blockDensity: d.blockDensity,
      showBlockLabels: d.showBlockLabels, showBlockProgress: d.showBlockProgress,
      activityColors: rules, showActivityLegend: d.showActivityLegend,
    });
  }
}

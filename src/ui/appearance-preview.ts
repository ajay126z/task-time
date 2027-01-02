import { visibleCategories } from "../domain/activity-colors";
import { displayTaskName } from "../domain/priority";
import { renderActivityLabel } from "./activity-label";
import { calendarTitle, decorateTitle } from "./activity-display";
import { activityDisplay, displaySettings, newEntryType } from "../core/config";
import { legendKey } from "./activity-tint";
import type { Setting } from "obsidian";
import type { Activity, ActivityColor, TaskTimeData } from "../core/types";
import { isWeekend, visibleWeekDays } from "../domain/weekly";
import { configuredHours } from "../domain/hours";
import { formatClock, parseKey, toMinutes, toTime } from "../domain/plan";
import { drawDial } from "./calendar/dial";
import { drawWeek } from "./calendar/week";

type Preview = "activity" | "clock" | "grid" | "blocks" | "categories" | "daily" | "weekly" | "calendar" | "week" | "hours";
const sampleDay = "2026-01-05";
const noop = () => undefined;
const readOnly = { onOpen: noop, onMove: noop, onNew: noop, onBusy: noop };

/** Each settings page owns its examples. No vault reads, command handlers or planner state. */
export class AppearancePreviews {
  view: import("../core/types").DisplayView | "all" = "all";
  blockPeriod: "day" | "week" | "narrow" = "day";
  private drafts = new Map<Preview, ActivityColor>();
  private expanded = new Set<Preview>();
  private hosts = new Map<Preview, HTMLElement>();
  constructor(private data: () => TaskTimeData) {}

  clear() { this.hosts.clear(); this.expanded.clear(); this.drafts.clear(); this.view = "all"; }

  mount(key: Preview, setting: Setting) {
    setting.settingEl.addClass("tasktime-example-row");
    // Obsidian reuses setting rows and clears only their standard controls on update.
    const host = setting.settingEl.querySelector<HTMLElement>(".tasktime-example")
      ?? setting.settingEl.createDiv({ cls: "tasktime-example" });
    host.className = "tasktime-example tasktime-example-" + key;
    if (key === "categories") host.addClass("tasktime-example-blocks");
    if (setting.settingEl.hasClass("tasktime-mobile-setting") && key !== "hours" && key !== "grid") {
      setting.settingEl.addClass("tasktime-folding-preview");
      const details = setting.settingEl.querySelector<HTMLDetailsElement>(".tasktime-preview-disclosure")
        ?? setting.settingEl.createEl("details", { cls: "tasktime-preview-disclosure" });
      const summary = details.querySelector("summary") ?? details.createEl("summary");
      summary.setText(key === "activity" ? "Activity preview" : key === "blocks" ? "Show example" : setting.nameEl.textContent ?? "Preview");
      details.appendChild(host);
      details.open = this.expanded.has(key);
      details.ontoggle = () => {
        if (this.hosts.get(key) !== host) return;
        if (details.open) {
          this.expanded.add(key);
          this.paint(key, this.drafts.get(key));
        } else this.expanded.delete(key);
      };
    }
    host.inert = true;
    this.hosts.set(key, host);
    this.paint(key);
  }

  paintHours({ start, end }: { start: string; end: string }) {
    const host = this.hosts.get("hours");
    if (!host) return;
    host.empty();
    const from = toMinutes(start), to = end === "00:00" ? 1440 : toMinutes(end);
    if (!start || !end || !(to > from)) {
      host.setText("Choose an end time after the start.");
      return;
    }
    const track = host.createDiv({ cls: "tasktime-hours-track" });
    track.setCssProps({
      "--tt-hours-offset": from / 1440 * 100 + "%",
      "--tt-hours-length": (to - from) / 1440 * 100 + "%",
    });
    track.createDiv();
    host.createSpan({ text: start + " – " + toTime(to) + " · " + Math.floor((to - from) / 60) + "h " + (to - from) % 60 + "m" });
  }

  paint(key: Preview, draft?: ActivityColor) {
    const host = this.hosts.get(key);
    if (!host) return;
    if (host.parentElement?.matches("details.tasktime-preview-disclosure")) {
      if (draft) this.drafts.set(key, draft); else this.drafts.delete(key);
      if (!host.parentElement.hasAttribute("open")) return;
    }
    host.empty();
    const d = this.data();
    if (key === "hours") {
      const { from, to } = configuredHours(d);
      this.paintHours({ start: toTime(from), end: toTime(to % 1440) });
      return;
    }
    if (key === "daily" || key === "weekly") {
      const heading = key === "daily" ? d.noteHeading : d.weeklyTaskHeading;
      const prefix = (key === "daily" ? d.dailyHeadingSeparator : d.weeklyHeadingSeparator) ? "---\n" : "";
      const level = key === "daily" ? d.dailyHeadingLevel : d.weeklyHeadingLevel;
      const entry = key === "weekly" ? "- [ ] Review plans" :
        (newEntryType(d) === "event" ? "- " : "- [ ] ") + formatClock(540, d.clockFormat) + " - " + formatClock(570, d.clockFormat) + " Review plans";
      host.createEl("pre", { text: prefix + "#".repeat(level) + " " + heading + "\n" + entry });
      return;
    }
    if (key === "calendar" || key === "week") {
      const showDays = (label: string, count: TaskTimeData["weekDaysShown"]) => {
        host.createSpan({ text: label });
        const row = host.createDiv({ cls: "tasktime-example-days" });
        for (const date of visibleWeekDays(sampleDay, { ...d, weekDaysShown: count })) {
          const cell = row.createSpan({ text: parseKey(date).toLocaleDateString(undefined, { weekday: "short" }) });
          cell.toggleClass("is-weekend", d.shadeWeekends && isWeekend(date, d.weekendDays));
        }
      };
      if (key === "calendar") showDays(formatClock(845, d.clockFormat), 7);
      else {
        showDays("Desktop", d.weekDaysShown);
        showDays("Mobile", d.mobileWeekDaysShown);
      }
      return;
    }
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
          line.setCssProps({ "--tt-grid-offset": m / 180 * 100 + "%" });
          if (m % 60 === 0) line.createSpan({ text: String(9 + m / 60).padStart(2, "0") });
        }
      }
      return;
    }
    const rules = d.activityColorsEnabled ? visibleCategories(d).filter(rule => rule.tag !== draft?.tag) : [];
    if (draft) rules.unshift(draft);
    const plan: Activity[] = ["Plan", "Call", "Walk"].map((name, i) => ({
      id: String(i), name: name + (rules[i] ? " " + rules[i].tag : i === 0 && !(key === "activity" && this.view === "lists") ? " #work" : ""),
      start: [545, 580, 620][i], duration: i === 2 ? 15 : 30, plainBullet: i === 1, done: i === 2,
    }));
    const shared = key === "activity" && this.view === "all";
    const view = key === "activity" && this.view !== "all" ? this.view : "blocks";
    if (key === "activity") {
      host.toggleClass("tasktime-example-blocks", view !== "clock");
      host.toggleClass("tasktime-example-clock", view === "clock");
    }
    if (view === "lists" || view === "focus") {
      const options = { ...activityDisplay(d, view), activityColors: rules };
      for (const item of plan) {
        const line = host.createDiv({ cls: "tt-display-line" });
        if (view === "lists" && item.done && options.softenCompletedBlocks) line.addClass("tt-soft");
        if (view === "lists") {
          if (!item.plainBullet) line.createEl("input", { type: "checkbox" }).checked = !!item.done;
          else if (options.showBlockEventDiamond) line.createSpan({ cls: "tasktime-event-marker" });
          const title = line.createSpan({ cls: "tasktime-item-name" });
          const name = displayTaskName(item.name, undefined, item.plainBullet, undefined, options.showBlockTags);
          renderActivityLabel(title, name, rules);
          decorateTitle(title, item, options);
        } else calendarTitle(line.createSpan(), item, options, undefined, true);
      }
      return;
    }
    if (key === "clock" || view === "clock") {
      drawDial(host, {
        ...readOnly, ...activityDisplay(d, "clock"), activityColors: rules, half: 0, onHalf: noop, nowMin: 565, clockFormat: d.clockFormat, ringHours: d.ringHours,
        clockTickInterval: d.clockTickInterval, clockLabelInterval: d.clockLabelInterval,
        plan: view === "clock" ? plan.map((a, index) => ({ ...a, start: 420 + index * 90, duration: 75 })) : [{ id: "1", name: "Planning", start: 480, duration: 120 },
          { id: "2", name: "Review", start: 630, duration: 60, plainBullet: true }],
      });
      host.createSpan({ text: formatClock(565, d.clockFormat) + " · " + d.ringHours + "-hour ring" });
      return;
    }
    const narrow = key === "blocks" && this.blockPeriod === "narrow";
    const week = key === "blocks" && this.blockPeriod !== "day";
    host.toggleClass("is-narrow-week", narrow);
    const days = week ? ["2026-01-05", "2026-01-06", "2026-01-07", "2026-01-08", "2026-01-09", "2026-01-10", "2026-01-11"].slice(0, narrow ? 7 : 3) : [sampleDay];
    const plans: Record<string, Activity[]> = { [sampleDay]: plan };
    if (week) {
      plan.forEach((item, i) => {
        plans[days[i]] = [{ ...item, start: [555, 585, 550][i], duration: [60, 75, 10][i] }];
      });
      if (narrow) {
        plans[days[3]] = [{ id: "review", name: "Design review", start: 570, duration: 60 }];
        plans[days[4]] = [{ id: "lunch", name: "Lunch", start: 555, duration: 60, plainBullet: true }];
      }
    }
    drawWeek(host, {
      ...readOnly, onOpenDay: noop, days, plans, todayKey: week ? days[1] : sampleDay,
      renderAllDay: narrow ? (cell, day) => {
        const index = days.indexOf(day);
        const count = [1, 0, 2, 0, 1, 0, 0][index];
        cell.createEl("button", { cls: "tasktime-all-day-toggle" + (count ? "" : " is-empty-count"), text: String(count) });
      } : undefined,
      showDayHeaders: week, clockFormat: d.clockFormat, nowMin: 585, layout: view === "horizontal" ? "horizontal" : "vertical", blockSize: view === "blocks" ? (week ? 30 : 10) : undefined, zoom: week ? 1 : 0.65,
      hours: { startHour: 9, endHour: 11, hideOutsideHours: true },
      blockShape: d.blockShape, blockSpacing: d.blockSpacing, blockDensity: d.blockDensity,
      ...(shared ? displaySettings(d) : activityDisplay(d, view)),
      connectBlocks: d.connectBlocks, showBlockProgress: d.showBlockProgress,
      activityColors: rules, showActivityLegend: d[legendKey(host.ownerDocument)],
    });
  }
}

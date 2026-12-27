import type { Activity, BlockDuration } from "../../core/types";
import { outsideHours, visibleHours } from "../../domain/hours";
import { formatClock, MIN_ACTIVITY, type Span } from "../../domain/plan";
import { displayTaskName } from "../../domain/priority";
import { mobileUI } from "../mobile";
import { blockAppearance } from "./block-appearance";
import { blockGestures } from "./block-gestures";
import { bindTaskTooltip, markRepeat } from "../task-tooltip";
import { bindAllDayTarget } from "./all-day-drag";
import { bindRangeSelection } from "./range-selection";
import type { WeekViewOptions } from "./week";

export function blockCells(plan: Activity[], from: number, to: number, size: BlockDuration) {
  const cells = [];
  for (let start = from; start < to; start += size) {
    const end = Math.min(to, start + size);
    const entries = plan.filter(a => a.start < end && a.start + a.duration > start);
    cells.push({ start, duration: end - start, entries });
  }
  return cells;
}

/** Day wraps each hour into a row. Week stacks the same cells down each date. */
export function drawBlockGrid(wrap: HTMLElement, body: HTMLElement, o: WeekViewOptions, size: BlockDuration,
  gutter: string, weekendClass: (day: string) => string) {
  const { from, to } = visibleHours(o.hours);
  const single = o.showDayHeaders === false;
  const across = single ? 60 / size : 1;
  const step = size * across;
  const rows = Math.ceil((to - from) / step);
  const appearance = blockAppearance(wrap, o, from, to);
  const density = o.blockDensity === "compact" ? 0.8 : o.blockDensity === "roomy" ? 1.4 : 1;
  const minimum = mobileUI(body.ownerDocument) ? (density < 1 ? 38 : density > 1 ? 52 : 44) : 22;
  const height = Math.max(minimum, (single ? 64 : 30) * density * (o.zoom ?? 1), (body.clientHeight - 18) / rows);
  const clock = (m: number) => formatClock(m, o.clockFormat);
  const range = (a: Span) => clock(a.start) + "–" + clock(a.start + a.duration);
  body.addClass("tasktime-block-grid");
  body.addClass("tasktime-shape-" + (o.blockShape ?? "rectangle"));
  body.setAttribute("data-hour-px", String(height * 60 / step));
  body.style.setProperty("--tt-gap", (o.blockSpacing ?? 4) + "px");
  body.style.setProperty("--tt-cell-height", height + "px");
  body.style.setProperty("--tt-cell-count", String(across));
  const axis = body.createDiv({ cls: "tasktime-block-axis" });
  axis.style.flexBasis = gutter;
  for (let m = from; m < to; m += step) axis.createDiv({ text: clock(m) });
  axis.createSpan({ text: to === 1440 && o.clockFormat === "24h" ? "24:00" : clock(to) });

  const shaded = outsideHours(o.hours);
  const gestures = blockGestures(body, o, single, range);
  for (const day of o.days) {
    const col = body.createDiv({ cls: "tasktime-block-column" + weekendClass(day) });
    const cells = blockCells(o.plans[day] ?? [], from, to, size);
    const tiles: HTMLElement[] = [];
    const preview = (span?: Span) => tiles.forEach((tile, i) => {
      const cell = cells[i];
      tile.classList.toggle("is-selected", !!span && cell.start < span.start + span.duration && cell.start + cell.duration > span.start);
    });
    // Reserve whole occupied tiles, even when a short entry covers just part of one.
    const blocked = cells.filter(c => c.entries.length || c.duration < MIN_ACTIVITY)
      .map(c => ({ id: String(c.start), name: "", start: c.start, duration: c.duration }));
    const suppress = bindRangeSelection(col, {
      plan: blocked, clockFormat: o.clockFormat,
      ignore: ".is-occupied",
      minuteAt(event, previous) {
        const rect = col.getBoundingClientRect();
        const x = Math.min(across - 1, Math.max(0, Math.floor((event.clientX - rect.left) / rect.width * across)));
        const y = Math.floor((event.clientY - rect.top) / height);
        if (previous === undefined && y * across + x >= cells.length) return NaN;
        return cells[Math.min(cells.length - 1, Math.max(0, y * across + x))].start;
      },
      resolve(gap, anchor, at) {
        const start = Math.max(gap.freeStart, Math.min(anchor, at));
        const end = Math.min(gap.freeEnd, to, Math.max(anchor, at) + size);
        return { start, duration: end - start };
      },
      preview,
      onBusy: busy => o.onBusy(busy),
      onNew: (start, duration) => o.onNew(day, start, duration),
    });
    let labels = new Set<string>();
    const run = appearance.run(across, single);
    for (const [index, cell] of cells.entries()) {
      const previous = labels;
      labels = new Set<string>();
      const { start, duration, entries } = cell;
      const end = start + duration;
      const tile = col.createDiv({ cls: "tasktime-block-tile" });
      if (entries.length <= 1) tile.addClass("is-single");
      tiles.push(tile);
      gestures.register(tile, day, cell);
      const now = day === o.todayKey ? o.nowMin : null;
      if (day < o.todayKey || (now !== null && now >= end)) {
        if (o.showBlockProgress !== false) tile.addClass("is-elapsed");
      } else if (now !== null && now >= start) {
        tile.addClass("is-current");
        if (o.showBlockProgress !== false) tile.style.setProperty("--tt-progress", (100 * (now - start) / duration) + "%");
      }
      if (shaded.some(s => start >= s.start && end <= s.start + s.duration)) tile.addClass("is-outside");
      if (!entries.length) {
        const short = duration < MIN_ACTIVITY;
        const label = day + " · " + range(cell) + (short ? " · Less than 10 minutes" : " · Add task or event");
        const button = tile.createEl("button", { cls: "tasktime-block-free",
          attr: { "aria-label": label, title: label } });
        appearance.track(button);
        button.disabled = short;
        if (o.onAllDayDrop && !short) {
          bindAllDayTarget(tile, () => ({ date: day, start, duration, label: day + " · " + range(cell) }),
            task => o.onAllDayDrop!(task.date, task.id, day, { start, duration }));
        }
        button.onclick = event => { if (!short && (!event.detail || !suppress())) o.onNew(day, start, duration); };
        continue;
      }
      tile.addClass("is-occupied");
      for (const a of entries) {
        const name = displayTaskName(a.name, o.priorityTags, a.plainBullet);
        // Only the label is shared. Every tile still edits its original note entry.
        const key = (a.plainBullet ? "event:" : a.done ? "done:" : "task:") + name.trim();
        const continuation = previous.has(key);
        labels.add(key);
        const button = tile.createEl("button", { cls: a.plainBullet ? "tasktime-block-event" : "tasktime-block-task",
          attr: { "aria-label": [day, range(a), a.plainBullet ? "Event" : a.done ? "Completed task" : "Task", name].join(" · ") } });
        appearance.track(button, a);
        if (o.showBlockLabels !== false) run(button, index, entries.length === 1, continuation, key, (a.plainBullet ? "◆ " : a.done ? "✓ " : "□ ") + name);
        markRepeat(button, a);
        bindTaskTooltip(button, a, range(a), o.priorityTags);
        gestures.bind(button, day, cell, a);
      }
    }
    if (o.selection?.date === day) preview(o.selection);
  }
  if (mobileUI(body.ownerDocument)) {
    const column = body.querySelector(".tasktime-block-column");
    if (column) body.style.setProperty("--tt-target-width", column.getBoundingClientRect().width / across + "px");
  }
  appearance.highlight();
}

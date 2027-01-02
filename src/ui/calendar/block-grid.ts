import { readableTitle } from "../task-links";
import { paintRange, tileGaps } from "../../domain/block-paint";
import type { Activity, BlockDuration } from "../../core/types";
import { outsideHours, visibleHours } from "../../domain/hours";
import { formatClock, formatDuration, MIN_ACTIVITY, type Span } from "../../domain/plan";
import { displayTaskName } from "../../domain/priority";
import { mobileUI } from "../mobile";
import { applyLane, calendarLanes } from "./lanes";
import type { TrackActivity } from "./activity-legend";
import { blockAppearance } from "./block-appearance";
import { bindBlockShortcut, bindPaste } from "./block-clipboard";
import { blockGestures } from "./block-gestures";
import { bindTaskTooltip, markRepeat } from "../task-tooltip";
import { bindAllDayTarget, scheduledDestination } from "./all-day-drag";
import { bindRangeSelection } from "./range-selection";
import type { WeekViewOptions } from "./week";

export function blockCells(plan: Activity[], from: number, to: number, size: BlockDuration) {
  const cells = [];
  for (let start = from; start < to; start += size) {
    const end = Math.min(to, start + size);
    const entries = plan.filter(a => a.start < end && a.start + a.duration > start);
    entries.sort((a, b) => a.start - b.start || b.duration - a.duration);
    cells.push({ start, duration: end - start, entries });
  }
  return cells;
}

function positionInTile(element: HTMLElement, cell: Span, span: Span, now: number | null) {
  const start = Math.max(0, span.start - cell.start);
  const end = Math.min(cell.duration, span.start + span.duration - cell.start);
  if (!start && end === cell.duration) return "100%";
  if (now !== null && now >= cell.start && now < cell.start + cell.duration) {
    const elapsed = (now - cell.start - start) / (end - start);
    element.style.setProperty("--tt-progress", 100 * Math.min(1, Math.max(0, elapsed)) + "%");
  }
  element.addClass("is-partial");
  // Connected label lengths use the full tile as a unit, even for a short first piece.
  element.style.setProperty("--tt-scale", String(cell.duration / (end - start)));
  element.style.setProperty("--tt-from", (100 * start / cell.duration) + "%");
  const until = (100 * end / cell.duration) + "%";
  element.style.setProperty("--tt-to", until);
  return until;
}

/** Day wraps each hour into a row. Week stacks the same cells down each date. */
export function drawBlockGrid(wrap: HTMLElement, body: HTMLElement, o: WeekViewOptions, size: BlockDuration,
  gutter: string, weekendClass: (day: string) => string, trackActivity: TrackActivity) {
  const { from, to } = visibleHours(o.hours);
  const single = o.showDayHeaders === false;
  const across = single ? 60 / size : 1;
  const step = size * across;
  const rows = Math.ceil((to - from) / step);
  const paint = o.paint;
  if (paint) body.addClass("is-painting");
  const appearance = blockAppearance(o, trackActivity);
  const density = o.blockDensity === "compact" ? 0.8 : o.blockDensity === "roomy" ? 1.4 : 1;
  const minimum = mobileUI(body.ownerDocument) ? (density < 1 ? 38 : density > 1 ? 52 : 44) : 22;
  const height = Math.max(minimum, (single ? 64 : 30) * density * (o.zoom ?? 1), (body.clientHeight - 18) / rows);
  const clock = (m: number) => formatClock(m, o.clockFormat);
  const range = (a: Span) => clock(a.start) + "–" + clock(a.start + a.duration);
  body.addClass("tasktime-block-grid");
  body.addClass("tasktime-shape-" + (o.blockShape ?? "rectangle"));
  body.setAttribute("data-run-axis", across === 1 ? "vertical" : "horizontal");
  body.setAttribute("data-hour-px", String(height * 60 / step));
  // Limit the distance between shaped tiles, keeping the time axis, date
  // headers and drop targets on the same centered grid at every zoom.
  if (o.blockShape === "circle" || o.blockShape === "square") {
    const pitch = Math.max(64, height * 1.45);
    const width = Math.max(240, parseFloat(gutter) + pitch * across * o.days.length);
    wrap.addClass("has-shaped-blocks");
    wrap.style.setProperty("--tt-shaped-width", width + "px");
  }
  // Preserve the chosen gap unless it crowds out the label in a narrow pane.
  const cellWidth = (body.clientWidth - parseFloat(gutter)) / (o.days.length * across);
  const gap = o.blockSpacing ?? 2;
  body.style.setProperty("--tt-gap", (cellWidth > 0 && cellWidth < 44 ? Math.min(gap, 2) : gap) + "px");
  body.style.setProperty("--tt-cell-height", height + "px");
  body.style.setProperty("--tt-cell-count", String(across));
  body.addEventListener("keydown", event => {
    if (event.altKey || event.metaKey || event.ctrlKey || event.shiftKey || event.defaultPrevented) return;
    const steps: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -across, ArrowDown: across };
    if (!Object.prototype.hasOwnProperty.call(steps, event.key) && event.key !== "Home" && event.key !== "End") return;
    const tile = (event.target as Element).closest(".tasktime-block-tile");
    const column = tile?.parentElement;
    if (!column || !tile) return;
    const index = Array.from(column.children).indexOf(tile);
    const sideways = !single && (event.key === "ArrowLeft" || event.key === "ArrowRight");
    const target = sideways ? event.key === "ArrowLeft" ? column.previousElementSibling : column.nextElementSibling : column;
    if (!target?.classList.contains("tasktime-block-column")) return;
    const next = event.key === "Home" ? 0 : event.key === "End" ? target.children.length - 1
      : sideways ? index : index + steps[event.key];
    const button = target.children[next]?.querySelector<HTMLButtonElement>("button:enabled");
    if (!button) return;
    event.preventDefault();
    event.stopPropagation();
    button.focus();
  });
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
    const targets = new Map<HTMLElement, Span>();
    const intersects = (a: Span, b: Span) => a.start < b.start + b.duration && a.start + a.duration > b.start;
    const preview = (span?: Span) => {
      for (const [button, gap] of targets) {
        button.classList.toggle(paint ? "is-paint-preview" : "is-selected", !!span && intersects(gap, span));
      }
      if (!paint) tiles.forEach((tile, i) => tile.classList.toggle("is-selected",
        !cells[i].entries.length && !!span && intersects(cells[i], span)));
    };
    const suppress = bindRangeSelection(col, {
      scrollAxis: across > 1 ? "both" : "y",
      plan: o.plans[day] ?? [], clockFormat: o.clockFormat,
      ignore: paint ? undefined : ".tasktime-block-task, .tasktime-block-event, :disabled",
      previewAction: paint ? "Paint" : undefined,
      canCommit: paint ? event => {
        const rect = col.getBoundingClientRect();
        const viewport = body.getBoundingClientRect();
        const index = Math.floor((event.clientY - rect.top) / height) * across
          + Math.floor((event.clientX - rect.left) / rect.width * across);
        return index < cells.length && event.clientX >= Math.max(rect.left, viewport.left) && event.clientX < Math.min(rect.right, viewport.right) && event.clientY >= Math.max(rect.top, viewport.top)
          && event.clientY < Math.min(rect.bottom, viewport.bottom);
      } : undefined,
      minuteAt(event, previous) {
        if (previous === undefined) {
          const gap = targets.get(event.target as HTMLElement);
          if (gap || paint) return gap?.start ?? NaN;
        }
        const rect = col.getBoundingClientRect();
        const x = Math.min(across - 1, Math.max(0, Math.floor((event.clientX - rect.left) / rect.width * across)));
        const y = Math.floor((event.clientY - rect.top) / height);
        if (previous === undefined && y * across + x >= cells.length) return NaN;
        return cells[Math.min(cells.length - 1, Math.max(0, y * across + x))].start;
      },
      resolve: (gap, anchor, at) => paintRange(gap, anchor, at, from, to, size),
      preview,
      onBusy: busy => o.onBusy(busy),
      onNew: (start, duration) => {
        if (duration < MIN_ACTIVITY) return;
        if (paint) paint.save(day, start, duration);
        else o.onNew(day, start, duration);
      },
    });
    const paintTarget = (button: HTMLElement, span: Span) => {
      targets.set(button, span);
      button.addClass("tasktime-paint-slot");
      const label = day + " · " + range(span) + " · Paint activity";
      button.setAttribute("aria-label", label);
      button.setAttribute("title", label);
      button.onclick = event => {
        if (!event.detail || !suppress()) paint?.save(day, span.start, span.duration);
      };
    };
    const run = appearance.run(across, day);
    for (const [index, cell] of cells.entries()) {
      const { start, duration, entries } = cell;
      const end = start + duration;
      const tile = col.createDiv({ cls: "tasktime-block-tile" });
      if (!entries.length || (entries.length === 1 && entries[0].start <= start &&
        entries[0].start + entries[0].duration >= end)) tile.addClass("is-single");
      tiles.push(tile);
      gestures.register(tile, day, cell);
      const now = day === o.todayKey ? o.nowMin : null;
      if (day < o.todayKey || (now !== null && now >= end)) {
        if (o.showBlockProgress !== false) tile.addClass("is-elapsed");
      } else if (now !== null && now >= start) {
        tile.addClass("is-current");
        const fraction = (now - start) / duration;
        const position = (100 * fraction) + "%";
        tile.style.setProperty("--tt-now-position", position);
        if (o.blockShape === "circle") {
          // The position on the time axis is fixed. Follow the near semicircle.
          tile.style.setProperty("--tt-rim", 100 * (0.5 - Math.sqrt(fraction * (1 - fraction))) + "%");
        }
        if (o.showBlockProgress !== false) tile.style.setProperty("--tt-progress", position);
      }
      const free = (gap: Span) => {
        const partial = entries.length > 0;
        const short = gap.duration < MIN_ACTIVITY;
        const label = day + " · " + range(gap) + (short ? " · Less than 10 minutes" : " · Add task or event");
        const button = tile.createEl("button", { cls: "tasktime-block-free",
          attr: { "aria-label": label, title: label } });
        if (single && !o.minimalBlocks && !partial && now !== null && cell.start <= now && now < end) {
          button.createSpan({ cls: "tasktime-block-now", text: clock(now) });
        }
        if (partial) {
          button.addClass(paint && !short ? "tasktime-paint-gap" : "tasktime-block-remainder");
          positionInTile(button, cell, gap, o.showBlockProgress === false ? null : now);
          targets.set(button, gap);
        }
        if (shaded.some(s => gap.start >= s.start && gap.start + gap.duration <= s.start + s.duration)) {
          (partial ? button : tile).addClass("is-outside");
        }
        appearance.track(button);
        button.disabled = short;
        if (short) return;
        const { start, duration } = gap;
        if (o.onAllDayDrop) {
          bindAllDayTarget(partial ? button : tile, (_, task) => task?.reschedule
            ? scheduledDestination(task, o.plans[day] ?? [], day, start, to)
            : { date: day, start, duration, label: day + " · " + range(gap) },
            task => o.onAllDayDrop!(task.date, task.id, day, { start, duration }));
        }
        if (paint) paintTarget(button, gap);
        else {
          const create = () => o.onNew(day, start, duration);
          const activate = o.clipboard ? bindPaste(button, o.clipboard, day, start, create) : create;
          button.onclick = event => { if (!event.detail || !suppress()) activate(event); };
        }
      };
      if (!entries.length) {
        free(cell);
        continue;
      }
      tile.addClass("is-occupied");
      const lanes = entries.length > 1 ? calendarLanes(entries, start, end) : undefined;
      for (const a of entries) {
        const name = displayTaskName(a.name, o.priorityTags, a.plainBullet, o.activityColors);
        const button = tile.createEl("button", { cls: a.plainBullet ? "tasktime-block-event" : "tasktime-block-task",
          attr: { "aria-label": [day, range(a), a.plainBullet ? "Event" : a.done ? "Completed task" : "Task", readableTitle(name)].join(" · ") } });
        button.setAttribute("data-tt-slot", day + "/" + a.start);
        applyLane(button, lanes?.get(a));
        const until = positionInTile(button, cell, a, o.showBlockProgress === false ? null : now);
        const category = appearance.track(button, a);
        const title = o.showBlockTags === false ? displayTaskName(a.name, o.priorityTags, a.plainBullet, o.activityColors, false) : name;
        run(button, index, cell, until, a, name.trim(), title, category);
        markRepeat(button, a);
        bindTaskTooltip(button, a, range(a) + " · " + formatDuration(a.duration), o.priorityTags, o.activityColors, o.onLink ? (target, newLeaf) => o.onLink!(day, target, newLeaf) : undefined);
        if (paint) button.disabled = true;
        else {
          const clipboard = o.clipboard;
          if (clipboard) bindBlockShortcut(button, "c", () => clipboard.copy(day, a));
          gestures.bind(button, day, cell, a);
        }
      }
      for (const gap of tileGaps(cell, entries)) free(gap);
    }
    if (o.selection?.date === day) preview(o.selection);
  }
  if (mobileUI(body.ownerDocument)) {
    const column = body.querySelector(".tasktime-block-column");
    if (column) body.style.setProperty("--tt-target-width", column.getBoundingClientRect().width / across + "px");
  }
}

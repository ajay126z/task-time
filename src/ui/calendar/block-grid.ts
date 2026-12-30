import { paintRange, tileGaps } from "../../domain/block-paint";
import type { Activity, BlockDuration } from "../../core/types";
import { outsideHours, visibleHours } from "../../domain/hours";
import { formatClock, formatDuration, MIN_ACTIVITY, type Span } from "../../domain/plan";
import { displayTaskName } from "../../domain/priority";
import { mobileUI } from "../mobile";
import { blockAppearance } from "./block-appearance";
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
    cells.push({ start, duration: end - start, entries });
  }
  return cells;
}

function positionInTile(element: HTMLElement, cell: Span, span: Span) {
  const start = Math.max(0, span.start - cell.start);
  const end = Math.min(cell.duration, span.start + span.duration - cell.start);
  if (!start && end === cell.duration) return "100%";
  element.addClass("is-partial");
  element.style.setProperty("--tt-from", (100 * start / cell.duration) + "%");
  const until = (100 * end / cell.duration) + "%";
  element.style.setProperty("--tt-to", until);
  return until;
}

/** Day wraps each hour into a row. Week stacks the same cells down each date. */
export function drawBlockGrid(wrap: HTMLElement, body: HTMLElement, o: WeekViewOptions, size: BlockDuration,
  gutter: string, weekendClass: (day: string) => string) {
  const { from, to } = visibleHours(o.hours);
  const single = o.showDayHeaders === false;
  const across = single ? 60 / size : 1;
  const step = size * across;
  const rows = Math.ceil((to - from) / step);
  const paint = o.paint;
  const weekRectangles = !single && (o.blockShape ?? "rectangle") === "rectangle";
  if (paint) body.addClass("is-painting");
  const appearance = blockAppearance(wrap, o, from, to);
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
      if (paint) {
        for (const [button, gap] of targets) button.classList.toggle("is-paint-preview", !!span && intersects(gap, span));
      } else tiles.forEach((tile, i) => tile.classList.toggle("is-selected", !!span && intersects(cells[i], span)));
    };
    // Normal selection works in whole tiles. Painting may start in an exact free portion.
    const blocked = paint ? o.plans[day] ?? [] : cells.filter(c => c.entries.length || c.duration < MIN_ACTIVITY)
      .map(c => ({ id: String(c.start), name: "", start: c.start, duration: c.duration }));
    const suppress = bindRangeSelection(col, {
      scrollAxis: across > 1 ? "both" : "y",
      plan: blocked, clockFormat: o.clockFormat,
      ignore: paint ? undefined : ".is-occupied",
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
        if (paint && previous === undefined) return targets.get(event.target as HTMLElement)?.start ?? NaN;
        const rect = col.getBoundingClientRect();
        const x = Math.min(across - 1, Math.max(0, Math.floor((event.clientX - rect.left) / rect.width * across)));
        const y = Math.floor((event.clientY - rect.top) / height);
        if (previous === undefined && y * across + x >= cells.length) return NaN;
        return cells[Math.min(cells.length - 1, Math.max(0, y * across + x))].start;
      },
      resolve: (gap, anchor, at) => paintRange(gap, anchor, at, from, to, size),
      preview,
      onBusy: busy => o.onBusy(busy),
      onNew: (start, duration) => paint ? paint.save(day, start, duration) : o.onNew(day, start, duration),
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
    const run = appearance.run(across);
    for (const [index, cell] of cells.entries()) {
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
        const fraction = (now - start) / duration;
        const position = (100 * fraction) + "%";
        tile.style.setProperty("--tt-now", position);
        if (o.blockShape === "circle") {
          // The position on the time axis is fixed. Follow the near semicircle.
          tile.style.setProperty("--tt-rim", 100 * (0.5 - Math.sqrt(fraction * (1 - fraction))) + "%");
        }
        if (o.showBlockProgress !== false) tile.style.setProperty("--tt-progress", position);
      }
      if (!entries.length) {
        if (shaded.some(s => start >= s.start && end <= s.start + s.duration)) tile.addClass("is-outside");
        const short = duration < MIN_ACTIVITY;
        const label = day + " · " + range(cell) + (short ? " · Less than 10 minutes" : " · Add task or event");
        const button = tile.createEl("button", { cls: "tasktime-block-free",
          attr: { "aria-label": label, title: label } });
        appearance.track(button);
        button.disabled = short;
        if (o.onAllDayDrop && !short) {
          bindAllDayTarget(tile, (_, task) => task?.reschedule
            ? scheduledDestination(task, o.plans[day] ?? [], day, start, to)
            : { date: day, start, duration, label: day + " · " + range(cell) },
            task => o.onAllDayDrop!(task.date, task.id, day, { start, duration }));
        }
        if (paint && !short) paintTarget(button, cell);
        else button.onclick = event => { if (!short && (!event.detail || !suppress())) o.onNew(day, start, duration); };
        continue;
      }
      tile.addClass("is-occupied");
      if (entries.length > 1) tile.addClass("is-shared");
      for (const a of entries) {
        const name = displayTaskName(a.name, o.priorityTags, a.plainBullet, o.activityColors);
        const button = tile.createEl("button", { cls: a.plainBullet ? "tasktime-block-event" : "tasktime-block-task",
          attr: { "aria-label": [day, range(a), a.plainBullet ? "Event" : a.done ? "Completed task" : "Task", name].join(" · ") } });
        button.setAttribute("data-tt-slot", day + "/" + a.start);
        const until = positionInTile(button, cell, a);
        const category = appearance.track(button, a);
        const title = o.showBlockTags === false ? displayTaskName(a.name, o.priorityTags, a.plainBullet, o.activityColors, false) : name;
        run(button, index, cell, until, a, name.trim(), title, category);
        // Round the occupied interval without shrinking the button or its drag target.
        if ((!o.blockShape || o.blockShape === "rectangle") && (a.start > start || a.start + a.duration < end)) {
          const surface = button.createSpan({ cls: "tasktime-booking-fill", attr: { "aria-hidden": "true" } });
          if (now !== null && now >= start && now < end && o.showBlockProgress !== false) {
            const from = Math.max(start, a.start), to = Math.min(end, a.start + a.duration);
            surface.style.setProperty("--tt-progress", 100 * Math.min(1, Math.max(0, (now - from) / (to - from))) + "%");
          }
        }
        markRepeat(button, a);
        bindTaskTooltip(button, a, range(a) + " · " + formatDuration(a.duration), o.priorityTags, o.activityColors);
        if (paint) button.disabled = true;
        else gestures.bind(button, day, cell, a);
      }
      if (paint || weekRectangles) {
        for (const gap of tileGaps(cell, entries)) {
          if (paint && gap.duration >= MIN_ACTIVITY) {
            const slot = tile.createEl("button", { cls: "tasktime-paint-gap" });
            positionInTile(slot, cell, gap);
            paintTarget(slot, gap);
          } else if (weekRectangles) {
            // Restore the grid only in free minutes. Keep the existing gesture targets.
            const rest = tile.createSpan({ cls: "tasktime-block-remainder", attr: { "aria-hidden": "true" } });
            positionInTile(rest, cell, gap);
            if (now !== null && now >= start && now < end && o.showBlockProgress !== false) {
              const elapsed = Math.min(1, Math.max(0, (now - gap.start) / gap.duration));
              rest.style.setProperty("--tt-progress", 100 * elapsed + "%");
            }
          }
        }
      }
    }
    if (o.selection?.date === day) preview(o.selection);
  }
  if (mobileUI(body.ownerDocument)) {
    const column = body.querySelector(".tasktime-block-column");
    if (column) body.style.setProperty("--tt-target-width", column.getBoundingClientRect().width / across + "px");
  }
}

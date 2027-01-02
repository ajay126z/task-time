import { withinTouchHours } from "./touch-snap";
import { mobileUI } from "../mobile";
import { barGrip, selectedTouch, selectTouch, touchEdge } from "./touch-selection";
import type { Activity } from "../../core/types";
import { visibleHours } from "../../domain/hours";
import { endpointDate } from "../../domain/weekly";
import { addDays, findOverlap, formatDuration, MIN_ACTIVITY, type Span } from "../../domain/plan";
import { edgeScroll } from "./edge-scroll";
import { timedAllDayHover } from "./all-day-drag";
import { trackTaskDrag } from "./drag-lifecycle";
import { HOLD_MS, positionTouchPreview, registerTimeTouch, styleTouchPreview, touchDay } from "./touch-hold";
import { bindTimelineTask } from "./timed-touch";
import type { WeekViewOptions } from "./week";

type Mode = "move" | "start" | "end";
type Target = Span & { day: string };
type Tile = Target & { element: HTMLElement };

/** Keep the grabbed tile under the pointer. Resizing changes just the dragged endpoint. */
export function blockDestination(mode: Mode, task: Span, source: Target, target: Target, first: number): Target | undefined {
  if (mode !== "move" && source.day !== target.day) return;
  if (source.start === target.start && source.day === target.day) {
    return { day: source.day, start: task.start, duration: task.duration };
  }
  const start = mode === "move" ? target.start - (source.start - first)
    : mode === "start" ? target.start : task.start;
  const end = mode === "end" ? target.start + target.duration : task.start + task.duration;
  return { day: target.day, start, duration: mode === "move" ? task.duration : end - start };
}

export function blockGestures(body: HTMLElement, o: WeekViewOptions, horizontal: boolean, range: (span: Span) => string) {
  const { from, to } = visibleHours(o.hours);
  const tiles = new Map<Element, Tile>();
  type Part = { button: HTMLElement; start?: (e: PointerEvent) => void; end?: (e: PointerEvent) => void };
  const groups = new Map<Activity, Part[]>();
  const columns = new Map<string, Tile[]>();
  function register(element: HTMLElement, day: string, span: Span) {
    const tile = { element, day, start: span.start, duration: span.duration };
    tiles.set(element, tile);
    if (!columns.has(day)) columns.set(day, []);
    columns.get(day)!.push(tile);
  }

  function bind(button: HTMLElement, day: string, cell: Span, task: Activity) {
    const source = { day, start: cell.start, duration: cell.duration };
    const begins = task.start >= cell.start;
    const ends = task.start + task.duration <= cell.start + cell.duration;
    const gesture = bindTimelineTask(button, point => o.onMenu?.(point, day, task));
    const modeAt = (event: PointerEvent): Mode => {
      const rect = button.getBoundingClientRect();
      const length = horizontal ? rect.width : rect.height;
      const pos = horizontal ? event.clientX - rect.left : event.clientY - rect.top;
      if (pos < 0 || pos > length) return "move";
      const edge = Math.min(event.pointerType === "touch" ? 16 : 9, length * 0.28);
      return begins && pos <= edge ? "start" : ends && pos >= length - edge ? "end" : "move";
    };
    button.addEventListener("pointermove", event => {
      button.classList.toggle("is-resizing", modeAt(event) !== "move");
    });
    button.onclick = event => { if (!event.detail) o.onOpen(day, task); };
    const parts = groups.get(task) ?? [];
    groups.set(task, parts);
    const part: Part = { button };
    parts.push(part);
    if (begins) part.start = event => beginGesture(event, "start");
    if (ends) part.end = event => beginGesture(event, "end");
    button.addEventListener("pointerdown", down => beginGesture(down));
    function beginGesture(down: PointerEvent, forced?: Mode) {
      if (!gesture.begin(down) || down.button !== 0 || down.isPrimary === false) return;
      down.preventDefault();
      down.stopPropagation();
      const copying = !!down.altKey;
      const mobile = down.pointerType === "touch" && mobileUI(body.ownerDocument);
      const alongRow = horizontal && (!mobile || body.getAttribute("data-run-axis") !== "vertical");
      const mode = forced ?? (copying ? "move" : mobile
        ? touchEdge(down, button, alongRow, begins, ends) : modeAt(down));
      const dragMode = mode === "start" ? "left" : mode === "end" ? "right" : "move";
      const action = copying ? "Copy" : mode === "move" ? "Move" : mode === "start" ? "Resize start" : "Resize end";
      const touch = down.pointerType === "touch";
      const doc = body.ownerDocument;
      const weeklyStart = o.weeklyTarget && endpointDate(o.weeklyTarget);
      const destinations = o.weeklyTarget && weeklyStart && !task.repeat && day >= weeklyStart && day < addDays(weeklyStart, 7)
        ? [...o.days, o.weeklyTarget] : o.days;
      const allDay = timedAllDayHover(doc, !copying && mode === "move" && o.onToAllDay
        ? to => o.onToAllDay!(day, task.id, to) : undefined, destinations);
      const win = doc.defaultView;
      const id = down.pointerId;
      const first = columns.get(day)!.find(t => t.start + t.duration > task.start)!.start;
      // A sync or minute tick during the hold must not detach the pending touch target.
      if (touch) o.onBusy(true);
      let active = false, moved = false, finished = false;
      let popup: HTMLElement | undefined;
      let painted: HTMLElement[] = [];
      let lastTile: Tile | undefined;
      const clear = () => {
        for (const el of painted) el.classList.remove("is-block-preview", "is-block-invalid");
        painted = [];
        lastTile = undefined;
      };
      const showPreview = (event: PointerEvent, text: string, invalid = false) => {
        if (!popup) {
          popup = doc.body.createDiv({ cls: "tasktime-all-day-drag-preview" });
          if (mobile) styleTouchPreview(popup, button, task.name);
        }
        popup.classList.toggle("is-invalid-preview", invalid);
        if (popup.textContent !== text) popup.textContent = text;
        if (touch) return positionTouchPreview(popup, event);
        popup.style.left = Math.max(4, Math.min(event.clientX + 12, (win?.innerWidth ?? 0) - popup.offsetWidth - 6)) + "px";
        popup.style.top = Math.max(4, event.clientY - 16 - popup.offsetHeight) + "px";
      };
      // A grip sits on a corner. Hit-test from the center of the grabbed
      // cell so dragging straight down stays in the same Week column.
      const rect = forced && button.getBoundingClientRect();
      const dx = rect ? rect.left + rect.width / 2 - down.clientX : 0;
      const dy = rect ? rect.top + rect.height / 2 - down.clientY : 0;
      const paint = (event: PointerEvent): Target | undefined => {
        const element = doc.elementFromPoint(event.clientX + dx, event.clientY + dy);
        if (allDay.update(event, element)) {
          clear();
          if (allDay.destination === o.weeklyTarget) showPreview(event, "Move to Weekly Tasks");
          else showPreview(event, (task.plainBullet ? "Convert to all-day task" : "Move to all-day") + " · " + allDay.destination);
          return;
        }
        const hit = element?.closest(".tasktime-block-tile");
        let tile = hit && tiles.get(hit);
        if (mobile && tile && lastTile && tile !== lastTile) {
          const r = lastTile.element.getBoundingClientRect();
          const x = event.clientX + dx, y = event.clientY + dy;
          if (x >= r.left - 3 && x <= r.right + 3 && y >= r.top - 3 && y <= r.bottom + 3) tile = lastTile;
        }
        if (!tile) { clear(); showPreview(event, action + " · Outside the grid", true); return; }
        const result = blockDestination(mode, task, source, tile, first);
        const error = !result ? "Resize on the original day"
          : result.duration < MIN_ACTIVITY ? "Minimum duration is 10 minutes"
          : !withinTouchHours(mobile ? dragMode : "move", task, result, from, to) ? "Outside visible hours"
          : findOverlap(o.plans[result.day] ?? [], result.start, result.duration, !copying && day === result.day ? task.id : undefined)
            ? "Time occupied" : undefined;
        const valid = result && !error;
        if (lastTile !== tile) {
          clear();
          lastTile = tile;
          painted = valid ? columns.get(result.day)!.filter(t => t.start < result.start + result.duration &&
            t.start + t.duration > result.start).map(t => t.element) : [tile.element];
          for (const el of painted) el.addClass(valid ? "is-block-preview" : "is-block-invalid");
        }
        showPreview(event, [action, error, mobile ? touchDay(result?.day) : result?.day, result && result.duration > 0 ? range(result) : "",
          result && result.duration > 0 ? formatDuration(result.duration) : ""].filter(Boolean).join(" · "), !valid);
        return valid ? result : undefined;
      };
      let clearSelection: (() => void) | undefined;
      const begin = () => {
        active = true;
        if (!touch) o.onBusy(true);
        try { button.setPointerCapture(id); } catch { /* Document listeners also track uncaptured pointers. */ }
        body.addClass("is-block-dragging");
        paint(down);
        if (mobile && !direct) {
          const first = parts[0], last = parts[parts.length - 1];
          clearSelection = selectTouch(parts.map(p => p.button),
            first.start && barGrip(first.button, alongRow, false, first.start),
            last.end && barGrip(last.button, alongRow, true, last.end));
        }
      };
      const direct = selectedTouch(down);
      const timer = touch && !direct ? window.setTimeout(begin, HOLD_MS) : undefined;
      if (direct) begin();
      const move = (event: PointerEvent) => {
        if (event.pointerId !== id) return;
        if (!moved && Math.hypot(event.clientX - down.clientX, event.clientY - down.clientY) < 6) return;
        if (touch && !active) { cancel(); return; }
        event.preventDefault();
        if (!active) begin();
        if (!moved) clearSelection?.();
        if (!moved && mobile) for (const p of parts) p.button.classList.add("tasktime-touch-origin");
        moved = true;
        paint(event);
        pan.update(event);
      };
      const pan = edgeScroll(body, move, false, mode === "move" || alongRow ? "both" : "y");
      const finish = (up?: PointerEvent) => {
        if (finished) return;
        finished = true;
        const result = up && moved ? paint(up) : undefined;
        if (timer !== undefined) window.clearTimeout(timer);
        pan.stop();
        releaseTouch?.();
        untrack();
        doc.removeEventListener("pointermove", move, true);
        doc.removeEventListener("pointerup", release, true);
        doc.removeEventListener("pointercancel", interrupted, true);
        doc.removeEventListener("keydown", key, true);
        win?.removeEventListener("blur", cancel);
        if (button.hasPointerCapture?.(id)) button.releasePointerCapture(id);
        clear();
        popup?.remove();
        body.classList.remove("is-block-dragging");
        if (mobile && moved) for (const p of parts) p.button.classList.remove("tasktime-touch-origin");
        if (!up) clearSelection?.();
        const converted = allDay.finish(!!up && moved);
        if (active || touch) o.onBusy(false);
        if (converted) return;
        if (up && (!active || (direct && !forced && !moved)) && !gesture.held(down, up)) {
          if (direct && o.clipboard && o.onMenu) o.onMenu({ x: up.clientX, y: up.clientY }, day, task);
          else o.onOpen(day, task);
        }
        if (result && (result.day !== day || result.start !== task.start || result.duration !== task.duration)) {
          if (copying) o.onCopy?.(day, task.id, result.day, result.start);
          else o.onMove(day, task.id, result.day, result.start, result.duration);
        }
      };
      const release = (event: PointerEvent) => { if (event.pointerId === id) finish(event); };
      const cancel = () => finish();
      const interrupted = (event: PointerEvent) => { if (event.pointerId === id) cancel(); };
      const key = (event: KeyboardEvent) => { if (event.key === "Escape") { event.preventDefault(); cancel(); } };
      const untrack = trackTaskDrag(button, cancel);
      const releaseTouch = touch ? registerTimeTouch(doc, id, () => active, cancel) : undefined;
      doc.addEventListener("pointermove", move, { capture: true, passive: false });
      doc.addEventListener("pointerup", release, true);
      doc.addEventListener("pointercancel", interrupted, true);
      doc.addEventListener("keydown", key, true);
      win?.addEventListener("blur", cancel);
    }
  }
  return { register, bind };
}

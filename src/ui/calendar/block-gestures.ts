import type { Activity } from "../../core/types";
import { visibleHours } from "../../domain/hours";
import { endpointDate } from "../../domain/weekly";
import { addDays, findOverlap, formatDuration, MIN_ACTIVITY, type Span } from "../../domain/plan";
import { scrollDragPane, timedAllDayHover } from "./all-day-drag";
import { trackTaskDrag } from "./drag-lifecycle";
import { HOLD_MS, positionTouchPreview, registerTimeTouch } from "./touch-hold";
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
    button.addEventListener("pointerdown", down => {
      if (!gesture.begin(down) || down.button !== 0 || down.isPrimary === false) return;
      down.preventDefault();
      down.stopPropagation();
      const copying = !!down.altKey;
      const mode = copying ? "move" : modeAt(down);
      const action = copying ? "Copy" : mode === "move" ? "Move" : "Resize";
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
      let active = false, moved = false, finished = false;
      let popup: HTMLElement | undefined, frame: number | undefined;
      let last = down;
      let painted: HTMLElement[] = [];
      const clear = () => {
        for (const el of painted) el.classList.remove("is-block-preview", "is-block-invalid");
        painted = [];
      };
      const showPreview = (event: PointerEvent, text: string, invalid = false) => {
        popup ??= doc.body.createDiv({ cls: "tasktime-all-day-drag-preview" });
        popup.classList.toggle("is-invalid-preview", invalid);
        popup.textContent = text;
        if (touch) return positionTouchPreview(popup, event);
        popup.style.left = Math.max(4, Math.min(event.clientX + 12, (win?.innerWidth ?? 0) - popup.offsetWidth - 6)) + "px";
        popup.style.top = Math.max(4, event.clientY - 16 - popup.offsetHeight) + "px";
      };
      const paint = (event: PointerEvent): Target | undefined => {
        clear();
        const element = doc.elementFromPoint(event.clientX, event.clientY);
        if (allDay.update(event, element)) {
          if (allDay.destination === o.weeklyTarget) showPreview(event, "Move to Weekly Tasks");
          else showPreview(event, (task.plainBullet ? "Convert to all-day task" : "Move to all-day") + " · " + allDay.destination);
          return;
        }
        const hit = element?.closest(".tasktime-block-tile");
        const tile = hit && tiles.get(hit);
        if (!tile) { popup?.remove(); popup = undefined; return; }
        const result = blockDestination(mode, task, source, tile, first);
        const error = !result ? "Resize on the original day"
          : result.duration < MIN_ACTIVITY ? "Minimum duration is 10 minutes"
          : result.start < from || result.start + result.duration > to ? "Outside visible hours"
          : findOverlap(o.plans[result.day] ?? [], result.start, result.duration, !copying && day === result.day ? task.id : undefined)
            ? "Time occupied" : undefined;
        const valid = result && !error;
        painted = valid ? columns.get(result.day)!.filter(t => t.start < result.start + result.duration &&
          t.start + t.duration > result.start).map(t => t.element) : [tile.element];
        for (const el of painted) el.addClass(valid ? "is-block-preview" : "is-block-invalid");
        showPreview(event, [action, error, result?.day, result && result.duration > 0 ? range(result) : "",
          result && result.duration > 0 ? formatDuration(result.duration) : ""].filter(Boolean).join(" · "), !valid);
        return valid ? result : undefined;
      };
      const begin = () => {
        active = true;
        o.onBusy(true);
        try { button.setPointerCapture(id); } catch { /* Document listeners also track uncaptured pointers. */ }
        body.addClass("is-block-dragging");
        paint(down);
      };
      const timer = touch ? window.setTimeout(begin, HOLD_MS) : undefined;
      const scroll = () => {
        frame = undefined;
        if (finished || !body.isConnected) return;
        const rect = body.getBoundingClientRect();
        if (last.clientX < rect.left || last.clientX > rect.right || !scrollDragPane(body, last.clientY)) return;
        paint(last);
        frame = win?.requestAnimationFrame(scroll);
      };
      const move = (event: PointerEvent) => {
        if (event.pointerId !== id) return;
        if (!moved && Math.hypot(event.clientX - down.clientX, event.clientY - down.clientY) < 6) return;
        if (touch && !active) { cancel(); return; }
        event.preventDefault();
        if (!active) begin();
        moved = true;
        last = event;
        paint(event);
        if (frame === undefined) frame = win?.requestAnimationFrame?.(scroll);
      };
      const finish = (up?: PointerEvent) => {
        if (finished) return;
        finished = true;
        const result = up && moved ? paint(up) : undefined;
        if (timer !== undefined) window.clearTimeout(timer);
        if (frame !== undefined) win?.cancelAnimationFrame(frame);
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
        const converted = allDay.finish(!!up && moved);
        if (active) o.onBusy(false);
        if (converted) return;
        if (up && !active && !gesture.held(down, up)) o.onOpen(day, task);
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
    });
  }
  return { register, bind };
}

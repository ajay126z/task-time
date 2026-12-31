import { cancelTaskDrags } from "../src/ui/calendar/drag-lifecycle";
import { bindAllDaySource, bindAllDayTarget } from "../src/ui/calendar/all-day-drag";
import { describe, expect, it, vi } from "vitest";
vi.mock("obsidian", () => ({ Modal: class {}, setIcon: vi.fn(), getIcon: (id: string) => id === "star" ? new Node(new Doc()) : null, moment: () => ({ format: () => "Dec" }) }));
vi.mock("../src/ui/task-links", () => ({ renderTaskTitle: vi.fn() }));
import { drawTimeline } from "../src/ui/calendar/timeline";
import { blockInitials } from "../src/ui/calendar/block-appearance";
import { drawWeek } from "../src/ui/calendar/week";
import type { Activity } from "../src/core/types";

class Events {
  listeners = new Map<string, Set<(event: any) => void>>();
  addEventListener(type: string, listener: (event: any) => void) {
    if (!this.listeners.has(type)) this.listeners.set(type, new Set());
    this.listeners.get(type)!.add(listener);
  }
  removeEventListener(type: string, listener: (event: any) => void) { this.listeners.get(type)?.delete(listener); }
  fire(type: string, event: any) { for (const listener of [...(this.listeners.get(type) ?? [])]) listener(event); }
}
class Doc extends Events { defaultView = new Events(); }
class Node extends Events {
  children: Node[] = [];
  parentElement: Node | null = null;
  style: Record<string, any> = { setProperty: (key: string, value: string) => { this.style[key] = value; } };
  dataset: Record<string, string> = {};
  textContent = "";
  onclick?: (event: any) => void;
  attrs: Record<string, string> = {};
  getAttribute(key: string) { return this.attrs[key]; }
  setAttribute(key: string, value: string) { this.attrs[key] = value; }
  className = "";
  rect = { left: 0, right: 1440, top: 0, bottom: 44, width: 1440, height: 44 };
  scrollLeft = 0;
  classList = {
    add: (name: string) => this.addClass(name),
    remove: (name: string) => this.removeClass(name),
    contains: (name: string) => this.className.split(" ").includes(name),
    toggle: (name: string, on: boolean) => on ? this.addClass(name) : this.removeClass(name),
  };
  constructor(public ownerDocument: Doc, options: { cls?: string; text?: string; attr?: Record<string, string> } = {}) {
    super(); this.attrs = options.attr ?? {}; this.className = options.cls ?? ""; this.textContent = options.text ?? "";
  }
  addClass(...names: string[]) { this.className = [...new Set([...this.className.split(" "), ...names])].join(" "); }
  removeClass(...names: string[]) { this.className = this.className.split(" ").filter((name) => !names.includes(name)).join(" "); }
  prepend(child: Node) { this.children.unshift(child); child.parentElement = this; }
  appendChild(child: Node) {
    if (child.parentElement) child.parentElement.children = child.parentElement.children.filter((node) => node !== child);
    child.parentElement = this; this.children.push(child); return child;
  }
  createEl(_tag: string, options = {}) { return this.appendChild(new Node(this.ownerDocument, options)); }
  createDiv(options = {}) { return this.createEl("div", options); }
  createSpan(options = {}) { return this.createEl("span", options); }
  remove() {
    if (this.parentElement) this.parentElement.children = this.parentElement.children.filter(child => child !== this);
    this.parentElement = null;
  }
  closest(selector: string) { return this.classList.contains(selector.slice(1)) ? this : null; }
  setText(text: string) { this.textContent = text; }
  all(): Node[] { return this.children.flatMap((child) => [child, ...child.all()]); }
  get clientHeight() { return 0; }
  querySelectorAll(selector: string) { return this.all().filter(node => node.classList.contains(selector.slice(1))); }
  querySelector(selector: string) { return this.all().find((node) => node.classList.contains(selector.slice(1))) ?? null; }
  getBoundingClientRect() { return this.rect; }
  setPointerCapture() {}
  releasePointerCapture() {}
}
const source: Activity = { id: "block", name: "Work", start: 540, duration: 60 };
function fixture(target: Activity[] = [], cut = false, zoom = 1, selection?: { date: string; start: number; duration: number }, hideOutsideHours = false) {
  const doc = new Doc(); const root = new Node(doc);
  const onMove = vi.fn(), onOpen = vi.fn(), onBusy = vi.fn(), onToAllDay = vi.fn(async () => true);
  drawWeek(root as unknown as HTMLElement, {
    layout: "horizontal", zoom, selection, hours: { startHour: 9, endHour: 17, hideOutsideHours }, days: ["2026-12-05", "2026-12-06"], plans: { "2026-12-05": [source], "2026-12-06": target },
    clockFormat: "24h", todayKey: "2026-12-06", nowMin: null,
    onToAllDay, onMove, onOpen, onBusy, onNew() {}, onOpenDay() {},
  });
  const tracks = root.all().filter((node) => node.classList.contains("tasktime-tl-track"));
  const scrolls = root.all().filter((node) => node.classList.contains("tasktime-tl-scroll"));
  tracks.forEach((track, i) => { track.rect = { left: -200, right: 1240, top: i * 100, bottom: i * 100 + 44, width: 1440, height: 44 }; });
  scrolls.forEach((scroll, i) => { scroll.rect = { left: 100, right: 1100, top: i * 100, bottom: i * 100 + 44, width: 1000, height: 44 }; });
  const bar = tracks[0].querySelector(".tasktime-bar")!;
  const event = (x: number, y: number, target = bar, pointerId = 1) => ({ clientX: x, clientY: y, target, pointerId, button: 0, pointerType: "mouse", preventDefault() {}, stopPropagation() {} });
  const down = (target = bar, x = 370) => bar.fire("pointerdown", event(x, 20, target));
  const move = (x = 370, y = 120, pointerId = 1) => doc.fire("pointermove", event(x, y, bar, pointerId));
  const up = (x = 370, y = 120, pointerId = 1) => doc.fire("pointerup", event(x, y, bar, pointerId));
  return { root, doc, bar, tracks, onToAllDay, onMove, onOpen, onBusy, event, down, move, up };
}
describe.each(["Day vertical", "Day horizontal", "Week vertical", "Week horizontal"])("%s touch gestures", layout => {
  const horizontal = layout.endsWith("horizontal");
  const weekly = layout.startsWith("Week");
  function setup(quickAdd = false) {
    const doc = new Doc(), root = new Node(doc);
    const options = {
      quickAdd, onCopy: vi.fn(), onMenu: vi.fn(), onOpen: vi.fn(), onMove: vi.fn(), onBusy: vi.fn(), onNew: vi.fn(),
      clockFormat: "24h" as const, nowMin: null,
    };
    if (horizontal && !weekly) {
      drawTimeline(root as unknown as HTMLElement, { ...options, plan: [source], pixelsPerMinute: 1 });
    } else {
      drawWeek(root as unknown as HTMLElement, {
        ...options, layout: horizontal ? "horizontal" : "vertical",
        days: weekly ? ["2026-12-05", "2026-12-06"] : ["2026-12-05"],
        showDayHeaders: weekly, plans: { "2026-12-05": [source] },
        todayKey: "2026-12-05", onOpenDay() {},
      });
    }
    const block = root.querySelector(horizontal ? ".tasktime-bar" : ".tasktime-week-block")!;
    if (!horizontal) Object.assign(block.rect, { top: 396, bottom: 440 });
    const event = (timeStamp: number, pos = 0.5) => ({
      timeStamp, pointerId: 1, pointerType: "touch", button: 0,
      clientX: horizontal ? 540 + pos * 60 : 20, clientY: horizontal ? 20 : 396 + pos * 44,
      target: block, preventDefault: vi.fn(), stopPropagation: vi.fn(),
    });
    return { ...options, root, block, doc, event };
  }

  it("limits Quick add to the starting surface and cancels outside releases on touch", () => {
    vi.useFakeTimers();
    vi.stubGlobal("window", globalThis);
    try {
      const f = setup(true);
      const host = f.root.querySelector(horizontal ? ".tasktime-tl-track" : ".tasktime-week-col")!;
      let hit = f.root;
      Object.assign(f.doc, { body: f.root, elementFromPoint: () => hit });
      Object.assign(host, { contains: (node: Node) => node === host });
      const at = (minutes: number) => ({ ...f.event(0), target: host,
        clientX: horizontal ? minutes : 10, clientY: horizontal ? 10 : minutes * 44 / 60 });
      for (hit of [f.root, host]) {
        host.fire("pointerdown", at(420));
        vi.advanceTimersByTime(400);
        f.doc.fire("pointermove", at(600));
        expect(f.root.querySelector(".tasktime-touch-preview")?.textContent).toContain("Quick add");
        f.doc.fire("pointerup", at(600));
        expect(f.onNew).toHaveBeenCalledTimes(hit === host ? 1 : 0);
        expect(f.root.querySelector(".tasktime-touch-preview")).toBeNull();
      }
      expect(f.onNew.mock.calls[0].slice(-2)).toEqual([420, 120]);
    } finally { vi.unstubAllGlobals(); vi.useRealTimers(); }
  });

  it("previews an independent copy on Option-drag and never moves the original", () => {
    const f = setup();
    const event = (minutes: number) => ({
      ...f.event(0), pointerType: "mouse", altKey: true,
      clientX: horizontal ? minutes : 20, clientY: horizontal ? 20 : minutes * 44 / 60,
    });
    if (!horizontal) f.root.querySelector(".tasktime-week-cols")!.rect.bottom = 1056;
    f.block.fire("pointerdown", event(570));
    f.doc.fire("pointermove", event(690));
    expect(f.root.querySelector(".tasktime-selection")).toBeTruthy();
    f.doc.fire("pointerup", event(690));
    expect(f.onMove).not.toHaveBeenCalled();
    if (horizontal && !weekly) expect(f.onCopy).toHaveBeenCalledWith("block", 660, undefined);
    else expect(f.onCopy).toHaveBeenCalledWith("2026-12-05", "block", "2026-12-05", 660);
    f.block.fire("pointerdown", event(570));
    f.doc.fire("pointermove", event(580));
    f.doc.fire("pointerup", event(580));
    expect(f.onCopy).toHaveBeenCalledTimes(1);
    expect(f.root.querySelector(".tasktime-selection")).toBeNull();
  });

  it.each([false, true])("selects two hours and suppresses the trailing click (reverse %s)", reverse => {
    const f = setup();
    const target = f.root.querySelectorAll(horizontal ? ".tasktime-tl-track" : ".tasktime-week-col").at(-1)!;
    const point = (minute: number) => ({ ...f.event(0), pointerType: "mouse", target,
      clientX: horizontal ? minute : 20, clientY: horizontal ? 20 : minute * 44 / 60 });
    target.fire("pointerdown", point(reverse ? 780 : 660));
    const end = point(reverse ? 660 : 780);
    f.doc.fire("pointermove", end);
    expect(target.querySelector(".tasktime-selection")?.textContent).toContain("11:00–13:00");
    f.doc.fire("pointerup", end);
    target.fire("click", end);
    target.onclick?.(end);
    expect(target.querySelector(".tasktime-selection")).toBeNull();
    if (!weekly && horizontal) expect(f.onNew).toHaveBeenCalledExactlyOnceWith(660, 120);
    else expect(f.onNew).toHaveBeenCalledExactlyOnceWith(weekly ? "2026-12-06" : "2026-12-05", 660, 120);
    expect(f.onBusy.mock.calls).toEqual([[true], [false]]);
    expect(f.onMove).not.toHaveBeenCalled();
  });

  it.each([0.05, 0.5, 0.95])("chooses the mobile gesture from the initial contact at %s", pos => {
    vi.useFakeTimers();
    vi.stubGlobal("window", globalThis);
    try {
      const f = setup();
      f.root.addClass("is-mobile");
      Object.assign(f.doc, { body: f.root, elementFromPoint: () => null });
      if (horizontal) Object.assign(f.block.rect, { left: 540, right: 600, width: 60 });
      else f.root.querySelector(".tasktime-week-cols")!.rect.bottom = 1056;
      f.block.fire("pointerdown", f.event(0, pos));
      vi.advanceTimersByTime(400);
      const action = pos < 0.5 ? "Resize start" : pos > 0.5 ? "Resize end" : "Move";
      expect(f.root.querySelector(".tasktime-touch-detail")?.textContent).toContain(action);
      f.doc.fire("pointermove", f.event(500, pos + 0.5));
      f.doc.fire("pointerup", f.event(600, pos + 0.5));
      expect(f.onMove).toHaveBeenCalledOnce();
      expect(f.onMove.mock.calls[0].slice(-2)).toEqual(pos < 0.5 ? [570, 30] : pos > 0.5 ? [540, 90] : [570, 60]);
    } finally { vi.unstubAllGlobals(); vi.useRealTimers(); }
  });

  it.each(["move", "resize start", "resize end"])("allows a hold before %s", action => {
    const f = setup();
    const pos = action === "move" ? 0.5 : action === "resize start" ? 0 : 1;
    const down = f.event(0, pos);
    if (horizontal && action !== "move") down.target = f.block.querySelector(pos ? ".r" : ".l")!;
    f.block.fire("pointerdown", down);
    f.block.fire("contextmenu", f.event(550));
    f.doc.fire("pointermove", f.event(800, pos + 0.5));
    f.doc.fire("pointerup", f.event(950, pos + 0.5));
    f.block.fire("contextmenu", { ...f.event(1000), pointerType: undefined });
    expect(f.onMove).toHaveBeenCalledOnce();
    expect(f.onMove.mock.calls[0].slice(-2)).toEqual(action === "move" ? [570, 60] : pos ? [540, 90] : [570, 30]);
    expect(f.onMenu).not.toHaveBeenCalled();
    expect(f.onOpen).not.toHaveBeenCalled();
    expect(f.onBusy.mock.calls).toEqual([[true], [false]]);
  });

  it.each(["tap", "hold", "cancel", "native menu"])("handles a stationary %s", action => {
    const f = setup();
    f.block.fire("pointerdown", f.event(0));
    if (action === "native menu") f.block.fire("contextmenu", f.event(80));
    f.doc.fire(action === "cancel" ? "pointercancel" : "pointerup", f.event(action === "hold" ? 800 : 100));
    expect(f.onOpen).toHaveBeenCalledTimes(action === "tap" ? 1 : 0);
    expect(f.onMenu).not.toHaveBeenCalled();
    expect(f.onMove).not.toHaveBeenCalled();
    expect(f.onBusy.mock.calls).toEqual([[true], [false]]);
  });

  it("keeps desktop right-click and keyboard actions", () => {
    const f = setup();
    const mouse = { ...f.event(0), pointerType: "mouse", button: 2 };
    f.block.fire("pointerdown", mouse);
    f.block.fire("contextmenu", mouse);
    f.block.fire("keydown", { ...mouse, key: "F10", shiftKey: true });
    expect(f.onMenu).toHaveBeenCalledTimes(2);
    expect(f.onBusy).not.toHaveBeenCalled();
  });
});

describe("horizontal week pointer dragging", () => {
  it("keeps the preview attached while moving within the same day", () => {
    const f = fixture(); f.down(); f.move();
    const append = vi.spyOn(f.tracks[1], "appendChild");
    f.move(380, 120); f.move(390, 120);
    expect(append).not.toHaveBeenCalled();
    f.up(390, 120);
    expect(f.onMove).toHaveBeenCalledOnce();
  });
  it("moves straight to another day without changing the time", () => {
    const f = fixture(); f.down(); f.move();
    expect(f.bar.parentElement).toBe(f.tracks[1]);
    expect(f.tracks[1].classList.contains("is-drop-target")).toBe(true);
    f.up();
    expect(f.onMove).toHaveBeenCalledWith("2026-12-05", "block", "2026-12-06", 540, 60);
    expect(f.onOpen).not.toHaveBeenCalled();
    expect(f.bar.parentElement).toBe(f.tracks[0]); // note confirmation owns the actual move
    expect(f.onBusy.mock.calls).toEqual([[true], [false]]);
  });
  it("uses the scrolled target coordinates and retains the grab offset", () => {
    const f = fixture(); f.down(); f.move(430); f.up(430);
    expect(f.onMove).toHaveBeenCalledWith("2026-12-05", "block", "2026-12-06", 600, 60);
  });
  it("still moves horizontally within the original day", () => {
    const f = fixture(); f.down(); f.move(430, 20); f.up(430, 20);
    expect(f.onMove).toHaveBeenCalledWith("2026-12-05", "block", "2026-12-05", 600, 60);
  });
  it("resizing stays on the original day even when the pointer crosses rows", () => {
    const f = fixture(); f.down(f.bar.querySelector(".r")!, 400); f.move(430); f.up(430);
    expect(f.onMove).toHaveBeenCalledWith("2026-12-05", "block", "2026-12-05", 540, 90);
  });
  it.each(["pointercancel", "Escape", "blur", "outside"])("cancels safely on %s and removes gesture listeners", (reason) => {
    const f = fixture(); f.down(); f.move();
    if (reason === "Escape") f.doc.fire("keydown", { key: "Escape", preventDefault() {} });
    else if (reason === "blur") f.doc.defaultView.fire("blur", {});
    else if (reason === "outside") f.up(370, 300);
    else f.doc.fire("pointercancel", f.event(370, 120));
    expect(f.onMove).not.toHaveBeenCalled();
    expect(f.bar.parentElement).toBe(f.tracks[0]);
    expect(f.bar.style.left).toBe("540px");
    expect([...f.doc.listeners.values()].every((listeners) => listeners.size === 0)).toBe(true);
    expect(f.tracks[1].classList.contains("is-drop-target")).toBe(false);
  });
  it("rejects a full target day", () => {
    const target = { ...source, id: "other", start: 0, duration: 1440 };
    const f = fixture([target]); f.down(); f.move(); f.up();
    expect(f.onMove).not.toHaveBeenCalled();
    expect(f.bar.parentElement).toBe(f.tracks[0]);
  });
  it("ignores another pointer during the gesture", () => {
    const f = fixture(); f.down(); f.move(430, 120, 2); f.up(430, 120, 2);
    expect(f.onMove).not.toHaveBeenCalled();
    f.move(); f.up(); expect(f.onMove).toHaveBeenCalledTimes(1);
  });
  it("opens on click without moving", () => {
    const f = fixture(); f.down(); f.up(370, 20);
    expect(f.onOpen).toHaveBeenCalledWith("2026-12-05", source);
    expect(f.onMove).not.toHaveBeenCalled();
  });
});


describe("zoomed schedule geometry and selected slots", () => {
  it("uses scaled coordinates for cross-day dragging", () => {
    const f = fixture([], false, 2);
    expect(f.bar.style.left).toBe("1080px"); expect(f.bar.style.width).toBe("120px");
    f.down(f.bar, 940); f.move(1000); f.up(1000);
    expect(f.onMove).toHaveBeenCalledWith("2026-12-05", "block", "2026-12-06", 570, 60);
  });
  it("shows a persistent draft block only on the selected horizontal day", () => {
    const f = fixture([], false, 2, { date: "2026-12-06", start: 600, duration: 30 });
    expect(f.tracks[0].querySelector(".tasktime-selection")).toBeNull();
    const preview = f.tracks[1].querySelector(".tasktime-selection")!;
    expect(preview.style.left).toBe("1200px"); expect(preview.style.width).toBe("60px");
    expect(preview.textContent).toContain("New task");
    f.tracks[1].fire("pointerleave", {});
    expect(preview.parentElement).toBe(f.tracks[1]);
  });
  it("scales vertical blocks, selection and click-to-add coordinates together", () => {
    const root = new Node(new Doc()); const onNew = vi.fn();
    drawWeek(root as unknown as HTMLElement, {
      layout: "vertical", zoom: 2, selection: { date: "2026-12-05", start: 600, duration: 30 },
      days: ["2026-12-05"], plans: { "2026-12-05": [source] }, clockFormat: "24h",
      todayKey: "2026-12-06", nowMin: null, onNew, onOpen() {}, onMove() {}, onOpenDay() {}, onBusy() {},
    });
    const block = root.querySelector(".tasktime-week-block")!;
    expect(block.style.top).toBe("792px"); expect(block.style.height).toBe("88px");
    const preview = root.querySelector(".tasktime-selection")!;
    expect(preview.style.top).toBe("880px"); expect(preview.style.height).toBe("44px");
    const col = root.querySelector(".tasktime-week-col")!;
    col.onclick!({ clientY: 880, target: { closest: () => null } });
    expect(onNew).toHaveBeenCalledWith("2026-12-05", 600, 30);
  });
});

it("scales hour shading across horizontal and vertical day/week timelines", () => {
  for (const layout of ["horizontal", "vertical"] as const) for (const days of [["2026-12-05"], ["2026-12-05", "2026-12-06"]]) {
    const root = new Node(new Doc());
    drawWeek(root as unknown as HTMLElement, {
      layout, zoom: 2, hours: { startHour: 8, endHour: 18 }, days, plans: {}, clockFormat: "24h",
      todayKey: "2026-12-06", nowMin: null, onNew() {}, onOpen() {}, onMove() {}, onOpenDay() {}, onBusy() {},
    });
    const shades = root.all().filter((node) => node.classList.contains("tasktime-hours-shade"));
    expect(shades).toHaveLength(days.length * 2);
    if (layout === "horizontal") {
      expect(shades[0].style.width).toBe("960px");
      expect(shades[1].style.left).toBe("2160px");
    } else {
      expect(root.all().filter(n => n.classList.contains("tasktime-week-date"))).toHaveLength(days.length === 1 ? 0 : days.length);
      expect(shades[0].style.height).toBe("704px");
      expect(shades[1].style.top).toBe("1584px");
    }
  }
});

it("shows child items inside vertical blocks and keeps checklist clicks out of drag handling", async () => {
  const root = new Node(new Doc()); const onChildDone = vi.fn(async () => true);
  const task = { ...source, children: [{ line: 1, text: "Child", depth: 0, marker: "-", checked: false }, { line: 2, text: "Bullet", depth: 0, marker: "-" }] };
  drawWeek(root as unknown as HTMLElement, {
    layout: "vertical", days: ["2026-12-05"], plans: { "2026-12-05": [task] }, clockFormat: "24h",
    todayKey: "2026-12-06", nowMin: null, onChildDone, onNew() {}, onOpen() {}, onMove() {}, onOpenDay() {}, onBusy() {},
  });
  const list = root.querySelector(".tasktime-week-block")!.querySelector(".tasktime-children")!;
  expect(list.querySelectorAll(".tasktime-child")).toHaveLength(2);
  const event = { stopPropagation: vi.fn() }; list.fire("pointerdown", event);
  expect(event.stopPropagation).toHaveBeenCalledOnce();
  const checkbox = list.querySelectorAll(".tasktime-child")[0].children[0] as unknown as { checked: boolean; onchange(): Promise<void> };
  checkbox.checked = true; await checkbox.onchange();
  expect(onChildDone).toHaveBeenCalledWith("2026-12-05", "block", 1, true);
});

it("converts a horizontal timed drag to all-day and restores its preview before saving", () => {
  const f = fixture(); const zone = new Node(f.doc);
  bindAllDayTarget(zone as unknown as Element, () => ({ date: "2026-12-06" }), vi.fn(async () => true));
  Object.assign(f.doc, { elementFromPoint: () => zone });
  f.down(); f.move(); f.up();
  expect(f.onToAllDay).toHaveBeenCalledWith("2026-12-05", "block", "2026-12-06");
  expect(f.onMove).not.toHaveBeenCalled();
  expect(f.bar.parentElement).toBe(f.tracks[0]); expect(f.bar.style.left).toBe("540px");
});
it("does not convert edge resizing or a canceled drag to all-day", () => {
  for (const resize of [true, false]) {
    const f = fixture(); const zone = new Node(f.doc);
    bindAllDayTarget(zone as unknown as Element, () => ({ date: "2026-12-06" }), vi.fn(async () => true));
    Object.assign(f.doc, { elementFromPoint: () => zone });
    if (resize) { f.down(f.bar.querySelector(".r")!, 400); f.move(430); f.up(430); }
    else { f.down(); f.move(); f.doc.fire("keydown", { key: "Escape", preventDefault() {} }); }
    expect(f.onToAllDay).not.toHaveBeenCalled();
    expect(zone.classList.contains("tasktime-all-day-drop-target")).toBe(false);
  }
});
it("converts a vertical timed block to all-day without moving its time", () => {
  const doc = new Doc(), root = new Node(doc), zone = new Node(doc);
  const onToAllDay = vi.fn(async () => true), onMove = vi.fn();
  bindAllDayTarget(zone as unknown as Element, () => ({ date: "2026-12-06" }), vi.fn(async () => true));
  Object.assign(doc, { elementFromPoint: () => zone });
  drawWeek(root as unknown as HTMLElement, {
    layout: "vertical", days: ["2026-12-05"], plans: { "2026-12-05": [source] }, clockFormat: "24h",
    todayKey: "2026-12-06", nowMin: null, onToAllDay, onMove, onNew() {}, onOpen() {}, onOpenDay() {}, onBusy() {},
  });
  const block = root.querySelector(".tasktime-week-block")!;
  const event = (y: number) => ({ pointerId: 1, pointerType: "mouse", button: 0, clientX: 50, clientY: y, preventDefault() {}, stopPropagation() {} });
  block.fire("pointerdown", event(20)); doc.fire("pointermove", event(120)); doc.fire("pointerup", event(120));
  expect(onToAllDay).toHaveBeenCalledWith("2026-12-05", "block", "2026-12-06");
  expect(onMove).not.toHaveBeenCalled(); expect(block.style.top).toBe("396px");
});

it("positions horizontal blocks relative to the configured start hour", () => {
  const f = fixture([], false, 2, undefined, true);
  expect(f.bar.style.left).toBe("0px");
  expect(f.bar.style.width).toBe("120px");
  expect(f.tracks[0].parentElement!.style.width).toBe("960px");
  f.down(); f.move(); f.up();
  expect(f.onMove).toHaveBeenCalledWith("2026-12-05", "block", "2026-12-06", 540, 60);
});
it("uses the start-hour offset for vertical click-to-schedule", () => {
  const doc = new Doc(), root = new Node(doc), onNew = vi.fn();
  drawWeek(root as unknown as HTMLElement, {
    layout: "vertical", zoom: 2, days: ["2026-12-05"], plans: {},
    hours: { startHour: 9, endHour: 17, hideOutsideHours: true },
    clockFormat: "24h", todayKey: "", nowMin: null,
    onNew, onMove() {}, onOpen() {}, onBusy() {}, onOpenDay() {},
  });
  const col = root.querySelector(".tasktime-week-col")!;
  expect(col.style.height).toBe("704px");
  col.onclick!({ clientY: 88, target: { closest: () => null } });
  expect(onNew).toHaveBeenCalledWith("2026-12-05", 600, 30);
});

it.each(["name", "time"])("moves from the vertical %s near the top while keeping the resize seam", part => {
  const doc = new Doc(), root = new Node(doc), onMove = vi.fn();
  drawWeek(root as unknown as HTMLElement, {
    layout: "vertical", days: ["2026-12-05", "2026-12-06"], plans: { "2026-12-05": [source] }, clockFormat: "24h",
    todayKey: "2026-12-06", nowMin: null, onMove, onNew() {}, onOpen() {}, onOpenDay() {}, onBusy() {},
  });
  const block = root.querySelector(".tasktime-week-block")!;
  const target = block.querySelector(".tasktime-week-block-" + part)!;
  Object.assign(target, { closest: (selector: string) => selector.includes(target.className) ? target : null });
  block.rect = { left: 0, right: 720, width: 720, top: 396, bottom: 440, height: 44 };
  const event = (x: number, y = 402) => ({ target, pointerId: 1, pointerType: "mouse", button: 0, clientX: x, clientY: y, preventDefault() {}, stopPropagation() {} });
  block.fire("pointermove", event(10, 397));
  expect(block.classList.contains("tasktime-cursor-resize")).toBe(true);
  block.fire("pointermove", event(10));
  expect(block.classList.contains("tasktime-cursor-move")).toBe(true);
  block.fire("pointerdown", event(10));
  doc.fire("pointermove", event(1000));
  doc.fire("pointerup", event(1000));
  expect(onMove).toHaveBeenCalledWith("2026-12-05", "block", "2026-12-06", 540, 60);
});

it.each(["horizontal", "blocks"] as const)("keeps checklists outside the %s drag surface", layout => {
  const root = new Node(new Doc());
  const task = { ...source, children: [{ line: 1, text: "Review", checked: false, depth: 0, marker: "-" }] };
  drawWeek(root as unknown as HTMLElement, {
    layout: layout === "blocks" ? "vertical" : layout, blockSize: layout === "blocks" ? 60 : undefined,
    days: ["2026-12-05"], plans: { "2026-12-05": [task] }, clockFormat: "24h",
    todayKey: "2026-12-06", nowMin: null, onNew() {}, onOpen() {}, onMove() {}, onOpenDay() {}, onBusy() {},
  });
  const card = root.querySelector(layout === "blocks" ? ".tasktime-block-task" : ".tasktime-bar")!;
  expect(card).toBeTruthy();
  expect(card.querySelector(".tasktime-children")).toBeNull();
});

it("moves a checklist block across days from its dedicated grip even at the resize edge", () => {
  const doc = new Doc(), root = new Node(doc), onMove = vi.fn();
  const task = { ...source, children: Array.from({ length: 12 }, (_, i) => ({ line: i + 1, text: `Child ${i}`, depth: 0, marker: "-", checked: false })) };
  drawWeek(root as unknown as HTMLElement, {
    layout: "vertical", days: ["2026-12-05", "2026-12-06"], plans: { "2026-12-05": [task] }, clockFormat: "24h",
    todayKey: "2026-12-06", nowMin: null, onMove, onNew() {}, onOpen() {}, onOpenDay() {}, onBusy() {},
  });
  const block = root.querySelector(".tasktime-week-block")!, grip = block.querySelector(".tasktime-block-grip")!;
  expect(grip).toBeTruthy(); expect(block.querySelectorAll(".tasktime-child")).toHaveLength(12);
  Object.assign(grip, { closest: () => grip });
  block.rect = { left: 0, right: 720, width: 720, top: 396, bottom: 440, height: 44 };
  const event = (x: number) => ({ target: grip, pointerId: 1, pointerType: "mouse", button: 0, clientX: x, clientY: 397, preventDefault() {}, stopPropagation() {} });
  block.fire("pointerdown", event(10)); doc.fire("pointermove", event(1000)); doc.fire("pointerup", event(1000));
  expect(onMove).toHaveBeenCalledWith("2026-12-05", "block", "2026-12-06", 540, 60);
});

it("renders one shared horizontal time axis with labels removed from all day tracks", () => {
  const f = fixture();
  expect(f.root.all().filter(node => node.classList.contains("tasktime-week-shared-axis"))).toHaveLength(1);
  expect(f.root.querySelector(".tasktime-week-shared-axis")!.children).toHaveLength(24);
  for (const track of f.tracks) expect(track.all().filter(node => node.classList.contains("tasktime-tl-tick")).every(tick => tick.children.length === 0)).toBe(true);
});

it("defaults to 30-minute horizontal time divisions independently of label density", () => {
  const f = fixture([], false, 2, undefined, true);
  const lines = f.tracks[0].all().filter(node => node.classList.contains("tasktime-tl-grid-line"));
  expect(lines).toHaveLength(16);
  expect(lines[1].style.left).toBe("60px");
  expect(lines.filter(node => node.classList.contains("is-major"))).toHaveLength(8);
});
it("defaults to 30-minute vertical time divisions through the cropped end hour", () => {
  const root = new Node(new Doc());
  drawWeek(root as unknown as HTMLElement, { layout: "vertical", days: ["2026-12-05"], plans: {}, clockFormat: "24h", zoom: 2,
    hours: { startHour: 9, endHour: 17, hideOutsideHours: true }, todayKey: "2026-12-06", nowMin: null,
    onMove() {}, onNew() {}, onOpen() {}, onOpenDay() {}, onBusy() {} });
  const lines = root.all().filter(node => node.classList.contains("tasktime-week-line"));
  expect(lines).toHaveLength(17);
  expect(parseFloat(lines[1].style.top)).toBeCloseTo(88 / 2);
  expect(lines.filter(node => node.classList.contains("is-major"))).toHaveLength(9);
});
it.each([10, 15, 30, 60] as const)("uses the selected %s-minute interval in both calendar orientations", gridInterval => {
  for (const layout of ["horizontal", "vertical"] as const) {
    const root = new Node(new Doc());
    drawWeek(root as unknown as HTMLElement, { layout, gridInterval, days: ["2026-12-05"], plans: {}, clockFormat: "24h", zoom: 2,
      hours: { startHour: 9, endHour: 17, hideOutsideHours: true }, todayKey: "2026-12-06", nowMin: null,
      onMove() {}, onNew() {}, onOpen() {}, onOpenDay() {}, onBusy() {} });
    const lines = root.all().filter(node => node.classList.contains(layout === "horizontal" ? "tasktime-tl-grid-line" : "tasktime-week-line"));
    expect(lines).toHaveLength(480 / gridInterval + (layout === "vertical" ? 1 : 0));
    expect(parseFloat(layout === "horizontal" ? lines[1].style.left : lines[1].style.top)).toBeCloseTo(layout === "horizontal" ? gridInterval * 2 : gridInterval / 60 * 88);
  }
});

it("fits cropped vertical geometry to the viewport and zooms from that scale", () => {
  const height = vi.spyOn(Node.prototype, "clientHeight", "get").mockReturnValue(640);
  try {
    for (const zoom of [.5, .75, 1, 2]) {
      const root = new Node(new Doc());
      drawWeek(root as unknown as HTMLElement, {
        days: ["2026-12-05"], plans: { "2026-12-05": [source] }, hours: { startHour: 8, endHour: 16, hideOutsideHours: true }, zoom,
        clockFormat: "24h", todayKey: "2026-12-06", nowMin: null,
        onOpen() {}, onNew() {}, onMove() {}, onOpenDay() {}, onBusy() {},
      });
      expect(root.querySelector(".tasktime-week-cols")!.style.height).toBe(`${640 * Math.max(1, zoom)}px`);
      const block = root.querySelector(".tasktime-week-block")!;
      expect(block.style.top).toBe(`${80 * Math.max(1, zoom)}px`);
      expect(block.style.height).toBe(`${80 * Math.max(1, zoom)}px`);
    }
  } finally { height.mockRestore(); }
});

it("cancels a live cross-day timed drag when its owning view closes", () => {
  const f = fixture(); f.down(); f.move();
  cancelTaskDrags({ contains: (node: unknown) => f.root.all().includes(node as Node) } as unknown as HTMLElement);
  expect(f.onMove).not.toHaveBeenCalled();
  expect(f.bar.parentElement).toBe(f.tracks[0]);
  for (const event of ["pointermove", "pointerup", "pointercancel", "keydown"]) expect(f.doc.listeners.get(event)?.size ?? 0).toBe(0);
  f.up(); expect(f.onMove).not.toHaveBeenCalled();
});

it.each(["vertical", "horizontal"] as const)("shades only weekend dates in %s Week calendars", layout => {
  for (const shadeWeekends of [true, false]) for (const weekendDays of [undefined, [5, 6]]) {
    const root = new Node(new Doc());
    drawWeek(root as unknown as HTMLElement, {
      layout, shadeWeekends, weekendDays, days: ["2026-12-04", "2026-12-05", "2026-12-06", "2026-12-07"], plans: {},
      clockFormat: "24h", todayKey: "2026-12-06", nowMin: 600,
      renderAllDay() {}, onNew() {}, onOpen() {}, onMove() {}, onOpenDay() {}, onBusy() {},
    });
    const surfaces = layout === "vertical" ? ["week-day", "week-col", "week-all-day-cell"] : ["week-row"];
    for (const surface of surfaces) {
      expect(root.querySelectorAll(".tasktime-" + surface).map(node => node.classList.contains("tasktime-weekend")))
        .toEqual(weekendDays ? [shadeWeekends, shadeWeekends, false, false] : [false, shadeWeekends, shadeWeekends, false]);
    }
  }
});

it.each([
  ["24h", 8, 17, "08:30", "17:05", 30, 5],
  ["12h", 8, 17, "8:32 AM", "5:15 PM", 32, 15],
  ["24h", 9, 17, "09", "17", 0, 0],
  ["12h", 9, 17, "9 AM", "5 PM", 0, 0],
  ["12h", 23, 24, "11 PM", "12 AM", 0, 0],
  ["24h", 23, 24, "23", "24", 0, 0],
] as const)("shows both cropped %s boundaries from %i to %i on Day and Week axes", (clockFormat, startHour, endHour, first, last, startMinute, endMinute) => {
  const options = { clockFormat, hours: { startHour, startMinute, endHour, endMinute, hideOutsideHours: true }, nowMin: null,
    onNew() {}, onOpen() {}, onMove() {}, onBusy() {} };
  const day = new Node(new Doc());
  drawTimeline(day as unknown as HTMLElement, { ...options, plan: [] });
  const labels = day.querySelectorAll(".tasktime-tl-tick").map(tick => tick.children[0].textContent);
  expect([labels[0], labels.at(-1)]).toEqual([first, last]);
  for (const layout of ["vertical", "horizontal"] as const) {
    const root = new Node(new Doc());
    drawWeek(root as unknown as HTMLElement, { ...options, layout, days: ["2026-12-05", "2026-12-06"], plans: {}, todayKey: "2026-12-05", onOpenDay() {} });
    const axis = root.querySelector(layout === "vertical" ? ".tasktime-week-hours" : ".tasktime-week-shared-axis")!;
    expect(axis.children[0].textContent).toBe(first);
    expect(axis.children.at(-1)?.textContent).toBe(last);
    expect(axis.querySelectorAll(".is-last")).toHaveLength(1);
  }
});

it.each(["horizontal", "vertical"] as const)("marks only event blocks in the %s timeline", layout => {
  const root = new Node(new Doc());
  drawWeek(root as unknown as HTMLElement, {
    layout, days: ["2026-12-05"], plans: { "2026-12-05": [source, { ...source, id: "e", start: 600, plainBullet: true }] },
    clockFormat: "24h", todayKey: "2026-12-05", nowMin: null,
    onMove() {}, onOpen() {}, onBusy() {}, onNew() {}, onOpenDay() {},
  });
  const blocks = root.querySelectorAll(layout === "horizontal" ? ".tasktime-bar" : ".tasktime-week-block");
  expect(blocks.map(block => block.classList.contains("is-event"))).toEqual([false, true]);
});

it.each(["horizontal", "vertical"] as const)("enables drag and resize controls on %s previews", layout => {
  const root = new Node(new Doc());
  const task = { ...source, repeat: { description: "Daily" } };
  drawWeek(root as unknown as HTMLElement, {
    layout, days: ["2026-12-05"], plans: { "2026-12-05": [task] }, clockFormat: "24h",
    todayKey: "2026-12-06", nowMin: null, onNew() {}, onOpen() {}, onMove() {}, onOpenDay() {}, onBusy() {},
  });
  const block = root.querySelector(".is-projected")!;
  expect(block.listeners.get("pointerdown")?.size).toBeGreaterThan(0);
  expect(block.querySelectorAll(".tasktime-bar-h")).toHaveLength(layout === "horizontal" ? 2 : 0);
  expect(block.querySelectorAll(".tasktime-block-grip")).toHaveLength(layout === "vertical" ? 1 : 0);
});

describe("Blocks calendar", () => {
  const day = "2026-12-05";
  function grid(weekly: boolean, entries: Activity[] = [], appearance = {}) {
    const doc = new Doc(), root = new Node(doc), onNew = vi.fn(), onOpen = vi.fn();
    const onAllDayDrop = vi.fn(async () => true), onMove = vi.fn(), onBusy = vi.fn(), onCopy = vi.fn();
    drawWeek(root as unknown as HTMLElement, {
      ...appearance, onAllDayDrop, onCopy, showDayHeaders: weekly, days: weekly ? [day, "2026-12-06"] : [day], plans: { [day]: entries },
      blockSize: weekly ? 60 : 15, zoom: 1, hours: { startHour: 8, startMinute: 35, endHour: 11, hideOutsideHours: true },
      clockFormat: "24h", todayKey: day, nowMin: 525, onNew, onOpen, onMove, onOpenDay() {}, onBusy,
    });
    const col = root.querySelector(".tasktime-block-column")!;
    const drag = (x: number, y: number, endX: number, endY: number) => {
      const point = (clientX: number, clientY: number) => ({ clientX, clientY, pointerId: 1, button: 0, target: col, preventDefault() {} });
      col.fire("pointerdown", point(x, y));
      doc.fire("pointermove", point(endX, endY));
      doc.fire("pointerup", point(endX, endY));
    };
    return { root, col, onNew, onOpen, drag, doc, onAllDayDrop, onBusy, onMove, onCopy };
  }
  it.each([
    ["Design review #task/work", "DR"], ["#work [[Folder/Project Alpha|Beta team]]", "BT"],
    ["[[Folder/Notes]]", "N"], ["🍵 Écrire demain", "ÉD"], ["散歩 公園", "散公"],
  ])("derives readable initials for %s", (name, expected) => {
    expect(blockInitials(name)).toBe(expected);
  });

  it.each(["rectangle", "circle", "square"] as const)("keeps an initials fallback on %s partial activities", blockShape => {
    const task = { ...source, name: "Design review #work", start: 520, duration: 10 };
    const activityColors = [{ tag: "#work", icon: "missing", color: "#abcdef" }];
    for (const blockLabelMode of ["both", "text", "icon"]) {
      const { col } = grid(true, [task], { blockShape, activityColors, blockLabelMode });
      expect(col.querySelector(".tasktime-block-label")?.attrs["data-initials"]).toBe("DR");
      expect(col.querySelector(".tasktime-block-task")?.attrs["aria-label"]).toContain("Design review");
    }
  });

  it.each([false, true])("shows one category icon per run and retains accessible text (week %s)", weekly => {
    const activityColors = [{ tag: "#project", color: "#abcdef", icon: "star", pendingTags: ["#old"] }];
    for (const blockLabelMode of ["icon", "both", "text", "none"]) {
      const { col } = grid(weekly, [{ ...source, start: 515, duration: 120, name: "Review #old" }],
        { activityColors, blockLabelMode, showBlockTags: false, showActivityLegend: false });
      const labels = col.querySelectorAll(".tasktime-block-label");
      expect(labels).toHaveLength(blockLabelMode === "none" ? 0 : 1);
      expect(col.querySelectorAll(".tasktime-category-icon")).toHaveLength(["icon", "both"].includes(blockLabelMode) ? 1 : 0);
      expect(labels[0]?.textContent ?? "").toBe(["text", "both"].includes(blockLabelMode) ? "Review" : "");
      expect(col.children[0].children[0].attrs["aria-label"]).toContain("Review");
    }
  });

  it.each([false, true])("uses a status symbol for an unavailable icon (event %s)", plainBullet => {
    const { col } = grid(false, [{ ...source, name: "Review #work", plainBullet }],
      { activityColors: [{ tag: "#work", color: "#abcdef", icon: "missing" }], blockLabelMode: "icon", blockTaskStatus: "checkbox", showBlockEventDiamond: true });
    expect(col.querySelector(".tasktime-block-label")?.attrs["data-status"]).toBe(plainBullet ? "◆" : "☐");
  });

  it.each([false, true])("distinguishes completion and events independently of elapsed time (week %s)", weekly => {
    const tasks = [0, 1, 2].map(i => ({ ...source, id: String(i), start: 515 + i * 60,
      duration: 60, done: i === 1, plainBullet: i === 2 }));
    for (const [blockTaskStatus, open, done] of [
      ["completed", undefined, "✓"], ["checkbox", "☐", "☑"], ["dot", "○", "●"], ["none", undefined, undefined],
    ] as const) {
      const { col } = grid(weekly, tasks, { blockTaskStatus, showBlockEventDiamond: true, softenCompletedBlocks: false });
      expect(col.querySelectorAll(".tasktime-block-label").map(el => el.attrs["data-status"])).toEqual([open, done, "◆"]);
      expect(col.querySelector(".is-block-softened")).toBeNull();
      expect(col.querySelector(".is-block-done")?.attrs["aria-label"]).toContain("Completed task");
    }
    const { col } = grid(weekly, tasks);
    expect(col.querySelectorAll(".tasktime-block-label").map(el => el.attrs["data-status"])).toEqual([undefined, "✓", undefined]);
    expect(col.querySelectorAll(".is-block-softened")).toEqual(col.querySelectorAll(".is-block-done"));
  });

  it.each(["rectangle", "square", "circle"])("badges a completed icon only once on %s tiles", blockShape => {
    const { col } = grid(false, [{ ...source, name: "Review #work", start: 515, done: true }],
      { blockShape, blockLabelMode: "icon", activityColors: [{ tag: "#work", color: "#abcdef", icon: "star" }] });
    expect(col.querySelectorAll(".tasktime-block-badge").map(el => el.textContent)).toEqual(["✓"]);
    expect(col.querySelectorAll(".is-block-softened")).toHaveLength(4);
    expect(col.children[0].querySelector(".tasktime-category-icon")).toBeTruthy();
  });

  it.each([false, true])("balances shaped grids and places the minute marker on the circle rim (week %s)", weekly => {
    const { root, col } = grid(weekly, [], { blockShape: "circle", showBlockProgress: false });
    const tile = col.children[0];
    const x = parseFloat(tile.style["--tt-now-position"]) / 100;
    const y = parseFloat(tile.style["--tt-rim"]) / 100;
    expect(x).toBeCloseTo(10 / (weekly ? 60 : 15));
    expect(Math.hypot(x - 0.5, y - 0.5)).toBeCloseTo(0.5);
    const width = root.querySelector(".has-shaped-blocks")!.style["--tt-shaped-width"];
    expect(parseFloat(width)).toBeGreaterThan(0);
    expect(grid(weekly, [], { blockShape: "square" }).root.querySelector(".has-shaped-blocks")!.style["--tt-shaped-width"]).toBe(width);
    expect(grid(weekly).root.querySelector(".has-shaped-blocks")).toBeNull();
  });
  it.each([true, false])("discloses child filters in parent totals and clears the filter (weekly %s)", weekly => {
    const { root } = grid(weekly, [
      { ...source, name: "Write #task/work", start: 515, duration: 30 },
      { ...source, id: "call", name: "Call #task/work/calls", start: 550, duration: 15 },
      { ...source, id: "walk", name: "Walk #task/health", start: 580, duration: 10 },
    ], { activityColors: ["work", "work/calls", "health"].map(tag => ({ tag: "#task/" + tag, color: "#123456" })) });
    const chips = root.querySelector(".tasktime-activity-legend")!.children;
    const work = chips.find(chip => chip.attrs["aria-label"] === "Work · 45m")!;
    const calls = chips.find(chip => chip.attrs["aria-label"] === "Calls · 15m")!;
    expect(calls).toHaveProperty("hidden", true);
    work.onclick!({});
    expect(calls).toHaveProperty("hidden", false);
    expect(work.attrs["aria-expanded"]).toBe("true");
    calls.onclick!({});
    expect(calls.attrs["aria-pressed"]).toBe("true");
    work.onclick!({});
    work.onclick!({});
    expect(root.querySelector(".is-muted-activity")).toBeNull();
    expect(calls).toHaveProperty("hidden", true);
  });

  it("keeps category and duration accessible while toggling the compact legend", () => {
    const { root, col } = grid(false, [{ ...source, name: "Write #work", start: 515, duration: 30 }],
      { activityColors: [{ name: "Work", tag: "#work", color: "#123456" }] });
    const chip = root.querySelector(".tasktime-activity-legend")!.children[1];
    expect(chip.attrs["aria-label"]).toBe("Work · 30m");
    expect(chip.querySelector(".tasktime-legend-name")?.textContent).toBe("Work");
    chip.onclick!({});
    expect(chip.attrs["aria-pressed"]).toBe("true");
    expect(col.querySelector(".tasktime-block-free")!.classList.contains("is-muted-activity")).toBe(true);
    chip.onclick!({});
    expect(chip.attrs["aria-pressed"]).toBe("false");
    expect(col.querySelector(".is-muted-activity")).toBeNull();
  });
  it.each([false, true])("keeps current time, accessible names and editing with hidden labels and fills (week %s)", weekly => {
    const f = grid(weekly, [{ ...source, start: 515, duration: 30 }], { blockLabelMode: "none", showBlockProgress: false });
    const tile = f.col.children[0], button = tile.children[0];
    expect(tile.classList.contains("is-current")).toBe(true);
    expect(tile.style["--tt-progress"]).toBeUndefined();
    expect(parseFloat(tile.style["--tt-now-position"])).toBeCloseTo(100 * 10 / (weekly ? 60 : 15));
    expect(tile.querySelector(".tasktime-block-label")).toBeNull();
    expect(button.attrs["aria-label"]).toContain(source.name);
    button.onclick!({ detail: 0 });
    expect(f.onOpen).toHaveBeenCalledTimes(1);
  });

  it.each([false, true])("paints one span, cancels outside the date and leaves normal drafts alone (week %s)", weekly => {
    const save = vi.fn();
    const { doc, root, col, onNew } = grid(weekly, [], { paint: { save } });
    Object.assign(doc, { body: root });
    const target = col.children[0].children[0];
    const point = (clientX: number, clientY: number) => ({ clientX, clientY, pointerId: 1, button: 0, target, preventDefault() {} });
    for (const cancel of [true, false]) {
      col.fire("pointerdown", point(10, 5));
      const end = point(weekly ? 10 : 500, weekly ? 38 : 5);
      doc.fire("pointermove", end);
      expect(col.querySelectorAll(".is-paint-preview")).toHaveLength(2);
      doc.fire("pointerup", cancel ? point(-1, 5) : end);
      expect(col.querySelectorAll(".is-paint-preview")).toHaveLength(0);
      expect(save).toHaveBeenCalledTimes(cancel ? 0 : 1);
    }
    expect(save).toHaveBeenCalledWith(day, 515, weekly ? 120 : 30);
    expect(onNew).not.toHaveBeenCalled();
  });

  it.each([false, true])("allows a touch swipe before hold and paints after hold (week %s)", weekly => {
    vi.useFakeTimers();
    vi.stubGlobal("window", globalThis);
    try {
      const save = vi.fn();
      const { doc, root, col } = grid(weekly, [], { paint: { save } });
      Object.assign(doc, { body: root });
      const target = col.children[0].children[0];
      const down = { clientX: 10, clientY: 5, pointerId: 1, button: 0, pointerType: "touch", target, preventDefault() {} };
      const end = { ...down, clientX: weekly ? 10 : 500, clientY: weekly ? 38 : 5 };
      for (const hold of [false, true]) {
        col.fire("pointerdown", down);
        if (hold) vi.advanceTimersByTime(400);
        doc.fire("pointermove", end);
        doc.fire("pointerup", end);
        expect(save).toHaveBeenCalledTimes(hold ? 1 : 0);
      }
      expect(save).toHaveBeenCalledWith(day, 515, weekly ? 120 : 30);
    } finally {
      vi.unstubAllGlobals();
      vi.useRealTimers();
    }
  });

  it.each([false, true])("clips a connected label at both partial ends (week %s)", weekly => {
    const size = weekly ? 60 : 15;
    const { col } = grid(weekly, [{ ...source, start: 515 + size / 3, duration: size * 2 }]);
    const content = col.querySelector(".tasktime-block-content")!;
    expect(parseFloat(content.parentElement!.style["--tt-from"])).toBeCloseTo(100 / 3);
    expect(content.style["--tt-run"]).toBe("3");
    // The cropped Week column ends at 11:00, leaving a 25-minute final cell.
    expect(parseFloat(content.style["--tt-run-end"])).toBeCloseTo(weekly ? 80 : 100 / 3);
    expect(col.querySelectorAll(".tasktime-block-label")).toHaveLength(1);
  });

  it.each(["rectangle", "square", "circle"])("keeps icon and completion badge within the same partial %s fill", blockShape => {
    const { col } = grid(true, [{ ...source, name: "Review #work", start: 530, duration: 30, done: true }],
      { blockShape, blockLabelMode: "icon", activityColors: [{ tag: "#work", color: "#abcdef", icon: "star" }] });
    const content = col.querySelector(".tasktime-block-content")!;
    expect(content.parentElement!.style).toMatchObject({ "--tt-from": "25%", "--tt-to": "75%" });
    expect(content.querySelector(".tasktime-block-badge")?.textContent).toBe("✓");
    expect(content.querySelector(".tasktime-category-icon")).toBeTruthy();
  });

  it.each([false, true])("joins through a handoff without splitting lanes (minimal %s)", minimalBlocks => {
    const first = { ...source, start: 515, duration: 80 };
    const second = { ...source, id: "rest", start: 595, duration: 100, plainBullet: true };
    const { col, onOpen } = grid(true, [second, first], { minimalBlocks, connectBlocks: !minimalBlocks });
    const [a, b] = col.children[1].children;
    expect(a.style["--tt-to"]).toBe(b.style["--tt-from"]);
    expect(col.querySelectorAll(".has-lane")).toHaveLength(0);
    expect(col.querySelectorAll(".joins-next")).toHaveLength(minimalBlocks ? 0 : 2);
    expect(col.querySelectorAll(".tasktime-block-label")).toHaveLength(2);
    b.onclick!({ detail: 0 });
    expect(onOpen).toHaveBeenCalledWith(day, second);
  });

  it.each([false, true])("makes only draft-sized free portions actionable (week %s)", weekly => {
    const f = grid(weekly, [{ ...source, start: 525, duration: 10 }]);
    const gap = f.col.children[0].querySelector(".tasktime-block-remainder")!;
    gap.onclick!({ detail: 0 });
    expect(f.onNew).toHaveBeenCalledWith(day, 515, 10);
    const short = grid(weekly, [{ ...source, start: 520, duration: 10 }]);
    expect(short.col.children[0].querySelector(".tasktime-block-remainder")).toHaveProperty("disabled", true);
  });

  it("limits lanes to real overlaps within a shared block", () => {
    const { col } = grid(true, [515, 525, 545].map(start => ({ ...source, start, id: String(start), duration: 20 })));
    const [a, b, c] = col.children[0].children;
    expect(a.style["--tt-lane-end"]).toBe("50%");
    expect(b.style["--tt-lane-start"]).toBe("50%");
    expect(c.style["--tt-lane-start"]).toBeUndefined();
  });

  it("frames the free minutes on both sides of a partial Week rectangle", () => {
    const { col } = grid(true, [{ ...source, start: 530, duration: 30 }]);
    const tile = col.children[0];
    const gaps = tile.querySelectorAll(".tasktime-block-remainder");
    expect(gaps.map(g => [g.style["--tt-from"], g.style["--tt-to"]])).toEqual([["0%", "25%"], ["75%", "100%"]]);
    expect(parseFloat(gaps[0].style["--tt-progress"])).toBeCloseTo(100 * 10 / 15);
    expect(gaps[1].style["--tt-progress"]).toBe("0%");
    expect(tile.querySelector(".tasktime-paint-gap")).toBeNull();
  });

  it("keeps connected Week rectangles continuous across full rows and a cropped last hour", () => {
    const { col } = grid(true, [{ ...source, start: 530, duration: 125 }]);
    const gaps = col.querySelectorAll(".tasktime-block-remainder");
    expect(gaps.map(g => [g.style["--tt-from"], g.style["--tt-to"]])).toEqual([["0%", "25%"], ["80%", "100%"]]);
    expect(col.children[1].querySelector(".tasktime-block-remainder")).toBeNull();
    expect(col.querySelectorAll(".joins-next")).toHaveLength(2);
  });

  it("scales elapsed shading to the occupied portion without changing the current minute", () => {
    const { col } = grid(true, [{ ...source, start: 520, duration: 20 }]);
    const tile = col.children[0];
    expect(parseFloat(tile.style["--tt-now-position"])).toBeCloseTo(100 / 6);
    expect(tile.querySelector(".tasktime-block-task")?.style["--tt-progress"]).toBe("25%");
  });

  it("shows exact partial fills and only offers free portions long enough for an entry", () => {
    const save = vi.fn();
    const { col } = grid(true, [{ ...source, start: 530, duration: 15 },
      { ...source, id: "other", start: 550, duration: 10 }], { paint: { save } });
    const tile = col.children[0];
    expect(tile.children[0].style["--tt-from"]).toBe("25%");
    expect(tile.children[0].style["--tt-to"]).toBe("50%");
    const gaps = tile.querySelectorAll(".tasktime-paint-gap");
    expect(gaps).toHaveLength(2);
    gaps[1].onclick!({ detail: 0 });
    expect(save).toHaveBeenCalledWith(day, 560, 15);
  });

  function occupied(weekly = false, weeklyTarget?: string) {
    const onToAllDay = vi.fn(async () => true);
    const f = grid(weekly, [{ ...source, start: 530, duration: 30 }, { ...source, id: "other", start: 605, duration: 15 }], { onToAllDay, weeklyTarget });
    const { doc, root, col } = f;
    let target: Node | null = null;
    Object.assign(doc, { body: root, elementFromPoint: () => target });
    const point = (x: number, y: number, pointerType = "mouse") => ({
      clientX: x, clientY: y, pointerId: 1, button: 0, pointerType, timeStamp: 100, preventDefault() {}, stopPropagation() {},
    });
    const down = (index: number, offset: number, type = "mouse", altKey = false) => {
      target = col.children[index];
      const button = target.children[0];
      button.rect.width = 40;
      button.fire("pointerdown", { ...point(weekly ? 20 : offset, weekly ? offset : 20, type), altKey });
    };
    const move = (index: number, column = col) => {
      target = column.children[index] ?? null;
      doc.fire("pointermove", point(90, 90));
    };
    const up = () => doc.fire("pointerup", point(90, 90));
    const zone = root.createDiv();
    zone.createEl("button");
    bindAllDayTarget(zone as unknown as HTMLElement, () => ({ date: weekly ? "2026-12-06" : day, convertToAllDay: true }), async () => true);
    return { ...f, down, move, up, zone, onToAllDay };
  }
  it.each([false, true])("returns a block to the highlighted all-day header only on release (week %s)", weekly => {
    const f = occupied(weekly);
    const to = weekly ? "2026-12-06" : day;
    f.down(weekly ? 0 : 2, 20);
    f.move(0, f.zone);
    expect(f.onToAllDay).not.toHaveBeenCalled();
    expect(f.zone.classList.contains("tasktime-all-day-drop-target")).toBe(true);
    expect(f.root.querySelector(".is-block-preview")).toBeNull();
    expect(f.root.querySelector(".tasktime-all-day-drag-preview")?.textContent).toBe("Move to all-day · " + to);
    f.up();
    expect(f.zone.classList.contains("tasktime-all-day-drop-target")).toBe(false);
    expect(f.onToAllDay).toHaveBeenCalledExactlyOnceWith(day, source.id, to);
    expect(f.onMove).not.toHaveBeenCalled();
    expect(f.onOpen).not.toHaveBeenCalled();
    expect(f.onBusy).toHaveBeenLastCalledWith(false);
  });
  it("clears all-day drops on cancel or return to grid and excludes copy and resize gestures", () => {
    const f = occupied();
    f.down(1, 20); f.move(0, f.zone);
    f.doc.fire("keydown", { key: "Escape", preventDefault() {} });
    expect(f.zone.classList.contains("tasktime-all-day-drop-target")).toBe(false);
    f.down(1, 1); f.move(0, f.zone); f.up();
    f.down(2, 39); f.move(0, f.zone); f.up();
    f.down(1, 20, "mouse", true); f.move(0, f.zone); f.up();
    f.down(1, 20); f.move(0, f.zone); f.move(4); f.up();
    expect(f.onToAllDay).not.toHaveBeenCalled();
    expect(f.onCopy).not.toHaveBeenCalled();
    expect(f.onMove).toHaveBeenCalledExactlyOnceWith(day, source.id, day, 575, 30);
  });
  it("allows weekly transfers only to the matching Weekly Tasks shelf and only for moves", () => {
    const weekly = "weekly:2026-11-30";
    const f = occupied(true, weekly);
    bindAllDayTarget(f.zone as unknown as HTMLElement, () => ({ date: "weekly:2026-12-07" }), async () => true);
    f.down(0, 20); f.move(0, f.zone); f.up();
    bindAllDayTarget(f.zone as unknown as HTMLElement, () => ({ date: weekly }), async () => true);
    f.down(0, 20, "mouse", true); f.move(0, f.zone); f.up();
    f.down(0, 1); f.move(0, f.zone); f.up();
    expect(f.onToAllDay).not.toHaveBeenCalled();
    f.down(0, 20); f.move(0, f.zone);
    expect(f.root.querySelector(".tasktime-all-day-drag-preview")?.textContent).toBe("Move to Weekly Tasks");
    f.up();
    expect(f.onToAllDay).toHaveBeenCalledExactlyOnceWith(day, source.id, weekly);
  });
  it("requires a touch hold to drop a block into all-day", () => {
    vi.useFakeTimers();
    vi.stubGlobal("window", globalThis);
    try {
      const f = occupied(true);
      f.down(0, 20, "touch"); f.move(0, f.zone); f.up();
      expect(f.onToAllDay).not.toHaveBeenCalled();
      f.down(0, 20, "touch"); vi.advanceTimersByTime(400); f.move(0, f.zone); f.up();
      expect(f.onToAllDay).toHaveBeenCalledExactlyOnceWith(day, source.id, "2026-12-06");
    } finally { vi.unstubAllGlobals(); vi.useRealTimers(); }
  });
  it("copies with Alt from a continuation and refuses a drop over its own source", () => {
    const f = occupied();
    f.down(2, 20, "mouse", true); f.move(3);
    expect(f.root.querySelector(".is-block-invalid")).toBeTruthy();
    f.up();
    expect(f.onCopy).not.toHaveBeenCalled();
    f.down(2, 20, "mouse", true); f.move(5);
    expect(f.root.querySelector(".tasktime-all-day-drag-preview")!.textContent).toContain("Copy · 2026-12-05 · 09:35–10:05 · 30m");
    f.up();
    expect(f.onCopy).toHaveBeenCalledWith(day, source.id, day, 575);
    expect(f.onMove).not.toHaveBeenCalled();
    const w = occupied(true);
    w.down(0, 20, "mouse", true); w.move(1, w.root.querySelectorAll(".tasktime-block-column")[1]); w.up();
    expect(w.onCopy).toHaveBeenCalledWith(day, source.id, "2026-12-06", 575);
    expect(w.onMove).not.toHaveBeenCalled();
  });
  it.each([false, true])("resizes a mobile block from the final tile edge without lifting (week %s)", weekly => {
    vi.useFakeTimers();
    vi.stubGlobal("window", globalThis);
    try {
      const f = occupied(weekly);
      f.root.addClass("is-mobile");
      f.down(weekly ? 0 : 2, 39, "touch");
      vi.advanceTimersByTime(400);
      expect(f.root.querySelector(".tasktime-touch-detail")?.textContent).toContain("Resize end");
      f.move(weekly ? 1 : 3);
      f.up();
      if (weekly) expect(f.onMove).not.toHaveBeenCalled(); // Another entry occupies the next hour.
      else expect(f.onMove).toHaveBeenCalledWith(day, source.id, day, 530, 45);
    } finally { vi.unstubAllGlobals(); vi.useRealTimers(); }
  });

  it("moves from a continuation and preserves the grabbed offset across an hour", () => {
    const f = occupied();
    f.down(2, 20); f.move(5);
    expect(f.root.querySelectorAll(".is-block-preview")).toHaveLength(2);
    f.up();
    expect(f.onMove).toHaveBeenCalledWith(day, source.id, day, 575, 30);
    expect(f.root.querySelectorAll(".is-block-preview")).toHaveLength(0);
    expect(f.onOpen).not.toHaveBeenCalled();
  });
  it("changes just the leading or trailing boundary and locks resize to the original date", () => {
    const f = occupied();
    f.down(1, 1); f.move(0); f.up();
    expect(f.onMove).toHaveBeenCalledWith(day, source.id, day, 515, 45);
    f.down(2, 39); f.move(4); f.up();
    expect(f.onMove).toHaveBeenLastCalledWith(day, source.id, day, 530, 60);
    const w = occupied(true);
    w.down(0, 43); w.move(1, w.root.querySelectorAll(".tasktime-block-column")[1]); w.up();
    expect(w.onMove).not.toHaveBeenCalled();
  });
  it("rejects overlaps, outside drops, short end slots and cancellation after valid previews", () => {
    const f = occupied();
    for (const i of [5, 6, 9, -1]) {
      f.down(1, 20); f.move(3); f.move(i);
      if (i >= 0) expect(f.root.querySelector(".is-block-invalid")).toBeTruthy();
      f.up();
    }
    f.down(2, 39); f.move(7); f.up();
    f.down(1, 20); f.move(3); f.doc.fire("keydown", { key: "Escape", preventDefault() {} });
    f.up();
    expect(f.onMove).not.toHaveBeenCalled();
    expect(f.onBusy).toHaveBeenLastCalledWith(false);
    expect(f.root.querySelector(".is-block-preview")).toBeFalsy();
  });
  it("leaves quick swipes alone, cancels interrupted holds and moves after a touch hold", () => {
    vi.useFakeTimers();
    vi.stubGlobal("window", globalThis);
    try {
      const f = occupied(true);
      const next = f.root.querySelectorAll(".tasktime-block-column")[1];
      f.down(0, 20, "touch"); f.move(1, next); f.up();
      f.down(0, 20, "touch"); vi.advanceTimersByTime(400); f.move(1, next);
      f.doc.fire("pointercancel", { pointerId: 1 }); f.up();
      expect(f.onMove).not.toHaveBeenCalled();
      f.down(0, 20, "touch"); vi.advanceTimersByTime(400); f.move(1, next); f.up();
      expect(f.onMove).toHaveBeenCalledWith(day, source.id, "2026-12-06", 575, 30);
      expect(f.onOpen).not.toHaveBeenCalled();
    } finally { vi.useRealTimers(); vi.unstubAllGlobals(); }
  });
  it.each([false, true])("connects touching rectangles while retaining both edit targets (week %s)", weekly => {
    const size = weekly ? 60 : 15;
    const first = { ...source, start: 515, duration: size };
    const second = { ...first, id: "next", start: 515 + size };
    const { col, onOpen } = grid(weekly, [first, second]);
    const left = col.children[0].children[0], right = col.children[1].children[0];
    expect(left.classList.contains("joins-next")).toBe(true);
    expect(right.classList.contains("joins-previous")).toBe(true);
    expect(col.querySelectorAll(".tasktime-block-label")).toHaveLength(1);
    left.onclick!({}); right.onclick!({});
    expect(onOpen.mock.calls).toEqual([[day, first], [day, second]]);
    const separate = grid(weekly, [first, second], { connectBlocks: false }).col;
    expect(separate.querySelector(".joins-next")).toBeFalsy();
    expect(separate.querySelectorAll(".tasktime-block-label")).toHaveLength(2);
    for (const blockShape of ["circle", "square"]) {
      expect(grid(weekly, [first, second], { blockShape }).col.querySelector(".joins-next")).toBeFalsy();
    }
    for (const change of [{ done: true }, { plainBullet: true }, { name: "Other" }, { start: second.start + 5, duration: size - 5 }]) {
      expect(grid(weekly, [first, { ...second, ...change }]).col.querySelector(".joins-next")).toBeFalsy();
    }
  });
  it("breaks connections at overlaps, category changes and Day row wraps", () => {
    const first = { ...source, start: 515, duration: 15 };
    const next = { ...first, id: "next", start: 530 };
    const shared = grid(false, [first, next, { ...next, id: "extra" }]);
    expect(shared.col.querySelector(".joins-next")).toBeFalsy();
    const overlapping = grid(false, [{ ...first, duration: 60 }, { ...next, duration: 30 }]);
    expect(overlapping.col.querySelectorAll(".tasktime-block-label")).toHaveLength(2);
    expect(overlapping.col.querySelector(".joins-next")).toBeFalsy();
    const activityColors = ["#a", "#b"].map(tag => ({ tag, name: "Client", color: "#abcdef" }));
    const different = grid(false, [{ ...first, name: "Review #a" }, { ...next, name: "Review #b" }], { activityColors, showBlockTags: false });
    expect(different.col.querySelector(".joins-next")).toBeFalsy();
    const wrapped = grid(false, [{ ...first, duration: 90 }]).col;
    expect(wrapped.children[3].children[0].classList.contains("joins-next")).toBe(false);
    expect(wrapped.children[4].children[0].classList.contains("joins-previous")).toBe(false);
    expect(wrapped.children[4].children[0].classList.contains("joins-next")).toBe(true);
    expect(wrapped.querySelectorAll(".tasktime-block-label")).toHaveLength(1);
  });
  it("fills the current rectangle and labels a run once while keeping separate edit targets", () => {
    const first = { ...source, start: 515, duration: 30 };
    const next = { ...source, id: "second", start: 545, duration: 15 };
    const { col, onOpen } = grid(false, [first, next, { ...next, id: "later", start: 575 }]);
    const buttons = col.children.map(tile => tile.children[0]);
    expect(buttons.slice(0, 5).map(b => b.querySelector(".tasktime-block-label")?.textContent ?? "")).toEqual(["Work", "", "", "", "Work"]);
    expect(buttons[0].children[0].style["--tt-run"]).toBe("3");
    expect(parseFloat(col.children[0].style["--tt-progress"])).toBeCloseTo(100 * 10 / 15);
    buttons[2].onclick!({});
    expect(onOpen).toHaveBeenCalledWith(day, next);
  });
  it.each([false, true])("drops an all-day task on exactly one available tile (weekly %s)", async weekly => {
    const { doc, root, col, onAllDayDrop } = grid(weekly, [source]);
    const handle = new Node(doc);
    const dest = weekly ? root.querySelectorAll(".tasktime-block-column")[1] : col;
    let target = col.querySelector(".tasktime-block-task")!;
    Object.assign(doc, { body: root, elementFromPoint: () => target });
    bindAllDaySource(handle as unknown as HTMLElement, { date: day, id: "untimed", name: "Read" }, vi.fn());
    const event = { button: 0, pointerId: 1, clientX: 50, clientY: 30, preventDefault() {}, stopPropagation() {} };
    handle.fire("pointerdown", { ...event, clientX: 0 });
    doc.fire("pointermove", event);
    expect(target.parentElement!.classList.contains("tasktime-all-day-drop-target")).toBe(false);
    target = dest.children[0].children[0];
    doc.fire("pointermove", event);
    expect(dest.children[0].classList.contains("tasktime-all-day-drop-target")).toBe(true);
    doc.fire("pointerup", event);
    await Promise.resolve();
    expect(onAllDayDrop).toHaveBeenCalledWith(day, "untimed", weekly ? "2026-12-06" : day, { start: 515, duration: weekly ? 60 : 15 });
    expect(dest.children[0].classList.contains("tasktime-all-day-drop-target")).toBe(false);
    target = dest.children.at(-1)!.children[0];
    handle.fire("pointerdown", { ...event, clientX: 0 });
    doc.fire("pointermove", event);
    doc.fire("pointerup", event);
    await Promise.resolve();
    expect(onAllDayDrop).toHaveBeenLastCalledWith(day, "untimed", weekly ? "2026-12-06" : day, { start: weekly ? 635 : 650, duration: weekly ? 25 : 10 });
  });
  it("wraps Day rows, selects backwards and includes the shortened last cell", () => {
    const { col, onNew, drag } = grid(false);
    expect(col.children).toHaveLength(10);
    expect(col.children[0].classList.contains("is-current")).toBe(true);
    drag(400, 140, 10, 10);
    expect(onNew).toHaveBeenCalledWith(day, 515, 145);
  });
  it("keeps multiple entries accessible and stops at the first occupied minute", () => {
    const event = { ...source, plainBullet: true, id: "e", start: 590, duration: 10 };
    const { col, root, drag, onNew, onOpen } = grid(true, [{ ...source, start: 580, duration: 10 }, event]);
    expect(root.querySelectorAll(".tasktime-block-column")).toHaveLength(2);
    expect(col.querySelectorAll(".tasktime-block-task")).toHaveLength(1);
    col.querySelector(".tasktime-block-event")!.onclick!({});
    expect(onOpen).toHaveBeenCalledWith(day, event);
    drag(50, 5, 50, 70);
    expect(onNew).toHaveBeenCalledWith(day, 515, 65);
    root.querySelectorAll(".tasktime-block-column")[1].children[2].children[0].onclick!({ detail: 1 });
    expect(onNew).toHaveBeenLastCalledWith("2026-12-06", 635, 25);
  });
});

it("opens the focused activity with Enter or Space without handling nested controls", () => {
  const f = fixture();
  const press = (key: string, target = f.bar) => f.bar.fire("keydown", { key, target, preventDefault() {}, stopPropagation() {} });
  press("Enter");
  press(" ");
  press("Enter", f.bar.children[0]);
  expect(f.onOpen).toHaveBeenCalledTimes(2);
});

it("rejects a fully booked vertical day after a valid preview", () => {
  const doc = new Doc(), root = new Node(doc), onMove = vi.fn();
  drawWeek(root as unknown as HTMLElement, {
    layout: "vertical", days: ["2026-12-05", "2026-12-06"],
    plans: { "2026-12-05": [source], "2026-12-06": [{ ...source, id: "full", start: 0, duration: 1440 }] }, onOpenDay() {},
    clockFormat: "24h", todayKey: "2026-12-06", nowMin: null, onMove, onNew() {}, onOpen() {}, onBusy() {},
  });
  const block = root.querySelector(".tasktime-week-block")!;
  block.rect = { left: 0, right: 720, width: 720, top: 396, bottom: 440, height: 44 };
  const event = (x: number, y: number) => ({ target: block, pointerId: 1, pointerType: "mouse", button: 0, clientX: x, clientY: y, preventDefault() {}, stopPropagation() {} });
  block.fire("pointerdown", event(10, 418));
  doc.fire("pointermove", event(10, 462));
  doc.fire("pointermove", event(1000, 462));
  expect(block.classList.contains("is-invalid-drop")).toBe(true);
  doc.fire("pointerup", event(1000, 462));
  expect(onMove).not.toHaveBeenCalled();
  expect(block.classList.contains("is-invalid-drop")).toBe(false);
});

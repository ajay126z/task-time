import { pickCategory } from "../src/ui/planner/category-picker";
vi.mock("../src/ui/planner/category-picker", () => ({ pickCategory: vi.fn() }));
import { Menu } from "obsidian";
import { ActivityTimer } from "../src/ui/activity-timer";
import { paneMenuVersion, populateViewOptions } from "../src/ui/planner/visibility";
import { updatePeriodNav } from "../src/ui/planner/period-nav";
import { cyclePeriod } from "../src/domain/cycle";
import { populateHeaderLayouts } from "../src/ui/planner/toolbar";
import type { PlannerContext } from "../src/ui/planner/context";
import * as taskDrag from "../src/ui/calendar/all-day-drag";
import { afterEach, expect, it, vi } from "vitest";
const menuItems = vi.hoisted(() => [] as { title: string; checked: boolean; click: () => void }[]);
const menu = vi.hoisted(() => ({ show: vi.fn(), hide: vi.fn(), dismiss: () => {} }));
const platform = vi.hoisted(() => ({ isMobile: false }));
vi.mock("obsidian", () => ({
  Platform: platform,
  Menu: class {
    constructor() { menuItems.length = 0; }
    addItem(build: (item: unknown) => void) {
      const entry = { title: "", checked: false, click: () => {} };
      build({
        setTitle(title: string) { entry.title = title; return this; },
        setIcon() { return this; },
        setChecked(value: boolean) { entry.checked = value; return this; },
        onClick(callback: () => void) { entry.click = callback; return this; },
      });
      menuItems.push(entry);
    }
    addSeparator() {}
    hide() { menu.hide(); }
    onHide(callback: () => void) { menu.dismiss = callback; }
    showAtPosition(...args: unknown[]) { menu.show(...args); }
  },
  ItemView: class { onPaneMenu() { menuItems.push({ title: "Built-in action", checked: false, click() {} }); } }, Modal: class {}, Notice: vi.fn(), setIcon: vi.fn(), setTooltip: vi.fn(),
  moment: (value: Date) => ({ format: () => value.toISOString().slice(0, 10) }),
}));
vi.mock("../src/ui/calendar/dial", () => ({ drawDial: vi.fn() }));
vi.mock("../src/ui/calendar/timeline", () => ({ drawTimeline: vi.fn((root: Node) => root.createDiv({ cls: "tasktime-tl-scroll" })) }));
vi.mock("../src/ui/calendar/week", () => ({ WEEK_HOUR_PX: 44, drawWeek: vi.fn() }));
import { TaskTimeView } from "../src/ui/view";
import { drawDial } from "../src/ui/calendar/dial";
import { drawTimeline } from "../src/ui/calendar/timeline";
import { drawWeek } from "../src/ui/calendar/week";
import { configuration } from "../src/core/config";
class Node {
  hidden = false;
  children: Node[] = [];
  className = "";
  textContent = "";
  style: Record<string, any> = { setProperty: (key: string, value: string) => { this.style[key] = value; } };
  value = "";
  clientWidth = 0;
  scrollLeft = 0;
  scrollTop = 0;
  ownerDocument = { defaultView: null };
  onclick?: () => void;
  onchange?: () => void;
  onkeydown?: (event: any) => void;
  onscroll?: () => void;
  clientHeight = 200;
  onpointerdown?: (event: any) => void;
  onpointermove?: (event: any) => void;
  onpointerup?: () => void;
  ondblclick?: () => void;
  setPointerCapture() {}
  getBoundingClientRect() { return { top: 0, height: 500 }; }
  attrs: Record<string, string> = {};
  classList = { add: (...names: string[]) => this.addClass(names.join(" ")),
    contains: (name: string) => this.className.split(" ").includes(name),
    toggle: (name: string, on: boolean) => { if (on) this.className += ` ${name}`; },
  };
  constructor(public tag = "div", options: { cls?: string; text?: string; attr?: Record<string, string>; value?: string } = {}) {
    this.className = options.cls ?? ""; this.textContent = options.text ?? ""; this.attrs = options.attr ?? {}; this.value = options.value ?? "";
  }
  empty() { this.children = []; }
  removeChild(child: Node) { this.children = this.children.filter(node => node !== child); }
  prepend(child: Node) { this.removeChild(child); this.children.unshift(child); }
  createEl(tag: string, options = {}) { const child = new Node(tag, options); this.children.push(child); return child; }
  createDiv(options = {}) { return this.createEl("div", options); }
  createSpan(options = {}) { return this.createEl("span", options); }
  getAttribute(key: string) { return this.attrs[key] ?? null; }
  setAttribute(key: string, value: string) { this.attrs[key] = value; }
  addClass(name: string) { this.className += ` ${name}`; }
  appendText(text: string) { this.textContent += text; }
  listeners = new Map<string, (event: any) => void>();
  addEventListener(type: string, fn: (event: any) => void) { this.listeners.set(type, fn); }
  checked = false;
  disabled = false;
  focus() {}
  setSelectionRange() {}
  all(): Node[] { return this.children.flatMap((child) => [child, ...child.all()]); }
  querySelectorAll(selector: string) { return this.all().filter((node) => node.classList.contains(selector.slice(1))); }
  querySelector(selector: string) { return this.querySelectorAll(selector)[0] ?? null; }
  closest(selector: string) { return this.classList.contains(selector.slice(1)) ? this : null; }
  contains(node: Node) { return this.all().includes(node); }
}
afterEach(() => { vi.unstubAllGlobals(); vi.clearAllMocks(); });
it.each(["day", "week"] as const)("temporarily shows Minimal Blocks in %s without changing saved layouts", mode => {
  vi.stubGlobal("document", { activeElement: null });
  const data = configuration({ dayLayout: "circle", weekLayout: "horizontal", enableWeekHorizontal: true,
    enableMinimalBlocks: true, timeBlocksEnabled: true, weekDaysShown: 3, showActivityLegend: true });
  const plugin = { data, getAllDay: () => [], getPlan: () => [], persist: vi.fn() };
  const view = new TaskTimeView({} as never, plugin as never);
  const root = new Node();
  Object.assign(view, { mode, contentEl: root, date: "2026-12-09" });
  view.refresh();
  const layout = root.querySelector(".tasktime-layout-picker")!.children.find(n => n.tag === "select")!;
  expect(layout.children.map(n => n.value)).toContain("minimal");
  layout.value = "minimal";
  layout.onchange!();
  expect(root.children.map(n => n.className)).toEqual(["tasktime-minimal-nav", "tasktime-split tasktime-minimal-blocks"]);
  const options = vi.mocked(drawWeek).mock.calls.at(-1)![1];
  expect(options).toMatchObject({ layout: "vertical", showActivityLegend: false, hideAllDay: true,
    blockLabelMode: "icon", connectBlocks: false, showDayHeaders: mode === "week" });
  expect(options.blockSize).toBeGreaterThan(0);
  expect(options.days).toHaveLength(mode === "day" ? 1 : 3);
  expect(root.querySelector(".tasktime-today")!.textContent).toBe("Today");
  expect(root.querySelector(".tasktime-date-label")!.textContent).toContain(mode === "week" ? "–" : new Intl.DateTimeFormat(undefined, { weekday: "short" }).format(new Date(2026, 11, 9)));
  root.all().find(n => n.attrs["aria-label"] === "Exit Minimal Blocks")!.onclick!();
  expect(root.querySelector(".tasktime-toolbar")).toBeTruthy();
  const picker = () => root.querySelector(".tasktime-layout-picker")!.children.find(n => n.tag === "select")!;
  const active = picker();
  active.value = "minimal";
  active.onchange!();
  expect(root.querySelector(".tasktime-minimal-nav")).toBeTruthy();
  data.enableMinimalBlocks = false;
  view.refresh();
  expect(root.querySelector(".tasktime-minimal-nav")).toBeFalsy();
  expect(picker().children.some(n => n.value === "minimal" || n.textContent === "Minimal Blocks")).toBe(false);
  expect(data.dayLayout).toBe("circle");
  expect(data.weekLayout).toBe("horizontal");
  expect(plugin.persist).not.toHaveBeenCalled();
});

it.each(["day", "week"] as const)("opens the mobile %s layout menu once and allows reopening after dismissal", mode => {
  vi.stubGlobal("document", { activeElement: null });
  const data = configuration({ dayLayout: "vertical", weekLayout: "vertical", enableWeekHorizontal: false });
  const plugin = { data, getPlan: () => [], getAllDay: () => [], persist: vi.fn() };
  const view = new TaskTimeView({} as never, plugin as never), root = new Node();
  Object.assign(root.ownerDocument, { body: { classList: { contains: (name: string) => name === "is-mobile" } } });
  Object.assign(view, { mode, contentEl: root, date: "2026-12-09" });
  view.refresh();
  const button = root.querySelector(".tasktime-layout-picker")!;
  expect(button.tag).toBe("button");
  expect(button.all().some(n => n.tag === "select")).toBe(false);
  button.onclick!();
  expect(menu.show).toHaveBeenCalledOnce();
  expect(button.attrs["aria-expanded"]).toBe("true");
  button.onclick!();
  expect(menu.show).toHaveBeenCalledOnce();
  expect(menuItems.filter(item => item.checked).map(item => item.title)).toEqual(["Vertical"]);
  expect(menuItems.map(item => item.title)).not.toContain("Horizontal");
  expect(menuItems.map(item => item.title)).not.toContain("Minimal Blocks");
  menu.dismiss();
  expect(button.attrs["aria-expanded"]).toBe("false");
  button.onclick!();
  expect(menu.show).toHaveBeenCalledTimes(2);
  const blocks = menuItems.find(item => item.title === "Blocks")!;
  blocks.click();
  blocks.click();
  expect(plugin.persist).toHaveBeenCalledOnce();
  expect(mode === "day" ? data.dayLayout : data.weekLayout).toBe("blocks");
  menu.dismiss();
  data.enableMinimalBlocks = true;
  view.refresh();
  root.querySelector(".tasktime-layout-picker")!.onclick!();
  expect(menuItems.find(item => item.title === "Blocks")!.checked).toBe(true);
  menuItems.find(item => item.title === "Minimal Blocks")!.click();
  expect(root.querySelector(".tasktime-minimal-nav")).toBeTruthy();
  expect(plugin.persist).toHaveBeenCalledOnce();
});

it.each([".tasktime-layout-picker", ".tasktime-visibility-menu"])("toggles %s on successive taps even across refresh and native dismissal", selector => {
  vi.stubGlobal("document", { activeElement: null });
  const root = new Node();
  Object.assign(root.ownerDocument, { body: { classList: { contains: (name: string) => name === "is-mobile" } } });
  const plugin = { data: configuration({ dayLayout: "vertical" }), getPlan: () => [], getAllDay: () => [], persist: vi.fn() };
  const view = new TaskTimeView({} as never, plugin as never);
  Object.assign(view, { contentEl: root, date: "2026-12-09" });
  view.refresh();
  const tap = (duringPress?: () => void) => {
    const button = root.querySelector(selector)!;
    const pointer = { pointerId: 3, pointerType: "touch", isPrimary: true, clientX: 42, clientY: 20 };
    button.listeners.get("pointerdown")!(pointer);
    duringPress?.();
    button.listeners.get("pointerup")!(pointer);
    (button.onclick as (event: { detail: number }) => void)({ detail: 1 });
    return button;
  };
  expect(tap().attrs["aria-expanded"]).toBe("true");
  const lateHide = menu.dismiss;
  view.refresh();
  expect(tap().attrs["aria-expanded"]).toBe("false");
  expect(menu.hide).toHaveBeenCalledOnce();
  expect(menu.show).toHaveBeenCalledOnce();
  const reopened = tap();
  lateHide();
  expect(reopened.attrs["aria-expanded"]).toBe("true");
  expect(tap(menu.dismiss).attrs["aria-expanded"]).toBe("false");
  expect(menu.show).toHaveBeenCalledTimes(2);
  expect(tap().attrs["aria-expanded"]).toBe("true");
  expect(tap().attrs["aria-expanded"]).toBe("false");
  expect(menu.show).toHaveBeenCalledTimes(3);
  expect(menu.hide).toHaveBeenCalledTimes(2);
});

it.each([true, false])("opens alternating mobile menus once per touch with delayed dismissal (full screen %s)", active => {
  vi.stubGlobal("document", { activeElement: null });
  const root = new Node();
  Object.assign(root.ownerDocument, { body: { classList: { contains: (name: string) => name === "is-mobile" } } });
  const plugin = { data: configuration({ dayLayout: "vertical" }), getPlan: () => [], getAllDay: () => [], persist: vi.fn() };
  const view = new TaskTimeView({} as never, plugin as never);
  Object.assign(view, { contentEl: root, date: "2026-12-09", screen: { active, toggle: vi.fn() } });
  view.refresh();
  const finger = { identifier: 7, clientX: 50, clientY: 14 };
  const pointer = { ...finger, pointerId: 5, pointerType: "touch", isPrimary: true };
  let previous = () => {};
  for (let i = 0; i < 8; i++) {
    if (i === 3) view.refresh();
    const button = root.querySelector(i % 2 ? ".tasktime-visibility-menu" : ".tasktime-layout-picker")!;
    const send = (type: string, event: object) => button.listeners.get(type)!(event);
    send("pointerdown", pointer);
    send("touchstart", { touches: [finger] });
    send("pointerup", pointer);
    expect(menu.show).toHaveBeenCalledTimes(i);
    const preventDefault = vi.fn();
    send("touchend", { touches: [], changedTouches: [finger], cancelable: true, preventDefault });
    expect(preventDefault).toHaveBeenCalledOnce();
    previous();
    expect(button.attrs["aria-expanded"]).toBe("true");
    previous = menu.dismiss;
    if (i % 2) previous();
    (button.onclick as (event: { detail: number }) => void)({ detail: 1 });
    expect(menu.show).toHaveBeenCalledTimes(i + 1);
  }
  const eye = root.querySelector(".tasktime-visibility-menu")!;
  eye.listeners.get("touchstart")!({ touches: [finger] });
  eye.listeners.get("touchmove")!({ touches: [{ ...finger, clientX: 80 }] });
  eye.listeners.get("touchend")!({ touches: [], changedTouches: [finger] });
  expect(menu.show).toHaveBeenCalledTimes(8);
  (eye.onclick as (event: { detail: number }) => void)({ detail: 0 });
  expect(menu.show).toHaveBeenCalledTimes(9);
  menu.dismiss();
});

it("keeps mobile Undo in the single View options menu without shifting toolbar buttons", () => {
  vi.stubGlobal("document", { activeElement: null });
  const data = configuration({ dayLayout: "vertical" });
  const plugin = { data, getPlan: () => [], getAllDay: () => [], canUndoSchedule: true, undoSchedule: vi.fn() };
  const view = new TaskTimeView({} as never, plugin as never), root = new Node();
  Object.assign(root.ownerDocument, { body: { classList: { contains: (name: string) => name === "is-mobile" } } });
  Object.assign(view, { contentEl: root, date: "2026-12-09" });
  view.refresh();
  expect(root.querySelector(".tasktime-visibility-shortcut")).toBeNull();
  expect(root.all().some(n => n.attrs["aria-label"] === "Undo last schedule change")).toBe(false);
  const options = root.querySelector(".tasktime-visibility-menu")!;
  options.onclick!();
  options.onclick!();
  expect(menu.show).toHaveBeenCalledOnce();
  expect(menu.show).toHaveBeenCalledWith(expect.anything(), options.ownerDocument);
  menuItems.find(item => item.title === "Undo schedule")!.click();
  expect(plugin.undoSchedule).toHaveBeenCalledOnce();
  menu.dismiss();
  expect(options.attrs["aria-expanded"]).toBe("false");
});

it("keeps pane actions and switches between mobile header and local controls", () => {
  vi.stubGlobal("document", { activeElement: null });
  const data = configuration({ dayLayout: "vertical" });
  const plugin = { data, getPlan: () => [], getAllDay: () => [], persist: vi.fn(), openInMainPane: vi.fn() };
  const view = new TaskTimeView({} as never, plugin as never), root = new Node();
  const classes = new Set(["is-mobile", "has-native-chrome"]);
  Object.assign(root.ownerDocument, { body: { classList: { contains: (name: string) => classes.has(name) } } });
  const screen = { active: false, toggle: vi.fn() };
  const workspace = { rootSplit: {}, leftSplit: {}, rightSplit: {} };
  let location = workspace.rootSplit;
  let visible = false;
  Object.assign(view, { contentEl: root, date: "2026-12-09", app: { workspace }, leaf: { getRoot: () => location },
    mobileLayoutAction: Object.assign(new Node(), { getClientRects: () => visible ? [{}] : [] }), screen });
  const check = (inline: boolean, sidebar = false) => {
    view.refresh();
    expect(!!root.querySelector(".tasktime-layout-picker")).toBe(inline);
    expect(!!root.querySelector(".tasktime-visibility-menu")).toBe(inline);
    expect(root.querySelector(".tasktime-add")).toBeNull();
    view.onPaneMenu(new Menu(), "more-options");
    expect(menuItems[0].title).toBe("Built-in action");
    expect(menuItems.some(i => i.title === "All-day tasks")).toBe(!inline);
    expect(menuItems.some(i => i.title === "Add task")).toBe(!inline);
    expect(menuItems.some(i => i.title === "Daily note")).toBe(!inline);
    expect(menuItems.some(i => i.title === "Categories")).toBe(false);
    expect(menuItems.some(i => i.title === "Main pane")).toBe(false);
    if (inline) {
      root.querySelector(".tasktime-visibility-menu")!.onclick!();
      expect(menuItems.some(i => i.title === "Main pane")).toBe(sidebar && !screen.active);
      menu.dismiss();
    }
  };
  check(false);
  menuItems.find(i => i.title === "Full screen")!.click();
  expect(screen.toggle).toHaveBeenCalledOnce();
  menuItems.find(i => i.title === "All-day tasks")!.click();
  expect(plugin.persist).toHaveBeenCalledOnce();
  view.onPaneMenu(new Menu(), "tab-header");
  expect(menuItems).toHaveLength(1);
  screen.active = true;
  check(true);
  const eye = root.querySelector(".tasktime-visibility-menu")!;
  const touch = { pointerId: 1, isPrimary: true, pointerType: "touch", clientX: 40, clientY: 20 };
  const tap = () => {
    eye.listeners.get("pointerdown")!(touch);
    eye.listeners.get("pointerup")!(touch);
  };
  menu.show.mockClear();
  tap();
  expect(menu.show).toHaveBeenCalledOnce();
  menu.dismiss();
  (eye.onclick as (e: { detail: number }) => void)({ detail: 1 });
  expect(menu.show).toHaveBeenCalledOnce();
  tap();
  expect(menu.show).toHaveBeenCalledTimes(2);
  menu.dismiss();
  eye.listeners.get("pointerdown")!(touch);
  eye.listeners.get("pointercancel")!(touch);
  eye.listeners.get("pointerup")!(touch);
  expect(menu.show).toHaveBeenCalledTimes(2);
  root.querySelector(".tasktime-exit-screen")!.onclick!();
  expect(screen.toggle).toHaveBeenCalledTimes(2);
  screen.active = false;
  location = workspace.leftSplit;
  check(true, true);
  menuItems.find(i => i.title === "Main pane")!.click();
  expect(plugin.openInMainPane).toHaveBeenCalledOnce();
  location = workspace.rightSplit;
  check(true, true);
  screen.active = true;
  check(true, true);
  screen.active = false;
  location = workspace.rootSplit;
  classes.add("is-sidebar-web-view");
  check(true, true);
  classes.delete("is-sidebar-web-view");
  classes.delete("has-native-chrome");
  check(true);
  visible = true;
  check(false);
});

it("builds the header layout menu from the active view and restores the prior layout after Minimal Blocks", () => {
  const data = configuration({ dayLayout: "circle", enableWeekHorizontal: false, weekLayout: "vertical" });
  const context = { plugin: { data, persist: vi.fn() }, mode: "day", minimalBlocks: false, render: vi.fn(), syncVisible: vi.fn() } as unknown as PlannerContext;
  const open = () => {
    populateHeaderLayouts(new Menu(), context);
    return menuItems.map(i => i.title);
  };
  expect(open()).toEqual(["Clock", "Vertical", "Blocks"]);
  context.mode = "week";
  expect(open()).toEqual(["Vertical", "Blocks", "Tasks list"]);
  context.mode = "day";
  data.enableMinimalBlocks = true;
  expect(open()).toEqual(["Clock", "Vertical", "Blocks", "Minimal Blocks"]);
  menuItems.find(i => i.title === "Minimal Blocks")!.click();
  expect(context.minimalBlocks).toBe(true);
  open();
  expect(menuItems.find(i => i.checked)?.title).toBe("Minimal Blocks");
  menuItems.find(i => i.title === "Clock")!.click();
  expect(context.minimalBlocks).toBe(false);
  expect(context.plugin.persist).not.toHaveBeenCalled();
  context.mode = "week";
  expect(open()).toEqual(["Vertical", "Blocks", "Tasks list", "Minimal Blocks"]);
  menuItems.find(i => i.title === "Blocks")!.click();
  expect(data.weekLayout).toBe("blocks");
  expect(context.plugin.persist).toHaveBeenCalledOnce();
  context.mode = "cycle";
  expect(open()).toEqual(["Calendar", "Grid"]);
  menuItems[0].click();
  expect(context.mode).toBe("cycle");
  expect(data.cycleLayout).toBe("calendar");
  expect(context.syncVisible).not.toHaveBeenCalled();
});

it("renders each calendar layout without legacy inbox controls", () => {
  vi.stubGlobal("document", { activeElement: null });
  const data = configuration(null);
  const plugin = { data, getAllDay: () => [], getPlan: () => [], persist: vi.fn(async () => {}) };
  const view = new TaskTimeView({} as never, plugin as never);
  const root = new Node();
  Object.assign(view, { showTasks: true, contentEl: root, date: "2026-12-09" });
  for (const layout of ["circle", "vertical"] as const) {
    vi.clearAllMocks(); data.dayLayout = layout; view.refresh();
    expect(drawDial).toHaveBeenCalledTimes(layout === "circle" ? 1 : 0);
    expect(drawTimeline).not.toHaveBeenCalled(); // Tight stacked panel leaves the dial usable.
    expect(drawWeek).toHaveBeenCalledTimes(layout === "vertical" ? 1 : 0);
    const rendered = layout === "circle" ? vi.mocked(drawDial).mock.calls[0][1]
      : vi.mocked(drawWeek).mock.calls[0][1];
    expect(rendered.hours).toBeUndefined();
    if (layout === "vertical") expect(vi.mocked(drawWeek).mock.calls[0][1].days).toEqual(["2026-12-09"]);
    expect(root.all().find(node => node.attrs["aria-label"] === "Schedule layout")!.children.map(node => node.value)).toEqual(["circle", "vertical", "blocks"]);
    expect(root.all().some((node) => /Save to inbox/.test(node.textContent + Object.values(node.attrs).join(" ")))).toBe(false);
  }
  Object.assign(view, { mode: "week" }); data.weekStartsOn = 3;
  for (const layout of ["vertical", "horizontal"] as const) {
    vi.clearAllMocks(); data.weekLayout = layout; view.refresh();
    const options = vi.mocked(drawWeek).mock.calls[0][1];
    expect(options.layout).toBe(layout);
    expect(options.hours).toBeUndefined();
    expect(options.days).toEqual(["2026-12-09", "2026-12-10", "2026-12-11", "2026-12-12", "2026-12-13", "2026-12-14", "2026-12-15"]);
    expect("allDay" in options).toBe(false);
  }
  const selector = root.all().find((node) => node.tag === "select")!;
  selector.value = "vertical"; selector.onchange!();
  expect(data.weekLayout).toBe("vertical");
  expect(plugin.persist).toHaveBeenCalled();
});

it("keeps the selected slot through zoom and view changes, then clears it", () => {
  vi.stubGlobal("document", { activeElement: null });
  const data = configuration(null);
  const plugin = { data, getAllDay: () => [], getPlan: () => [], persist: vi.fn(async () => {}), syncDays: vi.fn(), syncDay: vi.fn(), openActivityModal: vi.fn() };
  const view = new TaskTimeView({} as never, plugin as never);
  const root = new Node(); Object.assign(view, { showTasks: true, contentEl: root, date: "2026-12-09" });
  view.focusCapture("2026-12-09", 900, 30);
  expect(vi.mocked(drawDial).mock.lastCall![1]).toMatchObject({ selection: { start: 900, duration: 30 }, half: 1, zoom: 0.5 });
  const reset = () => root.all().find(n => n.attrs["aria-label"] === "Zoom presets")!;
  expect(reset().textContent).toBe("100%");
  root.all().find((n) => n.attrs["aria-label"] === "Zoom in")!.onclick!();
  expect(vi.mocked(drawDial).mock.lastCall![1]).toMatchObject({ selection: { start: 900, duration: 30 }, zoom: 0.625 });
  expect(reset().textContent).toBe("125%");
  Object.assign(view, { mode: "week" }); view.refresh();
  expect(vi.mocked(drawWeek).mock.lastCall![1]).toMatchObject({ selection: { date: "2026-12-09", start: 900, duration: 30 }, zoom: 1 });
  expect(reset().textContent).toBe("100%");
  Object.assign(view, { mode: "day" }); view.refresh();
  expect(reset().textContent).toBe("125%");
  expect(reset().attrs["data-zoomed"]).toBe("true");
  reset().onclick!();
  expect(menuItems.find(i => i.checked)?.title).toBe("125%");
  expect(menuItems.some(i => i.title === "50%")).toBe(false);
  menuItems.find(i => i.title === "100% (Reset)")!.click();
  menu.dismiss();
  expect(reset().attrs["data-zoomed"]).toBe("false");
  expect(vi.mocked(drawDial).mock.lastCall![1].zoom).toBe(0.5);
  Object.assign(view, { mode: "week" }); view.refresh();
  view.focusCapture();
  expect(vi.mocked(drawWeek).mock.lastCall![1].selection).toBeUndefined();
});

it("shows nested items below day calendars and in weekly lists, routing actions to the correct day", async () => {
  vi.stubGlobal("document", { activeElement: null });
  const data = configuration(null);
  const task = { id: "parent", name: "Work", start: 980, duration: 90, children: [
    { line: 1, text: "Child", depth: 0, marker: "-", checked: false },
    { line: 2, text: "Bullet", depth: 0, marker: "-" },
  ] };
  const markChildDone = vi.fn(async () => true), markBlockDone = vi.fn();
  const plugin = { data, getAllDay: () => [], getPlan: (day: string) => day === "2026-12-09" ? [task] : [], markChildDone, markBlockDone };
  const view = new TaskTimeView({} as never, plugin as never);
  const root = new Node(); Object.assign(view, { showTasks: true, contentEl: root, date: "2026-12-09" });
  for (const layout of ["circle", "vertical"] as const) {
    data.dayLayout = layout; view.refresh();
    expect(root.querySelectorAll(".tasktime-child")).toHaveLength(2);
  }
  Object.assign(view, { mode: "week", showTasks: true, date: "2026-12-09" });
  for (const layout of ["horizontal", "vertical", "list"] as const) {
    vi.clearAllMocks(); data.weekLayout = layout; view.refresh();
    expect(root.querySelectorAll(".tasktime-week-task-day")).toHaveLength(layout === "list" ? 7 : 1);
    expect(root.querySelectorAll(".tasktime-child")).toHaveLength(2);
    expect(drawWeek).toHaveBeenCalledTimes(layout === "list" ? 0 : 1);
    const checklist = root.querySelector(".tasktime-children")!;
    const checkbox = checklist.all().find((node) => node.tag === "input")!;
    checkbox.checked = true; await checkbox.onchange!();
    expect(markChildDone).toHaveBeenCalledWith("2026-12-09", "parent", 1, true);
    const completion = root.querySelector(".tasktime-completion")!;
    completion.checked = true; await completion.onchange!();
    expect(markBlockDone).toHaveBeenCalledWith("2026-12-09", "parent", true);
  }
});

it("resizes the weekly schedule/list boundary independently of the day split", () => {
  vi.stubGlobal("document", { activeElement: null });
  const plugin = { data: configuration(null), getPlan: () => [], getAllDay: () => [], persist: vi.fn(async () => {}) };
  const view = new TaskTimeView({} as never, plugin as never), root = new Node();
  Object.assign(view, { mode: "week", showTasks: true, contentEl: root, date: "2026-12-09" });
  view.refresh();
  const divider = root.querySelector(".tasktime-divider")!;
  const upper = root.querySelector(".tasktime-clock-pane")!;
  const lower = root.querySelector(".tasktime-task-pane")!;
  expect(divider.attrs["aria-label"]).toBe("Resize weekly schedule and task list");
  divider.onpointerdown!({ button: 0, pointerId: 1, preventDefault() {} });
  divider.onpointermove!({ clientY: 400 }); divider.onpointerup!();
  expect(upper.style.flex).toBe("80 1 0px"); expect(lower.style.flex).toBe("20 1 0px");
  root.querySelector(".tasktime-divider")!.onkeydown!({ key: "Home", preventDefault() {} }); expect(root.querySelector(".tasktime-clock-pane")!.style.flex).toBe("20 1 0px");
  root.querySelector(".tasktime-divider")!.ondblclick!(); expect(root.querySelector(".tasktime-clock-pane")!.style.flex).toBe("60 1 0px");
  Object.assign(view, { mode: "day", showTasks: true }); view.refresh();
  expect(root.querySelector(".tasktime-clock-pane")!.style.flex).toBe("60 1 0px");
});

it("shows all-day tasks in every day and week layout with note-backed completion", async () => {
  vi.stubGlobal("document", { activeElement: null });
  const data = configuration(null), markBlockDone = vi.fn(async () => true);
  const task = { id: "untimed", name: "Untimed task", start: 0, duration: 0, allDay: true };
  const plugin = { data, getPlan: () => [], getAllDay: (day: string) => day === "2026-12-09" ? [task] : [], markBlockDone };
  const view = new TaskTimeView({} as never, plugin as never), root = new Node();
  Object.assign(view, { showTasks: true, contentEl: root, date: "2026-12-09" });
  const renderBand = (host: HTMLElement, options: Parameters<typeof drawWeek>[1]) => {
    for (const day of options.days) options.renderAllDay?.(host, day);
  };
  vi.mocked(drawWeek).mockImplementation(renderBand);
  for (const dayLayout of ["circle", "vertical"] as const) {
    data.dayLayout = dayLayout; view.refresh();
    expect(root.querySelectorAll(".tasktime-all-day-task")).toHaveLength(1);
  }
  Object.assign(view, { mode: "week", showTasks: true });
  for (const weekLayout of ["vertical", "horizontal", "list"] as const) {
    data.weekLayout = weekLayout; view.refresh();
    expect(root.querySelectorAll(".tasktime-all-day-task")).toHaveLength(weekLayout === "list" ? 1 : 2);
  }
  const row = root.querySelector(".tasktime-all-day-task")!;
  const check = row.all().find((node) => node.tag === "input")!;
  check.checked = true; await check.onchange!();
  expect(markBlockDone).toHaveBeenCalledWith("2026-12-09", "untimed", true);
  vi.mocked(drawWeek).mockImplementation(() => {});
});

it("offers task creation for the selected day and every weekly list day, including empty lists", () => {
  vi.stubGlobal("document", { activeElement: null });
  const openTaskFromList = vi.fn();
  const plugin = { data: configuration(null), getPlan: () => [], getAllDay: () => [], openTaskFromList };
  const view = new TaskTimeView({} as never, plugin as never), root = new Node();
  Object.assign(view, { showTasks: true, contentEl: root, date: "2026-12-09" }); view.refresh();
  const add = root.querySelector(".tasktime-task-list-add")!;
  add.onclick!(); expect(openTaskFromList).toHaveBeenLastCalledWith("2026-12-09");
  Object.assign(view, { mode: "week" }); plugin.data.weekLayout = "list"; view.refresh();
  const buttons = root.querySelectorAll(".tasktime-task-list-add");
  expect(buttons).toHaveLength(7);
  buttons[0].onclick!(); expect(openTaskFromList).toHaveBeenLastCalledWith("2026-12-07");
  buttons[6].onclick!(); expect(openTaskFromList).toHaveBeenLastCalledWith("2026-12-13");
});

it("hides task panes by default and toggles them in Day and Week calendars", () => {
  vi.stubGlobal("document", { activeElement: null });
  const plugin = { data: configuration(null), getPlan: () => [], getAllDay: () => [], persist: vi.fn(async () => {}) };
  for (const mode of ["day", "week"]) {
    const view = new TaskTimeView({} as never, plugin as never), root = new Node();
    Object.assign(view, { contentEl: root, mode }); view.refresh();
    expect(root.querySelector(".tasktime-task-pane")).toBeNull();
    expect(root.querySelector(".tasktime-divider")).toBeNull();
    root.all().find(n => n.attrs["aria-label"] === "Show task panel")!.onclick!();
    expect(root.querySelector(".tasktime-task-pane")).not.toBeNull();
    root.all().find(n => n.attrs["aria-label"] === "Hide task panel")!.onclick!();
    expect(root.querySelector(".tasktime-task-pane")).toBeNull();
  }
});

it("restores separate Day and Week visibility preferences after reloading configuration", () => {
  vi.stubGlobal("document", { activeElement: null });
  const plugin = { data: configuration(null), getPlan: () => [], getAllDay: () => [], persist: vi.fn(async () => {}) };
  const view = new TaskTimeView({} as never, plugin as never), root = new Node();
  Object.assign(view, { contentEl: root }); view.refresh();
  root.all().find(n => n.attrs["aria-label"] === "Show task panel")!.onclick!();
  expect(plugin.persist).toHaveBeenCalledOnce();
  plugin.data = configuration(JSON.parse(JSON.stringify(plugin.data)));
  const reopened = new TaskTimeView({} as never, plugin as never);
  Object.assign(reopened, { contentEl: root }); reopened.refresh();
  expect(root.querySelector(".tasktime-task-pane")).not.toBeNull();
  Object.assign(reopened, { mode: "week" }); reopened.refresh();
  expect(root.querySelector(".tasktime-task-pane")).toBeNull();
});
it("collapses and expands all-day sections without changing task data", () => {
  vi.stubGlobal("document", { activeElement: null });
  const task = { id: "untimed", name: "Read", allDay: true, start: 0, duration: 0 };
  const plugin = { data: configuration(null), getPlan: () => [], getAllDay: () => [task] };
  const view = new TaskTimeView({} as never, plugin as never), root = new Node();
  Object.assign(view, { contentEl: root }); view.refresh();
  expect(root.querySelectorAll(".tasktime-all-day-task")).toHaveLength(1);
  root.querySelector(".tasktime-all-day-toggle")!.onclick!();
  expect(root.querySelectorAll(".tasktime-all-day-task")).toHaveLength(0);
  expect(root.querySelector(".tasktime-all-day-toggle")!.attrs["aria-expanded"]).toBe("false");
  root.querySelector(".tasktime-all-day-toggle")!.onclick!();
  expect(root.querySelectorAll(".tasktime-all-day-task")).toHaveLength(1);
  expect(task.name).toBe("Read");
});

it("shows a collapsible timeline beneath the Circle view", () => {
  vi.stubGlobal("document", { activeElement: null });
  const plugin = { data: configuration(null), getPlan: () => [], getAllDay: () => [] };
  const view = new TaskTimeView({} as never, plugin as never), root = new Node();
  Object.assign(view, { contentEl: root }); view.refresh();
  expect(root.querySelector(".tasktime-tl-scroll")).not.toBeNull();
  root.querySelector(".tasktime-timeline-toggle")!.onclick!();
  expect(root.querySelector(".tasktime-tl-scroll")).toBeNull();
  expect(root.querySelector(".tasktime-timeline-toggle")!.attrs["aria-expanded"]).toBe("false");
  root.querySelector(".tasktime-timeline-toggle")!.onclick!();
  expect(root.querySelector(".tasktime-tl-scroll")).not.toBeNull();
});

it("keeps the Day date in navigation and today's time in the clock controls", () => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date(2026, 11, 9, 14, 5));
  vi.stubGlobal("document", { activeElement: null });
  try {
    const data = configuration({ clockFormat: "12h" });
    const plugin = { data, getPlan: () => [], getAllDay: () => [] };
    const view = new TaskTimeView({} as never, plugin as never), root = new Node();
    Object.assign(view, { contentEl: root, date: "2026-12-09" });
    for (const layout of ["circle", "vertical"] as const) {
      data.dayLayout = layout;
      view.refresh();
      expect(root.querySelector(".tasktime-date-nav")!.querySelector(".tasktime-date-picker")!.value).toBe("2026-12-09");
      expect(root.querySelectorAll(".tasktime-date-picker")).toHaveLength(1);
      for (const cls of [".tasktime-time", ".tasktime-date", ".tasktime-week-range"]) expect(root.querySelector(cls)).toBeNull();
      if (layout === "circle") {
        const controls = root.querySelector(".tasktime-circle-controls")!;
        const time = controls.querySelector(".tasktime-clock")!;
        expect(time.textContent).toBe("2:05 PM");
        expect(time.tag).toBe("button");
        expect(time.attrs["aria-label"]).toContain("Jump to now");
        expect(controls.children).toHaveLength(2);
      } else expect(root.querySelector(".tasktime-clock")).toBeNull();
    }
    data.dayLayout = "circle";
    Object.assign(view, { date: "2026-12-10" });
    view.refresh();
    expect(root.querySelector(".tasktime-clock")).toBeNull();
  } finally { vi.useRealTimers(); }
});

it("orders layout, visibility and note controls before Add task across planner modes", () => {
  vi.stubGlobal("document", { activeElement: null });
  const plugin = { data: configuration({ weekLayout: "vertical", dayHoursEnabled: true }), getPlan: () => [], getAllDay: () => [] };
  const view = new TaskTimeView({} as never, plugin as never), root = new Node();
  for (const [mode, labels] of [
    ["day", ["Schedule layout", "Open focus mode", "Hide all-day tasks", "Hide now and next", "Day hours only", "Open selected Daily Note", "Add task"]],
    ["week", ["Schedule layout", "Open focus mode", "Hide all-day tasks", "Show task panel", "Day hours only", "Add task"]],
  ] as const) {
    Object.assign(view, { contentEl: root, date: "2026-12-09", mode });
    view.refresh();
    const dateNav = root.querySelector(".tasktime-date-nav")!;
    expect(dateNav.children[2].attrs["aria-label"]).toBe(`Next ${mode}`);
    expect(dateNav.children[3]).toBe(dateNav.querySelector(".tasktime-action-separator"));
    expect(dateNav.children[4]).toBe(dateNav.querySelector(".tasktime-jump"));
    expect(dateNav.querySelector(".tasktime-today")!.textContent).toBe("Today");
    expect(dateNav.querySelector(".tasktime-date-picker")!.value).toBe("2026-12-09");
    const nav = root.querySelector(".tasktime-actions")!;
    const views = root.querySelector(".tasktime-views")!;
    expect(views.children[0]).toBe(views.querySelector(".tasktime-mode-switch"));
    expect(views.children[1]).toBe(views.querySelector(".tasktime-action-separator"));
    expect(views.children[2]).toBe(views.querySelector(".tasktime-layout-picker"));
    expect(nav.children[4].attrs["aria-label"]).toBe("View options");
    expect(nav.children[5]).toBe(nav.querySelector(".tasktime-action-separator"));
    expect([...views.all(), ...nav.all()].filter(n => n.tag === "select" || (n.tag === "button" && !n.classList.contains("tasktime-visibility-menu"))).map(n => n.attrs["aria-label"]).filter(Boolean)).toEqual(labels);
  }
});

it("shows the shared day-hours toggle only in Day and Week calendars when blocks are off", () => {
  vi.stubGlobal("document", { activeElement: null });
  const data = configuration({ dayHoursEnabled: true, startHour: 8, endHour: 16, enableWeekHorizontal: true });
  const plugin = { data, getPlan: () => [], getAllDay: () => [], persist: vi.fn() };
  const view = new TaskTimeView({} as never, plugin as never), root = new Node();
  const toggle = () => root.querySelector(".tasktime-hours-toggle")!;
  Object.assign(view, { contentEl: root, date: "2026-12-09" });
  for (const [mode, layout] of [["day", "circle"], ["day", "vertical"], ["week", "vertical"], ["week", "horizontal"], ["week", "list"]] as const) {
    Object.assign(view, { mode });
    if (layout === "circle" || (mode === "day" && layout === "vertical")) data.dayLayout = layout;
    else data.weekLayout = layout;
    view.refresh();
    if (layout === "list") {
      expect(toggle()).toBeNull();
      continue;
    }
    data.dayHoursEnabled = false;
    const before = data.hideOutsideHours;
    view.refresh();
    expect(toggle()).toBeNull();
    const nav = root.querySelector(".tasktime-actions")!;
    expect(nav.children[1].attrs["aria-label"]).toBe("Hide all-day tasks");
    expect(data.hideOutsideHours).toBe(before);
    if (layout === "circle") {
      expect(vi.mocked(drawDial).mock.lastCall![1].hours).toBeUndefined();
      expect(vi.mocked(drawTimeline).mock.lastCall![1].hours).toBeUndefined();
    } else expect(vi.mocked(drawWeek).mock.lastCall![1].hours).toBeUndefined();
    data.dayHoursEnabled = true;
    view.refresh();
    expect(toggle().disabled).toBe(false);
    expect(toggle().attrs["aria-pressed"]).toBe(String(before));
    toggle().onclick!();
    expect(data.hideOutsideHours).toBe(!before);
    expect(toggle().attrs["aria-pressed"]).toBe(String(!before));
    const hours = { startHour: 8, endHour: 16, hideOutsideHours: !before };
    if (layout === "circle") {
      expect(vi.mocked(drawDial).mock.lastCall![1].hours).toMatchObject(hours);
      expect(vi.mocked(drawTimeline).mock.lastCall![1].hours).toMatchObject(hours);
    } else expect(vi.mocked(drawWeek).mock.lastCall![1].hours).toMatchObject(hours);
  }
  expect(plugin.persist).toHaveBeenCalledTimes(4);
});

it("puts Now beside Circle and returns to today's date", () => {
  vi.stubGlobal("document", { activeElement: null });
  const plugin = { data: configuration(null), getPlan: () => [], getAllDay: () => [], syncDay: vi.fn() };
  const view = new TaskTimeView({} as never, plugin as never), root = new Node();
  Object.assign(view, { contentEl: root, date: "2026-01-01" }); view.refresh();
  const controls = root.querySelector(".tasktime-circle-controls")!;
  controls.all().find(n => n.textContent === "Now")!.onclick!();
  expect(plugin.syncDay).toHaveBeenCalled();
  expect(root.all().find(n => n.tag === "select")!.value).toBe("circle");
  expect(root.querySelector(".tasktime-tl-scroll")).not.toBeNull();
});

it("restores separate Day and Week all-day visibility after restart without filtering Cycle", () => {
  vi.stubGlobal("document", { activeElement: null });
  let saved = JSON.stringify({ cycleEnabled: true, cyclePanelMode: "tasks", continuousCycleAgenda: true, weekLayout: "list" });
  const reopen = (mode: "day" | "week" | "cycle") => {
    const data = configuration(JSON.parse(saved));
    const plugin = { data, syncDays: vi.fn(), getPlan: () => [], getAllDay: () => [],
      persist: () => { saved = JSON.stringify(configuration(data)); } };
    const view = new TaskTimeView({} as never, plugin as never), root = new Node();
    Object.assign(view, { contentEl: root, mode, date: "2026-12-09" });
    view.refresh();
    return root;
  };
  const toggle = (mode: "day" | "week", action: "Show" | "Hide") =>
    reopen(mode).all().find(n => n.attrs["aria-label"] === `${action} all-day tasks`)!.onclick!();
  toggle("day", "Hide");
  expect(reopen("day").querySelector(".tasktime-all-day")).toBeNull();
  toggle("week", "Hide");
  expect(reopen("cycle").querySelector(".tasktime-all-day")).not.toBeNull();
  toggle("day", "Show");
  expect(reopen("day").querySelector(".tasktime-all-day")).not.toBeNull();
  expect(reopen("week").querySelector(".tasktime-all-day")).toBeNull();
  toggle("week", "Show");
  expect(reopen("week").querySelectorAll(".tasktime-all-day")).toHaveLength(7);
});

it("hides and restores all seven all-day sections in Week view", () => {
  vi.stubGlobal("document", { activeElement: null });
  const plugin = { persist: vi.fn(), data: configuration({ weekLayout: "list" }), getPlan: () => [], getAllDay: () => [] };
  const view = new TaskTimeView({} as never, plugin as never), root = new Node();
  Object.assign(view, { contentEl: root, date: "2026-12-09", mode: "week" }); view.refresh();
  root.all().find(n => n.attrs["aria-label"] === "Hide all-day tasks")!.onclick!();
  expect(root.querySelectorAll(".tasktime-all-day-toggle")).toHaveLength(0);
  root.all().find(n => n.attrs["aria-label"] === "Show all-day tasks")!.onclick!();
  expect(root.querySelectorAll(".tasktime-all-day-toggle").every(n => n.attrs["aria-expanded"] === "true")).toBe(true);
});
it("Day Vertical uses the weekday button to center the current time without a separate Now button", () => {
  vi.useFakeTimers(); vi.setSystemTime(new Date(2026, 11, 9, 14, 0));
  vi.stubGlobal("document", { activeElement: null });
  vi.mocked(drawWeek).mockImplementation(root => { (root as unknown as Node).createDiv({ cls: "tasktime-week-body" }); });
  try {
    const plugin = { data: configuration({ dayLayout: "vertical" }), getPlan: () => [], getAllDay: () => [], syncDay: vi.fn() };
    const view = new TaskTimeView({} as never, plugin as never), root = new Node();
    Object.assign(view, { contentEl: root, date: "2026-12-09" }); view.refresh();
    root.querySelector(".tasktime-week-body")!.scrollTop = 10;
    expect(root.querySelector(".tasktime-edit-tools")).toBeNull();
    expect(root.all().some(n => n.textContent === "Now")).toBe(false);
    root.querySelector(".tasktime-today")!.onclick!();
    expect(vi.mocked(drawWeek).mock.lastCall![1].zoom).toBe(0.5);
    expect(root.querySelector(".tasktime-week-body")!.scrollTop).toBe(14 * 22 - 100);
  } finally { vi.useRealTimers(); vi.mocked(drawWeek).mockImplementation(() => {}); }
});

it("restores Weekly Tasks visibility after reloading independently of the daily task pane", () => {
  vi.stubGlobal("document", { activeElement: null });
  let saved = JSON.stringify({ weeklyTasksEnabled: true, showWeekTasks: true });
  const reopen = () => {
    const data = configuration(JSON.parse(saved));
    const plugin = { data, getPlan: () => [], getAllDay: () => [], getWeeklyTasks: () => [],
      getWeeklyError: () => undefined, persist: () => { saved = JSON.stringify(configuration(data)); } };
    const view = new TaskTimeView({} as never, plugin as never), root = new Node();
    Object.assign(view, { contentEl: root, date: "2026-12-09", mode: "week" });
    view.refresh();
    expect(root.querySelector(".tasktime-task-pane")).not.toBeNull();
    return root;
  };
  const initial = reopen();
  initial.all().find(n => n.attrs["aria-label"] === "Hide Weekly Tasks")!.onclick!();
  const hidden = reopen();
  expect(hidden.querySelector(".tasktime-weekly-note-tasks")).toBeNull();
  hidden.all().find(n => n.attrs["aria-label"] === "Show Weekly Tasks")!.onclick!();
  expect(reopen().querySelector(".tasktime-weekly-note-tasks")).not.toBeNull();
});

it("omits unavailable controls and empty menu groups across layouts", () => {
  const data = configuration({ cycleEnabled: true, weeklyTasksEnabled: true, timeInsightsEnabled: true,
    cyclePanelMode: "tasks", timeBlocksEnabled: true, dayHoursEnabled: true, weekLayout: "blocks" });
  const insights = { open: false, toggle: vi.fn() };
  const context = { plugin: { data }, mode: "cycle", date: "2026-12-09", displayedDays: ["2026-12-09"], insights } as unknown as PlannerContext;
  const groups = () => {
    const menu = new Menu(), boundaries = [0];
    vi.spyOn(menu, "addSeparator").mockImplementation(() => { boundaries.push(menuItems.length); return menu; });
    populateViewOptions(menu, context, true);
    return boundaries.map((start, index) => menuItems.slice(start, boundaries[index + 1]).map(item => item.title));
  };
  expect(groups()).toEqual([["Add task", "Daily note"], ["Focus"], ["Time insights", "Details panel", "Weekly tasks"],
    ["Day hours only", "Weekends", "Cycle blocks"]]);
  data.hideCyclePanel = true;
  expect(groups()[2]).toEqual(["Time insights", "Details panel"]);
  insights.open = true;
  expect(groups()).toEqual([["Add task", "Daily note"], ["Focus"], ["Time insights"]]);
  insights.open = false;
  context.mode = "week";
  expect(groups()[2]).toEqual(["Weekly tasks", "All-day tasks", "Paint tool"]);
  context.minimalBlocks = true;
  expect(groups()).toEqual([["Add task", "Weekly note"], ["Focus"]]);
});

it("tracks elapsed time, review and disabled timer states in cached menus", () => {
  const data = configuration({ activityTimerEnabled: true });
  const timer = new ActivityTimer({} as never, () => {});
  const context = { plugin: { data, activityTimer: timer }, mode: "day", date: "2026-12-09" } as unknown as PlannerContext;
  const menuTitles = () => {
    populateViewOptions(new Menu(), context, true);
    return menuItems.map(item => item.title);
  };
  const clock = vi.spyOn(Date, "now").mockReturnValue(1500000);
  try {
    expect(menuTitles().slice(2, 4)).toEqual(["Activity timer", "Focus"]);
    const idle = paneMenuVersion(context);
    data.activityTimerEnabled = false;
    const current = { started: 44000, deadline: 9000000 };
    Object.assign(timer, { current });
    expect(menuTitles().slice(2, 4)).toEqual(["Timer · 24:16", "Focus"]);
    const running = paneMenuVersion(context);
    expect(running).not.toBe(idle);
    clock.mockReturnValue(3705000);
    expect(menuTitles()[2]).toBe("Timer · 01:01:01");
    Object.assign(current, { stopped: 3705000 });
    expect(menuTitles().slice(2, 4)).toEqual(["Review timer", "Focus"]);
    expect(paneMenuVersion(context)).not.toBe(running);
    Object.assign(timer, { current: undefined });
    expect(menuTitles()[2]).toBe("Focus");
  } finally { clock.mockRestore(); }
});

it.each(["vertical", "blocks"])("puts the timer in adaptive controls only for %s", dayLayout => {
  vi.stubGlobal("document", { activeElement: null });
  const data = configuration({ activityTimerEnabled: true, dayLayout, showPaintButton: true });
  const plugin = { data, activityTimer: { open: vi.fn(), render: vi.fn() }, getPlan: () => [], getAllDay: () => [] };
  const view = new TaskTimeView({} as never, plugin as never), root = new Node();
  Object.assign(view, { contentEl: root, mode: "day", date: "2026-12-09" });
  view.refresh();
  const shortcuts = root.querySelectorAll(".tasktime-visibility-shortcut").filter(n => n.attrs["aria-label"] === "Activity timer");
  expect(shortcuts).toHaveLength(1);
  shortcuts[0].onclick!();
  expect(plugin.activityTimer.open).toHaveBeenCalledOnce();
  expect(!!root.querySelector(".tasktime-paint")).toBe(dayLayout === "blocks");
  expect(root.querySelector(".tasktime-quick-timer")).toBeNull();
  root.querySelector(".tasktime-visibility-menu")!.onclick!();
  expect(menuItems.filter(item => item.title === "Activity timer")).toHaveLength(1);
});

it.each([false, true])("keeps shared Day and Week actions in order with day hours enabled = %s", dayHoursEnabled => {
  vi.stubGlobal("document", { activeElement: null });
  const data = configuration({ weeklyTasksEnabled: true, dayHoursEnabled });
  const plugin = { data, getPlan: () => [], getAllDay: () => [], getWeeklyTasks: () => [], getWeeklyError: () => undefined };
  const view = new TaskTimeView({} as never, plugin as never), root = new Node();
  Object.assign(view, { contentEl: root, date: "2026-12-09" });
  const shared = (mode: string) => ["Hide all-day tasks", mode === "week" ? "Show task panel" : "Hide now and next", ...(dayHoursEnabled ? ["Day hours only"] : [])];
  for (const mode of ["day", "week"]) {
    Object.assign(view, { mode });
    view.refresh();
    const nav = root.querySelector(".tasktime-actions")!;
    const actions = nav.children.slice(0, nav.children.indexOf(nav.querySelector(".tasktime-action-separator")!));
    expect(actions.filter(n => n.classList.contains("tasktime-visibility-shortcut")).map(n => n.attrs["aria-label"])).toEqual(["Open focus mode", ...(mode === "week" ? ["Hide Weekly Tasks"] : []), ...shared(mode)]);
  }
});

it("shows Weekly Tasks independently of the hidden daily task pane", () => {
  vi.stubGlobal("document", { activeElement: null });
  const task = { id: "weekly-task", name: "Plan launch 📅 2026-12-09", allDay: true, start: 0, duration: 0 };
  const plugin = { data: configuration({ weeklyTasksEnabled: true }), getPlan: () => [], getAllDay: () => [],
    persist: vi.fn(), getWeeklyTasks: vi.fn(() => [task]), getWeeklyError: () => undefined, openWeeklyNote: vi.fn(), markWeeklyDone: vi.fn(), showWeeklyTaskMenu: vi.fn() };
  const view = new TaskTimeView({} as never, plugin as never), root = new Node();
  Object.assign(view, { contentEl: root, date: "2026-12-09", mode: "week" }); view.refresh();
  expect(root.querySelector(".tasktime-task-pane")).toBeNull();
  expect(root.querySelectorAll(".tasktime-weekly-note-task")).toHaveLength(1);
  expect(root.all().some(node => node.textContent === "▾ Weekly Tasks · 1")).toBe(true);
  expect(plugin.getWeeklyTasks).toHaveBeenCalledWith("2026-12-07");
  const nav = root.querySelector(".tasktime-actions")!;
  expect(nav.children.slice(-2).map(n => n.attrs["aria-label"])).toEqual(["Open weekly note", "Add task"]);
  expect(root.all().filter(n => n.attrs["aria-label"] === "Open weekly note")).toHaveLength(1);
  nav.children.at(-2)!.onclick!();
  expect(plugin.openWeeklyNote).toHaveBeenCalledWith("2026-12-07");
  root.all().find(n => n.textContent === "Plan…")!.onclick!();
  expect(plugin.showWeeklyTaskMenu).toHaveBeenCalledWith(expect.anything(), "2026-12-07", task, expect.any(Array));
  const button = (label: string) => root.all().find(n => n.attrs["aria-label"] === label);
  for (const layout of ["vertical", "horizontal", "list"] as const) {
    plugin.data.weekLayout = layout;
    view.refresh();
    expect(button("Hide Weekly Tasks")!.attrs["aria-expanded"]).toBe("true");
    button("Hide Weekly Tasks")!.onclick!();
    expect(root.querySelector(".tasktime-weekly-note-tasks")).toBeNull();
    expect(button("Open weekly note")).toBeDefined();
    expect(button("Show Weekly Tasks")!.attrs["aria-expanded"]).toBe("false");
    button("Show Weekly Tasks")!.onclick!();
    expect(root.querySelectorAll(".tasktime-weekly-note-task")).toHaveLength(1);
  }
  plugin.data.weeklyTasksEnabled = false; view.refresh();
  expect(button("Hide Weekly Tasks")).toBeUndefined();
  expect(root.querySelector(".tasktime-weekly-note-tasks")).toBeNull();
});

it("opens weekly entry and resolves parent and child links from the weekly note", () => {
  vi.stubGlobal("document", { activeElement: null });
  const plugin = { data: configuration({ weeklyTasksEnabled: true }), getPlan: () => [], getAllDay: () => [],
    getWeeklyTasks: () => [{ id: "w", name: "[[Project Note]]", start: 0, duration: 0, allDay: true,
      children: [{ line: 1, text: "[[Child Note|Details]]", depth: 0, marker: "-" }] }],
    getWeeklyError: () => undefined, openWeeklyTaskDialog: vi.fn(), openTaskLink: vi.fn() };
  const view = new TaskTimeView({} as never, plugin as never), root = new Node();
  Object.assign(view, { contentEl: root, date: "2026-12-09", mode: "week" }); view.refresh();
  root.all().find(n => n.attrs["aria-label"] === "Add task to weekly note")!.onclick!();
  expect(plugin.openWeeklyTaskDialog).toHaveBeenCalledWith("2026-12-07");
  root.querySelector(".tasktime-weekly-note-task")!.onclick!();
  expect(plugin.openWeeklyTaskDialog).toHaveBeenLastCalledWith("2026-12-07", expect.objectContaining({ id: "w" }));
  const links = root.querySelectorAll(".tasktime-task-link"); expect(links).toHaveLength(2);
  for (const link of links) link.listeners.get("click")!({ preventDefault() {}, stopPropagation() {}, ctrlKey: true });
  expect(plugin.openTaskLink).toHaveBeenCalledWith("Project Note", true, "weekly:2026-12-07");
  expect(plugin.openTaskLink).toHaveBeenCalledWith("Child Note", true, "weekly:2026-12-07");
});
it.each(["week", "cycle"])("moves timed tasks between %s list days without requiring weekly-note integration", async mode => {
  vi.stubGlobal("document", { activeElement: null });
  const target = vi.spyOn(taskDrag, "bindAllDayTarget"), source = vi.spyOn(taskDrag, "bindAllDaySource");
  try {
    const plugin = { data: configuration({ cycleEnabled: true, cyclePeriod: "month", cyclePanelMode: "tasks", weekLayout: "list", continuousCycleAgenda: true }),
      syncDays: vi.fn(), getPlan: () => [{ id: "t", name: "Task", start: 600, duration: 30 }], getAllDay: () => [], moveTaskToDate: vi.fn(async () => true) };
    const view = new TaskTimeView({} as never, plugin as never), root = new Node();
    Object.assign(view, { contentEl: root, date: "2026-12-09", mode }); view.refresh();
    expect(source.mock.calls.some(call => call[1].preserveTime)).toBe(true);
    const group = target.mock.calls.find(call => (call[0] as unknown as Node).classList.contains(mode === "week" ? "tasktime-week-task-day" : "tasktime-month-agenda-day"))!;
    const destination = group[1]({ clientX: 0, clientY: 0 })!; expect(destination.preserveTime).toBe(true);
    await group[2]({ date: "2026-12-09", id: "t", name: "Task", preserveTime: true }, destination);
    expect(plugin.moveTaskToDate).toHaveBeenCalledWith("2026-12-09", "t", destination.date);
  } finally { target.mockRestore(); source.mockRestore(); }
});
it("labels Clock and hides its horizontal timeline when disabled", () => {
  vi.stubGlobal("document", { activeElement: null });
  const plugin = { data: configuration({ showDayTimeline: false }), getPlan: () => [], getAllDay: () => [] };
  const view = new TaskTimeView({} as never, plugin as never), root = new Node();
  Object.assign(view, { contentEl: root, date: "2026-12-09" }); view.refresh();
  expect(root.all().find(n => n.tag === "option" && n.value === "circle")!.textContent).toBe("Clock");
  expect(root.querySelector(".tasktime-timeline-toggle")).toBeNull();
  expect(root.querySelector(".tasktime-tl-scroll")).toBeNull();
  expect(drawDial).toHaveBeenCalled();
});
it("removes the Week note shortcut and disabled horizontal layout while keeping Vertical", () => {
  vi.stubGlobal("document", { activeElement: null });
  const plugin = { data: configuration({ enableWeekHorizontal: false, weekLayout: "horizontal" }), getPlan: () => [], getAllDay: () => [] };
  expect(plugin.data.weekLayout).toBe("vertical");
  const view = new TaskTimeView({} as never, plugin as never), root = new Node();
  Object.assign(view, { contentEl: root, date: "2026-12-09", mode: "week" }); view.refresh();
  expect(root.all().some(n => n.attrs["aria-label"] === "Open selected Daily Note")).toBe(false);
  expect(root.all().filter(n => n.tag === "option").map(n => n.value)).toEqual(["vertical", "blocks", "list"]);
  expect(vi.mocked(drawWeek).mock.calls.at(-1)![1].layout).toBe("vertical");
  expect(configuration(null).showDayTimeline).toBe(true);
  expect(configuration(null).enableWeekHorizontal).toBe(true);
});

it("switches the clock ring beside the clock and persists the same setting", () => {
  vi.stubGlobal("document", { activeElement: null });
  const plugin = { data: configuration(null), getPlan: () => [], getAllDay: () => [], persist: vi.fn(async () => {}) };
  const view = new TaskTimeView({} as never, plugin as never), root = new Node();
  Object.assign(view, { contentEl: root, date: "2026-12-09" }); view.refresh();
  const ring = root.all().find(node => node.attrs["aria-label"] === "Clock ring hours")!;
  ring.children.find(n => n.textContent === "24h")!.onclick!(); expect(plugin.data.ringHours).toBe(24); expect(plugin.persist).toHaveBeenCalled();
  view.refresh(); expect(vi.mocked(drawDial).mock.calls.at(-1)![1].ringHours).toBe(24);
  const buttons = () => root.querySelector(".tasktime-half")!.children;
  expect(buttons().map(b => b.attrs["aria-pressed"])).toEqual(["false", "false", "true"]);
  buttons()[1].onclick!();
  expect(vi.mocked(drawDial).mock.lastCall![1]).toMatchObject({ ringHours: 12, half: 1 });
  buttons()[0].onclick!();
  expect(vi.mocked(drawDial).mock.lastCall![1].half).toBe(0);
  expect(plugin.persist).toHaveBeenCalledTimes(2);
  Object.assign(plugin.data, { dayHoursEnabled: true, hideOutsideHours: true, startHour: 13, endHour: 18 });
  view.refresh();
  expect(buttons()[0].disabled).toBe(true);
  expect(vi.mocked(drawDial).mock.lastCall![1].half).toBe(1);
});
it("applies interval and separate light/dark visibility preferences across Day and Week", () => {
  vi.stubGlobal("document", { activeElement: null });
  const plugin = { data: configuration({ gridInterval: 30, gridLightVisibility: 20, gridDarkVisibility: 70 }), getPlan: () => [], getAllDay: () => [] };
  const view = new TaskTimeView({} as never, plugin as never), root = new Node();
  Object.assign(view, { contentEl: root, date: "2026-12-09" }); view.refresh();
  expect(vi.mocked(drawTimeline).mock.calls.at(-1)![1].gridInterval).toBe(30);
  expect(root.style["--tasktime-grid-light"]).toBe("0.2");
  expect(root.style["--tasktime-grid-dark"]).toBe("0.7");
  Object.assign(view, { mode: "week" }); view.refresh();
  expect(vi.mocked(drawWeek).mock.calls.at(-1)![1].gridInterval).toBe(30);
});

it("palette view navigation preserves the selected date, reveals Timeline, and honors disabled layouts", () => {
  vi.stubGlobal("document", { activeElement: null });
  const plugin = { data: configuration({ cycleEnabled: true, cyclePeriod: "month" }), getPlan: () => [], getAllDay: () => [], syncDay: vi.fn(), syncDays: vi.fn(), persist: vi.fn(async () => {}) };
  const view = new TaskTimeView({} as never, plugin as never), root = new Node();
  Object.assign(view, { contentEl: root, date: "2026-12-09", showCircleTimeline: false });
  for (const [target, mode, layout] of [
    ["day-blocks", "day", "blocks"], ["week-blocks", "week", "blocks"],
    ["day-vertical", "day", "vertical"], ["day-clock", "day", "circle"], ["day-timeline", "day", "circle"],
    ["week-vertical", "week", "vertical"], ["week-horizontal", "week", "horizontal"], ["week-list", "week", "list"], ["month", "cycle", null],
  ] as const) {
    view.showPlanner(target);
    expect(view).toMatchObject({ mode, date: "2026-12-09" });
    if (layout) expect(mode === "day" ? plugin.data.dayLayout : plugin.data.weekLayout).toBe(layout);
    if (target === "day-timeline") expect(view).toMatchObject({ showCircleTimeline: true });
  }
  plugin.data.enableWeekHorizontal = false; view.showPlanner("week-horizontal");
  expect(view).toMatchObject({ mode: "cycle" });
  plugin.data.showDayTimeline = false; view.showPlanner("day-timeline");
  expect(view).toMatchObject({ mode: "cycle" });
  view.showPlanner("today");
  expect(view).toMatchObject({ mode: "cycle" });
  const now = new Date();
  expect(root.querySelector(".tasktime-date-picker")!.value).toBe(`${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`);
});

it("uses the same visible dates in every Week layout and defaults Add task to a visible date", () => {
  vi.stubGlobal("document", { activeElement: null });
  const data = configuration({ weekStartsOn: 0, weekDaysShown: "workweek", showWeekTasks: true, shadeWeekends: true });
  const plugin = { data, getPlan: () => [], getAllDay: () => [], openTaskFromList: vi.fn(), syncDays: vi.fn() };
  const view = new TaskTimeView({} as never, plugin as never), root = new Node();
  Object.assign(view, { contentEl: root, mode: "week", date: "2026-12-06" });
  const days = ["2026-12-07", "2026-12-08", "2026-12-09", "2026-12-10", "2026-12-11"];
  for (const layout of ["vertical", "horizontal", "list"] as const) {
    data.weekLayout = layout;
    view.refresh();
    if (layout !== "list") expect(vi.mocked(drawWeek).mock.lastCall![1]).toMatchObject({ days, shadeWeekends: true });
    expect(root.querySelectorAll(".tasktime-task-list-add").map(n => n.attrs["aria-label"])).toEqual((layout === "list" ? days : [days[0]]).map(day => "Add task for " + day));
    expect(root.querySelectorAll(".tasktime-weekend")).toHaveLength(0);
    expect(root.querySelector(".tasktime-date-picker")!.value).toBe(days[0]);
    const fmt = new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric" });
    expect(root.querySelector(".tasktime-date-label")!.textContent).toBe(
      fmt.format(new Date(2026, 11, 7)) + " – " + fmt.format(new Date(2026, 11, 11)));
    root.querySelector(".tasktime-add")!.onclick!();
    expect(plugin.openTaskFromList).toHaveBeenLastCalledWith(days[0]);
  }
  data.weekDaysShown = 3;
  view.refresh();
  expect(root.querySelectorAll(".tasktime-week-task-day")).toHaveLength(3);
  expect(root.querySelectorAll(".tasktime-weekend")).toHaveLength(1);
  root.all().find(n => n.attrs["aria-label"] === "Next 3 days")!.onclick!();
  expect(root.querySelector(".tasktime-date-picker")!.value).toBe("2026-12-09");
  expect(plugin.syncDays.mock.calls[0][0]).toHaveLength(7);
  data.weekDaysShown = 1;
  view.refresh();
  expect(root.querySelector(".tasktime-date-label")!.textContent).toBe(
    new Intl.DateTimeFormat(undefined, { day: "numeric", month: "short", year: "numeric" }).format(new Date(2026, 11, 9)));
});

it("hides all-day tasks independently across Day and Week without leaving a blank vertical band", () => {
  vi.stubGlobal("document", { activeElement: null });
  const data = configuration({ dayLayout: "circle", showDayTasks: true });
  const plugin = { persist: vi.fn(), data, getPlan: () => [], getAllDay: () => [{ id: "a", name: "Plan", allDay: true, start: 0, duration: 0 }] };
  const view = new TaskTimeView({} as never, plugin as never), root = new Node();
  Object.assign(view, { contentEl: root, mode: "day", date: "2026-12-09" }); view.refresh();
  const toggle = (label: string) => root.all().find(n => n.attrs["aria-label"] === label)!.onclick!();
  expect(root.querySelector(".tasktime-all-day")).not.toBeNull();
  toggle("Hide all-day tasks");
  expect(root.querySelector(".tasktime-all-day")).toBeNull();
  expect(root.querySelector(".tasktime-task-count")!.textContent).toBe("0/0 done");
  data.dayLayout = "vertical"; view.refresh();
  expect(vi.mocked(drawWeek).mock.lastCall![1].renderAllDay).toBeUndefined();
  Object.assign(view, { mode: "week" }); view.refresh();
  expect(vi.mocked(drawWeek).mock.lastCall![1].renderAllDay).toBeTypeOf("function");
  Object.assign(view, { mode: "day" }); view.refresh();
  toggle("Show all-day tasks");
  expect(root.querySelector(".tasktime-day-panel")!.querySelector(".tasktime-all-day")).not.toBeNull();
  expect(vi.mocked(drawWeek).mock.lastCall![1].renderAllDay).toBeUndefined();
  toggle("Hide task panel");
  expect(vi.mocked(drawWeek).mock.lastCall![1].renderAllDay).toBeTypeOf("function");
  data.dayLayout = "circle"; view.refresh();
  expect(root.querySelector(".tasktime-all-day")).not.toBeNull();
});

it("uses the shared date row for Month navigation, date jumps and returning to today", () => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date(2026, 11, 14, 10));
  vi.stubGlobal("document", { activeElement: null });
  try {
    const plugin = { data: configuration({ cycleEnabled: true, cyclePeriod: "month" }), getPlan: () => [], getAllDay: () => [], syncDays: vi.fn(), syncDay: vi.fn() };
    const view = new TaskTimeView({} as never, plugin as never), root = new Node();
    Object.assign(view, { contentEl: root, mode: "cycle", date: "2027-01-31" }); view.refresh();
    const picker = () => root.querySelector(".tasktime-date-picker")!;
    const click = (label: string) => root.all().find(n => n.attrs["aria-label"] === label)!.onclick!();
    const tabs = () => root.querySelector(".tasktime-mode-switch")!.children;
    const center = () => root.querySelector(".tasktime-today")!.textContent;
    expect(tabs().map(n => n.textContent)).toEqual(["Day", "Week", "Cycle"]);
    expect(tabs()[2].attrs["aria-pressed"]).toBe("true");
    expect(root.querySelector(".tasktime-date-label")!.textContent).toBe(new Intl.DateTimeFormat(undefined, { month: "long", year: "numeric" }).format(new Date(2027, 0, 31)));
    expect(center()).toBe("Today");
    expect(picker().value).toBe("2027-01-31");
    click("Next month");
    expect(picker().value).toBe("2027-02-28");
    click("Previous month");
    expect(picker().value).toBe("2027-01-28");
    picker().value = "2028-02-29";
    picker().onchange!();
    expect(root.all().find(n => n.attrs["data-cycle-date"] === "2028-02-29")!.attrs["aria-label"]).toContain("2028-02-29");
    root.querySelector(".tasktime-today")!.onclick!();
    expect(picker().value).toBe("2026-12-14");
    tabs()[1].onclick!();
    expect(center()).toBe("Today");
    click("Next week");
    expect(center()).toBe("Today");
    expect(picker().value).toBe("2026-12-21");
    tabs()[0].onclick!();
    const weekday = new Intl.DateTimeFormat(undefined, { weekday: "short" });
    expect(root.querySelector(".tasktime-date-label")!.textContent).toContain(weekday.format(new Date(2026, 11, 21)));
    click("Previous day");
    expect(root.querySelector(".tasktime-date-label")!.textContent).toContain(weekday.format(new Date(2026, 11, 20)));
    expect(picker().value).toBe("2026-12-20");
    click("Next day");
    expect(picker().value).toBe("2026-12-21");
    root.querySelector(".tasktime-today")!.onclick!();
    expect(picker().value).toBe("2026-12-14");
  } finally { vi.useRealTimers(); }
});

function stripCounts(root: Node) {
  const panel = root.querySelector(".tasktime-block-panel");
  if (!panel) return;
  return [
    panel.querySelector(".tasktime-block-ordinal")!.textContent,
    panel.querySelector(".tasktime-block-percent")!.textContent,
    panel.querySelector(".tasktime-stat-available")!.textContent,
    panel.querySelector(".tasktime-stat-remaining")!.textContent,
    panel.querySelector(".tasktime-block-scope")!.textContent.split(" · ").at(-2),
  ];
}

it("uses day hours for availability and numbering across dates and rings", () => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date(2026, 11, 9, 14, 0));
  vi.stubGlobal("document", { activeElement: null });
  try {
    const data = configuration({ dayHoursEnabled: true, hideOutsideHours: true, blockDuration: 10, gridInterval: 30 });
    const plugin = { data, getAllDay: () => [], getPlan: () => [{ id: "late", name: "Late", start: 1200, duration: 60 }] };
    const view = new TaskTimeView({} as never, plugin as never), root = new Node();
    const strip = () => stripCounts(root);
    Object.assign(view, { contentEl: root, date: "2026-12-09" });
    view.refresh();
    expect(strip()).toBeUndefined();
    data.timeBlocksEnabled = true;
    for (const half of [0, 1]) {
      Object.assign(view, { half }); view.refresh();
      expect(strip()).toEqual(["Block 31/48", "62% elapsed", "18", "18", "10m blocks"]);
      expect(vi.mocked(drawDial).mock.lastCall![1]).not.toHaveProperty("blocks");
    }
    vi.setSystemTime(new Date(2026, 11, 9, 14, 11));
    data.ringHours = 24;
    view.refresh();
    expect(strip()).toContain("Block 32/48");
    Object.assign(view, { date: "2026-12-10" }); view.refresh();
    expect(strip()).toContain("0/48 blocks");
    data.hideOutsideHours = false;
    view.refresh();
    expect(strip()?.[2]).toBe("138");
    Object.assign(view, { date: "2026-12-08" }); view.refresh();
    expect(strip()?.[0]).toBe("144/144 blocks");
    expect(root.querySelector(".tasktime-block-left")?.textContent).toBe("0h available");
  } finally { vi.useRealTimers(); }
});

it("shows elapsed time and whole free blocks only for the selected Day or displayed Week", () => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date(2026, 11, 9, 12, 0));
  vi.stubGlobal("document", { activeElement: null });
  try {
    const data = configuration({ weekStartsOn: 1, weekDaysShown: "workweek", blockDuration: 30, gridInterval: 10 });
    const plugin = { data, getAllDay: () => [], getPlan: () => [{ id: "late", name: "Late", start: 1200, duration: 60 }] };
    const view = new TaskTimeView({} as never, plugin as never), root = new Node();
    Object.assign(view, { contentEl: root, date: "2026-12-09" });
    const summary = () => {
      view.refresh();
      return stripCounts(root);
    };
    expect(summary()).toBeUndefined();
    data.timeBlocksEnabled = true;
    expect(summary()).toEqual(["Block 25/48", "50% elapsed", "22", "24", "30m blocks"]);
    expect(root.querySelector(".tasktime-block-scheduled")?.children[1].textContent).toBe("1h");
    expect(root.querySelector(".tasktime-block-available")?.children[1].textContent).toBe("11h");
    expect(root.querySelector(".tasktime-block-left")?.textContent).toBe("11h available");
    expect(root.querySelector(".tasktime-block-window")?.textContent).toContain("30m left");
    expect(root.querySelector(".tasktime-map-day")).toBeNull();
    (root.querySelector(".tasktime-block-summary")!.onclick as (event: { preventDefault(): void }) => void)({ preventDefault() {} });
    expect(root.querySelectorAll(".tasktime-map-day")).toHaveLength(1);
    expect(root.querySelectorAll(".tasktime-map-run")).toHaveLength(1);
    expect(root.querySelector(".tasktime-map-track")?.style["--tt-passed"]).toBe("50%");
    (root.querySelector(".tasktime-block-summary")!.onclick as (event: { preventDefault(): void }) => void)({ preventDefault() {} });
    expect(root.querySelector(".tasktime-stat-elapsed")?.textContent).toBe("24");
    expect(root.querySelector(".tasktime-stat-scheduled")?.textContent).toBe("2");
    expect(root.querySelector(".tasktime-stat-completed")?.textContent).toBe("0/1");
    data.dayLayout = "vertical";
    expect(summary()).toEqual(["Block 25/48", "50% elapsed", "22", "24", "30m blocks"]);
    Object.assign(view, { mode: "week" });
    for (const layout of ["vertical", "horizontal", "list"] as const) {
      data.weekLayout = layout;
      expect(summary()).toEqual(["Block 121/240", "50% elapsed", "114", "120", "30m blocks"]);
      expect(root.querySelector(".tasktime-block-progress")?.attrs).toMatchObject({ max: "7200", value: "3600" });
    }
    data.weekDaysShown = 3;
    expect(summary()).toEqual(["Block 121/144", "83% elapsed", "22", "24", "30m blocks"]);
    Object.assign(view, { date: "2026-12-16" });
    expect(summary()).toEqual(["0/144 blocks", "0% elapsed", "138", "144", "30m blocks"]);
    Object.assign(view, { date: "2026-12-02" });
    expect(summary()?.[0]).toBe("144/144 blocks");
    data.timeBlocksEnabled = false;
    expect(summary()).toBeUndefined();
  } finally { vi.useRealTimers(); }
});

it("shows configured slices in Day layouts only and identifies the active time range", () => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date(2026, 11, 9, 7, 0));
  vi.stubGlobal("document", { activeElement: null });
  try {
    const data = configuration({ timeBlocksEnabled: true });
    const plugin = { data, getAllDay: () => [], getPlan: () => [] };
    const view = new TaskTimeView({} as never, plugin as never), root = new Node();
    Object.assign(view, { contentEl: root, date: "2026-12-09" });
    view.refresh();
    expect(root.querySelector(".tasktime-slices")).toBeNull();
    data.daySlicesEnabled = true;
    for (const layout of ["circle", "vertical"] as const) {
      data.dayLayout = layout;
      view.refresh();
      expect(root.querySelectorAll(".tasktime-slice")).toHaveLength(7);
      expect(root.querySelector(".tasktime-slices")?.children[0].textContent).toBe("Morning routine · 18 free of 18 left");
      expect(root.querySelectorAll(".tasktime-slice")[1].attrs["aria-current"]).toBe("time");
    }
    Object.assign(view, { date: "2026-12-10" }); view.refresh();
    expect(root.querySelector(".tasktime-slices")?.children[0].textContent).toBe("Day slices");
    Object.assign(view, { date: "2026-12-08" }); view.refresh();
    expect(root.querySelector(".tasktime-slices")).toBeNull();
    Object.assign(view, { date: "2026-12-09", mode: "week" }); view.refresh();
    expect(root.querySelector(".tasktime-slices")).toBeNull();
  } finally { vi.useRealTimers(); }
});

it("uses Friday and Saturday for Workweek, weekly totals and availability", () => {
  vi.useFakeTimers();
  vi.stubGlobal("document", { activeElement: null });
  try {
    const data = configuration({ timeBlocksEnabled: true, weekStartsOn: 0, weekendDays: [5, 6],
      weekDaysShown: 7, weekLayout: "list", shadeWeekends: true, weekBlockScope: "workweek", excludeCycleWeekends: true });
    const plugin = { data, getAllDay: () => [], getPlan: (day: string) => ["2027-01-01", "2027-01-03", "2027-01-08"].includes(day)
      ? [{ id: day, name: "Meeting", start: 840, duration: 60 }] : [] };
    const view = new TaskTimeView({} as never, plugin as never), root = new Node();
    const render = (mode: string, day: number) => {
      vi.setSystemTime(new Date(2027, 0, day, 12));
      Object.assign(view, { contentEl: root, mode, date: "2027-01-0" + day });
      view.refresh();
      return stripCounts(root);
    };
    expect(render("week", 3)).toEqual(["Block 13/120", "10% elapsed", "107", "108", "60m blocks"]);
    expect(root.querySelectorAll(".tasktime-week-task-day").map(n => n.classList.contains("tasktime-weekend")))
      .toEqual([false, false, false, false, false, true, true]);
    expect(render("week", 8)).toEqual(["120/120 blocks", "100% elapsed", "0", "0", "60m blocks"]);
    data.weekBlockScope = "displayed";
    data.weekDaysShown = "workweek";
    expect(render("week", 3)?.[0]).toBe("Block 13/120");
    expect(root.querySelectorAll(".tasktime-task-list-add").map(n => n.attrs["aria-label"]))
      .toEqual([3, 4, 5, 6, 7].map(day => "Add task for 2027-01-0" + day));
    data.weekBlockScope = "full-week";
    expect(render("week", 3)?.[0]).toBe("Block 13/168");
  } finally { vi.useRealTimers(); }
});

it("counts hidden days and their timed entries only in full calendar week scope", () => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date(2026, 11, 9, 12, 0));
  vi.stubGlobal("document", { activeElement: null });
  try {
    const data = configuration({ timeBlocksEnabled: true, weekStartsOn: 1, weekDaysShown: "workweek",
      dayHoursEnabled: true, startHour: 9, endHour: 17, hideOutsideHours: false });
    const plugin = { data, getAllDay: () => [], getPlan: (day: string) => day === "2026-12-12"
      ? [{ id: "sat", name: "Saturday", start: 600, duration: 60 }] : [] };
    const view = new TaskTimeView({} as never, plugin as never), root = new Node();
    Object.assign(view, { contentEl: root, date: "2026-12-09", mode: "week" });
    const summary = () => {
      view.refresh();
      return stripCounts(root);
    };
    expect(summary()).toEqual(["Block 61/120", "50% elapsed", "60", "60", "60m blocks"]);
    data.weekBlockScope = "full-week";
    for (const layout of ["vertical", "horizontal", "list"] as const) {
      data.weekLayout = layout;
      expect(summary()).toEqual(["Block 61/168", "35% elapsed", "107", "108", "60m blocks"]);
    }
    data.timeBlockCalculationRanges.week = "day-hours";
    expect(summary()).toEqual(["Block 20/56", "33% elapsed", "36", "37", "60m blocks"]);
    // A Friday–Sunday page crosses a Sunday week boundary. The first date anchors the strip.
    data.weekStartsOn = 0;
    data.weekDaysShown = 3;
    Object.assign(view, { weekPageStart: "2026-12-11", date: "2026-12-13" });
    expect(summary()).toEqual(["Block 28/56", "48% elapsed", "28", "29", "60m blocks"]);
    data.weekBlockScope = "displayed";
    expect(summary()).toEqual(["0/24 blocks", "0% elapsed", "23", "24", "60m blocks"]);
  } finally { vi.useRealTimers(); }
});

it("switches block counts, progress and slices from each timer and shares the result across layouts", () => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date(2026, 11, 9, 12, 0));
  vi.stubGlobal("document", { activeElement: null });
  try {
    const data = configuration({ cycleEnabled: true, cyclePeriod: "month", timeBlocksEnabled: true, blockDuration: 30, cycleBlockDuration: 30, excludeCycleWeekends: false, dayLayout: "vertical", weekStartsOn: 1,
      weekDaysShown: "workweek", daySlicesEnabled: true, hideOutsideHours: false, dayHoursEnabled: true, startHour: 9, endHour: 17 });
    const plugin = { data, persist: vi.fn(), getAllDay: () => [], syncDays: vi.fn(), getPlan: () => [
      { id: "early", name: "Early", start: 420, duration: 60 },
      { id: "late", name: "Late", start: 990, duration: 90 },
    ] };
    const view = new TaskTimeView({} as never, plugin as never), root = new Node();
    const summary = (mode: string) => {
      Object.assign(view, { contentEl: root, date: "2026-12-09", mode });
      view.refresh();
      return mode === "cycle" ? [root.querySelector(".tasktime-block-ordinal")!.textContent] : stripCounts(root);
    };
    for (const mode of ["day", "week", "cycle"]) {
      expect(summary("day")).toEqual(["Block 25/48", "50% elapsed", "21", "24", "30m blocks"]);
      expect(root.querySelectorAll(".tasktime-slice")).toHaveLength(7);
      expect(summary("week")).toEqual(["Block 121/240", "50% elapsed", "107", "120", "30m blocks"]);
      expect(summary("cycle")?.[0]).toBe("Block 409/1488");
      expect(root.all().find(n => n.attrs["data-cycle-date"] === "2026-12-09")?.attrs.title).toContain("21 free of 24");
      summary(mode);
      root.querySelector(".tasktime-hours-toggle")!.onclick!();
      expect(configuration(data).hideOutsideHours).toBe(true);
      expect(summary("day")).toEqual(["Block 7/16", "37% elapsed", "9", "10", "30m blocks"]);
      expect(root.querySelectorAll(".tasktime-slice")).toHaveLength(4);
      expect(summary("week")).toEqual(["Block 39/80", "47% elapsed", "39", "42", "30m blocks"]);
      expect(summary("cycle")?.[0]).toBe("Block 135/496");
      expect(root.all().find(n => n.attrs["data-cycle-date"] === "2026-12-09")?.attrs.title).toContain("9 free of 10");
      summary(mode);
      root.querySelector(".tasktime-hours-toggle")!.onclick!();
      expect(configuration(data).hideOutsideHours).toBe(false);
    }
    expect(plugin.persist).toHaveBeenCalledTimes(6);
    data.timeBlockCalculationRanges = { day: "day-hours", week: "full-day" }; data.cycleRange = "calendar";
    for (const cropped of [false, true]) {
      data.hideOutsideHours = cropped;
      expect(summary("day")?.[0]).toBe("Block 7/16");
      expect(root.querySelectorAll(".tasktime-slice")).toHaveLength(4);
      expect(summary("week")?.[0]).toBe("Block 121/240");
      expect(summary("cycle")?.[0]).toBe(cropped ? "Block 135/496" : "Block 409/1488");
      expect(root.all().find(n => n.attrs["data-cycle-date"] === "2026-12-09")?.attrs.title).toContain(cropped ? "9 free of 10" : "21 free of 24");
      expect(root.querySelector(".tasktime-hours-toggle")).not.toBeNull();
    }
    data.hideOutsideHours = false;
    data.timeBlockCalculationRanges = { day: "day-hours", week: "day-hours" }; data.cycleRange = "day-hours";
    for (const mode of ["day", "week"]) {
      summary(mode);
      root.querySelector(".tasktime-hours-toggle")!.onclick!();
      expect(data.hideOutsideHours).toBe(mode === "day");
      expect(summary("day")).toEqual(["Block 7/16", "37% elapsed", "9", "10", "30m blocks"]);
      expect(root.querySelectorAll(".tasktime-slice")).toHaveLength(4);
      expect(summary("week")).toEqual(["Block 39/80", "47% elapsed", "39", "42", "30m blocks"]);
      expect(summary("cycle")?.[0]).toBe("Block 135/496");
      expect(root.all().find(n => n.attrs["data-cycle-date"] === "2026-12-09")?.attrs.title).toContain("9 free of 10");
      expect(root.querySelector(".tasktime-hours-toggle")).toBeNull();
    }
    data.timeBlockCalculationRanges = { day: "full-day", week: "full-day" }; data.cycleRange = "full-day";
    for (const mode of ["day", "week"]) {
      summary(mode);
      root.querySelector(".tasktime-hours-toggle")!.onclick!();
      expect(summary("day")).toEqual(["Block 25/48", "50% elapsed", "21", "24", "30m blocks"]);
      expect(root.querySelectorAll(".tasktime-slice")).toHaveLength(7);
      expect(summary("week")).toEqual(["Block 121/240", "50% elapsed", "107", "120", "30m blocks"]);
      expect(summary("cycle")?.[0]).toBe("Block 409/1488");
      expect(root.all().find(n => n.attrs["data-cycle-date"] === "2026-12-09")?.attrs.title).toContain("21 free of 24");
    }
    data.dayLayout = "circle";
    data.hideOutsideHours = true;
    data.blockDurations.week = 60;
    data.weekDaysShown = 7;
    expect(summary("week")?.[0]).toBe("Block 61/168");
    expect(summary("day")?.[0]).toBe("Block 25/48");
    expect(vi.mocked(drawDial).mock.lastCall![1].hours?.hideOutsideHours).toBe(true);
    data.dayLayout = "vertical";
    data.hideOutsideHours = true;
    data.dayHoursEnabled = false;
    expect(summary("day")).toEqual(["Block 25/48", "50% elapsed", "21", "24", "30m blocks"]);
  } finally { vi.useRealTimers(); }
});

it("uses each view's duration and removes only that view's block UI when disabled", () => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date(2026, 11, 9, 12, 0));
  vi.stubGlobal("document", { activeElement: null });
  try {
    const data = configuration({ timeBlocksEnabled: true, daySlicesEnabled: true, weekStartsOn: 1 });
    const plugin = { data, getAllDay: () => [], getPlan: () => [] };
    const view = new TaskTimeView({} as never, plugin as never), root = new Node();
    const render = (mode: string) => {
      Object.assign(view, { contentEl: root, date: "2026-12-09", mode });
      view.refresh();
      return stripCounts(root)?.slice(-2);
    };
    render("day");
    expect(root.querySelector(".tasktime-block-ordinal")?.textContent).toBe("Block 73/144");
    expect(render("week")).toEqual(["108", "60m blocks"]);
    data.blockDurations.day = 0;
    expect(render("day")).toBeUndefined();
    expect(vi.mocked(drawDial).mock.lastCall![1]).not.toHaveProperty("blocks");
    expect(root.querySelector(".tasktime-slices")).toBeNull();
    data.blockDurations.week = 0;
    expect(render("week")).toBeUndefined();
    data.blockDurations.day = 15;
    data.dayLayout = "vertical";
    expect(render("day")).toEqual(["48", "15m blocks"]);
    expect(root.querySelector(".tasktime-slices")).toBeTruthy();
  } finally { vi.useRealTimers(); }
});

it("remembers block visibility separately without changing durations or the shared timer", () => {
  vi.stubGlobal("document", { activeElement: null });
  const data = configuration({ timeBlocksEnabled: true, daySlicesEnabled: true, dayHoursEnabled: true,
    hideOutsideHours: true, enableWeekHorizontal: true, blockDurations: { day: 15, week: 30, month: 60 } });
  const plugin = { data, getPlan: () => [], getAllDay: () => [], persist: vi.fn() };
  const view = new TaskTimeView({} as never, plugin as never), root = new Node();
  const render = (mode: string) => {
    Object.assign(view, { contentEl: root, mode, date: "2099-12-09" });
    view.refresh();
  };
  const toggle = () => root.querySelector(".tasktime-blocks-toggle")!;
  const strip = () => root.querySelector(".tasktime-block-summary");
  render("day");
  expect(toggle().attrs["aria-label"]).toBe("Hide time blocks");
  toggle().onclick!();
  expect(strip()).toBeNull();
  expect(root.querySelector(".tasktime-slices")).toBeNull();
  expect(root.querySelector(".tasktime-hours-toggle")).toBeTruthy();
  data.dayLayout = "vertical";
  render("day");
  expect(toggle().attrs["aria-expanded"]).toBe("false");
  render("week");
  expect(strip()).toBeTruthy();
  toggle().onclick!();
  for (const layout of ["vertical", "horizontal", "list"] as const) {
    data.weekLayout = layout;
    render("week");
    expect(strip()).toBeNull();
    expect(toggle().attrs["aria-label"]).toBe("Show time blocks");
  }
  expect(configuration(data).hideTimeBlocks).toEqual({ day: true, week: true });
  plugin.data = configuration(data);
  expect(plugin.data.blockDurations).toEqual({ day: 15, week: 30 });
  expect(plugin.data.hideOutsideHours).toBe(true);
  expect(plugin.persist).toHaveBeenCalledTimes(2);
  plugin.data.timeBlocksEnabled = false;
  render("day");
  expect(toggle()).toBeNull();
});

it("offers checked visibility actions for the active layout and saves changes from the menu", () => {
  vi.stubGlobal("document", { activeElement: null });
  const data = configuration({ cycleEnabled: true, cyclePeriod: "month", dayHoursEnabled: true, weeklyTasksEnabled: true, timeBlocksEnabled: true, hideOutsideHours: false });
  const plugin = { data, syncDays: vi.fn(), getPlan: () => [], getAllDay: () => [], getWeeklyTasks: () => [], getWeeklyError: () => undefined, persist: vi.fn(), openFocus: vi.fn() };
  const view = new TaskTimeView({} as never, plugin as never), root = new Node();
  const open = (mode: string) => {
    Object.assign(view, { contentEl: root, mode, date: "2099-12-09" });
    view.refresh();
    const button = root.querySelector(".tasktime-visibility-menu")!;
    expect(button.attrs["aria-haspopup"]).toBe("menu");
    button.onclick!();
    menuItems.find(item => item.title === "Focus")!.click();
    expect(plugin.openFocus).toHaveBeenCalled();
    return Object.fromEntries(menuItems.filter(item => item.title !== "Focus").map(item => [item.title, item.checked]));
  };
  expect(open("day")).toEqual({ "All-day tasks": true, "Task panel": false, "Now and Next": true, "Day hours only": false, "Time blocks": true });
  menuItems.find(i => i.title === "Task panel")!.click();
  expect(open("day")["Task panel"]).toBe(true);
  expect(open("week")["Weekly tasks"]).toBe(true);
  menuItems.find(i => i.title === "Weekly tasks")!.click();
  data.weekLayout = "list";
  expect(open("week")).toEqual({ "Weekly tasks": false, "All-day tasks": true, "Time blocks": true });
  expect(open("cycle")).toMatchObject({ "Day hours only": false, "Cycle blocks": true });
  menuItems.find(i => i.title === "Cycle blocks")!.click();
  expect(open("cycle")).toMatchObject({ "Cycle blocks": false });
  expect(open("day")["Time blocks"]).toBe(true);
  expect(plugin.persist).toHaveBeenCalledTimes(3);
});

it("applies desktop view options to all three modes without changing visibility", () => {
  vi.stubGlobal("document", { activeElement: null });
  const data = configuration({ cycleEnabled: true, cyclePeriod: "month", timeBlocksEnabled: true, hideTimeBlocks: { day: true } });
  const plugin = { data, syncDays: vi.fn(), getPlan: () => [], getAllDay: () => [] };
  const view = new TaskTimeView({} as never, plugin as never), root = new Node();
  for (const choice of ["menu", "buttons", "auto"] as const) {
    data.desktopViewOptions = choice;
    for (const mode of ["day", "week", "cycle"]) {
      Object.assign(view, { contentEl: root, mode, date: "2099-12-09" });
      view.refresh();
      expect(root.querySelector(".tasktime-actions")?.attrs["data-view-options"]).toBe(choice);
      expect(root.querySelector(".tasktime-blocks-toggle")?.attrs["aria-expanded"]).toBe(String(mode !== "day"));
    }
  }
});

it("restores independent Day and Week zoom after a restart and saves resets without syncing notes", () => {
  vi.stubGlobal("document", { activeElement: null });
  const storage = new Map<string, unknown>();
  const root = new Node();
  const persist = vi.fn();
  const open = () => {
    const app = {
      loadLocalStorage: (key: string) => storage.get(key),
      saveLocalStorage: (key: string, value: unknown) => storage.set(key, value),
    };
    const plugin = { app, data: configuration(null), getPlan: () => [], getAllDay: () => [], persist };
    return new TaskTimeView({} as never, plugin as never);
  };
  let view = open();
  const display = (mode: string) => {
    Object.assign(view, { mode, contentEl: root, date: "2026-12-09" });
    view.refresh();
    return root.all().find(n => n.attrs["aria-label"] === "Zoom presets")!.textContent;
  };
  const click = (name: string) => root.all().find(n => n.attrs["aria-label"] === name)!.onclick!();
  expect(display("day")).toBe("100%");
  click("Zoom in");
  expect(display("week")).toBe("100%");
  click("Zoom out");
  view = open();
  expect(display("week")).toBe("80%");
  expect(display("day")).toBe("125%");
  click("Zoom presets");
  menuItems.find(i => i.title === "100% (Reset)")!.click();
  menu.dismiss();
  view = open();
  expect(display("day")).toBe("100%");
  expect(display("week")).toBe("80%");
  click("Zoom presets");
  menuItems.find(i => i.title === "150%")!.click();
  menu.dismiss();
  expect(display("week")).toBe("150%");
  Object.assign(root.ownerDocument, { body: { classList: { contains: (name: string) => name === "is-mobile" } } });
  view.refresh();
  expect(root.all().some(n => n.attrs["aria-label"] === "Zoom presets")).toBe(false);
  click("Reset zoom to 100%");
  expect(root.all().find(n => n.attrs["aria-label"] === "Reset zoom to 100%")!.textContent).toBe("100%");
  expect(storage.size).toBe(2);
  expect(display("day")).toBe("100%");
  click("Zoom presets");
  menuItems.find(i => i.title === "200%")!.click();
  menu.dismiss();
  expect(display("day")).toBe("200%");
  click("Zoom presets");
  menuItems.find(i => i.title === "100% (Reset)")!.click();
  menu.dismiss();
  expect(display("day")).toBe("100%");
  expect(persist).not.toHaveBeenCalled();
});

it("uses the device Week length across calendars, lists, Add task and Time Blocks", () => {
  vi.stubGlobal("document", { activeElement: null });
  const data = configuration({ weekStartsOn: 1, showWeekTasks: true, enableWeekHorizontal: true, timeBlocksEnabled: true });
  const plugin = { data, getPlan: () => [], getAllDay: () => [], openTaskFromList: vi.fn() };
  const view = new TaskTimeView({} as never, plugin as never), root = new Node();
  Object.assign(view, { contentEl: root, date: "2099-12-11", mode: "week" });
  try {
    for (const mobile of [true, false]) {
      platform.isMobile = mobile;
      const count = mobile ? 3 : 7;
      for (const layout of ["vertical", "horizontal", "list"] as const) {
        data.weekLayout = layout;
        view.refresh();
        if (layout !== "list") expect(vi.mocked(drawWeek).mock.lastCall![1].days).toHaveLength(count);
        expect(root.querySelectorAll(".tasktime-week-task-day")).toHaveLength(layout === "list" ? count : 1);
        expect(root.querySelector(".tasktime-block-ordinal")?.textContent).toBe(`0/${count * 24} blocks`);
        root.querySelector(".tasktime-add")!.onclick!();
        expect(plugin.openTaskFromList).toHaveBeenLastCalledWith(mobile ? "2099-12-07" : "2099-12-11");
      }
    }
  } finally { platform.isMobile = false; }
});

it.each(["vertical", "horizontal", "list"] as const)("pages three days without gaps across weeks and years in %s", layout => {
  vi.stubGlobal("document", { activeElement: null });
  const data = configuration({ weekStartsOn: 1, weekDaysShown: 3, showWeekTasks: true, weekLayout: layout,
    enableWeekHorizontal: true, weeklyTasksEnabled: true });
  const plugin = { data, getPlan: () => [], getAllDay: () => [], syncDays: vi.fn(), getWeeklyTasks: vi.fn(() => []),
    getWeeklyError: () => undefined, openActivityModal: vi.fn() };
  const view = new TaskTimeView({} as never, plugin as never), root = new Node();
  Object.assign(view, { contentEl: root, mode: "week", date: "2026-12-30" });
  view.refresh();
  const click = (label: string) => root.all().find(node => node.attrs["aria-label"] === label)!.onclick!();
  const picker = () => root.querySelector(".tasktime-date-picker")!;
  const check = (days: string[]) => {
    expect(picker().value).toBe(days[0]);
    const current = (view as unknown as { date: string }).date;
    const listed = layout === "list" ? days : [days.includes(current) ? current : days[0]];
    expect(root.querySelectorAll(".tasktime-task-list-add").map(n => n.attrs["aria-label"])).toEqual(listed.map(day => "Add task for " + day));
    if (layout !== "list") expect(vi.mocked(drawWeek).mock.lastCall![1].days).toEqual(days);
  };
  check(["2026-12-28", "2026-12-29", "2026-12-30"]);
  click("Next 3 days");
  check(["2026-12-31", "2027-01-01", "2027-01-02"]);
  click("Next 3 days");
  const crossing = ["2027-01-03", "2027-01-04", "2027-01-05"];
  check(crossing);
  expect(plugin.syncDays).toHaveBeenLastCalledWith(expect.arrayContaining(crossing));
  expect(plugin.getWeeklyTasks).toHaveBeenLastCalledWith("2026-12-28");
  view.focusCapture("2027-01-04", 600);
  check(crossing);
  click("Next 3 days");
  check(["2027-01-06", "2027-01-07", "2027-01-08"]);
  click("Previous 3 days");
  check(crossing);
  picker().value = "2027-01-30";
  picker().onchange!();
  check(["2027-01-30", "2027-01-31", "2027-02-01"]);
  view.showPlanner("next");
  check(["2027-02-02", "2027-02-03", "2027-02-04"]);
  view.showPlanner("previous");
  check(["2027-01-30", "2027-01-31", "2027-02-01"]);
});

it("shows completion only for all-day checkboxes in timed bullet mode", () => {
  vi.stubGlobal("document", { activeElement: null });
  const data = configuration({ dayLayout: "circle", showDayTasks: true });
  const event = { id: "event", name: "Meeting", start: 540, duration: 30, plainBullet: true };
  data.showBlockEventDiamond = true;
  data.timedTaskFormat = "bullet";
  const task = { id: "task", name: "Review", start: 0, duration: 0, allDay: true, done: true };
  const plugin = { data, getPlan: () => [event], getAllDay: () => [task] };
  const view = new TaskTimeView({} as never, plugin as never), root = new Node();
  Object.assign(view, { contentEl: root, mode: "day", date: "2026-12-09" });
  view.refresh();
  expect(root.querySelector(".tasktime-item")!.querySelector(".tasktime-completion")).toBeNull();
  expect(root.querySelector(".tasktime-event-marker")!.attrs["aria-label"]).toBe("Event");
  expect(root.querySelector(".tasktime-task-count")!.textContent).toBe("1/1 done");
});

it("opens the weekly note menu on right-click of a timed weekly row", () => {
  vi.stubGlobal("document", { activeElement: null });
  const task = { id: "w", name: "Review", start: 600, duration: 30 };
  const plugin = { data: configuration({ weeklyTasksEnabled: true }), getPlan: () => [], getAllDay: () => [],
    getWeeklyTasks: () => [task], getWeeklyError: () => undefined, showWeeklyTaskMenu: vi.fn() };
  const view = new TaskTimeView({} as never, plugin as never), root = new Node();
  Object.assign(view, { contentEl: root, date: "2026-12-09", mode: "week" }); view.refresh();
  root.querySelector(".tasktime-weekly-note-task")!.listeners.get("contextmenu")!({
    clientX: 30, clientY: 12, preventDefault() {}, stopPropagation() {},
  });
  expect(plugin.showWeeklyTaskMenu).toHaveBeenCalledWith({ x: 30, y: 12 }, "2026-12-07", task, expect.any(Array));
});

it.each(["day", "week"])("shows planned repeats with individual actions in the %s agenda", mode => {
  vi.stubGlobal("document", { activeElement: null });
  const date = "2026-12-31";
  const task = { id: "repeat:a", name: "Plan", start: 540, duration: 30, repeat: { description: "Planned" } };
  const plugin = { data: configuration({ showDayTasks: true, showWeekTasks: true }),
    getAllDay: (day: string) => day === date ? [{ ...task, id: "repeat:b", allDay: true }] : [],
    getPlan: (day: string) => day === date ? [task] : [] };
  const view = new TaskTimeView({} as never, plugin as never), root = new Node();
  Object.assign(view, { contentEl: root, mode, date, showTasks: true }); view.refresh();
  const item = root.querySelector(".tasktime-item")!;
  expect(item.classList.contains("is-projected")).toBe(true);
  expect(item.querySelector(".tasktime-completion")!.disabled).toBeFalsy();
  expect(root.querySelectorAll(".tasktime-task-more")).toHaveLength(2);
  expect(root.querySelectorAll(".tasktime-all-day-grip")).toHaveLength(1);
  expect(root.querySelectorAll(".tasktime-month-task-grip")).toHaveLength(1);
});

it("shows fractional availability and integer positions in Day, Week and monthly Cycle", () => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date(2026, 11, 9, 12, 30));
  vi.stubGlobal("document", { activeElement: null });
  try {
    const data = configuration({ cycleEnabled: true, cyclePeriod: "month", timeBlocksEnabled: true, blockDuration: 60, weekStartsOn: 1, weekDaysShown: "workweek",
      dayHoursEnabled: true, startHour: 8, startMinute: 30, endHour: 17, hideOutsideHours: true, excludeCycleWeekends: true });
    const plugin = { data, getAllDay: () => [], syncDays: vi.fn(), getPlan: () => [] };
    const view = new TaskTimeView({} as never, plugin as never), root = new Node();
    const summary = (mode: string) => {
      Object.assign(view, { contentEl: root, date: "2026-12-09", mode });
      view.refresh();
      return mode === "cycle" ? [root.querySelector(".tasktime-block-ordinal")!.textContent] : stripCounts(root);
    };
    expect(summary("day")).toEqual(["Block 5/9", "47% elapsed", "4.5", "4.5", "60m blocks"]);
    expect(summary("week")?.[0]).toBe("Block 23/45");
    expect(summary("cycle")?.[0]).toBe("Block 59/207");
    expect(root.all().find(n => n.attrs["data-cycle-date"] === "2026-12-09")?.attrs.title).toContain("4.5 free of 4.5");
  } finally { vi.useRealTimers(); }
});

it("uses shared tag colors on weekly, all-day and scheduled rows and resets them when disabled", () => {
  vi.stubGlobal("document", { activeElement: null });
  const data = configuration({ weeklyTasksEnabled: true, weekLayout: "list", activityColorsEnabled: true,
    activityColors: [{ tag: "#work", color: "#123abc" }, { tag: "#work/dev", color: "#abcdef" }] });
  const task = { id: "a", name: "Plan #WORK/dev #work", start: 540, duration: 30 };
  const untimed = { ...task, id: "b", start: 0, duration: 0, allDay: true };
  const plugin = { data, getPlan: () => [task], getAllDay: () => [untimed], getWeeklyTasks: () => [untimed],
    getWeeklyError: () => undefined };
  const view = new TaskTimeView({} as never, plugin as never), root = new Node();
  Object.assign(view, { contentEl: root, mode: "week", date: "2026-12-09" });
  view.refresh();
  for (const selector of [".tasktime-weekly-note-task", ".tasktime-all-day-task", ".tasktime-item"]) {
    expect(root.querySelector(selector)?.style["--tt-tint"]).toBe("#123abc");
  }
  data.activityColorsEnabled = false;
  view.refresh();
  expect(root.querySelector(".tasktime-tinted")).toBeNull();
  expect(data.activityColors).toHaveLength(2);
});

it.each(["circle", "vertical", "horizontal", "blocks"] as const)("selects time before category in %s", layout => {
  vi.stubGlobal("document", { activeElement: null });
  const data = configuration({ dayLayout: layout, weekLayout: layout, enableWeekHorizontal: true,
    showPaintButton: true, activityColorsEnabled: true, activityColors: [{ tag: "#work", color: "#123abc" }] });
  const plugin = { data, syncDays: vi.fn(), getAllDay: () => [], getPlan: () => [], openActivityModal: vi.fn(), addActivity: vi.fn() };
  const view = new TaskTimeView({} as never, plugin as never);
  const root = new Node(), date = "2026-12-09";
  Object.assign(view, { contentEl: root, date, mode: layout === "circle" ? "day" : "week" });
  view.refresh();
  expect(!!root.querySelector(".tasktime-paint")).toBe(layout === "blocks");
  expect(!!root.querySelector(".tasktime-quick-toggle")).toBe(layout === "blocks");
  const check = (day: string) => expect(pickCategory).toHaveBeenLastCalledWith(plugin, data.activityColors, day,
    510, 45, expect.any(Function), expect.any(Function));
  if (layout === "circle") {
    vi.mocked(drawDial).mock.lastCall![1].onNew(510, 45);
    check(date);
    vi.mocked(drawTimeline).mock.lastCall![1].onNew(510, 45);
    check(date);
  } else {
    vi.mocked(drawWeek).mock.lastCall![1].onNew("2026-12-10", 510, 45);
    check("2026-12-10");
  }
  expect(plugin.addActivity).not.toHaveBeenCalled();
  expect(plugin.openActivityModal).not.toHaveBeenCalled();
});

it("opens the editor without categories", () => {
  vi.stubGlobal("document", { activeElement: null });
  const data = configuration({ activityColorsEnabled: false });
  const plugin = { data, getAllDay: () => [], getPlan: () => [], persist: vi.fn(), openActivityModal: vi.fn(), addActivity: vi.fn() };
  const view = new TaskTimeView({} as never, plugin as never);
  const root = new Node(), date = "2026-12-09";
  Object.assign(view, { contentEl: root, date });
  view.refresh();
  expect(root.querySelector(".tasktime-paint")).toBeNull();
  expect(vi.mocked(drawDial).mock.lastCall![1].quickAdd).toBe(false);
  vi.mocked(drawDial).mock.lastCall![1].onNew(555, 25);
  expect(plugin.openActivityModal).toHaveBeenCalledWith(date, undefined, expect.objectContaining({ start: 555, duration: 25 }),
    undefined, expect.any(Function));
  data.activityColorsEnabled = true;
  data.activityColors = [];
  data.dayLayout = "vertical";
  view.refresh();
  vi.mocked(drawWeek).mock.lastCall![1].onNew(date, 620, 15);
  expect(plugin.openActivityModal).toHaveBeenCalledTimes(2);
  expect(plugin.addActivity).not.toHaveBeenCalled();
});

it("closes the Day Tasks list once through a mobile toolbar rebuild", () => {
  const mode = "day";
  vi.stubGlobal("document", { activeElement: null });
  const data = configuration({ dayLayout: "blocks", weekLayout: "blocks", showDayTasks: true, showWeekTasks: true });
  const root = new Node();
  Object.assign(root.ownerDocument, { body: { classList: { contains: (name: string) => name === "is-mobile" } } });
  const plugin = { data, getPlan: () => [], getAllDay: () => [], persist: vi.fn() };
  const view = new TaskTimeView({} as never, plugin as never);
  Object.assign(view, { mode, contentEl: root, date: "2026-12-09" });
  plugin.persist.mockImplementation(() => view.refresh());
  view.refresh();
  const toolbar = () => root.querySelector(".tasktime-visibility-menu")!;
  const click = (button: Node, detail = 1) => (button.onclick as (event: { detail: number }) => void)({ detail });
  const before = toolbar();
  click(before);
  const hide = menuItems.find(i => i.title === "Task panel")!;
  expect(hide.checked).toBe(true);
  hide.click();
  hide.click();
  expect(plugin.persist).toHaveBeenCalledOnce();
  expect(toolbar()).not.toBe(before);
  expect(root.querySelector(".tasktime-task-pane")).toBeNull();
  click(toolbar());
  const dismiss = menu.dismiss;
  dismiss();
  click(toolbar());
  click(root.querySelector(".tasktime-layout-picker")!);
  expect(menu.show).toHaveBeenCalledOnce();
  toolbar().listeners.get("pointerdown")!({});
  click(toolbar());
  expect(menu.show).toHaveBeenCalledTimes(2);
  dismiss(); // A late hide from the old menu must not release the new one.
  const show = menuItems.find(i => i.title === "Task panel")!;
  expect(show.checked).toBe(false);
  menu.dismiss();
  show.click();
  show.click();
  expect(plugin.persist).toHaveBeenCalledTimes(2);
  expect(root.querySelector(".tasktime-task-pane")).toBeTruthy();
  click(toolbar(), 0);
  expect(menu.show).toHaveBeenCalledTimes(3);
  menu.dismiss();
});

it.each(["day", "week", "cycle"] as const)("handles each mobile %s view option once per opening", mode => {
  const data = configuration({ dayLayout: "blocks", weekLayout: "vertical", weeklyTasksEnabled: true, activityColorsEnabled: true,
    timeBlocksEnabled: true, dayHoursEnabled: true, activityTimerEnabled: true });
  const plugin = { data, activityTimer: { open: vi.fn() }, persist: vi.fn(), canUndoSchedule: true, undoSchedule: vi.fn(), openFocus: vi.fn(), openInMainPane: vi.fn(),
    openTaskFromList: vi.fn(), openDailyNote: vi.fn(), openWeeklyNote: vi.fn() };
  const screen = { active: false, toggle: vi.fn() };
  const render = vi.fn();
  const context = { plugin, mode, inSidebar: true, date: "2026-12-09", displayedDays: ["2026-12-07", "2026-12-08"], showTasks: true, hideAllDay: false, screen, render } as unknown as PlannerContext;
  const open = () => populateViewOptions(new Menu(), context, true);
  const commands = new Map([["Activity timer", plugin.activityTimer.open], ["Add task", plugin.openTaskFromList], ["Daily note", plugin.openDailyNote],
    ["Weekly note", plugin.openWeeklyNote], ["Undo schedule", plugin.undoSchedule], ["Focus", plugin.openFocus],
    ["Main pane", plugin.openInMainPane], ["Full screen", screen.toggle]]);
  open();
  const titles = menuItems.map(item => item.title);
  expect(titles.slice(0, 2)).toEqual(["Add task", mode === "week" ? "Weekly note" : "Daily note"]);
  expect(titles.slice(2, 5)).toEqual(["Undo schedule", "Activity timer", "Focus"]);
  expect(titles.includes("Task panel")).toBe(mode === "day");
  expect(titles.includes("Now and Next")).toBe(mode === "day");
  if (mode === "day") expect(titles[titles.indexOf("Task panel") + 1]).toBe("Now and Next");
  expect(titles.includes("Categories")).toBe(mode !== "cycle");
  expect(new Set(titles).size).toBe(titles.length);
  for (const title of titles) {
    open();
    const item = menuItems.find(i => i.title === title)!;
    const command = commands.get(title);
    const calls = command ?? plugin.persist;
    calls.mockClear();
    item.click();
    item.click();
    expect(calls, title).toHaveBeenCalledOnce();
    if (!command) {
      open();
      expect(menuItems.find(i => i.title === title)?.checked, title).toBe(!item.checked);
    }
  }
  expect(plugin.openTaskFromList).toHaveBeenCalledWith(mode === "week" ? "2026-12-07" : "2026-12-09");
  if (mode === "week") {
    expect(plugin.openWeeklyNote).toHaveBeenCalledWith("2026-12-07");
    data.weeklyTasksEnabled = false;
    data.weekLayout = "list";
    open();
    expect(menuItems.some(i => i.title === "Weekly note")).toBe(false);
    expect(menuItems.filter(i => i.title === "Categories")).toHaveLength(1);
  } else expect(plugin.openDailyNote).toHaveBeenCalledWith("2026-12-09");
  expect(render).not.toHaveBeenCalled();
  screen.active = true;
  open();
  const exit = menuItems.find(i => i.title === "Exit full screen")!;
  screen.toggle.mockClear();
  exit.click();
  exit.click();
  expect(screen.toggle).toHaveBeenCalledOnce();
});

it.each(["day", "week", "cycle"] as const)("dispatches every %s layout choice once per menu", mode => {
  const open = () => {
    const data = configuration({ dayLayout: "vertical", weekLayout: "vertical", enableWeekHorizontal: true });
    const persist = vi.fn(), render = vi.fn(), syncVisible = vi.fn();
    const context = { mode, minimalBlocks: false, plugin: { data, persist }, render, syncVisible } as unknown as PlannerContext;
    populateHeaderLayouts(new Menu(), context);
    return { persist, render, syncVisible };
  };
  open();
  const titles = menuItems.map(item => item.title);
  expect(new Set(titles).size).toBe(titles.length);
  for (const title of titles) {
    const { persist, render, syncVisible } = open();
    const item = menuItems.find(i => i.title === title)!;
    item.click();
    item.click();
    expect(persist.mock.calls.length + render.mock.calls.length, title).toBe(item.checked ? 0 : 1);
    expect(syncVisible).not.toHaveBeenCalled();
  }
});

it("saves the mobile category chips separately and keeps category rules on hidden legends", () => {
  vi.stubGlobal("document", { activeElement: null });
  const data = configuration({ dayLayout: "vertical", activityColorsEnabled: true, showActivityLegend: true,
    activityColors: [{ tag: "#work", color: "#123abc" }] });
  const plugin = { data, getAllDay: () => [], getPlan: () => [], persist: vi.fn() };
  const view = new TaskTimeView({} as never, plugin as never);
  const root = new Node();
  const classes = new Set(["is-mobile"]);
  Object.assign(root.ownerDocument, { body: { classList: { contains: (key: string) => classes.has(key) } } });
  Object.assign(view, { contentEl: root, date: "2026-12-09" });
  const latest = () => vi.mocked(drawWeek).mock.calls.at(-1)![1];
  view.refresh();
  expect(latest().showActivityLegend).toBe(false);
  expect(latest().activityColors).toEqual(data.activityColors);
  root.querySelector(".tasktime-visibility-menu")!.onclick!();
  const toggle = menuItems.find(i => i.title === "Categories")!;
  expect(toggle.checked).toBe(false);
  toggle.click();
  menu.dismiss();
  plugin.data = configuration({ ...data, showActivityLegend: false });
  view.refresh();
  expect(latest().showActivityLegend).toBe(true);
  classes.delete("is-mobile");
  view.refresh();
  expect(latest().showActivityLegend).toBe(false);
  expect(root.querySelector(".tasktime-add")).toBeTruthy();
});

it("loads Cycle only when enabled, reuses the period when selecting dates and keeps existing view preferences", () => {
  vi.stubGlobal("document", { activeElement: null });
  const data = configuration({ cycleAnchor: "2026-12-07", dayLayout: "vertical", weekLayout: "horizontal" });
  const plugin = { data, getAllDay: () => [], getPlan: () => [], syncDays: vi.fn(), syncDay: vi.fn(), persist: vi.fn() };
  const view = new TaskTimeView({} as never, plugin as never);
  const root = new Node();
  Object.assign(view, { contentEl: root, mode: "day", date: "2026-12-09" });
  view.refresh();
  view.showPlanner("cycle");
  const tabs = () => root.querySelector(".tasktime-mode-switch")!.children;
  expect(tabs().map(tab => tab.textContent)).toEqual(["Day", "Week"]);
  expect(plugin.syncDays).not.toHaveBeenCalled();
  data.cycleEnabled = true;
  view.refresh();
  tabs()[2].onclick!();
  expect(plugin.syncDays).toHaveBeenCalledOnce();
  expect(plugin.syncDays.mock.calls[0][0]).toHaveLength(84);
  const cells = () => root.querySelectorAll(".tasktime-cycle-cell");
  expect(cells()).toHaveLength(84);
  cells()[30].onclick!();
  expect(cells()[30].attrs["aria-pressed"]).toBe("true");
  expect(plugin.syncDays).toHaveBeenCalledOnce();
  view.showPlanner("next");
  expect(plugin.syncDays).toHaveBeenCalledTimes(2);
  expect(data.dayLayout).toBe("vertical");
  expect(data.weekLayout).toBe("horizontal");
  expect(plugin.persist).not.toHaveBeenCalled();
});

it("refreshes cached native main-pane options on Cycle, Day and Week switches", () => {
  const { view, root, data, plugin } = cycleFixture({ weeklyTasksEnabled: true, dayLayout: "vertical" });
  Object.assign(plugin, { getWeeklyTasks: () => [], getWeeklyError: () => undefined });
  const workspace = { rootSplit: {}, leftSplit: {}, rightSplit: {} };
  const setMenuVersion = vi.fn();
  const classes = new Set(["is-mobile", "has-native-chrome"]);
  Object.assign(root.ownerDocument, { body: { classList: { contains: (name: string) => classes.has(name) } } });
  Object.assign(view, { app: { workspace }, leaf: { getRoot: () => workspace.rootSplit },
    mobileLayoutAction: new Node(), moreButton: { setMenuVersion } });
  let cached: string | undefined;
  const open = () => {
    const version = setMenuVersion.mock.calls.at(-1)?.[0] as string;
    expect(version).toBeTruthy();
    if (cached !== version) {
      view.onPaneMenu(new Menu(), "more-options");
      cached = version;
    }
    return menuItems.map(item => item.title);
  };
  const tab = (index: number) => root.querySelector(".tasktime-mode-switch")!.children[index].onclick!();
  view.refresh();
  expect(open()).toContain("Details panel");
  tab(0);
  expect(open()).toContain("All-day tasks");
  expect(open()).not.toContain("Details panel");
  tab(1);
  expect(open()).toContain("Weekly note");
  expect(open()).not.toContain("Daily note");
  tab(2);
  expect(open()).toContain("Weekends");
  data.excludeCycleWeekends = !data.excludeCycleWeekends;
  view.refresh();
  open();
  expect(menuItems.find(item => item.title === "Weekends")!.checked).toBe(!data.excludeCycleWeekends);
  const before = cached;
  view.refresh();
  open();
  expect(cached).toBe(before);
  view.showPlanner("next");
  open();
  expect(cached).not.toBe(before);
  classes.add("is-sidebar-web-view");
  setMenuVersion.mockClear();
  view.refresh();
  expect(setMenuVersion).not.toHaveBeenCalled();
});

function cycleFixture(options = {}) {
  vi.stubGlobal("document", { activeElement: null });
  const data = configuration({ cycleEnabled: true, cycleAnchor: "2026-12-07", ...options });
  const plugin = { data, getAllDay: () => [], getPlan: () => [], syncDays: vi.fn(), syncDay: vi.fn(), persist: vi.fn() };
  const view = new TaskTimeView({} as never, plugin as never);
  const root = new Node();
  Object.assign(view, { contentEl: root, mode: "cycle", date: "2026-12-09" });
  view.refresh();
  const cells = () => root.querySelectorAll(".tasktime-cycle-cell");
  const weeks = () => root.querySelectorAll(".tasktime-cycle-week");
  return { data, plugin, view, root, cells, weeks };
}

it.each(["grid", "calendar"])("reads each date once per annual Cycle overview refresh in %s", cycleLayout => {
  const { plugin, view, cells, root } = cycleFixture({ cycleLayout, cyclePeriod: "year", activityColorsEnabled: true });
  const plan = Array.from({ length: 24 }, (_, hour) => ({
    name: "Work #task/work", start: hour * 60, duration: 30, done: hour < 12,
  }));
  const getPlan = vi.fn(() => plan);
  const getAllDay = vi.fn(() => [{ name: "Review", done: false }]);
  Object.assign(plugin, { getPlan, getAllDay });
  const start = performance.now();
  view.refresh();
  const elapsed = performance.now() - start;
  expect(cells()).toHaveLength(365);
  expect(getPlan).toHaveBeenCalledTimes(365);
  expect(getAllDay).toHaveBeenCalledTimes(365);
  expect(root.querySelector(".tasktime-cycle-totals")!.all().map(node => node.textContent)).toContain("4380/9125");
  if (process.env.TASKTIME_BENCH) console.log(cycleLayout, "annual Cycle refresh (ms)", elapsed);
  plan[0].done = false;
  view.refresh();
  expect(root.querySelector(".tasktime-cycle-totals")!.all().map(node => node.textContent)).toContain("4015/9125");
});

it.each(["grid", "calendar"])("clears the selected week on host-prevented Escape only on a focused Cycle button in %s", cycleLayout => {
  const { root, weeks } = cycleFixture({ cycleLayout });
  weeks()[0].onclick!();
  const escape = (target: Node) => {
    Object.assign(root.ownerDocument, { activeElement: target });
    root.querySelector(".tasktime-cycle")!.onkeydown!({
      key: "Escape", target, defaultPrevented: true, stopPropagation() {}, preventDefault() {},
    });
  };
  escape(root.querySelector(".tasktime-cycle-week-picker")!);
  expect(weeks()[0].attrs["aria-pressed"]).toBe("true");
  escape(weeks()[0]);
  expect(weeks()[0].attrs["aria-pressed"]).toBe("false");
});

it("changes Cycle presets once, keeps the anchor and restores the chosen length after a quarter", () => {
  const { root, cells, data, plugin } = cycleFixture();
  const choose = (title: string) => {
    root.querySelector(".tasktime-cycle-period")!.onclick!();
    const item = menuItems.find(entry => entry.title === title)!;
    item.click();
    item.click();
    menu.dismiss();
  };
  choose("6 weeks");
  expect(cells()).toHaveLength(42);
  expect(root.querySelector(".tasktime-cycle-grid")!.attrs["data-density"]).toBe("medium");
  expect(plugin.persist).toHaveBeenCalledOnce();
  choose("Calendar month");
  expect(cells()).toHaveLength(31);
  expect(configuration(data)).toMatchObject({ cyclePeriod: "month", cycleWeeks: 6, cycleAnchor: "2026-12-07" });
  choose("Calendar quarter");
  expect(cells()).toHaveLength(92);
  expect(configuration(data)).toMatchObject({ cycleWeeks: 6, cyclePeriod: "quarter", cycleAnchor: "2026-12-07" });
  choose("Calendar year");
  expect(cells()).toHaveLength(365);
  expect(root.querySelector(".tasktime-date-label")!.textContent).toBe("2026");
  choose("52 weeks");
  expect(cells()).toHaveLength(364);
  expect(root.querySelector(".tasktime-cycle-grid")!.attrs["data-density"]).toBe("dense");
  expect(plugin.persist).toHaveBeenCalledTimes(5);
});

it("switches Cycle between overview, day and partial-week context and drills into Week", () => {
  const { root, weeks, cells, plugin } = cycleFixture({ cyclePeriod: "quarter" });
  expect(root.querySelector(".tasktime-cycle-panel-head")!.children[0].textContent).toContain(" – ");
  cells()[0].onclick!();
  expect(root.querySelector(".tasktime-all-day")).toBeNull();
  expect(root.querySelector(".tasktime-cycle-panel")!.querySelector(".tasktime-cycle-totals")).toBeTruthy();
  cells()[0].onclick!();
  expect(root.querySelector(".tasktime-all-day")).toBeNull();
  weeks()[0].onclick!();
  expect(root.querySelectorAll(".tasktime-week-task-day")).toHaveLength(0);
  root.all().find(n => n.attrs["data-tt-nav"] === "cycle-tasks")!.onclick!();
  expect(root.querySelectorAll(".tasktime-week-task-day")).toHaveLength(4);
  expect(weeks()[0].attrs["aria-pressed"]).toBe("true");
  expect(plugin.syncDays).toHaveBeenCalledOnce();
  root.querySelector(".tasktime-cycle-open")!.onclick!();
  expect(root.querySelector(".tasktime-cycle-grid")).toBeNull();
  expect(root.querySelector(".tasktime-mode-switch")!.children[1].attrs["aria-pressed"]).toBe("true");
});

it("restores the Cycle details panel from a hidden preference when selecting a date", () => {
  const { root, data, cells, plugin, view } = cycleFixture({ hideCyclePanel: true });
  expect(root.querySelector(".tasktime-divider")).toBeNull();
  cells()[1].onclick!();
  expect(root.querySelector(".tasktime-cycle-panel")).toBeTruthy();
  expect(configuration(data).hideCyclePanel).toBe(false);
  expect(plugin.persist).toHaveBeenCalledOnce();
  root.all().find(n => n.attrs["aria-label"] === "Clear selection")!.onclick!();
  root.all().find(n => n.attrs["aria-label"] === "Hide details panel")!.onclick!();
  view.refresh();
  expect(configuration(data).hideCyclePanel).toBe(true);
  expect(root.querySelector(".tasktime-cycle-panel")).toBeNull();
});

function cycleCalendar(options = {}) {
  const fixture = cycleFixture(options);
  const picker = fixture.root.querySelector(".tasktime-layout-picker")!.children.find(n => n.tag === "select")!;
  expect(picker.children.map(n => n.textContent)).toEqual(["Calendar", "Grid"]);
  picker.value = "calendar";
  picker.onchange!();
  fixture.view.refresh();
  return fixture;
}

it("renders each cycle date once with shared week selection across adjacent month cards", () => {
  const { root, cells, weeks, plugin } = cycleCalendar({ weekStartsOn: 0, cyclePanelMode: "tasks" });
  expect(root.querySelectorAll(".tasktime-cycle-card")).toHaveLength(3);
  expect(new Set(cells().map(n => n.attrs["data-cycle-date"])).size).toBe(84);
  expect(cells()[0].attrs["data-cycle-date"]).toBe("2026-12-06");
  expect(root.querySelectorAll(".tasktime-cycle-outside").every(n => n.tag === "span" && !n.onclick)).toBe(true);
  const shared = () => weeks().filter(n => n.attrs["data-cycle-week"].endsWith("/2026-12-27"));
  expect(shared()).toHaveLength(2);
  shared()[1].onclick!();
  expect(shared().every(n => n.attrs["aria-pressed"] === "true")).toBe(true);
  expect(root.querySelectorAll(".tasktime-week-task-day")).toHaveLength(7);
  expect(plugin.syncDays).toHaveBeenCalledOnce();
});

it("marks open and completed checkboxes while ignoring events on the Cycle calendar", () => {
  const { plugin, cells, view } = cycleCalendar({ cyclePeriod: "quarter" });
  Object.assign(plugin, {
    getPlan: (day: string) => [{ plainBullet: true, start: 60, duration: 30, name: "Event" },
      ...(day === "2026-10-01" ? [{ name: "Task", start: 120, duration: 30, done: false }] : [])],
    getAllDay: (day: string) => day <= "2026-10-02" ? [{ done: true, name: "Done" }] : [],
  });
  view.refresh();
  expect(cells()).toHaveLength(92);
  expect(cells()[0].classList.contains("has-open")).toBe(true);
  expect(cells()[0].attrs.title).toContain("1 of 2 tasks done");
  expect(cells()[1].classList.contains("all-done")).toBe(true);
  expect(cells()[2].attrs.title).toContain("No tasks");
});

it("remembers the Cycle layout and preserves the selected day when switching via mobile header", () => {
  const { root, data, cells, view, plugin } = cycleCalendar({ enableMinimalBlocks: true });
  expect(configuration(data).cycleLayout).toBe("calendar");
  cells()[9].onclick!();
  const context = (view as unknown as { renderContext: PlannerContext }).renderContext;
  populateHeaderLayouts(new Menu(), context);
  expect(menuItems.map(item => [item.title, item.checked])).toEqual([["Calendar", true], ["Grid", false]]);
  menuItems[1].click();
  menuItems[1].click();
  view.refresh();
  expect(configuration(data).cycleLayout).toBe("grid");
  expect(root.querySelector(".tasktime-cycle-grid")).toBeTruthy();
  expect(cells()[9].attrs["aria-pressed"]).toBe("true");
  expect(plugin.persist).toHaveBeenCalledTimes(2);
  expect(plugin.syncDays).toHaveBeenCalledOnce();
});

it("preserves both endpoints of a cross-year cycle and the selected date as the toolbar narrows", () => {
  const { root, data } = cycleFixture({ cyclePeriod: "weeks", cycleWeeks: 4, cycleAnchor: "2026-12-28", weekStartsOn: 1 });
  const period = cyclePeriod("2027-01-01", data);
  const label = root.querySelector(".tasktime-date-label")!;
  const picker = root.querySelector(".tasktime-date-picker")!;
  const full = new Intl.DateTimeFormat(undefined, { day: "numeric", month: "short", year: "numeric" });
  const short = new Intl.DateTimeFormat(undefined, { day: "numeric", month: "short" });
  const start = new Date(2026, 11, 28), end = new Date(2027, 0, 24);
  const range = full.formatRange(start, end);
  const compact = short.format(start) + " – " + short.format(end);
  Object.defineProperty(label, "scrollWidth", { get: () => label.textContent === range ? 180 : label.textContent === compact ? 120 : 90 });
  for (const [width, caption] of [[200, range], [130, compact], [95, short.formatRange(start, end).replace(/\s*–\s*/u, "–")], [200, range]] as const) {
    label.clientWidth = width;
    updatePeriodNav(root as unknown as HTMLElement, "2027-01-01", "cycle", period, "weeks");
    expect(label.textContent).toBe(caption);
    expect(picker.value).toBe("2027-01-01");
    expect(picker.attrs["aria-label"]).toContain(range);
  }
  updatePeriodNav(root as unknown as HTMLElement, "2027-01-15", "cycle", period, "weeks");
  expect(label.textContent).toBe(range);
  expect(picker.value).toBe("2027-01-15");
});

it("uses the shared date controls in Cycle and keeps the period menu separate", () => {
  const { root, data, view } = cycleFixture();
  expect(root.querySelector(".tasktime-period-name")!.textContent).toBe("12 weeks");
  expect(root.querySelector(".tasktime-date-label")!.textContent).toContain("2026");
  const picker = root.querySelector(".tasktime-date-picker")!;
  picker.value = "2027-04-03";
  picker.onchange!();
  expect(root.querySelector(".tasktime-all-day")).toBeNull();
  expect(root.querySelector(".tasktime-cycle-open")!.attrs["aria-label"]).toBe("Open day");
  data.cyclePeriod = "quarter";
  view.refresh();
  expect(root.querySelector(".tasktime-date-label")!.textContent).toBe("Q2 · 2027");
  root.querySelector(".tasktime-next-period")!.onclick!();
  expect(root.querySelector(".tasktime-date-label")!.textContent).toBe("Q3 · 2027");
  expect(root.querySelector(".tasktime-cycle-period")).toBeTruthy();
  root.querySelector(".tasktime-today")!.onclick!();
  expect(root.querySelector(".tasktime-today")!.attrs["aria-current"]).toBe("date");
});

it.each(["week", "cycle"])("folds day lists individually and together in %s without changing notes", mode => {
  const { root, weeks, view, plugin } = cycleFixture({ cyclePanelMode: "tasks" });
  if (mode === "week") view.showPlanner("week-list");
  else weeks()[0].onclick!();
  const toggles = () => root.querySelectorAll(".tasktime-list-day-toggle");
  const all = (label: string) => root.all().find(n => n.attrs["aria-label"] === label)!;
  expect(toggles()).toHaveLength(7);
  all("Collapse all days").onclick!();
  expect(toggles().every(b => b.attrs["aria-expanded"] === "false")).toBe(true);
  toggles()[6].onclick!();
  view.refresh();
  expect(toggles().filter(b => b.attrs["aria-expanded"] === "true")).toEqual([toggles()[6]]);
  all("Collapse all days").onclick!();
  all("Expand all days").onclick!();
  expect(toggles().every(b => b.attrs["aria-expanded"] === "true")).toBe(true);
  expect(plugin.syncDay).not.toHaveBeenCalled();
});

it.each(["week", "cycle"])("folds the weekly note together with visible days in %s", mode => {
  const { root, view, plugin, data } = cycleFixture({ cyclePanelMode: "tasks" });
  Object.assign(plugin, { getWeeklyTasks: () => [], getWeeklyError: () => undefined });
  data.weeklyTasksEnabled = true;
  if (mode === "week") view.showPlanner("week-list");
  else view.refresh();
  const all = (label: string) => root.all().find(n => n.attrs["aria-label"] === label)!;
  const weekly = () => root.querySelector(".tasktime-weekly-note-body");
  expect(weekly()).toBeTruthy();
  all("Collapse all tasks").onclick!();
  expect(weekly()).toBeNull();
  expect(root.querySelectorAll(".tasktime-list-day-body").every(n => n.hidden)).toBe(true);
  all("Expand all tasks").onclick!();
  expect(weekly()).toBeTruthy();
  expect(root.querySelectorAll(".tasktime-list-day-body").every(n => !n.hidden)).toBe(true);
  data.hideWeeklyNoteTasks = true;
  view.refresh();
  expect(all("Collapse all days")).toBeTruthy();
});

it("opens Weekly Tasks directly, changes weeks and returns to the overview without reloading", () => {
  const { root, weeks, plugin } = cycleFixture({ hideCyclePanel: true });
  const control = (key: string) => root.all().find(node => node.attrs["data-tt-nav"] === "cycle-" + key)!;
  control("tasks").onclick!();
  expect(root.querySelectorAll(".tasktime-week-task-day")).toHaveLength(7);
  const picker = control("week-picker");
  expect(picker.children).toHaveLength(12);
  picker.value = picker.children[11].value;
  picker.onchange!();
  expect(weeks()[11].attrs["aria-pressed"]).toBe("true");
  control("overview").onclick!();
  expect(weeks()[11].attrs["aria-pressed"]).toBe("true");
  expect(root.querySelector(".tasktime-week-task-day")).toBeNull();
  weeks()[11].onclick!();
  expect(root.querySelector(".tasktime-cycle-panel-head")!.children[0].textContent).toContain(" – ");
  expect(plugin.syncDays).toHaveBeenCalledOnce();
});

it("keeps Cycle block totals in the expandable time strip", () => {
  const { root, view } = cycleFixture({ timeBlocksEnabled: true, showCycleBlocks: true });
  const strip = () => root.querySelector(".tasktime-cycle-stats")! as Node & { open: boolean };
  const controls = root.querySelector(".tasktime-cycle-controls")!;
  expect(controls.children[0]).toBe(strip());
  expect(controls.children[1]).toBe(root.querySelector(".tasktime-cycle-head"));
  const shortcuts = root.querySelector(".tasktime-actions")!.querySelectorAll(".tasktime-visibility-shortcut");
  expect(shortcuts.at(-1)?.classList.contains("tasktime-blocks-toggle")).toBe(true);
  expect(strip().open).toBe(false);
  expect(strip().querySelector(".tasktime-cycle-blocks")!.textContent).toContain("reserved");
  const summary = strip().querySelector(".tasktime-block-summary")!;
  (summary.onclick as unknown as (event: { preventDefault(): void }) => void)({ preventDefault() {} });
  view.refresh();
  expect(strip().open).toBe(true);
  expect(strip().querySelector(".tasktime-block-summary")).toBe(summary);
  const picker = root.querySelector(".tasktime-cycle-metric")!;
  const modes = root.querySelector(".tasktime-cycle-views")!;
  modes.children[1].onclick!();
  expect(root.querySelector(".tasktime-cycle-metric")).toBe(picker);
  expect(root.querySelector(".tasktime-cycle-views")!.children[1]).toBe(modes.children[1]);
  expect(modes.children[1].attrs["aria-pressed"]).toBe("true");
});

it("filters long Cycle grids by a secondary category from the legend and restores all dates", () => {
  const { root, view, plugin, cells, weeks } = cycleFixture({ activityColorsEnabled: true, cycleWeeks: 12 });
  Object.assign(plugin, { getPlan: (day: string) => day === "2026-12-07" ? [
    { name: "Plan #task/work", start: 600, duration: 120 },
    { name: "Call #task/meeting", start: 720, duration: 30 },
  ] : [] });
  const metric = root.querySelector(".tasktime-cycle-metric")!;
  metric.value = "weekly";
  metric.onchange!();
  const meeting = () => root.querySelector(".tasktime-week-legend")!.children.find(n => n.textContent === "Meeting")!;
  meeting().onclick!();
  expect(cells()[0].attrs.title).toContain("Meeting 30m");
  expect(cells()[0].querySelector(".tasktime-cycle-amount")!.textContent).toBe("30m");
  expect(cells()[0].querySelector(".tasktime-cycle-compact-hours")!.textContent).toBe("30m");
  expect(cells()[0].querySelector(".tasktime-cycle-dots")!.children).toHaveLength(1);
  expect(cells()[1].querySelector(".tasktime-cycle-amount")).toBeNull();
  expect(weeks()[0].attrs["aria-label"]).toContain("Meeting 30m · 20%");
  expect(weeks()[1].attrs["aria-label"]).toContain("Meeting 0m · —");
  view.refresh();
  expect(meeting().attrs["aria-pressed"]).toBe("true");
  expect(metric.value).toBe("weekly");
  meeting().onclick!();
  expect(cells()[0].attrs.title).toContain("Scheduled 2h 30m");
  expect(cells()[0].querySelector(".tasktime-cycle-dots")!.children).toHaveLength(2);
  expect(root.querySelector(".is-category-filtered")).toBeNull();
});

it("filters uncategorized hours with hidden week numbers and clears the filter when switching metrics", () => {
  const { root, plugin, cells } = cycleFixture({ activityColorsEnabled: true, cycleWeeks: 1,
    excludeCycleWeekends: true, hideCycleWeekNumbers: true, showCycleActivityDots: false });
  Object.assign(plugin, { getPlan: () => [
    { name: "Plan #task/work", start: 600, duration: 90 },
    { name: "Call", start: 720, duration: 30 },
  ] });
  const metric = root.querySelector(".tasktime-cycle-metric")!;
  metric.value = "weekly";
  metric.onchange!();
  root.querySelector(".tasktime-week-legend")!.children.find(n => n.textContent === "Uncategorized")!.onclick!();
  expect(cells()[0].attrs.title).toContain("Uncategorized 30m");
  expect(root.querySelector(".tasktime-cycle-dots")).toBeNull();
  expect(root.querySelector(".tasktime-week-summary")!.attrs.title).toContain("Uncategorized 2h 30m · 25%");
  metric.value = "categories";
  metric.onchange!();
  expect(cells()[0].attrs.title).toContain("Work 1h 30m");
  metric.value = "weekly";
  metric.onchange!();
  expect(root.querySelector(".is-category-filtered")).toBeNull();
});

it("groups Cycle measures and ranks the selected week's categories by included scheduled minutes", () => {
  const { root, weeks, plugin, cells } = cycleFixture({ activityColorsEnabled: true, cycleWeeks: 2, excludeCycleWeekends: true });
  Object.assign(plugin, { getPlan: (day: string) => {
    const task = (name: string, start: number, duration: number) => ({ name, start, duration });
    if (day === "2026-12-07") return [task("#task/work", 540, 90), task("#task/meeting", 600, 60)];
    if (day === "2026-12-12") return [task("Weekend", 540, 240)];
    if (day === "2026-12-14") return [task("Other", 540, 180)];
    return [];
  } });
  const metric = () => root.querySelector(".tasktime-cycle-metric")!;
  expect(weeks().every(week => week.children.length === 1 && week.attrs.title.includes("–"))).toBe(true);
  expect(root.querySelector(".tasktime-cycle-overview")!.querySelector(".tasktime-cycle-totals")!.children
    .map(item => item.children[0].textContent)).toEqual(["Scheduled", "Available", "Tasks done"]);
  expect(metric().children.map(n => n.attrs.label)).toEqual(["Time", "Compare categories"]);
  expect(metric().children[1].children.map(n => n.textContent)).toEqual(["Weekly distribution", "Dominant category"]);
  metric().value = "categories";
  metric().onchange!();
  expect(cells()[0].attrs.title).toContain("Work 1h 30m");
  metric().value = "weekly";
  metric().onchange!();
  const bars = root.querySelectorAll(".tasktime-cycle-mix");
  expect(bars).toHaveLength(2);
  expect(bars[0].children.map(part => part.style["--tt-weight"])).toEqual(["90", "30"]);
  const summaries = () => root.querySelectorAll(".tasktime-week-summary");
  expect(summaries()[0].attrs.title).toContain("2h scheduled");
  const values = (i: number) => weeks()[i].querySelector(".tasktime-week-value")!.children.map(n => n.querySelector(".tasktime-full-time")?.textContent ?? n.textContent);
  expect(values(0)).toEqual(["2h"]);
  expect(summaries()[1].attrs.title).toContain("+50% vs previous week");
  summaries()[0].onclick!();
  expect(summaries()[0].attrs["aria-expanded"]).toBe("true");
  const panel = () => root.querySelector(".tasktime-cycle-panel")!;
  panel().querySelector(".tasktime-cycle-category")!.onclick!();
  expect(values(0)).toEqual(["1h 30m", "75%"]);
  expect(values(1)).toEqual(["0m", "0%"]);
  expect(summaries()[0].querySelector(".is-remainder")!.style["--tt-weight"]).toBe("30");
  expect(summaries()[1].querySelector(".is-remainder")!.style["--tt-weight"]).toBe("180");
  const legend = root.querySelector(".tasktime-week-legend")!;
  legend.scrollLeft = 80;
  legend.children.find(n => n.textContent === "Work")!.onclick!();
  expect(root.querySelector(".tasktime-week-legend")?.scrollLeft).toBe(80);
  expect(values(0)).toEqual(["2h"]);
  expect(summaries()[0].querySelector(".is-remainder")).toBeNull();
  expect(panel().querySelectorAll(".tasktime-cycle-category").map(n => n.textContent)).toEqual(["Work", "Meeting"]);
  expect(panel().querySelectorAll(".tasktime-cycle-share").map(n => n.textContent)).toEqual(["75%", "25%"]);
  weeks()[1].onclick!();
  expect(panel().all().some(n => n.textContent.includes("(+50%)"))).toBe(true);
  expect(panel().querySelector(".tasktime-cycle-category")!.textContent).toBe("Uncategorized");
  expect(panel().querySelector(".tasktime-cycle-share")!.textContent).toBe("100%");
  expect(root.querySelector(".tasktime-cycle-stats")!.all().some(n => n.textContent === "Available")).toBe(true);
});

it.each(["grid", "calendar"])("restores %s day context across Insights and closes directly to Overview", cycleLayout => {
  const { root, cells, plugin, data, view } = cycleFixture({ cycleLayout, cyclePanelMode: "tasks" });
  const nav = (name: string) => root.all().find(n => n.attrs["data-tt-nav"] === "cycle-" + name);
  expect(nav("insights")).toBeUndefined();
  Object.assign(plugin, { syncInsightDays: vi.fn(() => new Promise(() => {})) });
  data.timeInsightsEnabled = true;
  view.refresh();
  cells()[4].onclick!();
  const panel = () => root.querySelector(".tasktime-cycle-panel")!;
  panel().scrollTop = 78;
  nav("insights")!.onclick!();
  expect(nav("insights")!.attrs["aria-pressed"]).toBe("true");
  nav("overview")!.onclick!();
  expect(cells()[4].attrs["aria-pressed"]).toBe("true");
  expect(panel().scrollTop).toBe(0);
  nav("tasks")!.onclick!();
  expect(panel().scrollTop).toBe(78);
  root.all().find(n => n.attrs["aria-label"] === "Clear selection")!.onclick!();
  expect(nav("overview")!.attrs["aria-pressed"]).toBe("true");
  expect(cells().some(cell => cell.attrs["aria-pressed"] === "true")).toBe(false);
  expect(root.querySelectorAll(".tasktime-week-task-day")).toHaveLength(0);
});

it("restores Insights scroll and comparison after the loading state", async () => {
  const { root, plugin } = cycleFixture({ timeInsightsEnabled: true });
  Object.assign(plugin, { syncInsightDays: () => Promise.resolve() });
  const nav = (key: string) => root.all().find(n => n.attrs["data-tt-nav"] === key)!;
  nav("cycle-insights").onclick!();
  await Promise.resolve();
  const compare = nav("insight-compare");
  compare.value = "year";
  compare.onchange!();
  await Promise.resolve();
  root.querySelector(".tasktime-insights")!.scrollTop = 123;
  nav("cycle-overview").onclick!();
  nav("cycle-insights").onclick!();
  root.querySelector(".tasktime-insights")!.scrollTop = 0;
  await Promise.resolve();
  expect(nav("insight-compare").value).toBe("year");
  expect(root.querySelector(".tasktime-insights")!.scrollTop).toBe(123);
});

it("updates the Cycle calculation preferences from the summary", () => {
  const { root, data, plugin } = cycleFixture({ timeBlocksEnabled: true, dayHoursEnabled: true,
    showCycleBlocks: true, excludeCycleWeekends: false });
  const find = (name: string) => root.querySelector(".tasktime-cycle-calculations")!.all()
    .find(n => n.attrs["data-tt-nav"] === "cycle-" + name)!;
  const range = find("range");
  range.value = "day-hours";
  range.onchange!();
  find("weekends").onclick!();
  find("blocks").onclick!();
  expect(configuration(data)).toMatchObject({ cycleRange: "day-hours", excludeCycleWeekends: true, showCycleBlocks: false });
  expect(plugin.persist).toHaveBeenCalledTimes(3);
});

it("loads comparison notes only on demand and ignores late responses when navigating", async () => {
  const { root, view, data, plugin } = cycleFixture({ cycleWeeks: 2 });
  const pending: (() => void)[] = [];
  const read = vi.fn((_dates: Iterable<string>, _active: () => boolean) => new Promise<void>(resolve => pending.push(resolve)));
  Object.assign(plugin, { syncInsightDays: read });
  const button = () => root.all().find(n => n.attrs["data-tt-nav"] === "insights");
  expect(button()).toBeUndefined();
  data.timeInsightsEnabled = true;
  view.refresh();
  expect(read).not.toHaveBeenCalled();
  button()!.onclick!();
  view.showPlanner("previous");
  expect(pending).toHaveLength(2);
  expect(read.mock.calls.map(([, active]) => active())).toEqual([false, true]);
  pending[0]();
  await Promise.resolve();
  expect(root.querySelector(".tasktime-insight-cards")).toBeNull();
  pending[1]();
  await Promise.resolve();
  expect(root.querySelector(".tasktime-insight-cards")).toBeTruthy();
  data.timeInsightsEnabled = false;
  view.refresh();
  expect(root.querySelector(".tasktime-insights")).toBeNull();
  expect(root.querySelector(".tasktime-cycle-grid")).toBeTruthy();
});

it("keeps full-cycle availability while comparing elapsed days and sorting by absolute change", async () => {
  vi.useFakeTimers();
  try {
    vi.setSystemTime(new Date(2026, 11, 9, 12));
    const { root, plugin } = cycleFixture({ cycleWeeks: 2, activityColorsEnabled: true, timeInsightsEnabled: true,
      excludeCycleWeekends: false, dayHoursEnabled: false });
    Object.assign(plugin, {
      syncInsightDays: () => Promise.resolve(),
      getPlan: (date: string) => [
        { id: "a", name: "Write #task/work", start: 540, duration: 90 },
        { id: "b", name: "Walk #task/health", start: 660, duration: date < "2026-12-07" ? 90 : 30 },
      ],
    });
    const control = (key: string) => root.all().find(n => n.attrs["data-tt-nav"] === key)!;
    control("insights").onclick!();
    await Promise.resolve();
    expect(control("insight-compare").value).toBe("progress");
    const metrics = () => root.querySelector(".tasktime-insight-cards")!.children.map(n => n.children[1].textContent);
    expect(metrics()).toEqual(["6h", "254h", "0%"]);
    expect(control("insight-row-0").children[0].textContent).toBe("Work");
    control("insight-sort").value = "change";
    control("insight-sort").onchange!();
    expect(control("insight-row-0").children[0].textContent).toBe("Health");
    control("insight-compare").value = "full";
    control("insight-compare").onchange!();
    await Promise.resolve();
    expect(metrics()).toEqual(["28h", "254h", "0%"]);
  } finally { vi.useRealTimers(); }
});

it("applies a range once and compares averages across unequal counted days", async () => {
  const { root, plugin } = cycleFixture({ cycleWeeks: 2, timeInsightsEnabled: true, excludeCycleWeekends: true, weekendDays: [0, 6] });
  const sync = vi.fn(() => Promise.resolve());
  Object.assign(plugin, { syncInsightDays: sync, getPlan: (date: string) => date === "2026-12-04" || date === "2026-12-07"
    ? [{ id: "x", name: "Write", start: 540, duration: 60 }] : [] });
  const control = (key: string) => root.all().find(n => n.attrs["data-tt-nav"] === "insight-" + key)!;
  root.all().find(n => n.attrs["data-tt-nav"] === "insights")!.onclick!();
  await Promise.resolve();
  control("compare").value = "range";
  control("compare").onchange!();
  await Promise.resolve();
  const apply = async (start: string, end: string) => {
    control("start").value = start;
    control("end").value = end;
    control("apply").onclick!();
    await Promise.resolve();
  };
  const before = sync.mock.calls.length;
  await apply("2026-12-05", "2026-12-03");
  expect(root.querySelector(".tasktime-insight-error")!.textContent).toContain("End date");
  expect(sync.mock.calls.length).toBe(before);
  await apply("2026-12-03", "2026-12-06");
  expect(sync.mock.calls.length).toBe(before + 1);
  const rows = () => root.querySelector(".tasktime-insight-daily")!.children.map(row => row.children.map(n => n.textContent));
  expect(rows()[1]).toEqual(["Counted days", "10", "2"]);
  expect(rows()[2]).toEqual(["Avg per counted day", "6m", "30m"]);
  await apply("2026-12-05", "2026-12-06");
  expect(rows()[1][2]).toBe("0");
  expect(rows()[2][2]).toBe("—");
});

it("loads only missing history dates, updates the chart locally and invalidates edited dates", async () => {
  const { view, root, plugin } = cycleFixture({ cycleWeeks: 2, timeInsightsEnabled: true, activityColorsEnabled: true });
  const sync = vi.fn((dates: Iterable<string>) => Promise.resolve([...dates]));
  let earlier = 45;
  Object.assign(plugin, { syncInsightDays: sync, getPlan: (date: string) => [
    { id: "a", start: 540, duration: date < "2026-11-23" ? earlier : 60, name: "Write #task/work" },
    { id: "b", start: 660, duration: 30, name: "Walk #task/health" },
  ] });
  const control = (key: string) => root.all().find(n => n.attrs["data-tt-nav"] === key)!;
  control("insights").onclick!();
  await Promise.resolve();
  await Promise.resolve();
  control("insight-compare").value = "full";
  control("insight-compare").onchange!();
  await Promise.resolve();
  await Promise.resolve();
  expect(root.querySelector(".tasktime-trend")).toBeNull();
  const before = sync.mock.calls.length;
  control("insight-history").onclick!();
  await Promise.resolve();
  await Promise.resolve();
  expect([...sync.mock.calls[before][0]]).toHaveLength(56);
  expect(root.querySelectorAll(".tasktime-trend-bar")).toHaveLength(6);
  expect(root.querySelector(".tasktime-observations")).toBeTruthy();
  control("insight-row-0").onclick!();
  expect(root.querySelector(".tasktime-trend")!.attrs["aria-label"]).toBe("Work");
  control("insight-point-0").onclick!();
  const initial = root.querySelector(".tasktime-trend-value")!.textContent;
  earlier = 10;
  view.refresh(new Set(["2026-10-19"]));
  expect(root.querySelector(".tasktime-trend-value")!.textContent).not.toBe(initial);
  control("insight-unit").value = "percent";
  control("insight-unit").onchange!();
  expect(root.querySelector(".tasktime-trend-value")!.textContent).toContain("25%");
  expect(sync.mock.calls).toHaveLength(before + 1);
});

it("batches six years of history without rereading either comparison year", async () => {
  const { root, plugin, view } = cycleFixture({ cyclePeriod: "year", timeInsightsEnabled: true });
  view.showPlanner("next");
  view.showPlanner("next");
  const batches: string[][] = [];
  Object.assign(plugin, { syncInsightDays: (days: Iterable<string>) => {
    batches.push([...days]);
    return Promise.resolve();
  } });
  const control = (key: string) => root.all().find(n => n.attrs["data-tt-nav"] === key)!;
  control("insights").onclick!();
  await Promise.resolve();
  control("insight-compare").value = "full";
  control("insight-compare").onchange!();
  await Promise.resolve();
  const comparison = batches.at(-1)!;
  batches.length = 0;
  control("insight-history").onclick!();
  await vi.waitFor(() => expect(root.querySelectorAll(".tasktime-trend-bar")).toHaveLength(6));
  expect(batches.every(batch => batch.length <= 120)).toBe(true);
  expect(batches.flat()).toHaveLength(1461);
  expect(new Set([...comparison, ...batches.flat()]).size).toBe(2192);
});

it("cancels stale trend reads and allows retry without hiding the comparison", async () => {
  const { root, plugin } = cycleFixture({ cycleWeeks: 2, timeInsightsEnabled: true });
  Object.assign(plugin, { syncInsightDays: () => Promise.resolve() });
  const control = (key: string) => root.all().find(n => n.attrs["data-tt-nav"] === key)!;
  control("insights").onclick!();
  await Promise.resolve();
  await Promise.resolve();
  let active = () => false;
  Object.assign(plugin, { syncInsightDays: (_days: Iterable<string>, check: () => boolean) => {
    active = check;
    return Promise.reject(new Error("read failure"));
  } });
  control("insight-history").onclick!();
  expect(active()).toBe(true);
  control("insight-history").onclick!();
  expect(active()).toBe(false);
  await Promise.resolve();
  await Promise.resolve();
  control("insight-history").onclick!();
  await Promise.resolve();
  await Promise.resolve();
  expect(root.querySelector(".tasktime-insight-cards")).toBeTruthy();
  Object.assign(plugin, { syncInsightDays: () => Promise.resolve() });
  root.all().find(n => n.textContent === "Retry")!.onclick!();
  await Promise.resolve();
  await Promise.resolve();
  expect(root.querySelectorAll(".tasktime-trend-bar")).toHaveLength(6);
});

it("shows activity details and compares category hours, fractional blocks and shares", async () => {
  const { root, plugin } = cycleFixture({ cycleWeeks: 2, activityColorsEnabled: true, timeInsightsEnabled: true });
  Object.assign(plugin, {
    syncInsightDays: () => Promise.resolve(),
    getPlan: (day: string) => day === "2026-12-07" ? [
      { id: "a", name: "Write #task/work", start: 540, duration: 90 },
      { id: "b", name: "Walk #task/health", start: 660, duration: 30 },
    ] : day === "2026-11-30" ? [{ id: "c", name: "Read #task/work", start: 540, duration: 30 }] : [],
  });
  const control = (key: string) => root.all().find(n => n.attrs["data-tt-nav"] === key)!;
  control("insights").onclick!();
  await Promise.resolve();
  const row = () => control("insight-row-0");
  const values = () => row().children.map(n => n.textContent);
  expect(values()).toEqual(["Work", "1h 30m", "30m", "+1h"]);
  expect(root.querySelector(".tasktime-insight-cards")!.children).toHaveLength(3);
  control("insight-capacity").onclick!();
  expect(root.querySelector(".tasktime-insight-details")!.all().map(n => n.textContent)).toContain("Elapsed");
  expect(root.querySelectorAll(".tasktime-insight-track").map(track => track.children.map(n => n.style["--tt-weight"])))
    .toEqual([["90", "30"], ["30"]]);
  row().onclick!();
  const details = root.querySelector(".tasktime-insight-list")!.all().map(n => n.textContent);
  expect(details).toEqual(expect.arrayContaining(["Write · Work", "Read · Work"]));
  const unit = () => control("insight-unit");
  unit().value = "blocks";
  unit().onchange!();
  expect(values()).toEqual(["Work", "1.5 blk", "0.5 blk", "+1 blk"]);
  unit().value = "percent";
  unit().onchange!();
  expect(values()).toEqual(["Work", "75%", "100%", "−25 pp"]);
  expect(root.querySelector(".tasktime-insight-track")!.children[1].classList.contains("is-muted")).toBe(true);
  control("insight-compare").value = "custom";
  control("insight-compare").onchange!();
  expect(control("insight-date").attrs.max).toBe("2026-12-06");
  control("insight-compare").value = "year";
  control("insight-compare").onchange!();
  await Promise.resolve();
  expect(control("insight-compare").value).toBe("year");
  expect(control("insight-date")).toBeUndefined();
});

it.each(["grid", "calendar"])("keeps Cycle mode independent of week and day selection in %s", cycleLayout => {
  const { root, data, weeks, cells } = cycleFixture({ cycleLayout, cycleWeeks: 2, activityColorsEnabled: true });
  const panel = () => root.querySelector(".tasktime-cycle-panel")!;
  const mode = (key: string) => root.all().find(n => n.attrs["data-tt-nav"] === "cycle-" + key)!;
  expect(data.cyclePanelMode).toBe("overview");
  expect(configuration({ cyclePanelMode: "unknown" }).cyclePanelMode).toBe("overview");
  weeks()[1].onclick!();
  expect(panel().querySelector(".tasktime-week-task-day")).toBeNull();
  expect(panel().all().some(n => n.textContent.includes("Scheduled vs previous week"))).toBe(true);
  mode("tasks").onclick!();
  expect(weeks()[1].attrs["aria-pressed"]).toBe("true");
  expect(panel().querySelectorAll(".tasktime-week-task-day")).toHaveLength(7);
  expect(panel().querySelector(".tasktime-cycle-totals")).toBeNull();
  cells()[8].onclick!();
  expect(panel().querySelector(".tasktime-all-day")).toBeTruthy();
  expect(panel().querySelector(".tasktime-week-task-day")).toBeNull();
  mode("overview").onclick!();
  expect(cells()[8].attrs["aria-pressed"]).toBe("true");
  expect(panel().querySelector(".tasktime-all-day")).toBeNull();
  expect(panel().all().some(n => n.textContent.includes("Scheduled vs previous day"))).toBe(true);
  mode("tasks").onclick!();
  expect(cells()[8].attrs["aria-pressed"]).toBe("true");
  cells()[8].onclick!();
  expect(mode("overview").attrs["aria-pressed"]).toBe("true");
  expect(panel().querySelectorAll(".tasktime-week-task-day")).toHaveLength(0);
  mode("tasks").onclick!();
  const restored = cycleFixture(configuration(data));
  expect(restored.root.querySelectorAll(".tasktime-week-task-day")).toHaveLength(7);
  mode("overview").onclick!();
  expect(panel().querySelector(".tasktime-cycle-week-picker")).toBeNull();
});

it("keeps exact availability distinct from block counts in all three strips including the calendar month", () => {
  vi.useFakeTimers();
  try {
    vi.setSystemTime(new Date(2026, 11, 7, 12, 30));
    const { root, view, plugin } = cycleFixture({
      timeBlocksEnabled: true, showCycleBlocks: true, blockDuration: 60, cycleBlockDuration: 60,
      cycleWeeks: 1, excludeCycleWeekends: true, weekBlockScope: "workweek",
      weekStartsOn: 1, dayHoursEnabled: true, startHour: 9, endHour: 17, hideOutsideHours: true, cycleRange: "day-hours",
    });
    Object.assign(plugin, { getPlan: (date: string) => date === "2026-12-07" ? [
      { id: "a", name: "Call", start: 720, duration: 45 },
      { id: "b", name: "Review", start: 740, duration: 20 },
    ] : [] });
    for (const [mode, position, free, evening, later] of [
      ["day", "Block 4/8", "4h 15m", "8/8 blocks", "0h"],
      ["week", "Block 4/40", "36h 15m", "8/40 blocks", "32h"],
      ["month", "Block 36/184", "148h 15m", "40/184 blocks", "144h"],
      ["cycle", "Block 4/40", "36h 15m", "8/40 blocks", "32h"],
    ]) {
      plugin.data.cyclePeriod = mode === "month" ? "month" : "weeks"; Object.assign(view, { mode: mode === "month" ? "cycle" : mode, date: "2026-12-07" });
      vi.setSystemTime(new Date(2026, 11, 7, 12, 30));
      view.refresh();
      expect(root.querySelector(".tasktime-block-ordinal")?.textContent, mode).toBe(position);
      expect(root.querySelector(".tasktime-block-left")?.textContent, mode).toBe(free + " available");
      expect(root.querySelector(".tasktime-block-ahead")?.children[1].textContent, mode).toBe("15m");
      expect(root.querySelector(".tasktime-block-scheduled")?.children[1].textContent, mode).toBe("45m");
      vi.setSystemTime(new Date(2026, 11, 7, 21));
      view.refresh();
      expect(root.querySelector(".tasktime-block-ordinal")?.textContent, mode).toBe(evening);
      expect(root.querySelector(".tasktime-block-left")?.textContent, mode).toBe(later + " available");
    }
  } finally { vi.useRealTimers(); }
});

it.each(["grid", "calendar"])("ranks Cycle activity dots separately from checkbox status in %s", cycleLayout => {
  const { plugin, view, cells, data } = cycleFixture({ cycleLayout, activityColorsEnabled: true, cycleWeeks: 1 });
  Object.assign(plugin, {
    getPlan: () => [
      { name: "#task/meeting", plainBullet: true, start: 540, duration: 20 },
      { name: "#task/work", plainBullet: true, start: 600, duration: 60 },
      { name: "#task/work", plainBullet: true, start: 700, duration: 30 },
    ],
    getAllDay: () => [{ name: "Other", done: true }],
  });
  view.refresh();
  const dots = () => cells()[0].querySelector(".tasktime-cycle-dots")!.children.map(node => node.style["--tt-dot"]);
  expect(dots()).toEqual(["#task/work", "#task/meeting"].map(tag => data.activityColors.find(rule => rule.tag === tag)!.color).concat("var(--text-muted)"));
  expect(cells()[0].attrs.title).toContain("1 of 1 tasks done");
  const title = cells()[0].attrs.title;
  data.showCycleActivityDots = false;
  view.refresh();
  expect(cells()[0].querySelector(".tasktime-cycle-dots")).toBeNull();
  expect(cells()[0].attrs.title).toBe(title);
  expect(cells()[0].classList.contains("all-done") || !!cells()[0].querySelector(".all-done")).toBe(true);
  data.showCycleActivityDots = true;
  expect(cells()[0].attrs.title).toContain("available");
  data.activityColorsEnabled = false;
  view.refresh();
  expect(dots()).toEqual(["var(--text-muted)"]);
});

it.each(["grid", "calendar"])("uses date and week selection with an optional continuous agenda in %s", cycleLayout => {
  const { root, view, cells, weeks, data } = cycleFixture({ cycleLayout, cyclePanelMode: "tasks", cyclePeriod: "year" });
  const scope = (key: string) => root.all().find(n => n.attrs["data-tt-nav"] === "cycle-scope-" + key)!;
  expect(scope("day")).toBeUndefined();
  expect(scope("week")).toBeUndefined();
  expect(scope("period")).toBeUndefined();
  cells()[10].onclick!();
  expect(root.querySelector(".tasktime-week-task-day")).toBeNull();
  data.continuousCycleAgenda = !data.continuousCycleAgenda;
  view.refresh();
  expect(root.querySelectorAll(".tasktime-cycle-agenda-day")).toHaveLength(365);
  expect(root.querySelectorAll(".tasktime-task-list-header").length).toBeLessThan(30);
  cells()[0].onclick!();
  expect(scope("period")).toBeUndefined();
  expect(root.querySelector(".is-agenda-focus")!.attrs["data-agenda-date"]).toBe("2026-01-01");
  weeks()[0].onclick!();
  expect(root.querySelector(".tasktime-cycle-week-picker")).toBeTruthy();
  expect(root.querySelectorAll(".tasktime-week-task-day")).toHaveLength(4);
  expect(root.querySelectorAll(".tasktime-cycle-agenda-day")).toHaveLength(361);
  expect(data.continuousCycleAgenda).toBe(true);
  data.continuousCycleAgenda = !data.continuousCycleAgenda;
  view.refresh();
  expect(data.continuousCycleAgenda).toBe(false);
  expect(root.querySelector(".tasktime-cycle-agenda-day")).toBeNull();
  view.showPlanner("cycle-month");
  expect(data.cyclePeriod).toBe("month");
  expect(cells()).toHaveLength(31);
  cells()[0].onkeydown!({ key: "ArrowLeft", preventDefault() {}, stopPropagation() {} });
  expect(cells().at(-1)!.attrs["data-cycle-date"]).toBe("2025-12-31");
  expect(cells().at(-1)!.attrs["aria-pressed"]).toBe("true");
  view.showPlanner("month");
  expect(cells()).toHaveLength(31);
});

it("imports old Month settings without overriding active Cycle preferences", () => {
  const old = { monthLayout: "compact", continuousMonthAgenda: true, showMonthWeeks: false,
    blockDurations: { month: 15 }, timeBlockCalculationRanges: { month: "day-hours" }, excludeMonthBlockWeekends: false };
  // 0.7.32 predated the Month layout picker.
  expect(configuration({ continuousMonthAgenda: true, showMonthWeeks: true })).toMatchObject({
    cycleLayout: "calendar", cyclePeriod: "month", continuousCycleAgenda: true, showCycleWeekNumbers: true,
  });
  const imported = configuration(old);
  expect(imported).toMatchObject({ cycleEnabled: true, cycleLayout: "calendar", continuousCycleAgenda: true,
    cyclePeriod: "month", cyclePanelMode: "tasks", hideCycleWeekNumbers: true, cycleBlockDuration: 15,
    cycleRange: "day-hours", excludeCycleWeekends: false });
  expect(configuration(imported)).toEqual(imported);
  const explicit = { cycleLayout: "grid", continuousCycleAgenda: true, cyclePeriod: "quarter", cycleRange: "full-day",
    cycleBlockDuration: 30, hideCycleWeekNumbers: false, excludeCycleWeekends: true, showCycleBlocks: false };
  expect(configuration({ ...old, ...explicit })).toMatchObject(explicit);
  expect(configuration({ monthLayout: "detailed", continuousMonthAgenda: false, showMonthWeeks: true,
    blockDurations: { month: 0 } })).toMatchObject({ cycleLayout: "calendar", continuousCycleAgenda: false,
    showCycleWeekNumbers: true, showCycleBlocks: false });
});

it.each(["grid", "calendar"])("preserves monthly navigation and shows daily free blocks in %s", cycleLayout => {
  vi.useFakeTimers();
  try {
    vi.setSystemTime(new Date(2026, 11, 1, 12));
    const { plugin, root, view, data } = cycleFixture({ cycleLayout, cyclePeriod: "month", dayHoursEnabled: true,
      timeBlocksEnabled: true, cycleBlockDuration: 60, hideOutsideHours: false, startHour: 9, endHour: 17 });
    const date = (day: string) => root.all().find(n => n.attrs["data-cycle-date"] === day)!;
    const tip = () => date("2026-12-09").attrs.title;
    expect(tip()).toContain("24 free of 24 remaining");
    root.querySelector(".tasktime-hours-toggle")!.onclick!();
    expect(tip()).toContain("8 free of 8 remaining");
    expect(plugin.syncDays).toHaveBeenCalledOnce();
    expect(plugin.syncDays.mock.calls[0][0]).toHaveLength(31);
    expect(date("2026-12-12").attrs.title ?? "").not.toContain("remaining");
    date("2026-12-09").onkeydown!({ key: "ArrowRight", preventDefault() {}, stopPropagation() {} });
    expect(date("2026-12-10").attrs["aria-pressed"]).toBe("true");
    view.showPlanner("next");
    expect(root.querySelector(".tasktime-date-picker")!.value).toBe("2027-01-10");
    data.cycleRange = "full-day";
    view.refresh();
    expect(root.querySelector(".tasktime-hours-toggle")).toBeNull();
    date("2027-01-01").onkeydown!({ key: "ArrowLeft", preventDefault() {}, stopPropagation() {} });
    expect(root.querySelector(".tasktime-date-picker")!.value).toBe("2026-12-31");
  } finally { vi.useRealTimers(); }
});

it("maps retired Cycle Detailed to Calendar and routes the old Month destination to Cycle", () => {
  const { view, data, root } = cycleFixture({ cycleLayout: "detailed", monthLayout: "detailed", cycleTaskScope: "period" });
  expect(data.cycleLayout).toBe("calendar");
  expect(data.continuousCycleAgenda).toBe(false);
  view.showPlanner("month");
  expect(root.querySelector(".tasktime-cycle-calendar")).toBeTruthy();
  expect(data).not.toHaveProperty("monthLayout");
});

it("restores the continuous Cycle agenda and allows cross-week all-day drops from daily plans", async () => {
  const target = vi.spyOn(taskDrag, "bindAllDayTarget");
  try {
    const { plugin, data } = cycleFixture({ cyclePanelMode: "tasks", cyclePeriod: "month", continuousCycleAgenda: true });
    const moves = Object.assign(plugin, { moveTimedToAllDay: vi.fn(), moveTaskToDate: vi.fn() });
    const drop = [...target.mock.calls].reverse().find(call => (call[0] as unknown as Node).classList.contains("tasktime-all-day"))!;
    const dest = drop[1]({ clientX: 0, clientY: 0 })!;
    const entry = { date: "2026-12-01", id: "t", name: "Task" };
    await drop[2]({ ...entry, preserveTime: true }, dest);
    expect(moves.moveTimedToAllDay).toHaveBeenCalledWith(entry.date, entry.id, dest.date, true);
    await drop[2](entry, dest);
    expect(moves.moveTaskToDate).toHaveBeenCalledWith(entry.date, entry.id, dest.date);
    const restored = cycleFixture(configuration(data));
    expect(restored.root.querySelectorAll(".tasktime-cycle-agenda-day")).toHaveLength(31);
  } finally { target.mockRestore(); }
});

it.each(["calendar", "grid"])("limits monthly activity dots to the selected month in %s", cycleLayout => {
  const { root, view, cells, plugin, data } = cycleFixture({
    cycleLayout, cyclePeriod: "month", weekStartsOn: 1, activityColorsEnabled: true,
  });
  Object.assign(plugin, { getPlan: () => [{ id: "daily", name: "Work #task/work", start: 540, duration: 30 }] });
  for (const enabled of [true, false]) {
    data.activityColorsEnabled = enabled;
    view.refresh();
    expect(root.querySelector(".tasktime-cycle-adjacent")).toBeNull();
    expect(root.querySelectorAll(".tasktime-cycle-week")).toHaveLength(5);
    expect(cells()).toHaveLength(31);
    expect(cells().every(cell => cell.querySelector(".tasktime-cycle-dots"))).toBe(true);
  }
});

it.each(["calendar", "grid"])("shows only four weeks and counts only February dates in a four-week February in %s", cycleLayout => {
  const { root, view, cells } = cycleFixture({ cycleLayout, cyclePeriod: "month", timeBlocksEnabled: true,
    excludeCycleWeekends: false, weekStartsOn: 1 });
  view.showPlanner("next");
  view.showPlanner("next");
  expect(cells()).toHaveLength(28);
  expect(root.querySelectorAll(cycleLayout === "calendar" ? ".tasktime-cycle-card-row" : ".tasktime-cycle-row"))
    .toHaveLength(cycleLayout === "calendar" ? 5 : 4); // Calendar includes a weekday header.
  expect(root.querySelector(".tasktime-cycle-blocks")!.textContent).toContain("672 total");
});

it.each(["calendar", "grid"])("keeps a sixth row when the last date needs it in %s", cycleLayout => {
  const { root, view, cells } = cycleFixture({ cycleLayout, cyclePeriod: "month", weekStartsOn: 0 });
  view.showPlanner("next");
  expect(root.querySelectorAll(".tasktime-cycle-week")).toHaveLength(6);
  expect(cells().at(-1)!.attrs["data-cycle-date"]).toBe("2027-01-31");
});

it("moves a Cycle monthly agenda entry within the month without stripping its time", async () => {
  const source = vi.spyOn(taskDrag, "bindAllDaySource"), target = vi.spyOn(taskDrag, "bindAllDayTarget");
  try {
    const { plugin, view } = cycleFixture({ cyclePanelMode: "tasks", cycleLayout: "calendar" });
    Object.assign(view, { date: "2026-12-31" }); view.showPlanner("month");
    const move = vi.fn(async () => true);
    Object.assign(plugin, { moveTaskToDate: move, getPlan: (day: string) => day === "2026-12-31"
      ? [{ id: "timed", name: "Meeting", start: 720, duration: 30, plainBullet: true }] : [] });
    view.refresh();
    const task = source.mock.calls.find(call => call[1].id === "timed")![1];
    expect(task.preserveTime).toBe(true);
    const point = { clientX: 0, clientY: 0 };
    const drop = target.mock.calls.find(call => call[1](point)?.date === "2026-12-30")!;
    const destination = drop[1](point)!;
    expect(destination.preserveTime).toBe(true);
    await drop[2](task, destination);
    expect(move).toHaveBeenCalledWith("2026-12-31", "timed", "2026-12-30");
  } finally { source.mockRestore(); target.mockRestore(); }
});

it.each(["grid", "calendar"])("keeps weeks reachable in monthly %s when week numbers are hidden", cycleLayout => {
  const { root, view, data, cells } = cycleFixture({ cyclePeriod: "month", cyclePanelMode: "tasks",
    hideCycleWeekNumbers: true, cycleLayout });
  const action = (label: string) => root.all().find(n => n.attrs["aria-label"] === label);
  expect(cells()[8].attrs["aria-pressed"]).toBe("true");
  expect(action("Clear selection")).toBeTruthy();
  expect(action("Hide details panel")).toBeTruthy();
  for (const continuous of [false, true]) {
    data.continuousCycleAgenda = continuous;
    view.refresh();
    const header = continuous ? root.querySelector(".is-agenda-focus")! : root;
    header.all().find(n => n.attrs["aria-label"] === "Show selected week")!.onclick!();
    expect(root.querySelector(".tasktime-cycle-week-picker")).toBeTruthy();
    expect(root.querySelectorAll(".tasktime-week-task-day")).toHaveLength(7);
    cells()[8].onclick!();
    expect(root.querySelector(".tasktime-cycle-week-picker")).toBeNull();
    expect(root.querySelectorAll(".tasktime-cycle-agenda-day")).toHaveLength(continuous ? 31 : 0);
  }
});

it("expands parent comparisons into individual subcategories and direct bookings", async () => {
  const { root, plugin } = cycleFixture({ cycleWeeks: 2, activityColorsEnabled: true, timeInsightsEnabled: true,
    activityColors: [{ tag: "#task/work", color: "#123456" }, { tag: "#task/work/calls", color: "#123456" }] });
  Object.assign(plugin, {
    syncInsightDays: () => Promise.resolve(),
    getPlan: (day: string) => day === "2026-12-07" ? [
      { id: "a", name: "Write #task/work", start: 540, duration: 90 },
      { id: "b", name: "Sync #task/work/calls", start: 660, duration: 30 },
    ] : day === "2026-11-30" ? [{ id: "c", name: "Read #task/work", start: 540, duration: 30 }] : [],
  });
  const control = (key: string) => root.all().find(n => n.attrs["data-tt-nav"] === key)!;
  control("insights").onclick!();
  await Promise.resolve();
  const values = (index: number) => control("insight-row-" + index).children.map(n => n.textContent);
  expect(values(0)).toEqual(["▸ Work", "2h", "30m", "+1h 30m"]);
  control("insight-row-0").onclick!();
  expect(values(1)).toEqual(["Calls", "30m", "0m", "+30m"]);
  expect(values(2)).toEqual(["Work only", "1h 30m", "30m", "+1h"]);
  control("insight-row-1").onclick!();
  expect(root.querySelector(".tasktime-insight-list")!.all().map(n => n.textContent)).toContain("Sync · Calls");
  control("insight-row-0").onclick!();
  expect(control("insight-row-1")).toBeUndefined();
});

it.each(["vertical", "horizontal", "blocks", "minimal"] as const)("opens one date on a cross-week page without leaving %s", layout => {
  vi.stubGlobal("document", { activeElement: null });
  const data = configuration({ enableWeekHorizontal: true, enableMinimalBlocks: true, weekLayout: layout === "minimal" ? "list" : layout, weekDaysShown: 3 });
  const plugin = { data, getPlan: () => [], getAllDay: () => [], openDailyNote: vi.fn(), openTaskFromList: vi.fn(),
    syncDays: vi.fn(), syncDay: vi.fn(), persist: vi.fn() };
  const view = new TaskTimeView({} as never, plugin as never), root = new Node();
  const days = ["2027-01-03", "2027-01-04", "2027-01-05"];
  Object.assign(view, { contentEl: root, mode: "week", date: days[0], weekPageStart: days[0], minimalBlocks: layout === "minimal" });
  const grid = () => vi.mocked(drawWeek).mock.lastCall![1];
  const click = (label: string) => root.all().find(n => n.attrs["aria-label"] === label)!.onclick!();
  view.refresh();
  const caption = () => root.querySelector(".tasktime-date-label")!.textContent;
  const initial = caption();
  const fmt = new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric" });
  expect(initial).toBe(fmt.format(new Date(2027, 0, 3)) + " – " + fmt.format(new Date(2027, 0, 5)));
  grid().onOpenDay(days[1]);
  expect(caption()).toBe(initial);
  expect(grid()).toMatchObject({ days, taskDay: days[1] });
  expect(grid().weekTasks).toMatchObject({ number: 53, selected: false });
  grid().weekTasks!.open();
  expect(grid().days).toEqual(days);
  expect(grid().taskDay).toBeUndefined();
  expect(grid().weekTasks?.selected).toBe(true);
  expect(root.querySelectorAll(".tasktime-week-task-day")).toHaveLength(3);
  expect(root.querySelector(".tasktime-divider")).toBeTruthy();
  expect(view).toMatchObject({ date: days[1], mode: "week" });
  grid().weekTasks!.open();
  expect(root.querySelector(".tasktime-task-pane")).toBeNull();
  grid().onOpenDay(days[1]);
  grid().onOpenDay(days[1]);
  expect(root.querySelector(".tasktime-task-pane")).toBeNull();
  grid().weekTasks!.open();
  click("Close week tasks");
  expect(root.querySelector(".tasktime-task-pane")).toBeNull();
  grid().weekTasks!.open();
  grid().onOpenDay(days[1]);
  expect(root.querySelectorAll(".tasktime-selected-day")).toHaveLength(1);
  expect(root.querySelector(".tasktime-week-task-list")).toBeNull();
  click("Open Daily Note for " + days[1]);
  expect(plugin.openDailyNote).toHaveBeenCalledWith(days[1]);
  grid().onOpenDay(days[2]);
  click("Add task for " + days[2]);
  expect(plugin.openTaskFromList).toHaveBeenCalledWith(days[2]);
  click("Close day tasks");
  expect(grid().days).toEqual(days);
  expect(root.querySelector(".tasktime-task-pane")).toBeNull();
  expect(data.showWeekTasks).toBe(false);
  grid().onOpenDay(days[1]);
  click("Open day " + days[1]);
  expect(view).toMatchObject({ mode: "day", date: days[1], minimalBlocks: false });
  expect(data.showDayTasks).toBe(false);
  if (layout === "minimal") expect(plugin.persist).not.toHaveBeenCalled();
});

it("uses only the selected Day layout for the quick toggle and restores it across refreshes", () => {
  vi.stubGlobal("document", { activeElement: null });
  const data = configuration(null);
  const plugin = { data, getAllDay: () => [], getPlan: () => [], persist: vi.fn() };
  const view = new TaskTimeView({} as never, plugin as never), root = new Node();
  Object.assign(view, { contentEl: root, date: "2099-12-09" });
  for (const layout of ["vertical", "circle", "blocks"] as const) {
    data.dayLayout = layout;
    view.refresh();
    expect(root.querySelector(".tasktime-pills")).toBeNull();
    root.querySelector(".tasktime-visibility-menu")!.onclick!();
    expect(menuItems.find(item => item.title === "Now and Next")!.checked).toBe(true);
    menuItems.find(item => item.title === "Now and Next")!.click();
    expect(configuration(data).nowNext[layout]).toBe(false);
    view.refresh();
    root.all().find(n => n.attrs["aria-label"] === "Show now and next")!.onclick!();
    expect(data.nowNext).toEqual({ circle: true, vertical: true, blocks: true });
  }
  expect(plugin.persist).toHaveBeenCalledTimes(6);
});

it("keeps hidden bookings reserved and lets free time open Focus or capture without starting a timer", () => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date(2026, 11, 9, 14, 5));
  vi.stubGlobal("document", { activeElement: null });
  try {
    const data = configuration({ activityTimerEnabled: true });
    const timer = { render: vi.fn(), open: vi.fn(), menuLabel: "Activity timer" };
    const hidden = { start: 860, duration: 30 };
    const plugin = { data, activityTimer: timer, openFocus: vi.fn(), getPlan: () => [], getAllDay: () => [], timerSchedule: () => [hidden] };
    const view = new TaskTimeView({} as never, plugin as never), root = new Node();
    Object.assign(view, { contentEl: root, date: "2026-12-09" });
    const capture = vi.spyOn(view, "focusCapture").mockImplementation(() => {});
    view.refresh();
    expect(root.querySelectorAll(".tasktime-card")).toHaveLength(1);
    expect(root.querySelector(".tasktime-now-focus")).toBeNull();
    root.querySelector(".tasktime-focus-open")!.onclick!();
    expect(plugin.openFocus).toHaveBeenCalledWith(undefined);
    expect(timer.open).not.toHaveBeenCalled();
    root.querySelector(".tasktime-now-timer")!.onclick!();
    expect(timer.open).toHaveBeenCalledWith(undefined, expect.objectContaining({ day: "2026-12-09" }));
    data.activityTimerEnabled = false;
    view.refresh();
    expect(root.querySelector(".tasktime-now-timer")).toBeNull();
    expect(root.querySelector(".tasktime-focus-open")).toBeTruthy();
    const title = root.querySelector(".tasktime-pill-name")!;
    title.listeners.get("keydown")!({ target: title, key: "Enter", preventDefault() {}, stopPropagation() {} });
    expect(capture).toHaveBeenCalledWith("2026-12-09", 845, 15);
    hidden.start = 848;
    view.refresh();
    expect(root.querySelector(".tasktime-pill-name")!.attrs.role).toBeUndefined();
    hidden.start = 840;
    view.refresh();
    expect(root.querySelector(".tasktime-pills")).toBeNull();
  } finally { vi.useRealTimers(); }
});

it("restores the Clock timeline after a tight stacked panel and respects explicit folding", () => {
  vi.stubGlobal("document", { activeElement: null });
  const data = configuration({ dayLayout: "circle" });
  const plugin = { data, getPlan: () => [], getAllDay: () => [], persist: vi.fn() };
  const view = new TaskTimeView({} as never, plugin as never), root = new Node();
  Object.assign(view, { contentEl: root, date: "2026-12-09" });
  view.refresh();
  const panel = () => root.querySelector(".tasktime-day-tasks")!.onclick!();
  const fold = () => root.querySelector(".tasktime-timeline-toggle")!.onclick!();
  const expanded = () => root.querySelector(".tasktime-timeline-toggle")!.attrs["aria-expanded"];
  expect(expanded()).toBe("true");
  panel();
  expect(expanded()).toBe("false");
  panel();
  expect(expanded()).toBe("true");
  fold();
  panel();
  fold();
  expect(expanded()).toBe("true");
  panel();
  expect(expanded()).toBe("false");
});

it("folds an empty Day all-day target once and honors an explicit expansion while moving the panel", () => {
  vi.stubGlobal("document", { activeElement: null });
  const data = configuration(null);
  const plugin = { data, getPlan: () => [], getAllDay: () => [], persist: vi.fn() };
  const view = new TaskTimeView({} as never, plugin as never), root = new Node();
  Object.assign(view, { contentEl: root, date: "2026-12-09" });
  view.refresh();
  const disclosure = () => root.querySelector(".tasktime-all-day-toggle")!;
  expect(disclosure().attrs["aria-expanded"]).toBe("false");
  disclosure().onclick!();
  root.querySelector(".tasktime-day-tasks")!.onclick!();
  expect(root.querySelectorAll(".tasktime-all-day")).toHaveLength(1);
  expect(disclosure().attrs["aria-expanded"]).toBe("true");
  expect(root.querySelector(".tasktime-day-panel")!.querySelector(".tasktime-all-day-empty")).toBeTruthy();
});

it("keeps an activity ten minutes away in Next and offers Add only when no unfinished activity follows", () => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date(2026, 11, 9, 21, 32));
  vi.stubGlobal("document", { activeElement: null });
  try {
    const today = "2026-12-09";
    const activity = { name: "Work", id: "work", start: 1302, duration: 48 };
    const plan = [activity];
    const plugin = { data: configuration({ clockFormat: "24h" }), getPlan: () => plan, getAllDay: () => [], timerSchedule: () => plan };
    const view = new TaskTimeView({} as never, plugin as never), root = new Node();
    Object.assign(view, { contentEl: root, date: today });
    const capture = vi.spyOn(view, "focusCapture").mockImplementation(() => {});
    view.refresh();
    expect(root.querySelector(".tasktime-next-add")).toBeNull();
    expect(root.querySelectorAll(".tasktime-left").map(n => n.textContent)).toEqual(["10m left", "21:42"]);
    const title = root.querySelector(".tasktime-pill-name")!;
    title.listeners.get("keydown")!({ target: title, key: "Enter", preventDefault() {}, stopPropagation() {} });
    expect(capture).toHaveBeenCalledWith(today, 1292, 10);
    activity.start = 1292;
    view.refresh();
    expect(root.querySelector(".tasktime-next-free")!.querySelector(".tasktime-left")!.textContent).toBe("22:20 · 1hr 40m free");
    root.querySelector(".tasktime-next-add")!.onclick!();
    expect(capture).toHaveBeenLastCalledWith(today, 1340, 30);
    activity.duration = 138;
    view.refresh();
    root.querySelector(".tasktime-next-add")!.onclick!();
    expect(capture).toHaveBeenLastCalledWith(today, 1430, 10);
    activity.duration++;
    view.refresh();
    expect(root.querySelector(".tasktime-next-add")).toBeNull();
    expect(root.querySelector(".tasktime-next-free")!.querySelector(".tasktime-left")!.textContent).toContain("No 10-minute gap");
  } finally { vi.useRealTimers(); }
});

it.each([true, false])("shows the last free period once even when Next was folded = %s", folded => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date(2027, 0, 1, 21, 51));
  vi.stubGlobal("document", { activeElement: null });
  try {
    const app = { loadLocalStorage: () => folded, saveLocalStorage: vi.fn() };
    const plugin = { app, data: configuration(null), getPlan: () => [], getAllDay: () => [], timerSchedule: () => [] };
    const view = new TaskTimeView({} as never, plugin as never), root = new Node();
    Object.assign(view, { contentEl: root, date: "2027-01-01" });
    const capture = vi.spyOn(view, "focusCapture").mockImplementation(() => {});
    view.refresh();
    expect(root.querySelectorAll(".tasktime-card")).toHaveLength(1);
    expect(root.querySelector(".tasktime-now-toggle")).toBeNull();
    expect(root.querySelector(".tasktime-left")!.textContent).toBe("2hr 9m left");
    root.querySelector(".tasktime-next-add")!.onclick!();
    expect(capture).toHaveBeenCalledWith("2027-01-01", 1311, 30);
    vi.setSystemTime(new Date(2027, 0, 1, 23, 51));
    view.refresh();
    expect(root.querySelector(".tasktime-next-add")).toBeNull();
    expect(root.querySelector(".tasktime-now-toggle")).toBeNull();
    expect(app.saveLocalStorage).not.toHaveBeenCalled();
  } finally { vi.useRealTimers(); }
});

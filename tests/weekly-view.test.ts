import * as taskDrag from "../src/ui/calendar/all-day-drag";
import { afterEach, expect, it, vi } from "vitest";
vi.mock("obsidian", () => ({
  ItemView: class {}, Modal: class {}, Notice: vi.fn(), setIcon: vi.fn(), setTooltip: vi.fn(),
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
  contains(node: Node) { return this.all().includes(node); }
}
afterEach(() => { vi.unstubAllGlobals(); vi.clearAllMocks(); });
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
    expect(drawTimeline).toHaveBeenCalledTimes(layout === "circle" ? 1 : 0);
    expect(drawWeek).toHaveBeenCalledTimes(layout === "vertical" ? 1 : 0);
    const rendered = layout === "circle" ? vi.mocked(drawDial).mock.calls[0][1]
      : vi.mocked(drawWeek).mock.calls[0][1];
    expect(rendered.hours).toEqual({ startHour: 9, endHour: 17, hideOutsideHours: false });
    if (layout === "vertical") expect(vi.mocked(drawWeek).mock.calls[0][1].days).toEqual(["2026-12-09"]);
    expect(root.all().find(node => node.attrs["aria-label"] === "Schedule layout")!.children.map(node => node.value)).toEqual(["circle", "vertical"]);
    expect(root.all().some((node) => /Save to inbox/.test(node.textContent + Object.values(node.attrs).join(" ")))).toBe(false);
  }
  Object.assign(view, { mode: "week" }); data.weekStartsOn = 3;
  for (const layout of ["vertical", "horizontal"] as const) {
    vi.clearAllMocks(); data.weekLayout = layout; view.refresh();
    const options = vi.mocked(drawWeek).mock.calls[0][1];
    expect(options.layout).toBe(layout);
    expect(options.hours).toEqual({ startHour: 9, endHour: 17, hideOutsideHours: false });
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
  expect(vi.mocked(drawDial).mock.lastCall![1]).toMatchObject({ selection: { start: 900, duration: 30 }, half: 1, zoom: 1 });
  root.all().find((n) => n.attrs["aria-label"] === "Zoom in")!.onclick!();
  expect(vi.mocked(drawDial).mock.lastCall![1]).toMatchObject({ selection: { start: 900, duration: 30 }, zoom: 1.25 });
  Object.assign(view, { mode: "week" }); view.refresh();
  expect(vi.mocked(drawWeek).mock.lastCall![1]).toMatchObject({ selection: { date: "2026-12-09", start: 900, duration: 30 }, zoom: 1.25 });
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
  Object.assign(view, { mode: "week", showTasks: true, date: "2026-12-07" });
  for (const layout of ["horizontal", "vertical", "list"] as const) {
    vi.clearAllMocks(); data.weekLayout = layout; view.refresh();
    expect(root.querySelectorAll(".tasktime-week-task-day")).toHaveLength(7);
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
    root.all().find(n => n.textContent === "Show tasks list")!.onclick!();
    expect(root.querySelector(".tasktime-task-pane")).not.toBeNull();
    root.all().find(n => n.textContent === "Hide tasks list")!.onclick!();
    expect(root.querySelector(".tasktime-task-pane")).toBeNull();
  }
});

it("restores separate Day and Week visibility preferences after reloading configuration", () => {
  vi.stubGlobal("document", { activeElement: null });
  const plugin = { data: configuration(null), getPlan: () => [], getAllDay: () => [], persist: vi.fn(async () => {}) };
  const view = new TaskTimeView({} as never, plugin as never), root = new Node();
  Object.assign(view, { contentEl: root }); view.refresh();
  root.all().find(n => n.textContent === "Show tasks list")!.onclick!();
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

it("selects month dates and routes task creation and Open day to the selected date", () => {
  vi.stubGlobal("document", { activeElement: null });
  const plugin = { data: configuration(null), getPlan: () => [], getAllDay: () => [],
    syncDay: vi.fn(), syncDays: vi.fn(), openTaskFromList: vi.fn() };
  const view = new TaskTimeView({} as never, plugin as never), root = new Node();
  Object.assign(view, { contentEl: root, date: "2026-12-09", mode: "month" }); view.refresh();
  expect(root.querySelectorAll(".tasktime-month-day")).toHaveLength(42);
  expect(root.querySelector(".tasktime-task-pane")).not.toBeNull();
  expect(root.querySelector(".tasktime-divider")!.attrs["aria-label"]).toBe("Resize month calendar and task list");
  root.querySelectorAll(".tasktime-month-day").find(n => n.attrs["aria-label"].startsWith("2026-12-15:"))!.onclick!();
  expect(plugin.syncDay).toHaveBeenLastCalledWith("2026-12-15");
  root.all().find(n => n.attrs["aria-label"] === "Add task for 2026-12-15")!.onclick!();
  expect(plugin.openTaskFromList).toHaveBeenCalledWith("2026-12-15");
  root.all().find(n => n.attrs["aria-label"] === "Open day 2026-12-15")!.onclick!();
  expect(root.querySelector(".tasktime-month-grid")).toBeNull();
  expect(root.querySelectorAll(".tasktime-date-picker")[0].value).toBe("2026-12-15");
});
it("opens Month from the toolbar and syncs the displayed grid", () => {
  vi.stubGlobal("document", { activeElement: null });
  const plugin = { data: configuration(null), getPlan: () => [], getAllDay: () => [], syncDays: vi.fn() };
  const view = new TaskTimeView({} as never, plugin as never), root = new Node();
  Object.assign(view, { contentEl: root, date: "2026-12-09" }); view.refresh();
  root.all().find(n => n.textContent === "Month")!.onclick!();
  expect(plugin.syncDays.mock.calls[0][0]).toHaveLength(42);
  expect(root.querySelector(".tasktime-month-grid")).not.toBeNull();
  expect(root.all().filter(n => n.tag === "select")).toHaveLength(0);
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

it("opens a numbered week from Month and removes the redundant Week range and composer", () => {
  vi.stubGlobal("document", { activeElement: null });
  const plugin = { data: configuration(null), getPlan: () => [], getAllDay: () => [], syncDays: vi.fn(), openTaskFromList: vi.fn() };
  const view = new TaskTimeView({} as never, plugin as never), root = new Node();
  Object.assign(view, { contentEl: root, date: "2026-12-09", mode: "month" }); view.refresh();
  expect(root.querySelectorAll(".tasktime-month-week-number")).toHaveLength(6);
  root.querySelectorAll(".tasktime-month-week-number")[1].onclick!();
  expect(plugin.syncDays).toHaveBeenCalledWith(["2026-12-07", "2026-12-08", "2026-12-09", "2026-12-10", "2026-12-11", "2026-12-12", "2026-12-13"]);
  expect(root.querySelector(".tasktime-week-range")).toBeNull();
  expect(root.querySelector(".tasktime-capture-input")).toBeNull();
  expect(root.all().some(n => n.textContent === "Week 50")).toBe(true);
  root.all().find(n => n.attrs["aria-label"] === "Add task")!.onclick!();
  expect(plugin.openTaskFromList).toHaveBeenCalledWith("2026-12-07");
});

it("highlights the current agenda day while scrolling without rebuilding the month", () => {
  vi.stubGlobal("document", { activeElement: null });
  const plugin = { data: configuration({ continuousMonthAgenda: true }), getPlan: () => [], getAllDay: () => [] };
  const view = new TaskTimeView({} as never, plugin as never), root = new Node();
  Object.assign(view, { contentEl: root, date: "2026-12-09", mode: "month" }); view.refresh();
  const pane = root.querySelector(".tasktime-task-pane")!;
  const groups = root.querySelectorAll(".tasktime-month-agenda-day");
  expect(groups).toHaveLength(31);
  groups.forEach((group, i) => { group.getBoundingClientRect = () => ({ top: (i - 14) * 100, height: 100 }); });
  pane.onscroll!();
  const selected = root.querySelectorAll(".tasktime-month-day").filter(n => n.attrs["aria-pressed"] === "true");
  expect(selected).toHaveLength(1);
  expect(selected[0].attrs["aria-label"]).toContain("2026-12-15:");
  expect(root.querySelector(".tasktime-task-pane")).toBe(pane);
});
it("hides and restores all seven all-day sections in Week view", () => {
  vi.stubGlobal("document", { activeElement: null });
  const plugin = { data: configuration({ weekLayout: "list" }), getPlan: () => [], getAllDay: () => [] };
  const view = new TaskTimeView({} as never, plugin as never), root = new Node();
  Object.assign(view, { contentEl: root, date: "2026-12-09", mode: "week" }); view.refresh();
  root.all().find(n => n.attrs["aria-label"] === "Toggle all-day tasks for the entire week")!.onclick!();
  expect(root.querySelectorAll(".tasktime-all-day-toggle")).toHaveLength(0);
  root.all().find(n => n.attrs["aria-label"] === "Toggle all-day tasks for the entire week")!.onclick!();
  expect(root.querySelectorAll(".tasktime-all-day-toggle").every(n => n.attrs["aria-expanded"] === "true")).toBe(true);
});
it("Now in Day Vertical overrides the previous scroll position", () => {
  vi.useFakeTimers(); vi.setSystemTime(new Date(2026, 11, 9, 14, 0));
  vi.stubGlobal("document", { activeElement: null });
  vi.mocked(drawWeek).mockImplementation(root => { (root as unknown as Node).createDiv({ cls: "tasktime-week-body" }); });
  try {
    const plugin = { data: configuration({ dayLayout: "vertical" }), getPlan: () => [], getAllDay: () => [], syncDay: vi.fn() };
    const view = new TaskTimeView({} as never, plugin as never), root = new Node();
    Object.assign(view, { contentEl: root, date: "2026-12-09" }); view.refresh();
    root.querySelector(".tasktime-week-body")!.scrollTop = 10;
    root.all().find(n => n.attrs["aria-label"] === "Show current time")!.onclick!();
    expect(root.querySelector(".tasktime-week-body")!.scrollTop).toBe(14 * 44 - 100);
  } finally { vi.useRealTimers(); vi.mocked(drawWeek).mockImplementation(() => {}); }
});

it("shows only the selected day when continuous Month agenda is disabled and supports switching back", () => {
  vi.stubGlobal("document", { activeElement: null });
  const plugin = { data: configuration({ continuousMonthAgenda: false }), getPlan: () => [], getAllDay: () => [], syncDay: vi.fn() };
  const view = new TaskTimeView({} as never, plugin as never), root = new Node();
  Object.assign(view, { contentEl: root, date: "2026-12-09", mode: "month" }); view.refresh();
  expect(root.querySelectorAll(".tasktime-month-agenda-day")).toHaveLength(1);
  expect(root.querySelector(".tasktime-task-pane")!.onscroll).toBeUndefined();
  root.querySelectorAll(".tasktime-month-day").find(n => n.attrs["aria-label"].startsWith("2026-12-15:"))!.onclick!();
  expect(root.querySelectorAll(".tasktime-month-agenda-day")).toHaveLength(1);
  expect(root.querySelector(".tasktime-task-list-add")!.attrs["aria-label"]).toBe("Add task for 2026-12-15");
  plugin.data.continuousMonthAgenda = true; view.refresh();
  expect(root.querySelectorAll(".tasktime-month-agenda-day")).toHaveLength(31);
  expect(root.querySelector(".tasktime-task-pane")!.onscroll).toBeTypeOf("function");
  plugin.data.continuousMonthAgenda = false; view.refresh();
  expect(root.querySelectorAll(".tasktime-month-agenda-day")).toHaveLength(1);
  expect(root.querySelector(".tasktime-task-list-add")!.attrs["aria-label"]).toBe("Add task for 2026-12-15");
});

it("hides Month week numbers without removing calendar dates", () => {
  vi.stubGlobal("document", { activeElement: null });
  const plugin = { data: configuration({ showMonthWeeks: false }), getPlan: () => [], getAllDay: () => [] };
  const view = new TaskTimeView({} as never, plugin as never), root = new Node();
  Object.assign(view, { contentEl: root, date: "2026-12-09", mode: "month" }); view.refresh();
  expect(root.querySelectorAll(".tasktime-month-week-number")).toHaveLength(0);
  expect(root.querySelectorAll(".tasktime-month-day")).toHaveLength(42);
});
it("shows optional weekly-note tasks independently of the hidden daily task pane", () => {
  vi.stubGlobal("document", { activeElement: null });
  const task = { id: "weekly-task", name: "Plan launch 📅 2026-12-09", allDay: true, start: 0, duration: 0 };
  const plugin = { data: configuration({ weeklyTasksEnabled: true }), getPlan: () => [], getAllDay: () => [],
    getWeeklyTasks: vi.fn(() => [task]), getWeeklyError: () => undefined, openWeeklyNote: vi.fn(), markWeeklyDone: vi.fn(), showWeeklyTaskMenu: vi.fn() };
  const view = new TaskTimeView({} as never, plugin as never), root = new Node();
  Object.assign(view, { contentEl: root, date: "2026-12-09", mode: "week" }); view.refresh();
  expect(root.querySelector(".tasktime-task-pane")).toBeNull();
  expect(root.querySelectorAll(".tasktime-weekly-note-task")).toHaveLength(1);
  expect(plugin.getWeeklyTasks).toHaveBeenCalledWith("2026-12-07");
  root.all().find(n => n.textContent === "Open note")!.onclick!();
  expect(plugin.openWeeklyNote).toHaveBeenCalledWith("2026-12-07");
  root.all().find(n => n.textContent === "Plan…")!.onclick!();
  expect(plugin.showWeeklyTaskMenu).toHaveBeenCalledWith(expect.anything(), "2026-12-07", task);
  plugin.data.weeklyTasksEnabled = false; view.refresh();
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
it.each(["week", "month"])("moves timed tasks between %s list days without requiring weekly-note integration", async mode => {
  vi.stubGlobal("document", { activeElement: null });
  const target = vi.spyOn(taskDrag, "bindAllDayTarget"), source = vi.spyOn(taskDrag, "bindAllDaySource");
  try {
    const plugin = { data: configuration({ weekLayout: "list", continuousMonthAgenda: true }),
      getPlan: () => [{ id: "t", name: "Task", start: 600, duration: 30 }], getAllDay: () => [], moveTaskToDate: vi.fn(async () => true) };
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
  expect(root.all().filter(n => n.tag === "option").map(n => n.value)).toEqual(["vertical", "list"]);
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
  ring.value = "24"; ring.onchange!(); expect(plugin.data.ringHours).toBe(24); expect(plugin.persist).toHaveBeenCalled();
  view.refresh(); expect(vi.mocked(drawDial).mock.calls.at(-1)![1].ringHours).toBe(24);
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
  const plugin = { data: configuration(null), getPlan: () => [], getAllDay: () => [], syncDay: vi.fn(), syncDays: vi.fn(), persist: vi.fn(async () => {}) };
  const view = new TaskTimeView({} as never, plugin as never), root = new Node();
  Object.assign(view, { contentEl: root, date: "2026-12-09", showCircleTimeline: false });
  for (const [target, mode, layout] of [
    ["day-vertical", "day", "vertical"], ["day-clock", "day", "circle"], ["day-timeline", "day", "circle"],
    ["week-vertical", "week", "vertical"], ["week-horizontal", "week", "horizontal"], ["week-list", "week", "list"], ["month", "month", null],
  ] as const) {
    view.showPlanner(target);
    expect(view).toMatchObject({ mode, date: "2026-12-09" });
    if (layout) expect(mode === "day" ? plugin.data.dayLayout : plugin.data.weekLayout).toBe(layout);
    if (target === "day-timeline") expect(view).toMatchObject({ showCircleTimeline: true });
  }
  plugin.data.enableWeekHorizontal = false; view.showPlanner("week-horizontal");
  expect(view).toMatchObject({ mode: "month" });
  plugin.data.showDayTimeline = false; view.showPlanner("day-timeline");
  expect(view).toMatchObject({ mode: "month" });
  view.showPlanner("today");
  expect(view).toMatchObject({ mode: "month" });
  const now = new Date();
  expect(root.querySelector(".tasktime-date-picker")!.value).toBe(`${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`);
});

import { expect, it, vi } from "vitest";
import { drawDial } from "../src/ui/calendar/dial";
import { configuration } from "../src/core/config";

class Node {
  get ownerDocument() { return document; }
  children: Node[] = [];
  attrs: Record<string, string> = {};
  textContent = "";
  style: Record<string, string> = {};
  classList = { add: (_name: string) => {}, toggle: (name: string, on: boolean) => { if (on) this.attrs.class = `${this.attrs.class ?? ""} ${name}`; } };
  constructor(public tag: string) {}
  get firstChild() { return this.children[0]; }
  appendChild(n: Node) { this.children.push(n); }
  remove() { /* detached in this DOM stub */ }
  removeChild(n: Node) { this.children.splice(this.children.indexOf(n), 1); }
  setAttribute(key: string, value: string) { this.attrs[key] = value; }
  createDiv() { const n = new Node("div"); this.appendChild(n); return n; }
  listeners: Record<string, (event: unknown) => void> = {};
  addEventListener(name: string, listener: (event: unknown) => void) { this.listeners[name] = listener; }
  getBoundingClientRect() { return { left: 0, top: 0, width: 280, height: 280 }; }
}

it("renders the full day, 24 labels and the afternoon hand even with AM selected", () => {
  vi.stubGlobal("document", { createElementNS: (_ns: string, tag: string) => new Node(tag) });
  try {
    const parent = new Node("div");
    drawDial(parent as unknown as HTMLElement, {
      plan: [{ id: "work", name: "Afternoon work", start: 900, duration: 60 }],
      clockFormat: "24h", half: 0, ringHours: 24, nowMin: 930,
      onOpen() {}, onNew() {}, onMove() {}, onHalf() {}, onBusy() {},
    });
    const svg = parent.children[0].children[0];
    expect(svg.attrs["aria-label"]).toBe("24-hour dial");
    expect(svg.children.filter((n) => n.tag === "text").map((n) => n.textContent))
      .toEqual(Array.from({ length: 24 }, (_, i) => String(i).padStart(2, "0")));
    expect(svg.children.some((n) => n.attrs["aria-label"]?.startsWith("Afternoon work"))).toBe(true);
    expect(svg.children.filter((n) => n.attrs.class === "tasktime-hand")).toHaveLength(1);
    expect(svg.children.filter((n) => n.tag === "path").every((n) => !n.attrs.d.includes("NaN"))).toBe(true);
  } finally { vi.unstubAllGlobals(); }
});

it("enlarges the circle and highlights the selected arc on both halves", () => {
  vi.stubGlobal("document", { createElementNS: (_ns: string, tag: string) => new Node(tag) });
  try {
    for (const half of [0, 1] as const) {
      const parent = new Node("div");
      drawDial(parent as unknown as HTMLElement, {
        plan: [], clockFormat: "24h", half, zoom: 2,
        selection: { start: 700, duration: 60 }, nowMin: null,
        onOpen() {}, onNew() {}, onMove() {}, onHalf() {}, onBusy() {},
      });
      const host = parent.children[0].children[0];
      expect(host.style.width).toBe("600px");
      const svg = host.children[0];
      expect(svg.children.filter((n) => n.attrs.class === "tasktime-selection-arc")).toHaveLength(1);
      expect(svg.children.some((n) => n.attrs.class?.startsWith("tasktime-dial-minute"))).toBe(true);
    }
  } finally { vi.unstubAllGlobals(); }
});

it("renders grey hour arcs in AM, PM, and full-day circles", () => {
  vi.stubGlobal("document", { createElementNS: (_ns: string, tag: string) => new Node(tag) });
  try {
    for (const ringHours of [12, 24] as const) for (const half of [0, 1] as const) {
      const parent = new Node("div");
      drawDial(parent as unknown as HTMLElement, {
        hours: { startHour: 9, endHour: 17 }, plan: [], clockFormat: "24h", half, ringHours, nowMin: null,
        onOpen() {}, onNew() {}, onMove() {}, onHalf() {}, onBusy() {},
      });
      const svg = parent.children[0].children[0];
      const arcs = svg.children.filter((n) => n.attrs.class === "tasktime-hours-arc");
      expect(arcs).toHaveLength(ringHours === 24 ? 2 : 1);
      expect(arcs.every((n) => n.attrs.d && !n.attrs.d.includes("NaN"))).toBe(true);
    }
  } finally { vi.unstubAllGlobals(); }
});

it("hides out-of-range clock sectors and labels without removing source tasks", () => {
  vi.stubGlobal("document", { createElementNS: (_ns: string, tag: string) => new Node(tag) });
  try {
    const parent = new Node("div");
    drawDial(parent as unknown as HTMLElement, {
      hours: { startHour: 9, endHour: 17, hideOutsideHours: true },
      plan: [{ id: "early", name: "Early task", start: 480, duration: 30 }],
      clockFormat: "24h", half: 0, ringHours: 24, nowMin: 480,
      onOpen() {}, onNew() {}, onMove() {}, onHalf() {}, onBusy() {},
    });
    const svg = parent.children[0].children[0];
    expect(svg.children.filter(n => n.tag === "text").map(n => n.textContent)).toEqual(["09", "10", "11", "12", "13", "14", "15", "16", "17"]);
    expect(svg.children.some(n => n.attrs["aria-label"]?.startsWith("Early task"))).toBe(false);
    expect(svg.children.some(n => n.attrs.class === "tasktime-hours-arc")).toBe(false);
  } finally { vi.unstubAllGlobals(); }
});

it.each([12, 24] as const)("renders ten-minute ticks on a %s-hour clock at normal zoom", ringHours => {
  vi.stubGlobal("document", { createElementNS: (_ns: string, tag: string) => new Node(tag) });
  try {
    const parent = new Node("div");
    drawDial(parent as unknown as HTMLElement, { ringHours, plan: [], half: 0, clockFormat: "24h", nowMin: null,
      onOpen() {}, onNew() {}, onMove() {}, onHalf() {}, onBusy() {} });
    const ticks = parent.children[0].children[0].children.filter(n => n.attrs.class?.startsWith("tasktime-dial-minute"));
    expect(ticks).toHaveLength(ringHours * 6);
    expect(ticks.filter(n => n.attrs.class.endsWith("is-hour"))).toHaveLength(ringHours);
    expect(ticks.filter(n => n.attrs.class.endsWith("is-half-hour"))).toHaveLength(ringHours);
    expect(ticks.filter(n => n.attrs.class.endsWith("is-minor"))).toHaveLength(ringHours * 4);
  } finally { vi.unstubAllGlobals(); }
});

it.each([[12, 0, 9, 12, "12"], [12, 1, 13, 17, "5"], [24, 0, 20, 24, "24"]] as const)(
  "includes the cropped end mark on a %i-hour clock", (ringHours, half, startHour, endHour, label) => {
    vi.stubGlobal("document", { createElementNS: (_ns: string, tag: string) => new Node(tag) });
    try {
      const parent = new Node("div");
      drawDial(parent as unknown as HTMLElement, {
        hours: { startHour, endHour, hideOutsideHours: true }, plan: [], clockFormat: "24h", half, ringHours, nowMin: null,
        onOpen() {}, onNew() {}, onMove() {}, onHalf() {}, onBusy() {},
      });
      const marks = parent.children[0].children[0].children;
      expect(marks.filter(n => n.tag === "text" && n.textContent === label)).toHaveLength(1);
      expect(marks.filter(n => n.attrs.class?.endsWith("is-hour"))).toHaveLength(endHour - startHour + 1);
    } finally { vi.unstubAllGlobals(); }
  });

it.each([11, 12, 17])("shows the AM noon label and tick only when the visible range reaches noon (end %i)", endHour => {
  vi.stubGlobal("document", { createElementNS: (_ns: string, tag: string) => new Node(tag) });
  try {
    const parent = new Node("div");
    drawDial(parent as unknown as HTMLElement, {
      hours: { startHour: 9, endHour, hideOutsideHours: true }, half: 0, ringHours: 12,
      plan: [], clockFormat: "12h", nowMin: null, onOpen() {}, onNew() {}, onMove() {}, onHalf() {}, onBusy() {},
    });
    const marks = parent.children[0].children[0].children;
    const labels = marks.filter(n => n.tag === "text").map(n => n.textContent);
    expect(labels).toEqual(endHour < 12 ? ["9", "10", "11"] : ["12", "9", "10", "11"]);
    expect(marks.filter(n => n.attrs.class?.endsWith("is-hour"))).toHaveLength(labels.length);
  } finally { vi.unstubAllGlobals(); }
});

it("counts only visible scheduled minutes without double-counting overlaps", () => {
  vi.stubGlobal("document", { createElementNS: (_ns: string, tag: string) => new Node(tag) });
  try {
    for (const [half, expected] of [[0, ["Planned", "1h 30m", "2 tasks"]], [1, ["Planned", "30m", "1 task"]]] as const) {
      const parent = new Node("div");
      drawDial(parent as unknown as HTMLElement, {
        hours: { startHour: 9, endHour: 17, hideOutsideHours: true }, half, ringHours: 12,
        plan: [{ id: "b", name: "Lunch", start: 690, duration: 60 }, { id: "a", name: "Meeting", start: 630, duration: 80 },
          { id: "c", name: "Hidden", start: 360, duration: 30 }],
        clockFormat: "24h", nowMin: null, onOpen() {}, onNew() {}, onMove() {}, onHalf() {}, onBusy() {},
      });
      const center = parent.children[0].children[0].children.find(n => n.attrs.class === "tasktime-dial-center")!;
      expect(center.children.map(n => n.textContent)).toEqual(expected);
    }
  } finally { vi.unstubAllGlobals(); }
});

it("previews the same snapped free slot that clicking creates and restores the summary on leave", () => {
  vi.stubGlobal("document", { createElementNS: (_ns: string, tag: string) => new Node(tag) });
  try {
    const parent = new Node("div"), onNew = vi.fn(), onOpen = vi.fn();
    const task = { id: "later", name: "Call", start: 200, duration: 30 };
    drawDial(parent as unknown as HTMLElement, {
      plan: [task], clockFormat: "24h", half: 0, nowMin: null, onNew, onOpen, onMove() {}, onHalf() {}, onBusy() {},
    });
    const nodes = parent.children[0].children[0].children;
    const center = nodes.find(n => n.attrs.class === "tasktime-dial-center")!;
    const gap = nodes.find(n => n.attrs.class === "tasktime-seg is-empty")!;
    const point = { clientX: 256, clientY: 140, detail: 1 };
    gap.listeners.pointermove(point);
    expect(center.children.map(n => n.textContent)).toEqual(["New task", "03:00", "to 03:20"]);
    gap.listeners.click(point);
    expect(onNew).toHaveBeenCalledWith(180, 20);
    gap.listeners.pointerleave({});
    expect(center.children.map(n => n.textContent)).toEqual(["Planned", "30m", "1 task"]);
    nodes.find(n => n.attrs.class === "tasktime-seg")!.listeners.keydown({ key: "Enter", preventDefault() {} });
    expect(onOpen).toHaveBeenCalledWith(task);
  } finally { vi.unstubAllGlobals(); }
});

it.each([[12, 660, 780], [12, 780, 660], [24, 660, 780]] as const)(
  "selects a two-hour arc on the %i-hour clock from %i to %i", (ringHours, start, end) => {
    const listeners = new Map<string, (event: unknown) => void>();
    vi.stubGlobal("document", {
      createElementNS: (_ns: string, tag: string) => new Node(tag),
      addEventListener: (name: string, listener: (event: unknown) => void) => listeners.set(name, listener),
      removeEventListener: (name: string) => listeners.delete(name),
    });
    try {
      const root = new Node("div"), onNew = vi.fn(), onHalf = vi.fn();
      drawDial(root as unknown as HTMLElement, {
        plan: [], half: start >= 720 ? 1 : 0, ringHours, clockFormat: "24h", nowMin: null,
        onOpen() {}, onNew, onMove() {}, onHalf, onBusy() {},
      });
      const svg = root.children[0].children[0];
      const path = svg.children.find(n => n.attrs.class === "tasktime-seg is-empty")!;
      const point = (minute: number) => {
        const angle = minute * Math.PI / (ringHours * 30);
        return { pointerId: 1, pointerType: "mouse", button: 0, detail: 1, preventDefault() {},
          clientX: 140 + 116 * Math.sin(angle), clientY: 140 - 116 * Math.cos(angle) };
      };
      path.listeners.pointerdown(point(start));
      listeners.get("pointermove")!(point(end));
      expect(svg.children.find(n => n.attrs.class === "tasktime-selection-arc")?.attrs["aria-label"]).toContain("11:00–13:00");
      if (ringHours === 12) expect(onHalf).toHaveBeenCalledWith(end >= 720 ? 1 : 0);
      listeners.get("pointerup")!(point(end));
      path.listeners.click(point(end));
      expect(onNew).toHaveBeenCalledExactlyOnceWith(660, 120);
      expect(listeners.size).toBe(0);
    } finally { vi.unstubAllGlobals(); }
  });

function touchClock(start: number, altKey = false) {
  const listeners = new Map<string, (event: unknown) => void>();
  vi.stubGlobal("document", {
    createElementNS: (_ns: string, tag: string) => new Node(tag),
    addEventListener: (name: string, listener: (event: unknown) => void) => listeners.set(name, listener),
    removeEventListener: (name: string) => listeners.delete(name),
  });
  const parent = new Node("div");
  const task = { id: "work", name: "Review", start: 120, duration: 120 };
  const onMenu = vi.fn(), onOpen = vi.fn(), onMove = vi.fn(), onBusy = vi.fn(), onCopy = vi.fn();
  drawDial(parent as unknown as HTMLElement, {
    onCopy, plan: [task], half: 0, clockFormat: "24h", nowMin: null,
    onMenu, onOpen, onBusy, onMove, onNew() {}, onHalf() {},
  });
  const svg = parent.children[0].children[0];
  const arc = svg.children.find(n => n.attrs.class === "tasktime-seg")!;
  const point = (minute: number, timeStamp: number) => {
    const angle = minute * Math.PI / 360;
    return { pointerId: 3, pointerType: "touch", timeStamp, button: 0,
      clientX: 140 + 116 * Math.sin(angle), clientY: 140 - 116 * Math.cos(angle),
      preventDefault: vi.fn(), stopPropagation: vi.fn() };
  };
  arc.listeners.pointerdown({ ...point(start, 0), altKey });
  const menu = () => {
    const event = { preventDefault: vi.fn(), stopPropagation: vi.fn() };
    svg.listeners.contextmenu(event);
    expect(event.preventDefault).toHaveBeenCalledOnce();
    expect(event.stopPropagation).toHaveBeenCalledOnce();
    expect(onMenu).not.toHaveBeenCalled();
  };
  return { task, onMenu, onOpen, onBusy, onMove, onCopy, menu, listeners, point };
}

it.each([
  ["move", 180, 210, 150, 120],
  ["resize start", 125, 155, 150, 90],
  ["resize end", 235, 265, 120, 150],
] as const)("allows a touch hold before a Clock %s without opening task actions", (_, start, end, expectedStart, duration) => {
  try {
    const f = touchClock(start);
    f.menu();
    f.listeners.get("pointermove")!(f.point(end, 800));
    f.menu();
    f.listeners.get("pointerup")!(f.point(end, 950));
    f.menu();
    expect(f.onOpen).not.toHaveBeenCalled();
    expect(f.onMove).toHaveBeenCalledExactlyOnceWith("work", expectedStart, duration);
    expect(f.onBusy.mock.calls).toEqual([[true], [false]]);
    expect(f.listeners.size).toBe(0);
  } finally { vi.unstubAllGlobals(); }
});

it.each(["tap", "hold", "native menu", "cancel"] as const)("resolves a stationary Clock touch on %s", action => {
  try {
    const f = touchClock(180);
    if (action === "native menu" || action === "cancel") f.menu();
    f.listeners.get(action === "cancel" ? "pointercancel" : "pointerup")!(f.point(180, action === "tap" || action === "native menu" ? 100 : 800));
    expect(f.onOpen).toHaveBeenCalledTimes(action === "tap" ? 1 : 0);
    expect(f.onMenu).not.toHaveBeenCalled();
    expect(f.onMove).not.toHaveBeenCalled();
    expect(f.onBusy.mock.calls).toEqual([[true], [false]]);
    expect(f.listeners.size).toBe(0);
  } finally { vi.unstubAllGlobals(); }
});

it.each([12, 24] as const)("restores planned time after previews on the %i-hour dial", ringHours => {
  vi.stubGlobal("document", { createElementNS: (_ns: string, tag: string) => new Node(tag) });
  try {
    const parent = new Node("div");
    drawDial(parent as unknown as HTMLElement, {
      plan: [], clockFormat: "24h", half: 0, nowMin: 0, ringHours,
      onNew() {}, onOpen() {}, onMove() {}, onHalf() {}, onBusy() {},
    });
    const nodes = parent.children[0].children[0].children;
    const center = nodes.find(n => n.attrs.class === "tasktime-dial-center")!;
    const labels = () => center.children.filter(n => n.tag === "text").map(n => n.textContent);
    const gap = nodes.find(n => n.attrs.class === "tasktime-seg is-empty")!;
    expect(labels()).toEqual(["Planned", "0m", "0 tasks"]);
    expect(center.attrs.role).toBeUndefined();
    expect(center.listeners.click).toBeUndefined();
    gap.listeners.pointermove({ clientX: 256, clientY: 140 });
    expect(labels()[0]).toBe("New task");
    gap.listeners.pointerleave({});
    expect(labels()).toEqual(["Planned", "0m", "0 tasks"]);
  } finally { vi.unstubAllGlobals(); }
});

it("marks both visible halves of a noon event with a diamond", () => {
  vi.stubGlobal("document", { createElementNS: (_ns: string, tag: string) => new Node(tag) });
  try {
    for (const half of [0, 1] as const) {
      const parent = new Node("div");
      drawDial(parent as unknown as HTMLElement, {
        showBlockEventDiamond: true, plan: [{ id: "e", name: "Lunch", start: 710, duration: 30, plainBullet: true }],
        clockFormat: "24h", half, ringHours: 12, nowMin: null,
        onOpen() {}, onNew() {}, onMove() {}, onHalf() {}, onBusy() {},
      });
      const nodes = parent.children[0].children[0].children;
      expect(nodes.find(n => n.attrs.class?.includes("is-event"))?.attrs["aria-label"]).toContain("Event · Lunch");
      expect(nodes.flatMap(n => n.children).filter(n => n.attrs.class === "tasktime-dial-event")).toHaveLength(1);
      expect(nodes.find(n => n.attrs.class === "tasktime-dial-center")!.children[2].textContent).toBe("1 event");
    }
  } finally { vi.unstubAllGlobals(); }
});

it("opens occurrence editing and menus from preview arcs", () => {
  vi.stubGlobal("document", { createElementNS: (_ns: string, tag: string) => new Node(tag) });
  try {
    const parent = new Node("div");
    drawDial(parent as unknown as HTMLElement, {
      plan: [{ id: "r", name: "Lunch", start: 540, duration: 30, repeat: { description: "Daily" } }],
      clockFormat: "24h", half: 0, ringHours: 12, nowMin: null,
      onMenu() {}, onOpen() {}, onNew() {}, onMove() {}, onHalf() {}, onBusy() {},
    });
    const arc = parent.children[0].children[0].children.find(n => n.attrs.class?.includes("is-projected"))!;
    expect(arc.attrs["aria-description"]).toBe("Daily");
    expect(arc.listeners.keydown).toBeDefined();
    expect(arc.listeners.contextmenu).toBeDefined();
    expect(arc.listeners.focus).toBeDefined();
  } finally { vi.unstubAllGlobals(); }
});

it("Option-drag on the clock keeps the original occupied and copies to a free arc", () => {
  try {
    for (const end of [210, 360]) {
      const f = touchClock(180, true);
      f.listeners.get("pointermove")!(f.point(end, 100));
      f.listeners.get("pointerup")!(f.point(end, 200));
      expect(f.onMove).not.toHaveBeenCalled();
      if (end === 210) expect(f.onCopy).not.toHaveBeenCalled();
      else expect(f.onCopy).toHaveBeenCalledWith("work", 300);
    }
  } finally { vi.unstubAllGlobals(); }
});

it.each([[12, 15, 3, 48, 4], [24, 30, 0, 48, 0], [24, 60, 1, 24, 24]] as const)(
  "renders a %i-hour clock with %i-minute ticks and label interval %i", (ringHours, clockTickInterval, clockLabelInterval, ticks, labels) => {
    vi.stubGlobal("document", { createElementNS: (_ns: string, tag: string) => new Node(tag) });
    try {
      const parent = new Node("div");
      drawDial(parent as unknown as HTMLElement, {
        ringHours, clockTickInterval, clockLabelInterval, plan: [], half: 0, clockFormat: "24h", nowMin: 560,
        onOpen() {}, onNew() {}, onMove() {}, onHalf() {}, onBusy() {},
      });
      const marks = parent.children[0].children[0].children;
      expect(marks.filter(n => n.attrs.class?.startsWith("tasktime-dial-minute"))).toHaveLength(ticks);
      expect(marks.filter(n => n.attrs.class?.startsWith("tasktime-num"))).toHaveLength(labels);
      expect(marks.some(n => n.attrs.class === "tasktime-hand")).toBe(true);
    } finally { vi.unstubAllGlobals(); }
  });

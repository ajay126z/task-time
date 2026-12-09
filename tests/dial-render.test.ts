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
    expect(svg.children.filter(n => n.tag === "text").map(n => n.textContent)).toEqual(["09", "10", "11", "12", "13", "14", "15", "16"]);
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
    expect(ticks.filter(n => n.attrs.class.endsWith("is-ten-minute"))).toHaveLength(ringHours * 4);
  } finally { vi.unstubAllGlobals(); }
});

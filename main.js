/*!
MIT License

Copyright (c) 2026 Ajay Zapadiya

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.

# Third-party notices

These notices cover third-party material retained in TaskTime's source and distributable plugin. The build embeds this file in `main.js`, so notices remain present when only the standard plugin files are installed.

## Cloock — retained adapted code

Source: https://github.com/aykutkardas/cloock
License: https://github.com/aykutkardas/cloock/blob/main/LICENSE

Retained portions include the empty-time filling and AM/PM splitting helpers in `src/domain/plan.ts`, adapted clock rendering/geometry in `src/ui/calendar/dial.ts`, and the palette in `src/domain/colors.ts`. This attribution concerns those retained portions, not TaskTime's entire current data model or UI.

MIT License

Copyright (c) 2026 Aykut Kardas

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.

## obsidian-daily-notes-interface 0.9.5 — bundled dependency

Source: https://github.com/liamcain/obsidian-daily-notes-interface
License text: `node_modules/obsidian-daily-notes-interface/LICENSE`

The Daily/Periodic Notes integration bundles code from this package into `main.js`.

MIT License

Copyright (c) 2021 Liam Cain

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.

## Distribution scope

The production esbuild dependency audit identifies `obsidian-daily-notes-interface/dist/index.mjs` as the only dependency input included in the plugin bundle. Obsidian APIs are external and provided by the host. Build/test tools and `tslib` are not included in this bundle; their installed-package licenses remain with their packages. Recheck this scope when dependencies or build settings change.

*/
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key3 of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key3) && key3 !== except)
        __defProp(to, key3, { get: () => from[key3], enumerable: !(desc = __getOwnPropDesc(from, key3)) || desc.enumerable });
  }
  return to;
};
var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

// src/main.ts
var main_exports = {};
__export(main_exports, {
  default: () => TaskTimePlugin
});
module.exports = __toCommonJS(main_exports);

// src/ui/note-category-tags.ts
var import_view = require("@codemirror/view");
var import_obsidian = require("obsidian");

// src/domain/activity-colors.ts
var examples = [
  { tag: "#task/work", color: "#4789e6" },
  { tag: "#task/meeting", color: "#9968da" },
  { tag: "#task/health", color: "#26976c" },
  { tag: "#task/personal", color: "#d2a426" },
  { tag: "#task/break", color: "#e7833c" }
];
function validActivityTag(value) {
  return /^#[\p{L}\p{N}_-]+(?:\/[\p{L}\p{N}_-]+)*$/u.test(value) && !/^#\d+$/.test(value);
}
var MAX_CATEGORY_DEPTH = 5;
function categoryDepth(value) {
  return typeof value === "number" && Number.isInteger(value) && value >= 1 && value <= MAX_CATEGORY_DEPTH ? value : 2;
}
function categoryTree(rules) {
  var _a;
  const byTag = new Map(rules.map((rule) => [rule.tag.toLowerCase(), rule]));
  const children = /* @__PURE__ */ new Map();
  for (const rule of rules) {
    const key3 = rule.tag.toLowerCase();
    const split = key3.lastIndexOf("/");
    const parent = split > key3.indexOf("/") ? byTag.get(key3.slice(0, split)) : void 0;
    if (!children.has(parent)) children.set(parent, []);
    children.get(parent).push(rule);
  }
  const rows2 = [];
  function visit(rule, ancestors) {
    var _a2;
    const nested = (_a2 = children.get(rule)) != null ? _a2 : [];
    rows2.push({ rule, children: nested, ancestors });
    for (const child of nested) visit(child, [...ancestors, rule]);
  }
  for (const root of (_a = children.get(void 0)) != null ? _a : []) visit(root, []);
  return rows2;
}
var projections = /* @__PURE__ */ new WeakMap();
var sources = /* @__PURE__ */ new WeakMap();
function visibleCategories(data) {
  const all = data.activityColors;
  const depth = categoryDepth(data.categoryDepth);
  const cached = projections.get(all);
  if ((cached == null ? void 0 : cached.depth) === depth) return cached.visible;
  const owners = /* @__PURE__ */ new Map();
  for (const { rule, ancestors } of categoryTree(all)) {
    if (ancestors.length >= depth) owners.set(rule, ancestors[depth - 1]);
  }
  const visible = owners.size ? all.filter((rule) => !owners.has(rule)) : all;
  if (owners.size) sources.set(visible, { all, owners });
  projections.set(all, { depth, visible });
  return visible;
}
function activityColors(raw) {
  var _a, _b;
  const result = [];
  const seen = /* @__PURE__ */ new Set();
  const items = Array.isArray(raw) ? raw : examples;
  for (const item of items) {
    if (!item || typeof item !== "object" || !("tag" in item) || !("color" in item)) continue;
    const { tag, color } = item;
    if (typeof tag !== "string" || !validActivityTag(tag) || seen.has(tag.toLowerCase())) continue;
    if (typeof color !== "string" || !/^#[0-9a-f]{6}$/i.test(color)) continue;
    seen.add(tag.toLowerCase());
    const previous = "pendingTags" in item ? item.pendingTags : "aliases" in item ? item.aliases : void 0;
    const pendingTags = Array.isArray(previous) ? previous : [];
    const id = "id" in item && typeof item.id === "string" && /^[a-z0-9-]{1,64}$/i.test(item.id) ? item.id : void 0;
    const name = "name" in item && typeof item.name === "string" ? item.name.trim() : "";
    const icon = "icon" in item && typeof item.icon === "string" && /^[\w:.-]{1,128}$/.test(item.icon) ? item.icon : "";
    result.push({
      tag,
      color,
      ...id && { id },
      ..."inheritColor" in item && item.inheritColor === true && { inheritColor: true },
      ..."inheritIcon" in item && item.inheritIcon === true && { inheritIcon: true },
      ...icon && { icon },
      ...name && !/[\r\n]/.test(name) ? { name } : {},
      pendingTags: pendingTags.filter((a) => typeof a === "string" && validActivityTag(a))
    });
  }
  for (const rule of result) {
    rule.pendingTags = (_a = rule.pendingTags) == null ? void 0 : _a.filter((tag) => {
      if (tag !== rule.tag && tag.toLowerCase() === rule.tag.toLowerCase()) return true;
      if (seen.has(tag.toLowerCase())) return false;
      seen.add(tag.toLowerCase());
      return true;
    });
    if (!((_b = rule.pendingTags) == null ? void 0 : _b.length)) delete rule.pendingTags;
  }
  for (const { rule, children, ancestors } of categoryTree(result)) {
    if (!ancestors.length) {
      delete rule.inheritColor;
      delete rule.inheritIcon;
    }
    for (const child of children) {
      if (child.inheritColor) child.color = rule.color;
      if (child.inheritIcon) {
        if (rule.icon) child.icon = rule.icon;
        else delete child.icon;
      }
    }
  }
  return result;
}
function quickCategories(rules, order, hidden = []) {
  const list2 = categoryTree(rules).map(({ rule }) => rule);
  const rank = new Map(order.map((tag, index) => [tag.toLowerCase(), index]));
  const position = (rule) => {
    var _a, _b;
    return (_b = rank.get(rule.tag.toLowerCase())) != null ? _b : Math.min(...((_a = rule.pendingTags) != null ? _a : []).map((alias) => {
      var _a2;
      return (_a2 = rank.get(alias.toLowerCase())) != null ? _a2 : Infinity;
    }));
  };
  const excluded = new Set(hidden.map((tag) => tag.toLowerCase()));
  return list2.filter((rule) => {
    var _a;
    return ![rule.tag, ...(_a = rule.pendingTags) != null ? _a : []].some((tag) => excluded.has(tag.toLowerCase()));
  }).sort((a, b) => position(a) - position(b));
}
function categoryLabel({ name, tag }) {
  if (name == null ? void 0 : name.trim()) return name.trim();
  const words = tag.slice(1).split("/").pop().replace(/[-_]+/g, " ");
  return words.charAt(0).toUpperCase() + words.slice(1);
}
function categoryRoot(value) {
  const tag = typeof value === "string" ? normalizeActivityTag(value) : "";
  return validActivityTag(tag) && !tag.includes("/") ? tag : "";
}
function suggestActivityTag(name, root = "#task") {
  const slug = name.trim().toLowerCase().replace(/[^\p{L}\p{N}_]+/gu, "-").replace(/^-|-$/g, "");
  return slug ? (categoryRoot(root) || "#task") + "/" + slug : "";
}
function normalizeActivityTag(input) {
  const tag = input.trim();
  return tag && !tag.startsWith("#") ? "#" + tag : tag;
}
function categoryBatch(rows2, depth = 2, unchangedBranch) {
  const seen = /* @__PURE__ */ new Set();
  const rules = [];
  for (const row of rows2) {
    const { original: original2, name, tag: input, color, icon, inheritColor, inheritIcon } = row;
    const tag = normalizeActivityTag(input);
    if (!tag && !original2 && !(name == null ? void 0 : name.trim())) continue;
    if (name && /[\r\n]/.test(name)) return { error: "Enter a single line for the category name." };
    if (!validActivityTag(tag)) return { error: "Enter a single tag such as #task/work in each category." };
    const level2 = tag.split("/").length - 1;
    if (tag !== (original2 == null ? void 0 : original2.tag) && level2 > categoryDepth(depth) && !(original2 && level2 <= MAX_CATEGORY_DEPTH && (unchangedBranch == null ? void 0 : unchangedBranch(row)))) {
      return { error: depth !== 2 ? "Increase Maximum category depth before editing " + tag : "Use at most two levels below the root or increase Maximum category depth." };
    }
    if (seen.has(tag.toLowerCase())) return { error: "Duplicate category tag " + tag };
    seen.add(tag.toLowerCase());
    rules.push({ tag, name, color, icon, inheritColor, inheritIcon, id: original2 == null ? void 0 : original2.id });
  }
  return { rules: activityColors(rules) };
}
function ruleTags(rule) {
  var _a;
  return [rule.tag, ...(_a = rule.pendingTags) != null ? _a : []].map((tag) => tag.toLowerCase());
}
function tagTokens(title) {
  const visible = title.replace(/<!--.*?-->|\[\[.*?\]\]|\[[^\]]*\]\([^)]*\)|`[^`]*`/gu, (part) => " ".repeat(part.length));
  return [...visible.matchAll(/#[\p{L}\p{N}_/-]+/gu)].filter(({ index, 0: word }) => (!index || /\s/.test(title[index - 1])) && (index + word.length === title.length || /\s/.test(title[index + word.length])));
}
function compactBlockTitle(title) {
  for (const match of tagTokens(title).reverse()) {
    if (/^#\d+$/.test(match[0])) continue;
    title = title.slice(0, match.index) + title.slice(match.index + match[0].length).trimStart();
  }
  return title.trim();
}
function replaceCategoryTags(line, replacements) {
  for (const match of tagTokens(line).reverse()) {
    const tag = replacements.get(match[0].toLowerCase());
    if (tag) line = line.slice(0, match.index) + tag + line.slice(match.index + match[0].length);
  }
  return line;
}
function activityColor(title, rules) {
  var _a, _b;
  const words = new Set(tagTokens(title).map((match) => match[0].toLowerCase()));
  const matches = (rule) => ruleTags(rule).some((tag) => words.has(tag));
  const projection = sources.get(rules);
  const all = (_a = projection == null ? void 0 : projection.all) != null ? _a : rules;
  let first = all.find(matches);
  if (first && words.size > 1 && first.tag.includes("/")) {
    for (const rule of all) {
      if (rule.tag.toLowerCase().startsWith(first.tag.toLowerCase() + "/") && matches(rule)) first = rule;
    }
  }
  return first && ((_b = projection == null ? void 0 : projection.owners.get(first)) != null ? _b : first);
}
function withCategory(title, tag, rules) {
  var _a, _b, _c;
  if (tag && !rules.some((rule) => rule.tag === tag)) return title;
  const categories = new Set(((_b = (_a = sources.get(rules)) == null ? void 0 : _a.all) != null ? _b : rules).flatMap(ruleTags));
  for (const match of tagTokens(title).reverse()) {
    if (!categories.has(match[0].toLowerCase())) continue;
    title = title.slice(0, match.index) + title.slice(match.index + match[0].length).trimStart();
  }
  const clean = title.trim();
  const id = (_c = clean.match(/(?:^|\s)(\^[\w-]+)$/u)) == null ? void 0 : _c[1];
  return [id ? clean.slice(0, -id.length).trimEnd() : clean, tag, id].filter(Boolean).join(" ");
}
function categoryParts(title, rules) {
  if (!(rules == null ? void 0 : rules.length)) return { name: title, categories: [] };
  const tokens = tagTokens(title);
  const labels = /* @__PURE__ */ new Map();
  for (const match of tokens.reverse()) {
    const rule = activityColor(match[0], rules);
    if (!rule) continue;
    labels.set(categoryLabel(rule), rule);
    title = title.slice(0, match.index) + title.slice(match.index + match[0].length).trimStart();
  }
  const name = labels.size ? title.trim() : title;
  const categories = [...labels.values()].reverse().filter((rule) => categoryLabel(rule).toLowerCase() !== name.toLowerCase());
  return { name, categories };
}
function categoryDisplay(title, rules) {
  const { name, categories } = categoryParts(title, rules);
  return [name, ...categories.map(categoryLabel)].filter(Boolean).join(" \xB7 ");
}
function activitySummary(days, plans, rules, from, to) {
  var _a, _b, _c;
  const colors = /* @__PURE__ */ new Map();
  const totals = /* @__PURE__ */ new Map();
  for (const day of days) {
    const lastEnd = /* @__PURE__ */ new Map();
    for (const a of [...(_a = plans[day]) != null ? _a : []].sort((x, y) => x.start - y.start)) {
      if (a.allDay || a.start >= to || a.start + a.duration <= from) continue;
      const rule = activityColor(a.name, rules);
      if (!rule) continue;
      colors.set(a, rule);
      const start = Math.max(from, a.start, (_b = lastEnd.get(rule.tag)) != null ? _b : from);
      const end = Math.min(to, a.start + a.duration);
      if (end <= start) continue;
      totals.set(rule.tag, ((_c = totals.get(rule.tag)) != null ? _c : 0) + end - start);
      lastEnd.set(rule.tag, end);
    }
  }
  return { colors, totals };
}

// src/domain/colors.ts
var COLORS = {
  slate: "#94a3b8",
  neutral: "#525252",
  orange: "#fb923c",
  yellow: "#facc15",
  amber: "#fbbf24",
  lime: "#a3e635",
  green: "#4ade80",
  emerald: "#34d399",
  teal: "#2dd4bf",
  cyan: "#22d3ee",
  sky: "#38bdf8",
  blue: "#60a5fa",
  indigo: "#818cf8",
  violet: "#a78bfa",
  purple: "#c084fc",
  fuchsia: "#e879f9",
  pink: "#f472b6",
  rose: "#fb7185"
};
var COLOR_NAMES = Object.keys(COLORS);

// src/domain/plan.ts
var WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
var pad = (n) => String(n).padStart(2, "0");
function dateKey(d) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}
function parseKey(k) {
  const [y, m, d] = k.split("-").map(Number);
  return new Date(y, m - 1, d);
}
function addDays(k, n) {
  const d = parseKey(k);
  d.setDate(d.getDate() + n);
  return dateKey(d);
}
function weekdayName(k) {
  return WEEKDAYS[(parseKey(k).getDay() + 6) % 7];
}
function toTime(min) {
  return `${pad(Math.floor(min / 60))}:${pad(min % 60)}`;
}
function toMinutes(t) {
  const [h, m] = t.split(":");
  return Number(h) * 60 + Number(m);
}
function formatClock(min, fmt) {
  const m = (min % 1440 + 1440) % 1440;
  if (fmt === "24h") return toTime(m);
  const h = Math.floor(m / 60);
  return `${h % 12 || 12}:${pad(m % 60)} ${h >= 12 ? "PM" : "AM"}`;
}
function formatDuration(min) {
  const h = Math.floor(min / 60);
  const m = min % 60;
  return `${h ? h + "hr" : ""}${h && m ? " " : ""}${m ? m + "m" : ""}` || "0m";
}
function emptySlot(start, duration2) {
  return { id: `empty-${start}`, name: "Free time", start, duration: duration2, empty: true };
}
function fillEmptyTime(plan) {
  const sorted = [...plan].sort((a, b) => a.start - b.start);
  const out = [];
  let cursor = 0;
  for (const a of sorted) {
    if (a.start > cursor) out.push(emptySlot(cursor, a.start - cursor));
    out.push(a);
    cursor = Math.max(cursor, a.start + a.duration);
  }
  if (cursor < 1440) out.push(emptySlot(cursor, 1440 - cursor));
  return out;
}
function splitHalves(slots) {
  const am = [];
  const pm = [];
  for (const s of slots) {
    const end = s.start + s.duration;
    if (end <= 720) am.push(s);
    else if (s.start >= 720) pm.push({ ...s, start: s.start - 720 });
    else {
      am.push({ ...s, duration: 720 - s.start });
      pm.push({ ...s, start: 0, duration: end - 720 });
    }
  }
  return [am, pm];
}
function findOverlap(plan, start, duration2, ignoreId) {
  return plan.find((a) => a.id !== ignoreId && start < a.start + a.duration && a.start < start + duration2);
}
function slotColor(a) {
  return a.empty ? null : COLORS.slate;
}
function currentSlot(plan, nowMin) {
  var _a;
  const slots = fillEmptyTime(plan);
  const i = slots.findIndex((s) => nowMin >= s.start && nowMin < s.start + s.duration);
  return { current: i === -1 ? null : slots[i], next: (_a = slots[i + 1]) != null ? _a : null };
}
var STEP = 10;
var MIN_ACTIVITY = 10;
function nextFreeSpan(schedule, from) {
  for (const slot of fillEmptyTime(schedule.filter((item) => !item.allDay))) {
    if (!slot.empty) continue;
    const start = Math.max(from, slot.start);
    const duration2 = slot.start + slot.duration - start;
    if (duration2 >= MIN_ACTIVITY) return { start, duration: duration2 };
  }
}
var snap = (m) => Math.round(m / STEP) * STEP;
function neighbours(plan, id) {
  const sorted = [...plan].sort((a, b) => a.start - b.start);
  const i = sorted.findIndex((a) => a.id === id);
  if (i === -1) return { prevEnd: 0, nextStart: 1440 };
  const prev = sorted[i - 1];
  const next = sorted[i + 1];
  return { prevEnd: prev ? prev.start + prev.duration : 0, nextStart: next ? next.start : 1440 };
}
function freeStarts(plan, id, duration2) {
  const maxStart = 1440 - duration2;
  if (maxStart < 0) return [];
  const others = plan.filter((a) => a.id !== id).sort((a, b) => a.start - b.start);
  const ranges = [];
  let cursor = 0;
  for (const a of others) {
    const hi = Math.min(a.start - duration2, maxStart);
    if (hi >= cursor) ranges.push([cursor, hi]);
    cursor = Math.max(cursor, a.start + a.duration);
  }
  if (cursor <= maxStart) ranges.push([cursor, maxStart]);
  return ranges;
}
function moveTarget(plan, id, o, dMin) {
  const maxStart = 1440 - o.duration;
  if (maxStart < 0) return o.start;
  const desired = Math.max(0, Math.min(snap(o.start + dMin), maxStart));
  const ranges = freeStarts(plan, id, o.duration);
  if (!ranges.length) return o.start;
  if (ranges.some(([lo, hi]) => desired >= lo && desired <= hi)) return desired;
  let best = o.start;
  if (dMin < 0) {
    for (const [lo] of ranges) {
      if (lo >= desired && lo <= o.start) best = Math.min(best, lo);
    }
  } else {
    for (const [, hi] of ranges) {
      if (hi <= desired && hi >= o.start) best = Math.max(best, hi);
    }
  }
  return best;
}
function applyDrag(mode, o, dMin, b) {
  const lo = Math.min(MIN_ACTIVITY, o.duration);
  if (mode === "move") {
    const s2 = Math.max(b.prevEnd, Math.min(snap(o.start + dMin), b.nextStart - o.duration));
    return { start: s2, duration: o.duration };
  }
  if (mode === "right") {
    const d = Math.max(lo, Math.min(snap(o.duration + dMin), b.nextStart - o.start));
    return { start: o.start, duration: d };
  }
  const end = o.start + o.duration;
  const s = Math.max(b.prevEnd, Math.min(snap(o.start + dMin), end - lo));
  return { start: s, duration: end - s };
}
function freeGapAt(plan, minute2) {
  if (!Number.isFinite(minute2) || minute2 < 0 || minute2 >= 1440) return null;
  if (plan.some((a) => minute2 >= a.start && minute2 < a.start + a.duration)) return null;
  let freeStart = 0;
  let freeEnd = 1440;
  for (const a of plan) {
    const end = a.start + a.duration;
    if (end <= minute2) freeStart = Math.max(freeStart, end);
    else if (a.start > minute2) freeEnd = Math.min(freeEnd, a.start);
  }
  return freeEnd - freeStart < MIN_ACTIVITY ? null : { freeStart, freeEnd };
}
function selectedSpan(gap, down, at) {
  const { freeStart, freeEnd } = gap;
  const start = Math.max(freeStart, Math.min(snap(Math.min(down, at)), freeEnd - MIN_ACTIVITY));
  const end = Math.min(freeEnd, Math.max(snap(Math.max(down, at)), start + MIN_ACTIVITY));
  return { start, duration: end - start };
}
function freeSlotAt(plan, minute2) {
  const gap = freeGapAt(plan, minute2);
  if (!gap) return null;
  const { freeStart, freeEnd } = gap;
  const start = Math.max(freeStart, Math.min(snap(minute2), freeEnd - MIN_ACTIVITY));
  return { start, duration: Math.min(30, freeEnd - start) };
}
function nearestFreeStart(plan, desired, duration2, ignoreId) {
  const maxStart = 1440 - duration2;
  if (duration2 < MIN_ACTIVITY || maxStart < 0) return null;
  const wanted = Math.max(0, Math.min(snap(desired), maxStart));
  const ranges = freeStarts(plan, ignoreId != null ? ignoreId : "", duration2);
  if (!ranges.length) return null;
  let best = null;
  for (const [lo, hi] of ranges) {
    const candidate = Math.max(lo, Math.min(wanted, hi));
    if (best === null || Math.abs(candidate - wanted) < Math.abs(best - wanted)) best = candidate;
  }
  return best;
}

// src/notes/note.ts
var DEFAULT_NOTE_HEADING = "TaskTime";
var ITEM_RE = /^\s*(?:[-*+]|\d+[.)])\s+(?:\[([ xX])\]\s+)?(.+?)\s*$/;
var RANGE_RE = /^(\d{1,2}:\d{2}\s*(?:[AaPp][Mm])?)\s*(?:-|–|—|\bto\b)\s*(\d{1,2}:\d{2}\s*(?:[AaPp][Mm])?)\s*(.*)$/u;
function parseClock(token) {
  var _a;
  const m = token.trim().match(/^(\d{1,2}):(\d{2})\s*([AaPp][Mm])?$/);
  if (!m) return null;
  const minutes = Number(m[2]);
  if (minutes > 59) return null;
  let hours4 = Number(m[1]);
  const suffix = (_a = m[3]) == null ? void 0 : _a.toLowerCase();
  if (suffix) {
    if (hours4 < 1 || hours4 > 12) return null;
    hours4 = hours4 % 12 + (suffix === "pm" ? 12 : 0);
  } else if (hours4 > 24 || hours4 === 24 && minutes !== 0) {
    return null;
  }
  return hours4 * 60 + minutes;
}
function parseNoteBlock(line, overnight = false) {
  var _a, _b;
  const item = line.match(ITEM_RE);
  if (!item) return null;
  const done = item[1] === "x" || item[1] === "X";
  let rest = item[2];
  const prefix = (_b = (_a = rest.match(/^((?:#[\p{L}\p{N}_/-]+\s+)+)/u)) == null ? void 0 : _a[1]) != null ? _b : "";
  if (prefix) rest = rest.slice(prefix.length);
  const range3 = rest.match(RANGE_RE);
  if (!range3) return null;
  const start = parseClock(range3[1]);
  let end = parseClock(range3[2]);
  if (start === null || start >= 1440 || end === null) return null;
  if (overnight && end < start) end += 1440;
  if (end <= start) return null;
  rest = (prefix ? `${prefix.trim()} ` : "") + range3[3];
  rest = rest.replace(/\s*<!--\s*tasktime:(?:(?!-->).)*-->\s*$/, "");
  const name = rest.trim();
  if (!name) return null;
  const timing = { name, start, duration: end - start };
  return item[1] === void 0 ? { ...timing, plainBullet: true } : { ...timing, done };
}
function formatNoteRange(block, fmt) {
  const start = fmt === "12h" ? formatClock(block.start, "12h") : toTime(block.start);
  const endMin = block.start + block.duration;
  const end = endMin === 1440 ? "24:00" : fmt === "12h" ? formatClock(endMin, "12h") : toTime(endMin);
  return `${start} - ${end}`;
}
function timedMarker(done, format) {
  return done ? "[x] " : format === "bullet" ? "" : "[ ] ";
}
function serializeNoteBlock(block, fmt, format = "checkbox") {
  const name = block.name.replace(/\s+/g, " ").trim() || "Activity";
  return `- ${timedMarker(!!block.done, format)}${formatNoteRange(block, fmt)} ${name}`;
}
function headingLevel(line) {
  var _a, _b;
  return (_b = (_a = line.match(/^(#{1,6})\s+/)) == null ? void 0 : _a[1].length) != null ? _b : 0;
}
function isHeading(line, text) {
  const m = line.match(/^#{1,6}\s+(.*?)\s*#*\s*$/);
  return !!m && m[1].toLowerCase() === text.trim().toLowerCase();
}
function splitEol(text) {
  if (text === "") return { lines: [], eol: "\n" };
  return { lines: text.split(/\r?\n/), eol: text.includes("\r\n") ? "\r\n" : "\n" };
}
function sectionLines(lines, heading2, includeSubheadings = true) {
  const code = fencedLines(lines);
  const i = lines.findIndex((l, index) => !code.has(index) && isHeading(l, heading2));
  if (i === -1) return null;
  const level2 = headingLevel(lines[i]);
  let end = lines.length;
  for (let j = i + 1; j < lines.length; j++) {
    if (code.has(j)) continue;
    const l = headingLevel(lines[j]);
    if (l && (!includeSubheadings || l <= level2)) {
      end = j;
      break;
    }
  }
  return { start: i, end };
}
function fencedLines(lines) {
  const code = /* @__PURE__ */ new Set();
  let fence = null;
  lines.forEach((line, i) => {
    const marker = line.match(/^ {0,3}(`{3,}|~{3,})(.*)$/);
    if (marker) {
      code.add(i);
      if (!fence) fence = { char: marker[1][0], length: marker[1].length };
      else if (marker[1][0] === fence.char && marker[1].length >= fence.length && !marker[2].trim()) fence = null;
    } else if (fence) code.add(i);
  });
  return code;
}

// src/notes/children.ts
function readChildItems(raw) {
  const fenced = fencedLines(raw.map((line) => line.trimStart()));
  const items = [];
  const levels2 = [];
  for (let line = 1; line < raw.length; line++) {
    if (fenced.has(line)) continue;
    const match = raw[line].match(/^(\s+)([-*+]|\d+[.)])\s+(?:\[([ xX])\]\s+)?(.*)$/);
    if (!match) continue;
    const indent = match[1].replace(/\t/g, "    ").length;
    while (levels2.length && levels2[levels2.length - 1] > indent) levels2.pop();
    if (!levels2.length || levels2[levels2.length - 1] < indent) levels2.push(indent);
    items.push({
      line,
      text: match[4],
      depth: levels2.length - 1,
      marker: match[2],
      ...match[3] !== void 0 ? { checked: match[3].toLowerCase() === "x" } : {}
    });
  }
  return items;
}
function toggleChild(raw, line, done) {
  if (!readChildItems(raw).some((item) => item.line === line && item.checked !== void 0)) throw new Error("This checklist item changed. Refresh before trying again.");
  return raw.map((text, index) => index === line ? text.replace(/^(\s+(?:[-*+]|\d+[.)])\s+\[)[ xX](\])/, `$1${done ? "x" : " "}$2`) : text);
}
var childIndent = "    ";
function outerIndent(raw, fallback = childIndent) {
  var _a;
  const children = raw.slice(1).filter((line) => line.trim());
  if (children.length && children.every((line) => line.startsWith("	"))) return "	";
  const spaces = children.map((line) => {
    var _a2;
    return (_a2 = line.match(/^ {2,}(?=\S)/)) == null ? void 0 : _a2[0];
  }).filter((s) => !!s);
  return spaces.reduce((a, b) => a.length <= b.length ? a : b, (_a = spaces[0]) != null ? _a : fallback);
}
function nestedLines(markdown, raw = [], unit = childIndent) {
  const lines = markdown.replace(/\r\n?/g, "\n").split("\n");
  while (lines.length && !lines[lines.length - 1].trim()) lines.pop();
  if (!lines.some((line) => line.trim())) return [];
  const indent = outerIndent(raw, unit);
  return lines.map((line) => line.trim() ? indent + line : "");
}
function nestedDraft(raw) {
  const indent = outerIndent(raw);
  return raw.slice(1).map((line) => line.startsWith(indent) ? line.slice(indent.length) : line.replace(/^(?: {2}|\t)/, "")).join("\n");
}

// src/notes/note-store.ts
function readAllEntries(text, heading2, mode) {
  var _a;
  const { lines } = splitEol(text);
  const section = sectionLines(lines, heading2);
  const fenced = fencedLines(lines);
  const entries = [];
  let frontmatterEnd = -1;
  if (((_a = lines[0]) == null ? void 0 : _a.trim()) === "---") {
    frontmatterEnd = lines.findIndex((line, index) => index > 0 && /^(---|\.\.\.)\s*$/.test(line));
    if (frontmatterEnd < 0) return [];
  }
  for (let i = frontmatterEnd + 1; i < lines.length; i++) {
    if (fenced.has(i) || /^\s/.test(lines[i])) continue;
    const timed = parseNoteBlock(lines[i], mode === "notifications");
    const checkbox = lines[i].match(/^(?:[-*+]|\d+[.)])\s+\[([ xX])\]\s+(.+?)\s*$/);
    const timedPrefix = checkbox && /^(?:#[\p{L}\p{N}_/-]+\s+)*\d{1,2}:\d{2}/u.test(checkbox[2]);
    const parsed = timed && section && i > section.start && i < section.end ? timed : !timed && checkbox && !timedPrefix ? { name: checkbox[2], done: checkbox[1].toLowerCase() === "x", allDay: true, start: 0, duration: 0 } : null;
    if (!parsed) continue;
    let end = i + 1;
    let scan = end;
    while (scan < lines.length) {
      if (!lines[scan].trim()) {
        scan++;
        continue;
      }
      if (!/^(?:\t| {2,})/.test(lines[scan])) break;
      end = ++scan;
    }
    const raw = lines.slice(i, end);
    entries.push({ ...parsed, children: readChildItems(raw), id: `${i}:${raw.join("\n")}`, line: i, end, raw });
    i = end - 1;
  }
  return entries;
}
function locateEntry(text, heading2, original2) {
  const matches = readAllEntries(text, heading2).filter((entry) => entry.raw.join("\n") === original2.raw.join("\n"));
  if (matches.length !== 1) throw new Error("The task changed or is ambiguous in its Daily Note. Refresh before editing it.");
  return matches[0];
}
function replaceEntry(text, entry, replacement) {
  const { lines, eol } = splitEol(text);
  lines.splice(entry.line, entry.end - entry.line, ...replacement != null ? replacement : []);
  return lines.join(eol);
}
function editedLines(entry, change, fmt, format = entry.plainBullet ? "bullet" : "checkbox") {
  let line = change.allDay ? `- [${change.done ? "x" : " "}] ${change.name}` : serializeNoteBlock(change, fmt, format);
  if (change.allDay && !entry.allDay && change.name === entry.name) {
    line = entry.raw[0].replace(/\d{1,2}:\d{2}\s*(?:[AaPp][Mm])?\s*(?:-|–|—|\bto\b)\s*\d{1,2}:\d{2}(?:\s*[AaPp][Mm])?\s*/, "");
    if (!/^(?:[-*+]|\d+[.)])\s+\[[ xX]\]/.test(line)) line = line.replace(/^((?:[-*+]|\d+[.)])\s+)/, "$1[ ] ");
  }
  if (change.name === entry.name && !!change.allDay === !!entry.allDay) {
    line = entry.raw[0];
    if (change.start !== entry.start || change.duration !== entry.duration) {
      const range3 = formatNoteRange(change, fmt);
      line = line.replace(/\d{1,2}:\d{2}\s*(?:[AaPp][Mm])?\s*(?:-|–|—|\bto\b)\s*\d{1,2}:\d{2}(?:\s*[AaPp][Mm])?/, () => range3);
    }
    const convert = !change.allDay && !!entry.plainBullet !== (format === "bullet");
    if (convert || !!change.done !== !!entry.done) {
      const marker = !change.allDay && format === "bullet" ? "" : `[${change.done ? "x" : " "}] `;
      line = line.replace(/^((?:[-*+]|\d+[.)])\s+)(?:\[[ xX]\]\s+)?/, `$1${marker}`);
    }
  }
  return [line, ...entry.raw.slice(1)];
}
function appendEntry(text, heading2, raw, format = { level: 2, separator: false }) {
  var _a;
  const { lines, eol } = splitEol(text);
  const section = sectionLines(lines, heading2);
  if (!section) {
    const gap = text && !text.endsWith(eol + eol) ? text.endsWith(eol) ? eol : eol + eol : "";
    const last = format.separator ? (_a = text.trimEnd().split("\n").pop()) == null ? void 0 : _a.trim() : "";
    const divider = last && !/^-{3,}$/.test(last) ? "---" + eol + eol : "";
    return text + gap + divider + "#".repeat(format.level) + " " + heading2 + eol + raw.join(eol) + eol;
  }
  let at = section.end;
  while (at > section.start + 1 && !lines[at - 1].trim()) at--;
  lines.splice(at, 0, ...raw);
  return lines.join(eol);
}

// src/ui/note-category-tags.ts
function noteTagLines(text, data) {
  const lines = /* @__PURE__ */ new Map();
  if (!data.hideCategoryTagsInNotes || !data.activityColorsEnabled || !text.includes("#")) return lines;
  const tags = new Set(data.activityColors.flatMap((rule) => {
    var _a;
    return [rule.tag, ...(_a = rule.pendingTags) != null ? _a : []];
  }).map((tag) => tag.toLowerCase()));
  for (const entry of readAllEntries(text, data.noteHeading)) {
    const matches = tagTokens(entry.raw[0]).filter((match) => tags.has(match[0].toLowerCase()));
    if (!matches.length) continue;
    const title = entry.name.split(/\s+/).filter((word) => !tags.has(word.toLowerCase()) && !/^\^[\w-]+$/.test(word));
    if (title.length) lines.set(entry.line, matches);
  }
  return lines;
}
function liveTags(data) {
  const hidden = import_view.Decoration.replace({});
  return import_view.ViewPlugin.fromClass(class {
    constructor(view) {
      this.decorations = import_view.Decoration.none;
      this.lines = /* @__PURE__ */ new Map();
      this.draw(view, true);
    }
    update(update) {
      const modeChanged = update.startState.field(import_obsidian.editorLivePreviewField, false) !== update.state.field(import_obsidian.editorLivePreviewField, false);
      if (modeChanged || update.docChanged || update.selectionSet || update.viewportChanged)
        this.draw(update.view, modeChanged || update.docChanged);
    }
    draw(view, read) {
      const { state } = view;
      if (!state.field(import_obsidian.editorLivePreviewField, false)) {
        this.decorations = import_view.Decoration.none;
        return;
      }
      if (read) this.lines = noteTagLines(state.doc.toString(), data);
      const ranges = [];
      const first = state.doc.lineAt(view.viewport.from).number;
      const last = state.doc.lineAt(view.viewport.to).number;
      for (let n = first; n <= last; n++) {
        const tags = this.lines.get(n - 1);
        if (!tags) continue;
        const line = state.doc.line(n);
        if (state.selection.ranges.some((range3) => range3.from <= line.to && range3.to >= line.from)) continue;
        for (const match of tags) {
          const start = line.from + match.index;
          ranges.push(hidden.range(start, start + match[0].length));
        }
      }
      this.decorations = import_view.Decoration.set(ranges);
    }
  }, { decorations: (plugin) => plugin.decorations });
}
var NoteCategoryTags = class {
  constructor(plugin) {
    this.plugin = plugin;
    this.extensions = [];
    this.signature = "";
    this.refresh(true);
    plugin.registerEditorExtension(this.extensions);
    plugin.registerMarkdownPostProcessor((el, ctx) => {
      var _a, _b;
      if (!this.signature || !el.querySelector("li a.tag")) return;
      const section = ctx.getSectionInfo(el);
      if (!section) return;
      if (((_a = this.last) == null ? void 0 : _a.text) !== section.text) this.last = { text: section.text, lines: noteTagLines(section.text, plugin.data) };
      for (const tag of Array.from(el.querySelectorAll("li a.tag"))) {
        const offset = (_b = tag.closest("li")) == null ? void 0 : _b.getAttribute("data-line");
        if (offset == null) continue;
        const matches = this.last.lines.get(section.lineStart + Number(offset));
        if (matches == null ? void 0 : matches.some((match) => {
          var _a2;
          return match[0].toLowerCase() === ((_a2 = tag.textContent) == null ? void 0 : _a2.toLowerCase());
        })) tag.addClass("tasktime-hidden-note-tag");
      }
    });
  }
  refresh(initial = false) {
    const data = this.plugin.data;
    const signature = data.hideCategoryTagsInNotes && data.activityColorsEnabled ? JSON.stringify([data.noteHeading, data.activityColors.map((rule) => [rule.tag, rule.pendingTags])]) : "";
    if (signature === this.signature) return;
    this.signature = signature;
    this.last = void 0;
    this.extensions.splice(0, this.extensions.length, ...signature ? [liveTags(data)] : []);
    if (initial) return;
    const { workspace } = this.plugin.app;
    workspace.updateOptions();
    for (const leaf of workspace.getLeavesOfType("markdown")) {
      if (leaf.view instanceof import_obsidian.MarkdownView && leaf.view.getMode() === "preview") leaf.view.previewMode.rerender(true);
    }
  }
};

// src/ui/category-icons.ts
var import_obsidian2 = require("obsidian");
var artwork = {
  work: ["M10 28H90V82H10Z", "M10 28H90V82H10ZM34 28V16H66V28M10 43Q50 65 90 43M50 51V61"],
  meeting: ["M10 14H74V60H40L22 76V60H10Z", "M10 14H74V60H40L22 76V60H10ZM28 36H55M90 40V76H80V89L62 76H49"],
  health: ["M50 87L16 53C-7 22 30 0 50 27C70 0 107 22 84 53Z", "M50 87L16 53C-7 22 30 0 50 27C70 0 107 22 84 53ZM28 49H40L47 36L55 61L62 49H72"],
  exercise: ["M18 29H33V71H18ZM67 29H82V71H67Z", "M18 29H33V71H18ZM67 29H82V71H67ZM33 50H67M7 44V56M93 44V56"],
  rest: ["M68 84A39 39 0 0 1 36 12Q25 67 88 62Q82 78 68 84Z", "M68 84A39 39 0 0 1 36 12Q25 67 88 62Q82 78 68 84ZM69 11V39M55 25H83"],
  personal: ["M50 10A40 40 0 1 0 50 90A40 40 0 1 0 50 10", "M50 10A40 40 0 1 0 50 90A40 40 0 1 0 50 10ZM50 26A13 13 0 1 0 50 52A13 13 0 1 0 50 26ZM22 77Q50 47 78 77"],
  home: ["M12 43L50 11L88 43V86H12Z", "M7 47L50 11L93 47M16 42V86H84V42M39 86V57H61V86"],
  family: ["M9 43L50 11L91 43V85H9Z", "M9 43L50 11L91 43V85H9ZM50 72L35 57C26 45 42 36 50 47C58 36 74 45 65 57Z"],
  baby: ["M17 36H84V60Q50 104 17 60Z", "M24 35A26 26 0 0 1 76 35M17 36H84V60Q50 104 17 60ZM34 36V47A16 16 0 0 0 66 47V36M17 58L55 81M84 58L45 81"],
  errands: ["M19 35H81L88 86H12Z", "M19 35H81L88 86H12ZM34 44V28A16 16 0 0 1 66 28V44"],
  focus: ["M50 20A30 30 0 1 0 50 80A30 30 0 1 0 50 20", "M30 10H10V30M70 10H90V30M90 70V90H70M10 70V90H30M50 34A16 16 0 1 0 50 66A16 16 0 1 0 50 34Z"],
  reading: ["M50 28Q28 14 10 20V78Q28 72 50 86Z", "M50 28Q28 14 10 20V78Q28 72 50 86Q72 72 90 78V20Q72 14 50 28V86"],
  break: ["M12 33H71V53Q71 88 41 88Q12 88 12 53Z", "M12 33H71V53Q71 88 41 88Q12 88 12 53ZM71 39Q107 39 86 61L70 65M30 11V17M52 11V17"],
  outdoors: ["M5 84L39 17L73 84Z", "M5 84L39 17L73 84ZM24 47L39 55L54 47M58 54L70 33L95 84H73"],
  creative: ["M15 64L66 13L87 34L36 85L10 90Z", "M15 64L66 13L87 34L36 85L10 90ZM55 24L76 45M15 64L36 85"],
  social: ["M10 16H90V71H57L33 89V71H10Z", "M10 16H90V71H57L33 89V71H10ZM30 43H31M50 43H51M70 43H71"]
};
var categoryIcons = Object.keys(artwork).map((name) => "tasktime-" + name);
function registerCategoryIcons() {
  for (const [name, [wash, outline]] of Object.entries(artwork)) {
    (0, import_obsidian2.addIcon)("tasktime-" + name, `<g>
      <path d="${wash}" stroke="none" fill="currentColor" fill-opacity="0.24"/>
      <path d="${outline}" fill="none" stroke="currentColor" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/>
    </g>`);
  }
}
function unregisterCategoryIcons() {
  for (const id of categoryIcons) (0, import_obsidian2.removeIcon)(id);
}

// src/ui/timer-labels.ts
var timerLabels = {
  feature: "Activity timer",
  setup: "Timer setup",
  start: "Start timer",
  categoryStart: "Choose a category to start the timer.",
  maximum: "Maximum duration (min)",
  stopNext: "Stop at next scheduled activity",
  review: "Review recording"
};

// src/ui/calendar/confirm-slot.ts
function confirmSlot(root, slot, current) {
  const win = root.ownerDocument.defaultView;
  if (!win || win.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  win.requestAnimationFrame(() => {
    if (!root.isConnected || !current()) return;
    const nodes = root.querySelectorAll('[data-tt-slot="' + slot.date + "/" + slot.start + '"]');
    if (!nodes.length) return;
    nodes.forEach((node) => node.classList.add("tasktime-slot-saved"));
    win.setTimeout(() => {
      nodes.forEach((node) => node.classList.remove("tasktime-slot-saved"));
    }, 520);
  });
}

// src/ui/getting-started.ts
var import_obsidian3 = require("obsidian");
function starterExample(data) {
  const lines = ["#".repeat(data.dailyHeadingLevel) + " " + data.noteHeading];
  if (data.timedTaskFormat !== "bullet") {
    lines.push(serializeNoteBlock({ start: 540, duration: 60, name: "Draft proposal" }, data.clockFormat));
  }
  if (data.timedTaskFormat !== "checkbox") {
    lines.push(serializeNoteBlock({ start: 600, duration: 30, name: "Team meeting" }, data.clockFormat, "bullet"));
  }
  lines.push("- [ ] Book train tickets");
  return lines.join("\n");
}
var GettingStarted = class extends import_obsidian3.Modal {
  constructor(plugin) {
    super(plugin.app);
    this.plugin = plugin;
  }
  onOpen() {
    this.setTitle("Plan your first day");
    const root = this.contentEl;
    const data = this.plugin.data;
    const source = data.noteSource === "journals" ? data.journalName ? "Your daily journal is \u201C" + data.journalName + "\u201D." : "Choose your daily journal in Settings \u2192 TaskTime \u2192 Integrations." : "Enable Daily Notes or Periodic Notes. For Journals, select your journal in Settings \u2192 TaskTime \u2192 Integrations.";
    root.createEl("p", { text: source });
    root.createEl("h3", { text: "Try it in today\u2019s note" });
    root.createEl("p", { text: "Paste this example into your Daily Note. If the heading already exists, paste only the list below it." });
    const example = starterExample(data);
    root.createEl("pre").createEl("code", { text: example });
    root.createEl("p", { text: "Timed entries appear on the calendar. Drag Book train tickets from All-day to a free time to schedule it. Changes are saved in the note." });
    root.createEl("p", { text: "Prefer to start on the calendar? Drag across empty time to choose a duration. On touchscreens, hold before dragging." });
    const status = root.createDiv({ attr: { role: "status" } });
    new import_obsidian3.Setting(root).addButton((button) => button.setButtonText("Copy example").onClick(() => {
      if (!navigator.clipboard) {
        status.setText("Select the example above and copy it manually.");
        return;
      }
      void navigator.clipboard.writeText(example).then(
        () => status.setText("Example copied."),
        () => status.setText("Select the example above and copy it manually.")
      );
    })).addButton((button) => button.setButtonText("Open today").setCta().onClick(() => {
      this.close();
      this.plugin.openToday();
    }));
  }
  onClose() {
    this.contentEl.empty();
  }
};

// src/ui/focus-wake-lock.ts
function keepFocusAwake(doc, update) {
  var _a;
  const api = (_a = doc.defaultView) == null ? void 0 : _a.navigator.wakeLock;
  let enabled = true;
  let generation = 0;
  let held;
  function release(lock) {
    void lock.release().catch(() => {
    });
  }
  function sync() {
    const request = ++generation;
    if (held) {
      const old = held;
      held = void 0;
      release(old);
    }
    if (!api) return update("unsupported");
    if (!enabled || doc.hidden) return update("off");
    update("pending");
    void api.request("screen").then((lock) => {
      if (generation !== request) return release(lock);
      if (lock.released) return update("released");
      held = lock;
      lock.addEventListener("release", () => {
        if (held !== lock) return;
        held = void 0;
        update("released");
      }, { once: true });
      update("awake");
    }).catch(() => {
      if (generation === request) update("released");
    });
  }
  doc.addEventListener("visibilitychange", sync);
  sync();
  return {
    setEnabled(value) {
      enabled = value;
      sync();
    },
    dispose() {
      doc.removeEventListener("visibilitychange", sync);
      enabled = false;
      sync();
    }
  };
}

// src/ui/mobile.ts
function mobileUI(doc) {
  var _a, _b, _c;
  return !!((_c = (_b = (_a = doc == null ? void 0 : doc.body) == null ? void 0 : _a.classList) == null ? void 0 : _b.contains) == null ? void 0 : _c.call(_b, "is-mobile"));
}
function pinSearch(form, page, search) {
  const reveal = () => {
    const padding = parseFloat(form.ownerDocument.defaultView.getComputedStyle(form).paddingTop);
    form.scrollTop += page.getBoundingClientRect().top - form.getBoundingClientRect().top - padding;
  };
  search.addEventListener("focus", reveal);
  search.addEventListener("input", reveal);
  return reveal;
}
function presentTaskSheet(modal, actions, localScroll = false) {
  var _a;
  const { modalEl, containerEl, contentEl } = modal;
  const viewport = (_a = contentEl.ownerDocument.defaultView) == null ? void 0 : _a.visualViewport;
  containerEl.addClass("tasktime-sheet-host");
  modalEl.addClass("tasktime-sheet");
  actions.addClass("tasktime-sheet-actions");
  modalEl.appendChild(actions);
  const fit = () => {
    if (!viewport) return;
    containerEl.style.setProperty("--tt-viewport", viewport.height + "px");
    containerEl.style.setProperty("--tt-viewport-top", viewport.offsetTop + "px");
    const input = contentEl.ownerDocument.activeElement;
    if (!localScroll && input && contentEl.contains(input) && !input.closest(".tasktime-category-options")) input.scrollIntoView({ block: "nearest" });
  };
  fit();
  viewport == null ? void 0 : viewport.addEventListener("resize", fit);
  viewport == null ? void 0 : viewport.addEventListener("scroll", fit);
  return () => {
    viewport == null ? void 0 : viewport.removeEventListener("resize", fit);
    viewport == null ? void 0 : viewport.removeEventListener("scroll", fit);
    actions.remove();
  };
}
function periodSwipe(dx, dy, elapsed2) {
  return elapsed2 >= 0 && elapsed2 < 650 && Math.abs(dx) >= 55 && Math.abs(dx) > 2 * Math.abs(dy) ? dx < 0 ? 1 : -1 : 0;
}
function revealFilter(legend) {
  var _a, _b, _c;
  (_c = (_b = (_a = legend.ownerDocument) == null ? void 0 : _a.defaultView) == null ? void 0 : _b.requestAnimationFrame) == null ? void 0 : _c.call(_b, () => {
    var _a2;
    if (!legend.isConnected) return;
    const active3 = legend.querySelector('[aria-pressed="true"]');
    if (!active3) {
      legend.scrollLeft = 0;
      return;
    }
    const pinned = legend.querySelector(".tasktime-all-categories");
    const box = legend.getBoundingClientRect(), chip = active3.getBoundingClientRect();
    const left = box.left + ((_a2 = pinned == null ? void 0 : pinned.offsetWidth) != null ? _a2 : 0) + 4;
    if (chip.left < left) legend.scrollLeft += chip.left - left;
    else if (chip.right > box.right) legend.scrollLeft += chip.right - box.right + 4;
  });
}
function compactHours(minutes) {
  if (minutes < 60) return minutes + "m";
  const hours4 = Math.floor(minutes / 60);
  return minutes % 60 ? hours4 + ":" + String(minutes % 60).padStart(2, "0") : hours4 + "h";
}

// src/ui/activity-tint.ts
function legendKey(doc) {
  return mobileUI(doc) ? "showMobileActivityLegend" : "showActivityLegend";
}
function enabledActivityColors(data) {
  return data.activityColorsEnabled ? visibleCategories(data) : void 0;
}
function tintActivity(el, title, rules) {
  var _a;
  if (!(rules == null ? void 0 : rules.length)) return;
  const match = activityColor(title, rules);
  el.setAttribute("data-tt-category", (_a = match == null ? void 0 : match.tag) != null ? _a : "");
  return applyActivityTint(el, match);
}
function applyActivityTint(el, match) {
  if (!match) return;
  el.classList.add("tasktime-tinted");
  el.style.setProperty("--tt-tint", match.color);
  return match.color;
}

// src/ui/focus-modal.ts
var import_obsidian5 = require("obsidian");

// src/domain/focus.ts
function eligible(task) {
  return !task.allDay && !task.done && task.duration > 0;
}
function activeAt(task, minute2) {
  return eligible(task) && task.start <= minute2 && minute2 < task.start + task.duration;
}
function currentFocusTask(day, task, now) {
  return day === dateKey(now) && activeAt(task, now.getHours() * 60 + now.getMinutes());
}
function focusSchedule(today, tomorrow, minute2, preferred) {
  let current, next;
  for (const task of today) {
    if (!eligible(task)) continue;
    if (activeAt(task, minute2)) {
      if (!current || task.id === preferred || current.id !== preferred && task.start > current.start) current = task;
    } else if (task.start > minute2 && (!next || task.start < next.start)) next = task;
  }
  if (next) return { current, next, tomorrow: false };
  for (const task of tomorrow) {
    if (eligible(task) && (!next || task.start < next.start)) next = task;
  }
  return { current, next, tomorrow: !!next };
}
function countdown(seconds) {
  const value = Math.max(0, Math.ceil(seconds));
  const parts = [Math.floor(value / 60) % 60, value % 60];
  if (value >= 3600) parts.unshift(Math.floor(value / 3600));
  return parts.map((n) => String(n).padStart(2, "0")).join(":");
}
function focusProgress(current, seconds) {
  const total = current.duration * 60;
  const elapsed2 = Math.min(total, Math.max(0, seconds - current.start * 60));
  return { remaining: total - elapsed2, percent: total ? 100 * elapsed2 / total : 0 };
}
function focusTransition(current, next, tomorrow) {
  return next.start + (tomorrow ? 1440 : 0) - current.start - current.duration;
}

// src/domain/priority.ts
var DEFAULT_PRIORITY_TAGS = { high: "#priority/high", medium: "#priority/medium", low: "#priority/low" };
var levels = ["high", "medium", "low"];
var TASKS_EMOJIS = { highest: "\u{1F53A}", high: "\u23EB", medium: "\u{1F53C}", low: "\u{1F53D}", lowest: "\u23EC" };
var emojiLevels = Object.entries(TASKS_EMOJIS);
var precedence = [...Object.values(TASKS_EMOJIS), ...levels];
function markers(title, tags) {
  var _a, _b;
  const matches = [];
  const parts = /\[\[[^\]]*\]\]|<!--.*?-->|`[^`]*`|\[[^\]]*\]\([^)]*\)|\S+/gu;
  for (const match of title.matchAll(parts)) {
    const word = match[0].replace(/[\uFE0E\uFE0F]$/u, "");
    const emoji = emojiLevels.find(([, value]) => value === word);
    const level2 = (_a = emoji == null ? void 0 : emoji[0]) != null ? _a : levels.find((key3) => tags[key3] === word);
    if (word && level2 && (match.index === 0 || /\s/.test(title[match.index - 1]))) {
      matches.push({ level: level2, value: (_b = emoji == null ? void 0 : emoji[1]) != null ? _b : level2, start: match.index, end: match.index + match[0].length });
    }
  }
  return matches;
}
function priorityChoice(title, tags) {
  if (tags === NO_PRIORITY_TAGS) return;
  const found = markers(title, tags);
  for (const value of precedence) {
    const choice = found.find((item) => item.value === value);
    if (choice) return choice;
  }
}
function priorityFromTitle(title, tags) {
  var _a;
  return (_a = priorityChoice(title, tags)) == null ? void 0 : _a.level;
}
function withoutPriority(title, tags) {
  for (const { start, end } of markers(title, tags).reverse()) {
    title = title.slice(0, start) + title.slice(end).trimStart();
  }
  return title.trim();
}
function withPriority(title, choice, tags) {
  var _a, _b;
  if (tags === NO_PRIORITY_TAGS) return title;
  const marker = levels.find((level2) => level2 === choice);
  const value = marker ? tags[marker] : (_a = emojiLevels.find(([, emoji]) => emoji === choice)) == null ? void 0 : _a[1];
  if (choice && !value) return title;
  const clean = withoutPriority(title, tags);
  if (!value) return clean;
  const suffix = (_b = clean.match(/(?:^|\s)(\^[\w-]+)$/)) == null ? void 0 : _b[1];
  return suffix ? [clean.slice(0, -suffix.length).trimEnd(), value, suffix].filter(Boolean).join(" ") : [clean, value].filter(Boolean).join(" ");
}
function displayTaskName(title, tags, event = false, colors, showTags = true) {
  const name = event || !tags || tags === NO_PRIORITY_TAGS ? title : withoutPriority(title, tags) || title;
  if (!showTags) return compactBlockTitle(name) || (event ? "Event" : "Task");
  return categoryDisplay(name, colors);
}
var NO_PRIORITY_TAGS = { high: "", medium: "", low: "" };
function effectivePriorityTags(settings) {
  return settings.prioritiesEnabled ? settings.priorityTags : NO_PRIORITY_TAGS;
}

// src/ui/category-icon.ts
var import_obsidian4 = require("obsidian");
function addCategoryIcon(host, id) {
  const svg2 = id && (0, import_obsidian4.getIcon)(id);
  if (!svg2) return false;
  svg2.addClass("tasktime-category-icon");
  svg2.setAttribute("aria-hidden", "true");
  host.prepend(svg2);
  host.addClass("has-category-icon");
  return true;
}

// src/ui/task-links.ts
function taskTitleParts(title) {
  const parts = [];
  const pattern = /\[\[([^[\]\n]+)\]\]/g;
  let cursor = 0;
  for (const match of title.matchAll(pattern)) {
    const index = match.index;
    const [rawTarget, ...alias] = match[1].split("|");
    const target = rawTarget.trim();
    if (!target) continue;
    if (index > cursor) parts.push({ text: title.slice(cursor, index) });
    parts.push({ target, text: alias.join("|").trim() || target });
    cursor = index + match[0].length;
  }
  if (cursor < title.length) parts.push({ text: title.slice(cursor) });
  return parts;
}
function readableTitle(title) {
  if (!title.includes("[[")) return title;
  return taskTitleParts(title).map((part) => part.text).join("");
}
function renderTaskTitle(parent, title, open) {
  if (!open) {
    parent.textContent = readableTitle(title);
    return;
  }
  for (const part of taskTitleParts(title)) {
    if (!part.target) {
      parent.appendText(part.text);
      continue;
    }
    const target = part.target;
    const link = parent.createEl("a", {
      cls: "internal-link tasktime-task-link",
      text: part.text,
      attr: { href: "#", "data-href": target, title: `Open ${target}`, draggable: "false" }
    });
    link.addEventListener("auxclick", (event) => {
      event.preventDefault();
      event.stopPropagation();
      if (event.button === 1) open(target, true);
    });
    link.addEventListener("pointerdown", (event) => event.stopPropagation());
    link.addEventListener("keydown", (event) => event.stopPropagation());
    link.addEventListener("click", (event) => {
      event.preventDefault();
      event.stopPropagation();
      open(target, event.metaKey || event.ctrlKey);
    });
  }
}
function noticeText(message, open) {
  if (!message.includes("[[")) return message;
  const fragment = createFragment();
  renderTaskTitle(fragment.createSpan(), message, open);
  return fragment;
}

// src/ui/activity-display.ts
function blockInitials(title) {
  var _a;
  const clean = title.replace(/\[\[([^\]]+)\]\]/gu, (_, link) => {
    var _a2, _b;
    return (_b = (_a2 = link.split("|")[1]) != null ? _a2 : link.split("/").pop()) != null ? _b : link;
  }).replace(/(?:^|\s)#[^\s]+/gu, " ");
  const words = clean.match(/[\p{L}\p{N}][\p{L}\p{N}\p{M}]*/gu);
  if (!words) return (_a = Array.from(clean.trim() || title.trim())[0]) != null ? _a : "";
  return words.slice(0, 2).map((word) => {
    var _a2;
    return (_a2 = word.match(/^.\p{M}*/u)) == null ? void 0 : _a2[0];
  }).join("").toLocaleUpperCase();
}
function indicator(activity, options) {
  if (activity.plainBullet) return options.showBlockEventDiamond ? "\u25C6" : "";
  switch (options.blockTaskStatus) {
    case "checkbox":
      return activity.done ? "\u2611" : "\u2610";
    case "dot":
      return activity.done ? "\u25CF" : "\u25CB";
    case "none":
      return "";
    default:
      return activity.done ? "\u2713" : "";
  }
}
function decorateTitle(host, entry, options) {
  if (entry.done && !entry.plainBullet && options.strikeCompletedTitles) host.addClass("tt-strike");
  if (options.blockLabelMode === "none" || options.blockLabelMode === "text") return false;
  const rule = options.activityColors && activityColor(entry.name, options.activityColors);
  if (!(rule == null ? void 0 : rule.icon) || !addCategoryIcon(host, rule.icon)) return false;
  host.addClass("tt-title-icon");
  host.style.setProperty("--tt-icon-color", rule.color);
  return true;
}
function calendarTitle(host, entry, options, open, readable = false) {
  var _a;
  const mode = (_a = options.blockLabelMode) != null ? _a : "both";
  if (!readable && mode === "none") {
    host.addClass("tt-no-label");
    return;
  }
  if (readable && entry.done && options.softenCompletedBlocks) host.addClass("tt-soft");
  const title = displayTaskName(entry.name, options.priorityTags, entry.plainBullet, options.activityColors, options.showBlockTags);
  if (readable || mode !== "icon") renderTaskTitle(host, title, open);
  const icon = decorateTitle(host, entry, options);
  const status = indicator(entry, options);
  if (status && mode !== "none") host.setAttribute("data-tt-status", status);
  if (!icon && !readable) {
    const initials = blockInitials(title);
    if (mode === "icon") host.textContent = initials;
    else host.setAttribute("data-tt-initials", initials);
  }
}

// src/core/repeat-path.ts
var DEFAULT_REPEAT_NOTE = "TaskTime Repeats.md";
function repeatNotePath(value) {
  var _a;
  if (typeof value !== "string") return "";
  const path = value.trim();
  if (!path || /[\\:*?"<>|\p{Cc}]/u.test(path)) return "";
  if (path.split("/").some((part) => !part || part.startsWith(".") || part.endsWith(".") || part !== part.trim())) return "";
  if (/\.md$/i.test(path)) return path;
  if ((_a = path.split("/").pop()) == null ? void 0 : _a.includes(".")) return "";
  return path + ".md";
}

// src/domain/hours.ts
var DEFAULT_HOURS = { startHour: 9, startMinute: 0, endHour: 17, endMinute: 0 };
function configuredHours({ startHour, startMinute = 0, endHour, endMinute = 0 }) {
  return { from: startHour * 60 + startMinute, to: endHour * 60 + endMinute };
}
function activeDayHours(data) {
  if (!data.dayHoursEnabled) return void 0;
  const { startHour, startMinute, endHour, endMinute, hideOutsideHours } = data;
  return { startHour, startMinute, endHour, endMinute, hideOutsideHours };
}
function timeBlockHours(data, mode) {
  const hours4 = activeDayHours(data);
  const range3 = mode === "cycle" ? data.cycleRange : data.timeBlockCalculationRanges[mode];
  if (!hours4 || range3 === "full-day") return void 0;
  return range3 === "day-hours" ? { ...hours4, hideOutsideHours: true } : hours4;
}
function validHours(hours4) {
  const { startHour, endHour, startMinute = 0, endMinute = 0 } = hours4;
  const { from, to } = configuredHours(hours4);
  return Number.isInteger(startHour) && Number.isInteger(endHour) && [startMinute, endMinute].every((m) => Number.isInteger(m) && m >= 0 && m < 60) && from >= 0 && from < to && to <= 1440;
}
function outsideHours(hours4, from = 0, to = 1440) {
  if (!hours4 || !validHours(hours4)) return [];
  const bounds = configuredHours(hours4);
  return [[0, bounds.from], [bounds.to, 1440]].map(([start, end]) => ({ start: Math.max(from, start), end: Math.min(to, end) })).filter(({ start, end }) => end > start).map(({ start, end }) => ({ start, duration: end - start }));
}
function visibleHours(hours4) {
  return (hours4 == null ? void 0 : hours4.hideOutsideHours) && validHours(hours4) ? configuredHours(hours4) : { from: 0, to: 1440 };
}
function hourBoundedPlan(plan, hours4) {
  const { from, to } = visibleHours(hours4);
  return [
    ...plan,
    ...from ? [{ id: "__hours-before", name: "Hidden hours", start: 0, duration: from }] : [],
    ...to < 1440 ? [{ id: "__hours-after", name: "Hidden hours", start: to, duration: 1440 - to }] : []
  ];
}

// src/domain/time-blocks.ts
function timeBlocks(plan, duration2, nowMin, hours4) {
  const { from, to } = visibleHours(hours4);
  return rangeBlocks(plan, duration2, nowMin, from, to, from);
}
function formatBlocks(value) {
  return String(Math.round(value * 100) / 100);
}
function rangeBlocks(plan, duration2, nowMin, start, end, origin, dayEnd = end) {
  const first = origin + Math.ceil((start - origin) / duration2) * duration2;
  const stop = Math.min(dayEnd, origin + Math.ceil((end - origin) / duration2) * duration2);
  const total = Math.max(0, stop - first) / duration2;
  const now = nowMin != null ? nowMin : 0;
  const next = Math.max(first, origin + Math.ceil((now - origin) / duration2) * duration2);
  const remainingMinutes = Math.max(0, stop - next);
  const busy = bookedSlots(plan, duration2, next, stop);
  let availableMinutes2 = remainingMinutes;
  for (let i = 0; i < busy.length; i++) {
    if (busy[i]) availableMinutes2 -= Math.min(duration2, remainingMinutes - i * duration2);
  }
  return {
    duration: duration2,
    total,
    remaining: remainingMinutes / duration2,
    available: availableMinutes2 / duration2,
    current: nowMin === null || now < start || now >= end ? null : Math.floor((now - origin) / duration2) + 1
  };
}
function periodBlocks(days, today, nowMin, duration2, getPlan, hours4) {
  var _a;
  const { from, to } = visibleHours(hours4);
  const dayMinutes = to - from;
  let elapsed2 = 0, remainingMinutes = 0, availableMinutes2 = 0;
  const rows2 = [];
  for (const day of days) {
    if (day < today) {
      elapsed2 += dayMinutes;
      continue;
    }
    const minute2 = day === today ? nowMin : null;
    if (minute2 !== null) elapsed2 += Math.max(0, Math.min(minute2, to) - from);
    const blocks = timeBlocks(getPlan(day), duration2, minute2, hours4);
    remainingMinutes += Math.round(blocks.remaining * duration2);
    availableMinutes2 += Math.round(blocks.available * duration2);
    rows2.push({ day, ...blocks });
  }
  const minutes = days.length * dayMinutes;
  const slotsPerDay = Math.ceil(dayMinutes / duration2);
  const current = ((_a = rows2[0]) == null ? void 0 : _a.current) == null ? null : (days.length - rows2.length) * slotsPerDay + rows2[0].current;
  const completedSlots = Math.floor(elapsed2 / dayMinutes) * slotsPerDay + Math.floor(elapsed2 % dayMinutes / duration2);
  return {
    completedSlots,
    rows: rows2,
    remaining: remainingMinutes / duration2,
    available: availableMinutes2 / duration2,
    elapsed: elapsed2,
    minutes,
    current,
    slots: days.length * slotsPerDay,
    total: minutes / duration2
  };
}
function bookedMinutes(entries, from, to) {
  let until = from, minutes = 0;
  for (const entry of [...entries].sort((a, b) => a.start - b.start)) {
    if (entry.allDay || entry.duration <= 0) continue;
    const end = Math.min(to, entry.start + entry.duration);
    minutes += Math.max(0, end - Math.max(until, entry.start));
    until = Math.max(until, end);
  }
  return minutes;
}
function availableMinutes(plans, today, now, hours4) {
  const { from, to } = visibleHours(hours4);
  let free = 0;
  for (const [day, plan] of plans) {
    if (day < today) continue;
    const start = day === today ? Math.max(from, now) : from;
    if (start < to) free += to - start - bookedMinutes(plan, start, to);
  }
  return free;
}
function periodSchedule(plans, duration2, hours4) {
  const { from, to } = visibleHours(hours4);
  let scheduledMinutes = 0, reservedMinutes = 0, tasks = 0, completed = 0;
  for (const plan of plans) {
    const entries = plan.filter((a) => !a.allDay && a.duration > 0 && a.start < to && a.start + a.duration > from);
    if (!entries.length) continue;
    scheduledMinutes += bookedMinutes(entries, from, to);
    for (const entry of entries) {
      if (!entry.plainBullet) {
        tasks++;
        if (entry.done) completed++;
      }
    }
    const blocks = timeBlocks(entries, duration2, null, hours4);
    reservedMinutes += Math.round((blocks.total - blocks.available) * duration2);
  }
  return { scheduledMinutes, scheduledBlocks: reservedMinutes / duration2, tasks, completed };
}
function bookedSlots(plan, duration2, next, stop) {
  const busy = new Uint8Array(Math.ceil(Math.max(0, stop - next) / duration2));
  for (const task of plan) {
    if (task.allDay || task.duration <= 0 || task.start >= stop || task.start + task.duration <= next) continue;
    const left = Math.max(0, Math.floor((task.start - next) / duration2));
    const right = Math.ceil((task.start + task.duration - next) / duration2);
    busy.fill(1, left, right);
  }
  return busy;
}

// src/domain/day-slices.ts
var DEFAULT_SLICES = `00:00 Sleep
07:00 Morning routine
10:00 Morning work
13:00 Lunch and work
16:00 Afternoon work
19:00 Dinner and family
22:00 Wind down`;
function parseSlices(value) {
  if (typeof value !== "string") return null;
  const slices = [];
  for (const line of value.trim().split(/\r?\n/)) {
    const match = /^([01]\d|2[0-3]):([0-5]\d)\s+(.+)$/.exec(line.trim());
    if (!match) return null;
    const start = Number(match[1]) * 60 + Number(match[2]);
    if (slices.length ? start <= slices[slices.length - 1].start : start !== 0) return null;
    slices.push({ start, name: match[3] });
  }
  return slices;
}
function daySlices(value, plan, duration2, nowMin, hours4) {
  var _a;
  const slices = (_a = parseSlices(value)) != null ? _a : [];
  const { from, to } = visibleHours(hours4);
  return slices.flatMap((slice, i) => {
    var _a2, _b;
    const start = Math.max(from, slice.start);
    const end = Math.min(to, (_b = (_a2 = slices[i + 1]) == null ? void 0 : _a2.start) != null ? _b : 1440);
    if (end <= start) return [];
    const blocks = rangeBlocks(plan, duration2, nowMin, start, end, from, to);
    const first = Math.ceil((start - from) / duration2) + 1;
    return [{ name: slice.name, start, end, first, last: first + Math.ceil(blocks.total) - 1, ...blocks }];
  });
}

// src/domain/weekly.ts
function weekStart(key3, first = 1) {
  return addDays(key3, -((parseKey(key3).getDay() - first + 7) % 7));
}
function weekDays(key3, first = 1) {
  const start = weekStart(key3, first);
  return Array.from({ length: 7 }, (_, i) => addDays(start, i));
}
var DEFAULT_WEEKEND = [0, 6];
function isWeekend(date, weekendDays = DEFAULT_WEEKEND) {
  return weekendDays.includes(parseKey(date).getDay());
}
function visibleWeekDays(date, settings) {
  const days = weekDays(date, settings.weekStartsOn);
  return settings.weekDaysShown === "workweek" ? days.filter((day) => !isWeekend(day, settings.weekendDays)) : days.slice(0, settings.weekDaysShown);
}
function weekNumber(date, first = 1) {
  const start = weekStart(date, first);
  const year = parseKey(addDays(start, 3)).getFullYear();
  const firstStart = weekStart(`${year}-01-04`, first);
  const utc = (key3) => {
    const d = parseKey(key3);
    return Date.UTC(d.getFullYear(), d.getMonth(), d.getDate());
  };
  return { year, week: 1 + Math.round((utc(start) - utc(firstStart)) / (7 * 864e5)) };
}
var weeklyKey = (start) => `weekly:${start}`;
var isWeeklyKey = (key3) => key3.startsWith("weekly:");
var endpointDate = (key3) => isWeeklyKey(key3) ? key3.slice(7) : key3;

// src/core/types.ts
var displayViews = { blocks: "Blocks", vertical: "Vertical calendar", horizontal: "Horizontal timeline", clock: "Clock", lists: "Task lists", focus: "Focus mode" };

// src/core/config.ts
var DATA_VERSION = 9;
var DEFAULT_GRID_INTERVAL = 30;
var MAX_CYCLE_WEEKS = 52;
var CALENDAR_PERIODS = ["month", "quarter", "year"];
var calendarPeriodLabels = { month: "Calendar month", quarter: "Calendar quarter", year: "Calendar year" };
function normalizeCyclePeriod(value) {
  var _a;
  return (_a = CALENDAR_PERIODS.find((period) => period === value)) != null ? _a : "weeks";
}
function normalizeCycleWeeks(value) {
  return typeof value === "number" && Number.isInteger(value) && value >= 1 && value <= MAX_CYCLE_WEEKS ? value : 12;
}
var BLOCK_DURATIONS = [10, 15, 30, 60];
function normalizeBlockLabelMode(value) {
  return value === "icon" || value === "text" || value === "none" ? value : "both";
}
function normalizeBlockTaskStatus(value) {
  return value === "checkbox" || value === "dot" || value === "none" ? value : "completed";
}
function displaySettings(d) {
  return {
    showBlockTags: d.showBlockTags === true,
    blockLabelMode: d.blockLabelMode === void 0 && d.showBlockLabels === false ? "none" : normalizeBlockLabelMode(d.blockLabelMode),
    blockTaskStatus: normalizeBlockTaskStatus(d.blockTaskStatus),
    showBlockEventDiamond: d.showBlockEventDiamond === true,
    softenCompletedBlocks: d.softenCompletedBlocks !== false,
    strikeCompletedTitles: d.strikeCompletedTitles === true
  };
}
function displayOverrides(d) {
  var _a;
  const result = {};
  for (const view of Object.keys(displayViews)) {
    const value = (_a = d.activityDisplayOverrides) == null ? void 0 : _a[view];
    if (value && typeof value === "object" && !Array.isArray(value)) result[view] = displaySettings(value);
  }
  return result;
}
function activityDisplay(d, view) {
  var _a, _b;
  return (_b = (_a = d.activityDisplayOverrides) == null ? void 0 : _a[view]) != null ? _b : displaySettings(d);
}
function normalizeBlockRange(value) {
  return value === "day-hours" || value === "full-day" ? value : "calendar";
}
function normalizeBlockDuration(value) {
  var _a;
  return (_a = BLOCK_DURATIONS.find((duration2) => duration2 === value)) != null ? _a : 10;
}
var HEADING_LEVELS = [1, 2, 3, 4, 5, 6];
function normalizeRepeatHeading(value) {
  return typeof value === "string" ? value.replace(/[\r\n]+/g, " ").trim().replace(/^#+\s*/, "").trim() : "";
}
function normalizeHeadingLevel(level2) {
  var _a;
  return (_a = HEADING_LEVELS.find((value) => value === level2)) != null ? _a : 2;
}
function shortcutTags(value) {
  return Array.isArray(value) ? [...new Set(value.filter((tag) => typeof tag === "string" && tag.startsWith("#")))] : [];
}
function normalizeWeekendDays(value) {
  if (!Array.isArray(value)) return [...DEFAULT_WEEKEND];
  const days = [0, 1, 2, 3, 4, 5, 6].filter((day) => value.includes(day));
  return days.length === 7 || !days.length && value.length ? [...DEFAULT_WEEKEND] : days;
}
var WEEK_DAY_COUNTS = [7, 6, 5, 4, 3, 2, 1];
function normalizeWeekDaysShown(value, fallback = 7) {
  var _a;
  if (value === "workweek") return value;
  return (_a = WEEK_DAY_COUNTS.find((count) => count === value)) != null ? _a : fallback;
}
function viewBlockDuration(data, mode) {
  if (!data.timeBlocksEnabled || data.hideTimeBlocks[mode]) return void 0;
  return data.blockDurations[mode] || void 0;
}
function newEntryType(data) {
  if (data.timedTaskFormat === "mixed") return data.defaultEntryType;
  return data.timedTaskFormat === "bullet" ? "event" : "task";
}
function configuration(raw) {
  var _a, _b, _c, _d, _e, _f, _g, _h, _i, _j, _k, _l, _m, _n, _o, _p, _q, _r;
  const d = raw && typeof raw === "object" ? raw : {};
  const sharedRange = d.timeBlockCalculationRange === void 0 && d.timeBlocksFollowTimer === false ? "full-day" : normalizeBlockRange(d.timeBlockCalculationRange);
  const range3 = (mode) => {
    var _a2, _b2;
    return normalizeBlockRange((_b2 = (_a2 = d.timeBlockCalculationRanges) == null ? void 0 : _a2[mode]) != null ? _b2 : sharedRange);
  };
  const duration2 = (mode, fallback) => {
    var _a2, _b2;
    const value = (_a2 = d.blockDurations) == null ? void 0 : _a2[mode];
    return value === 0 ? 0 : normalizeBlockDuration((_b2 = value != null ? value : d.blockDuration) != null ? _b2 : fallback);
  };
  const legacyMonth = d.cyclePeriod === void 0 && (d.monthLayout !== void 0 || d.continuousMonthAgenda !== void 0 || d.showMonthWeeks !== void 0 || ((_a = d.blockDurations) == null ? void 0 : _a.month) !== void 0 || ((_b = d.timeBlockCalculationRanges) == null ? void 0 : _b.month) !== void 0 || ((_c = d.hideTimeBlocks) == null ? void 0 : _c.month) !== void 0 || d.excludeMonthBlockWeekends !== void 0);
  const layout = d.cycleLayout;
  const monthDuration = duration2("month", 60);
  return {
    schemaVersion: DATA_VERSION,
    activityTimerStopNext: d.activityTimerStopNext !== false,
    activityTimerFullScreen: d.activityTimerFullScreen !== false,
    activityTimerAwake: d.activityTimerAwake === true,
    activityTimerSync: d.activityTimerSync === true,
    activityTimerEnabled: d.activityTimerEnabled === true,
    activityTimerMinutes: typeof d.activityTimerMinutes === "number" && Number.isInteger(d.activityTimerMinutes) && d.activityTimerMinutes >= 10 && d.activityTimerMinutes <= 1440 ? d.activityTimerMinutes : 180,
    focusFullScreen: d.focusFullScreen === true,
    showPlannerTooltips: d.showPlannerTooltips !== false,
    showNotifications: d.showNotifications !== false,
    notifyAtStart: d.notifyAtStart === true,
    notifyAtEnd: d.notifyAtEnd === true,
    notificationType: d.notificationType === "tasks" || d.notificationType === "events" ? d.notificationType : "both",
    desktopTaskPanel: d.desktopTaskPanel === "left" || d.desktopTaskPanel === "right" || d.desktopTaskPanel === "bottom" ? d.desktopTaskPanel : "auto",
    desktopViewOptions: d.desktopViewOptions === "buttons" || d.desktopViewOptions === "menu" ? d.desktopViewOptions : "auto",
    timeInsightsEnabled: d.timeInsightsEnabled === true,
    timeBlocksEnabled: d.timeBlocksEnabled === true,
    blockDensity: d.blockDensity === "compact" || d.blockDensity === "roomy" ? d.blockDensity : "standard",
    showPaintButton: d.showPaintButton !== false,
    ...displaySettings(d),
    activityDisplayOverrides: displayOverrides(d),
    enableMinimalBlocks: d.enableMinimalBlocks === true,
    connectBlocks: d.connectBlocks !== false,
    showBlockProgress: d.showBlockProgress !== false,
    blockSpacing: d.blockSpacing === 4 || d.blockSpacing === 6 ? d.blockSpacing : 2,
    activityColorsEnabled: d.activityColorsEnabled === true,
    quickAddFocus: d.quickAddFocus === "search" ? "search" : "name",
    quickCategoryOrder: shortcutTags(d.quickCategoryOrder),
    hiddenQuickCategories: shortcutTags(d.hiddenQuickCategories),
    hideCategoryTagsInNotes: d.hideCategoryTagsInNotes === true,
    categoryDepth: categoryDepth(d.categoryDepth),
    categoryRootTag: categoryRoot(d.categoryRootTag) || "#task",
    activityColors: activityColors(d.activityColors),
    showActivityLegend: d.showActivityLegend !== false,
    showMobileActivityLegend: d.showMobileActivityLegend === true,
    blockShape: d.blockShape === "circle" || d.blockShape === "square" ? d.blockShape : "rectangle",
    hideTimeBlocks: {
      day: ((_d = d.hideTimeBlocks) == null ? void 0 : _d.day) === true,
      week: ((_e = d.hideTimeBlocks) == null ? void 0 : _e.week) === true
    },
    weekBlockScope: d.weekBlockScope === "full-week" || d.weekBlockScope === "workweek" ? d.weekBlockScope : "displayed",
    timeBlockCalculationRanges: { day: range3("day"), week: range3("week") },
    daySlicesEnabled: d.daySlicesEnabled === true,
    daySliceSchedule: typeof d.daySliceSchedule === "string" && parseSlices(d.daySliceSchedule) ? d.daySliceSchedule.trim() : DEFAULT_SLICES,
    blockDurations: { day: duration2("day", 10), week: duration2("week", 60) },
    gridInterval: [10, 15, 30, 60].includes((_f = d.gridInterval) != null ? _f : 0) ? d.gridInterval : DEFAULT_GRID_INTERVAL,
    gridLightVisibility: typeof d.gridLightVisibility === "number" && Number.isFinite(d.gridLightVisibility) ? Math.round(Math.max(0, Math.min(100, d.gridLightVisibility))) : 34,
    gridDarkVisibility: typeof d.gridDarkVisibility === "number" && Number.isFinite(d.gridDarkVisibility) ? Math.round(Math.max(0, Math.min(100, d.gridDarkVisibility))) : 40,
    dayHoursEnabled: d.dayHoursEnabled === true,
    hideOutsideHours: d.hideOutsideHours === true,
    showDayTasks: d.showDayTasks === true,
    // A missing settings file is a new install. Older files showed Clock pills below the dial.
    nowNext: {
      circle: ((_g = d.nowNext) == null ? void 0 : _g.circle) !== false,
      vertical: raw == null || ((_h = d.nowNext) == null ? void 0 : _h.vertical) === true,
      blocks: raw == null || ((_i = d.nowNext) == null ? void 0 : _i.blocks) === true
    },
    showNowActivityTimer: d.showNowActivityTimer !== false,
    showNowFocusButton: d.showNowFocusButton !== false,
    nowNextPosition: raw == null || d.nowNextPosition === "above" ? "above" : "below",
    showWeekTasks: d.showWeekTasks === true,
    hideDayAllDay: d.hideDayAllDay === true,
    hideWeekAllDay: d.hideWeekAllDay === true,
    hideWeeklyNoteTasks: d.hideWeeklyNoteTasks === true,
    showDayTimeline: d.showDayTimeline !== false,
    enableWeekHorizontal: d.enableWeekHorizontal !== false,
    repeatsEnabled: d.repeatsEnabled === true,
    showFutureRepeats: d.showFutureRepeats !== false,
    autoGenerateRepeats: d.autoGenerateRepeats !== false,
    generateFutureRepeats: d.generateFutureRepeats === true,
    askForRepeatNote: d.askForRepeatNote !== false,
    generateMissedRepeats: d.generateMissedRepeats === true,
    repeatNotePath: repeatNotePath(d.repeatNotePath),
    repeatHeading: normalizeRepeatHeading(d.repeatHeading),
    repeatHeadingLevel: normalizeHeadingLevel(d.repeatHeadingLevel),
    repeatHeadingSeparator: d.repeatHeadingSeparator === true,
    weeklyTasksEnabled: d.weeklyTasksEnabled === true,
    weeklyJournalName: typeof d.weeklyJournalName === "string" ? d.weeklyJournalName : "",
    weeklyHeadingLevel: normalizeHeadingLevel(d.weeklyHeadingLevel),
    weeklyHeadingSeparator: d.weeklyHeadingSeparator === true,
    weeklyTaskHeading: typeof d.weeklyTaskHeading === "string" && d.weeklyTaskHeading.replace(/^#+\s*/, "").trim() ? d.weeklyTaskHeading.replace(/^#+\s*/, "").trim() : "Tasks",
    ...validHours(d) ? {
      startHour: d.startHour,
      startMinute: (_j = d.startMinute) != null ? _j : 0,
      endHour: d.endHour,
      endMinute: (_k = d.endMinute) != null ? _k : 0
    } : DEFAULT_HOURS,
    weekDaysShown: normalizeWeekDaysShown(d.weekDaysShown),
    mobileWeekDaysShown: normalizeWeekDaysShown(d.mobileWeekDaysShown, 3),
    weekendDays: normalizeWeekendDays(d.weekendDays),
    shadeWeekends: d.shadeWeekends === true,
    cycleEnabled: d.cycleEnabled === void 0 ? legacyMonth : d.cycleEnabled === true,
    cyclePanelMode: d.cyclePanelMode === "tasks" || legacyMonth && d.cyclePanelMode === void 0 ? "tasks" : "overview",
    cycleLayout: layout === "calendar" || layout === "detailed" || legacyMonth && layout === void 0 ? "calendar" : "grid",
    continuousCycleAgenda: ((_l = d.continuousCycleAgenda) != null ? _l : d.continuousMonthAgenda) === true,
    hideCyclePanel: d.hideCyclePanel === true,
    cyclePeriod: legacyMonth ? "month" : normalizeCyclePeriod(d.cyclePeriod),
    cycleWeeks: normalizeCycleWeeks(d.cycleWeeks),
    cycleAnchor: typeof d.cycleAnchor === "string" && /^\d{4}-\d{2}-\d{2}$/.test(d.cycleAnchor) && dateKey(parseKey(d.cycleAnchor)) === d.cycleAnchor ? d.cycleAnchor : "",
    cycleRange: d.cycleRange === void 0 ? range3("month") : normalizeBlockRange(d.cycleRange),
    cycleBlockDuration: (_n = BLOCK_DURATIONS.find((value) => value === d.cycleBlockDuration)) != null ? _n : d.cycleBlockDuration === void 0 && (legacyMonth || ((_m = d.blockDurations) == null ? void 0 : _m.month)) ? monthDuration || 60 : 60,
    showCycleBlocks: d.showCycleBlocks !== void 0 ? d.showCycleBlocks !== false : monthDuration !== 0 && !((_o = d.hideTimeBlocks) == null ? void 0 : _o.month),
    excludeCycleWeekends: ((_q = (_p = d.excludeCycleWeekends) != null ? _p : d.excludeMonthBlockWeekends) != null ? _q : !legacyMonth) === true,
    showCycleWeekNumbers: ((_r = d.showCycleWeekNumbers) != null ? _r : d.showMonthWeeks) === true,
    showCycleActivityDots: d.showCycleActivityDots !== false,
    hideCycleWeekNumbers: d.hideCycleWeekNumbers === true || d.hideCycleWeekNumbers === void 0 && d.showCycleWeekNumbers === void 0 && d.showMonthWeeks === false,
    weekStartsOn: Number.isInteger(d.weekStartsOn) && d.weekStartsOn >= 0 && d.weekStartsOn <= 6 ? d.weekStartsOn : 1,
    dayLayout: d.dayLayout === "blocks" || d.dayLayout === "vertical" ? d.dayLayout : "circle",
    weekLayout: d.weekLayout === "blocks" || d.weekLayout === "list" ? d.weekLayout : d.weekLayout === "horizontal" && d.enableWeekHorizontal !== false ? "horizontal" : "vertical",
    prioritiesEnabled: d.prioritiesEnabled === true,
    priorityFormat: d.priorityFormat === "tags" || d.priorityFormat === "emoji" ? d.priorityFormat : "both",
    priorityTags: Object.fromEntries(["high", "medium", "low"].map((key3) => {
      var _a2;
      return [
        key3,
        typeof ((_a2 = d.priorityTags) == null ? void 0 : _a2[key3]) === "string" ? d.priorityTags[key3] : DEFAULT_PRIORITY_TAGS[key3]
      ];
    })),
    noteSource: d.noteSource === "journals" ? "journals" : "daily",
    journalName: typeof d.journalName === "string" ? d.journalName : "",
    clockTickInterval: normalizeBlockDuration(d.clockTickInterval),
    clockLabelInterval: d.clockLabelInterval === 0 || d.clockLabelInterval === 3 ? d.clockLabelInterval : 1,
    ringHours: d.ringHours === 24 ? 24 : 12,
    defaultEntryType: d.defaultEntryType === "event" ? "event" : "task",
    timedTaskFormat: d.timedTaskFormat === "checkbox" || d.timedTaskFormat === "bullet" ? d.timedTaskFormat : "mixed",
    clockFormat: d.clockFormat === "12h" ? "12h" : "24h",
    dailyHeadingLevel: normalizeHeadingLevel(d.dailyHeadingLevel),
    dailyHeadingSeparator: d.dailyHeadingSeparator === true,
    noteHeading: typeof d.noteHeading === "string" && d.noteHeading.trim() ? d.noteHeading.replace(/^#+\s*/, "").trim() : "TaskTime"
  };
}
function legacyArchive(raw) {
  if (!raw || typeof raw !== "object") return null;
  const saved = raw;
  const keys = ["tasks", "blocks", "plans", "allDay", "synced", "syncedAllDay", "categories"];
  const present = keys.filter((key3) => saved[key3] && typeof saved[key3] === "object" && Object.keys(saved[key3]).length);
  if (!present.length) return null;
  const lines = ["# TaskTime legacy recovery", "", "Archived once before switching to a Daily Notes-only planner. This file is not read by the planner. Existing Daily Notes remain authoritative. Plugin-only entries can be copied into a Daily Note if needed.", ""];
  function render(value, indent) {
    if (value && typeof value === "object") {
      for (const [key3, child] of Object.entries(value)) {
        lines.push(`${indent}- ${key3}:`);
        render(child, indent + "  ");
      }
    } else for (const line of String(value != null ? value : "").split(/\r?\n/)) lines.push(`${indent}> ${line}`);
  }
  for (const key3 of present) {
    lines.push(`## ${key3}`, "");
    render(saved[key3], "");
    lines.push("");
  }
  return lines.join("\n");
}

// src/ui/focus-modal.ts
var FocusModal = class extends import_obsidian5.Modal {
  constructor(plugin, closed, preferred) {
    super(plugin.app);
    this.plugin = plugin;
    this.closed = closed;
    this.preferred = preferred;
    this.screenState = "off";
    this.day = "";
    this.loading = false;
    this.saving = false;
    this.minute = -1;
    this.nextChange = 0;
  }
  onOpen() {
    this.modalEl.addClass("tasktime-focus");
    this.modalEl.classList.toggle("tasktime-focus-fullscreen", this.plugin.data.focusFullScreen);
    this.setTitle("Focus mode");
    this.wake = keepFocusAwake(this.app.workspace.containerEl.ownerDocument, (state) => {
      this.screenState = state;
      this.updateScreenButton();
    });
    this.timer = this.contentEl.win.setInterval(() => this.refresh(false), 1e3);
    this.refresh();
  }
  updateScreenButton() {
    const button = this.screenButton;
    if (!button) return;
    const state = this.screenState;
    button.disabled = state === "unsupported";
    button.setAttribute("aria-pressed", String(state === "awake"));
    button.setText({
      unsupported: "Keep screen on unavailable",
      released: "Screen may sleep \xB7 Retry",
      off: "Keep screen on",
      pending: "Keeping screen on\u2026 Cancel",
      awake: "Screen stays on \xB7 Allow sleep"
    }[state]);
  }
  stop() {
    var _a;
    this.contentEl.win.clearInterval(this.timer);
    this.timer = void 0;
    this.updateTime = void 0;
    this.screenButton = void 0;
    (_a = this.wake) == null ? void 0 : _a.dispose();
    this.wake = void 0;
  }
  onClose() {
    this.stop();
    this.contentEl.empty();
    this.closed();
  }
  refresh(force = true) {
    var _a;
    if (this.timer === void 0 || this.saving || this.loading) return;
    const now = /* @__PURE__ */ new Date();
    const day = dateKey(now);
    if (day !== this.day) {
      if (this.day) this.preferred = void 0;
      this.day = day;
      this.loading = true;
      this.contentEl.setText("Loading schedule\u2026");
      void this.plugin.syncDays([day, addDays(day, 1)]).then(() => {
        this.loading = false;
        this.refresh();
      }, () => {
        this.loading = false;
        this.contentEl.setText("Could not load the schedule. Reopen Focus mode to retry.");
        this.stop();
      });
      return;
    }
    const minute2 = now.getHours() * 60 + now.getMinutes();
    if (force || minute2 < this.minute || minute2 >= this.nextChange) this.draw(day, minute2);
    this.minute = minute2;
    (_a = this.updateTime) == null ? void 0 : _a.call(this, minute2 * 60 + now.getSeconds());
  }
  draw(day, minute2) {
    const { contentEl: root, plugin } = this;
    const tomorrow = addDays(day, 1);
    const state = focusSchedule(plugin.getPlan(day), plugin.getPlan(tomorrow), minute2, this.preferred);
    const { current, next } = state;
    this.nextChange = Math.min(
      current ? current.start + current.duration : 1440,
      next && !state.tomorrow ? next.start : 1440
    );
    const clock = (m) => formatClock(m, plugin.data.clockFormat);
    const title = (el, task, date) => {
      calendarTitle(el, task, {
        ...activityDisplay(plugin.data, "focus"),
        priorityTags: effectivePriorityTags(plugin.data),
        activityColors: enabledActivityColors(plugin.data)
      }, (target, newLeaf) => {
        this.close();
        void plugin.openTaskLink(target, newLeaf, date);
      }, true);
    };
    root.empty();
    this.updateTime = void 0;
    const stage = root.createDiv({ cls: "tasktime-focus-stage", attr: { "aria-live": "polite" } });
    const colors = enabledActivityColors(plugin.data);
    if (current) {
      const tint = tintActivity(stage, current.name, colors);
      const end = current.start + current.duration;
      const endLabel = end === 1440 && plugin.data.clockFormat === "24h" ? "24:00" : clock(end);
      stage.createDiv({ cls: "tasktime-focus-type", text: current.plainBullet ? "Event" : "Task" });
      title(stage.createEl("h2"), current, day);
      stage.createDiv({ cls: "tasktime-focus-range", text: clock(current.start) + " \u2013 " + endLabel });
      const ring = root.createDiv({ cls: "tasktime-focus-ring" });
      if (tint) ring.style.setProperty("--tt-ring-color", tint);
      const meter = ring.createDiv({ cls: "tasktime-focus-percent", attr: {
        role: "progressbar",
        "aria-label": "Activity elapsed",
        "aria-valuemin": "0",
        "aria-valuemax": "100"
      } });
      const timer = ring.createDiv({ cls: "tasktime-focus-time", attr: { role: "timer", "aria-label": "Time remaining" } });
      ring.createDiv({ cls: "tasktime-focus-caption", text: "remaining" });
      this.updateTime = (seconds) => {
        const { remaining, percent: percent2 } = focusProgress(current, seconds);
        timer.setText(countdown(remaining));
        timer.classList.toggle("is-long", remaining >= 3600);
        ring.style.setProperty("--tt-elapsed", percent2 + "%");
        const value = String(Math.floor(percent2));
        if (meter.getAttribute("aria-valuenow") !== value) {
          meter.setAttribute("aria-valuenow", value);
          meter.setText(value + "% elapsed");
        }
      };
    } else {
      stage.createEl("h2", { text: "Free time" });
      if (next) {
        const start = (next.start + (state.tomorrow ? 1440 : 0)) * 60;
        const timer = root.createDiv({ cls: "tasktime-focus-time", attr: { role: "timer", "aria-label": "Time until next activity" } });
        root.createDiv({ cls: "tasktime-focus-caption", text: "until next activity" });
        this.updateTime = (seconds) => timer.setText(countdown(start - seconds));
      }
    }
    const upcoming = root.createDiv({ cls: "tasktime-focus-next" });
    if (next) {
      tintActivity(upcoming, next.name, colors);
      upcoming.createSpan({ cls: "tasktime-focus-next-label", text: state.tomorrow ? "Next \xB7 Tomorrow" : "Next" });
      upcoming.createSpan({ cls: "tasktime-focus-next-time", text: clock(next.start) });
      title(upcoming.createEl("strong"), next, state.tomorrow ? tomorrow : day);
      const info = [next.plainBullet ? "Event" : "Task", formatDuration(next.duration)];
      if (current) {
        const gap = focusTransition(current, next, state.tomorrow);
        info.push(gap === 0 ? "Back to back" : gap > 0 ? formatDuration(gap) + " break" : "Starts during this activity");
      }
      upcoming.createDiv({ cls: "tasktime-focus-transition", text: info.join(" \xB7 ") });
    } else upcoming.setText("Nothing else scheduled through tomorrow");
    this.screenButton = root.createEl("button", { cls: "tasktime-focus-awake", attr: { type: "button" } });
    this.screenButton.onclick = () => {
      var _a;
      return (_a = this.wake) == null ? void 0 : _a.setEnabled(this.screenState !== "awake" && this.screenState !== "pending");
    };
    this.updateScreenButton();
    const actions = root.createDiv({ cls: "tasktime-focus-actions" });
    actions.createEl("button", { text: "Close" }).onclick = () => this.close();
    if (current && !current.plainBullet) {
      const complete = actions.createEl("button", { cls: "mod-cta", text: "Complete" });
      complete.onclick = () => {
        const now = /* @__PURE__ */ new Date();
        if (day !== dateKey(now) || !activeAt(current, now.getHours() * 60 + now.getMinutes())) {
          this.refresh();
          return;
        }
        this.saving = true;
        complete.disabled = true;
        void plugin.markBlockDone(day, current.id).catch(() => {
          new import_obsidian5.Notice("TaskTime: Could not complete this task. Check the Daily Note.");
        }).finally(() => {
          this.saving = false;
          this.refresh();
        });
      };
    }
  }
};

// src/domain/activity-input.ts
function validActivityInput(date, start, duration2) {
  return /^\d{4}-\d{2}-\d{2}$/.test(date) && dateKey(parseKey(date)) === date && Number.isInteger(start) && Number.isInteger(duration2) && start >= 0 && start < 1440 && duration2 >= MIN_ACTIVITY && start + duration2 <= 1440;
}

// src/domain/activity-timer.ts
function currentFreeSlot(slot, schedule, now) {
  const minute2 = now.getHours() * 60 + now.getMinutes();
  return slot.day === dateKey(now) && slot.start <= minute2 && minute2 < slot.start + slot.duration && !!schedule && !schedule.some((a) => !a.allDay && a.start <= minute2 && minute2 < a.start + a.duration);
}
function currentTimerTask(day, task, now) {
  return !task.repeat && currentFocusTask(day, task, now);
}
function timerSource(data) {
  return JSON.stringify([data.noteSource, data.journalName, data.noteHeading, data.timedTaskFormat]);
}
function timerStart(now, minute2) {
  const start = minute2 != null ? minute2 : now.getHours() * 60 + now.getMinutes();
  const started = minute2 === void 0 ? now.getTime() : new Date(now).setHours(0, start, 0, 0);
  return { start, started };
}
function timerStartError(r, plan, now) {
  const local = new Date(r.started);
  if (!Number.isInteger(r.start) || r.start < 0 || r.start >= 1440 || dateKey(local) !== r.day || local.getHours() * 60 + local.getMinutes() !== r.start || r.started > now.getTime()) {
    return "Choose a start time today at or before now.";
  }
  if (r.start + MIN_ACTIVITY > 1440) return "Less than 10 minutes remain before midnight.";
  if (r.deadline <= now.getTime()) return "Increase the maximum duration or choose a later start time.";
  const minute2 = now.getHours() * 60 + now.getMinutes();
  const clash = plan.find((a) => !a.allDay && !original(r, a) && a.start <= minute2 && a.start + a.duration > r.start);
  if (clash) return "Overlaps " + clash.name + ". Choose a later start time.";
}
function startRecording(data, now, name, event, limit, task, minute2 = task == null ? void 0 : task.start) {
  const { start, started } = timerStart(now, minute2);
  return {
    name,
    event,
    day: dateKey(now),
    start,
    started,
    deadline: timerDeadline(started, limit),
    limit,
    stopNext: data.activityTimerStopNext,
    source: timerSource(data),
    scheduled: task && { start: task.start, duration: task.duration }
  };
}
function timerDeadline(started, limit) {
  const midnight = new Date(started);
  midnight.setHours(24, 0, 0, 0);
  return Math.min(midnight.getTime(), started + limit * 6e4);
}
function original(r, a) {
  return r.scheduled && !a.repeat && a.name === r.name && !!a.plainBullet === r.event && a.start === r.scheduled.start && a.duration === r.scheduled.duration;
}
function nextActivity(r, plan) {
  let next;
  for (const a of plan) {
    if (a.allDay || a.start <= r.start || original(r, a)) continue;
    if (!next || a.start < next.start) next = a;
  }
  if (!next) return;
  const date = new Date(r.started);
  date.setHours(0, next.start, 0, 0);
  const at = date.getTime();
  if (at > r.started) return { task: next, at };
}
function scheduledStop(r, plan) {
  if (!r.stopNext) return;
  const next = nextActivity(r, plan);
  return next && next.at < r.deadline ? next.at : void 0;
}
function restoreRecording(value) {
  if (!value || typeof value !== "object") return;
  const r = value;
  if (typeof r.name !== "string" || !r.name.trim() || /[\r\n]/.test(r.name) || typeof r.event !== "boolean" || r.limit !== void 0 && (!Number.isInteger(r.limit) || r.limit < MIN_ACTIVITY || r.limit > 1440) || r.stopNext !== void 0 && typeof r.stopNext !== "boolean" || typeof r.source !== "string" || typeof r.day !== "string" || !validActivityInput(r.day, r.start, MIN_ACTIVITY) || !Number.isSafeInteger(r.started) || !Number.isSafeInteger(r.deadline) || r.deadline <= r.started || r.deadline - r.started > 864e5 || r.stopped !== void 0 && (!Number.isSafeInteger(r.stopped) || r.stopped < r.started || r.stopped > r.deadline) || r.scheduled !== void 0 && (!r.scheduled || !validActivityInput(r.day, r.scheduled.start, r.scheduled.duration))) return;
  return r;
}
function elapsed(r, now) {
  var _a;
  return Math.max(0, Math.min((_a = r.stopped) != null ? _a : now, r.deadline) - r.started);
}
function stopwatch(r, now) {
  const seconds = Math.floor(elapsed(r, now) / 1e3);
  return [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60].map((n) => String(n).padStart(2, "0")).join(":");
}
function recordedMinutes(r) {
  var _a;
  const end = new Date((_a = r.stopped) != null ? _a : r.deadline);
  return dateKey(end) === r.day ? end.getHours() * 60 + end.getMinutes() - r.start : 1440 - r.start;
}
function timerTarget(r, data, plan, start, duration2) {
  if (timerSource(data) !== r.source) throw new Error("Restore the original Daily Note and entry format settings before saving.");
  if (!validActivityInput(r.day, start, duration2)) throw new Error("Adjust the range to at least 10 minutes ending by midnight.");
  const matches = plan.filter((a) => original(r, a));
  if (r.scheduled && matches.length !== 1) throw new Error("The scheduled entry changed or is ambiguous. Check the Daily Note before retrying.");
  const target = matches[0];
  const clash = findOverlap(plan, start, duration2, target == null ? void 0 : target.id);
  if (clash) throw new Error("Overlaps " + clash.name + " (" + toTime(clash.start) + "\u2013" + toTime(clash.start + clash.duration) + "). Adjust the range or reschedule it first.");
  return target;
}

// src/ui/series-manager.ts
var import_obsidian7 = require("obsidian");

// src/notes/occurrence.ts
var ruleId = /^[A-Za-z0-9][A-Za-z0-9_-]{0,79}$/;
var isRepeatDate = (date) => validActivityInput(date, 0, 10);
var occurrenceKey = (link) => `${link.id}@${link.date}`;

// src/domain/recurrence.ts
var dayCodes = ["SU", "MO", "TU", "WE", "TH", "FR", "SA"];
function cycle(rule) {
  if (rule.frequency === "daily") return { width: rule.interval, offsets: [0] };
  const width = rule.interval * 7;
  const origin = dayCodes.indexOf(rule.weekStart);
  const offset = (day) => (day - origin + 7) % 7;
  const start = offset(parseKey(rule.start).getDay());
  const offsets = rule.days.map((code) => {
    const delta = offset(dayCodes.indexOf(code)) - start;
    return delta < 0 ? delta + width : delta;
  }).sort((a, b) => a - b);
  return { width, offsets };
}
function shifted(start, days) {
  const result = addDays(start, days);
  if (!isRepeatDate(result)) throw new Error("Occurrence exceeds the supported date range.");
  return result;
}
function firstOccurrence(rule) {
  const first = rule.frequency === "weekly" ? shifted(rule.start, cycle(rule).offsets[0]) : rule.start;
  if (rule.until && first > rule.until) throw new Error("No selected weekday falls in this date range.");
  return first;
}
function lastOccurrence(rule) {
  var _a;
  if (!rule.count && !rule.until) return;
  if (rule.frequency === "monthly") {
    const start = parseKey(rule.start);
    let last = rule.start, seen = 1;
    for (let step = rule.interval; seen < ((_a = rule.count) != null ? _a : Infinity); step += rule.interval) {
      const month2 = start.getMonth() + step;
      const d = new Date(start.getFullYear(), month2 + (rule.lastDay ? 1 : 0), rule.lastDay ? 0 : start.getDate());
      if (!Number.isFinite(d.getTime()) || d.getFullYear() > 9999) {
        if (rule.until) return last;
        throw new Error("Occurrence exceeds the supported date range.");
      }
      if (rule.until && dateKey(d) > rule.until) break;
      if (!rule.lastDay && d.getDate() !== start.getDate()) continue;
      last = dateKey(d);
      seen++;
    }
    return last;
  }
  const { width, offsets } = cycle(rule);
  if (rule.count) {
    const index = rule.count - 1;
    return shifted(rule.start, Math.floor(index / offsets.length) * width + offsets[index % offsets.length]);
  }
  const days = (Date.parse(rule.until) - Date.parse(rule.start)) / 864e5;
  const end = Math.max(...offsets.map((offset) => offset + Math.floor((days - offset) / width) * width));
  return shifted(rule.start, end);
}
function occurrenceNumber(rule, date) {
  if (!isRepeatDate(date) || date < rule.start || rule.until && date > rule.until) return 0;
  const start = parseKey(rule.start), end = parseKey(date);
  const days = (Date.parse(date) - Date.parse(rule.start)) / 864e5;
  if (rule.frequency === "daily") return days % rule.interval === 0 ? days / rule.interval + 1 : 0;
  if (rule.frequency === "monthly") {
    const months = (end.getFullYear() - start.getFullYear()) * 12 + end.getMonth() - start.getMonth();
    const target = rule.lastDay ? new Date(end.getFullYear(), end.getMonth() + 1, 0).getDate() : start.getDate();
    if (end.getDate() !== target || months % rule.interval) return 0;
    if (rule.lastDay || start.getDate() <= 28) return months / rule.interval + 1;
    let prior = 0;
    for (let i = 0; i < months; i += rule.interval) {
      if (new Date(start.getFullYear(), start.getMonth() + i, start.getDate()).getDate() === start.getDate()) prior++;
    }
    return prior + 1;
  }
  const { width, offsets } = cycle(rule);
  const index = offsets.indexOf(days % width);
  return index < 0 ? 0 : Math.floor(days / width) * offsets.length + index + 1;
}
function validOccurrence(rule, date) {
  var _a;
  const position = occurrenceNumber(rule, date);
  return position > 0 && position <= ((_a = rule.count) != null ? _a : Infinity);
}

// src/notes/repeat-rules.ts
var fields = /* @__PURE__ */ new Set(["previous", "monthly", "id", "start", "frequency", "interval", "days", "week-start", "until", "count", "stop", "generated", "skipped", "pending"]);
var list = (value) => value ? value.split(",").map((item) => item.trim()) : [];
function positive(value) {
  if (!/^[1-9]\d*$/.test(value) || !Number.isSafeInteger(Number(value))) throw new Error("Use a positive integer for interval or count.");
  return Number(value);
}
function parseRule(lines, fieldStart) {
  var _a, _b, _c, _d;
  const values = /* @__PURE__ */ new Map();
  let i = 0;
  for (; i < lines.length && lines[i].trim(); i++) {
    const pair = lines[i].match(/^([\w-]+):\s*(.+)$/);
    if (pair && !fields.has(pair[1])) throw new Error("Unsupported repeat field \u201C" + pair[1] + "\u201D. Check the template format.");
    if (!pair || !pair[2].trim()) throw new Error("Expected a rule field or a blank line before the template.");
    if (values.has(pair[1])) throw new Error("Duplicate field " + pair[1]);
    values.set(pair[1], pair[2].trim());
  }
  const id = (_a = values.get("id")) != null ? _a : "", start = (_b = values.get("start")) != null ? _b : "", frequency = values.get("frequency");
  if (!ruleId.test(id)) throw new Error("Supply a unique ID using letters, digits, underscores or hyphens.");
  if (!isRepeatDate(start)) throw new Error("Invalid start date. Use YYYY-MM-DD.");
  if (frequency !== "daily" && frequency !== "weekly" && frequency !== "monthly") throw new Error("Choose daily, weekly or monthly.");
  const previous = values.get("previous");
  const lastDay = values.get("monthly") === "last";
  if (values.has("monthly") && (!lastDay || frequency !== "monthly" || new Date(parseKey(start).getFullYear(), parseKey(start).getMonth() + 1, 0).getDate() !== parseKey(start).getDate())) {
    throw new Error("Monthly last-day rules must start on the last day of a month.");
  }
  const stop = values.get("stop");
  if (stop && (!isRepeatDate(stop) || stop < start)) throw new Error("Invalid stop date.");
  const until = values.get("until");
  if (until && (!isRepeatDate(until) || until < start || values.has("count"))) throw new Error("Use either a valid end date on or after the start or an occurrence count.");
  const count = values.has("count") ? positive(values.get("count")) : void 0;
  const interval = positive((_c = values.get("interval")) != null ? _c : "1");
  const days = list(values.get("days"));
  const weekStart2 = (_d = values.get("week-start")) != null ? _d : "MO";
  const first = dayCodes[parseKey(start).getDay()];
  if (frequency !== "weekly" && (days.length || values.has("week-start"))) throw new Error("Day selections require weekly frequency.");
  if (frequency === "weekly" && !days.length) days.push(first);
  if (!dayCodes.includes(weekStart2) || days.some((day) => !dayCodes.includes(day)) || new Set(days).size !== days.length) {
    throw new Error("Invalid or duplicate weekday.");
  }
  const generated = /* @__PURE__ */ new Set(), skipped = /* @__PURE__ */ new Set();
  for (const field2 of ["generated", "skipped"]) {
    for (const date of list(values.get(field2))) {
      if (!isRepeatDate(date) || date < start || until && date > until || generated.has(date) || skipped.has(date)) {
        throw new Error("Invalid or conflicting exception " + date);
      }
      (field2 === "generated" ? generated : skipped).add(date);
    }
  }
  const body = lines.slice(i).join("\n").replace(/^\s*\n/, "").trimEnd();
  const entries = readAllEntries("## Template\n" + body, "Template");
  const template = entries[0];
  if (entries.length !== 1 || template.raw.join("\n") !== body || template.done || !template.allDay && !validActivityInput(start, template.start, template.duration)) {
    throw new Error("Provide one unchecked task or timed event with optional indented items.");
  }
  if (body.includes("\u{1F501}")) throw new Error("Remove existing recurrence markers from this template.");
  const rule = { id, fieldStart, previous, lastDay, start, stop, frequency, interval, days, weekStart: weekStart2, count, until, generated, skipped, template };
  const firstDate = firstOccurrence(rule);
  if (values.has("pending")) {
    const parts = values.get("pending").match(/^(\S+) (\S+) (new:)?copy:([a-f0-9]{64}):([a-f0-9]{64}):(\S+)$/);
    if (!parts) throw new Error("Invalid pending copy. Review the rules note.");
    const [, date, target, creating, before, after, scope] = parts;
    if (!validOccurrence(rule, date) || !isRepeatDate(target) || generated.has(date) || skipped.has(date) || creating && (date !== firstDate || target !== firstDate && target !== start)) throw new Error("Invalid pending copy date.");
    rule.pending = { date, target, creating: !!creating, before, after, scope };
  }
  return rule;
}
function parseRepeatRules(text) {
  var _a;
  const { lines } = splitEol(text);
  const result = [];
  const ids = /* @__PURE__ */ new Set();
  let i = 0;
  if (((_a = lines[0]) == null ? void 0 : _a.trim()) === "---") {
    i = lines.findIndex((line, index) => index > 0 && /^(---|\.\.\.)\s*$/.test(line));
    if (i < 0) throw new Error("Unclosed frontmatter.");
  }
  for (; i < lines.length; i++) {
    const opening = lines[i].match(/^ {0,3}(`{3,}|~{3,})(.*)$/);
    if (!opening) continue;
    const first = i, marker = opening[1];
    for (++i; i < lines.length; i++) {
      const close = lines[i].match(/^ {0,3}(`+|~+)\s*$/);
      if (close == null ? void 0 : close[1].startsWith(marker)) break;
    }
    if (opening[2].trim() !== "tasktime-repeat") continue;
    try {
      if (i >= lines.length) throw new Error("Unclosed rule block.");
      const rule = parseRule(lines.slice(first + 1, i), first + 1);
      if (ids.has(rule.id)) throw new Error("Duplicate rule ID " + rule.id);
      ids.add(rule.id);
      result.push(rule);
    } catch (error) {
      throw new Error("Line " + (first + 1) + " \xB7 " + (error instanceof Error ? error.message : String(error)));
    }
  }
  const byId = new Map(result.map((rule) => [rule.id, rule]));
  const parents = /* @__PURE__ */ new Set();
  for (const rule of result) {
    if (!rule.previous) continue;
    if (parents.has(rule.previous)) throw new Error("A repeat segment cannot have two successors.");
    parents.add(rule.previous);
    const visited = /* @__PURE__ */ new Set([rule.id]);
    const inherited = /* @__PURE__ */ new Set();
    let child = rule;
    while (child.previous) {
      const parent = byId.get(child.previous);
      if (!(parent == null ? void 0 : parent.stop) || parent.stop > child.start || visited.has(parent.id)) throw new Error("Invalid repeat history for " + rule.id);
      visited.add(parent.id);
      for (const date of [...parent.generated, ...parent.skipped]) {
        if (date >= rule.start) inherited.add(date);
      }
      child = parent;
    }
    for (const date of inherited) {
      if (rule.generated.has(date) || rule.skipped.has(date)) throw new Error("Duplicate exception across repeat segments on " + date);
    }
    rule.inherited = inherited;
  }
  return result;
}
var REPEAT_NOTE_TEMPLATE = [
  "# TaskTime Repeats",
  "",
  "## Repeating entries",
  "",
  "Place one tasktime-repeat block here per series. Use a different ID for each series.",
  "",
  "## Example",
  "",
  "Copy the inner block, including its three backticks, into Repeating entries. Edit the dates and title.",
  "Use an unchecked checkbox for a task or a plain timed bullet for an event. Browsing active rules does not create Daily Notes.",
  "",
  "````markdown",
  "```tasktime-repeat",
  "id: team-meeting",
  "start: 2026-12-14",
  "frequency: weekly",
  "interval: 1",
  "week-start: MO",
  "days: MO,WE,FR",
  "",
  "- 09:00 - 09:30 Team meeting",
  "  - Review agenda",
  "```",
  "````",
  ""
].join("\n");

// src/notes/repeat-insert.ts
function insertRepeatRule(text, block, rule, format) {
  var _a, _b;
  const rules = parseRepeatRules(text);
  if (rules.some((item) => item.id === rule.id)) throw new Error("That rule ID already exists. Choose another ID.");
  const { lines, eol } = splitEol(text);
  const heading2 = format.repeatHeading.replace(/\{title\}/g, () => rule.template.name);
  const body = ((_a = lines[0]) == null ? void 0 : _a.trim()) === "---" ? lines.findIndex((line, i) => i > 0 && /^(---|\.\.\.)\s*$/.test(line)) + 1 : 0;
  const section = heading2 ? sectionLines(lines.slice(body), heading2, false) : null;
  const start = section ? body + section.start + 1 : body;
  let at = section ? body + section.end : lines.length;
  if (at < lines.length) {
    while (at > start && !lines[at - 1].trim()) at--;
    if (at > start && /^-{3,}$/.test(lines[at - 1].trim())) {
      at--;
      while (at > start && !lines[at - 1].trim()) at--;
    }
  }
  let offset = text.length;
  if (at < lines.length) {
    offset = 0;
    for (let i = 0; i < at; i++) offset = text.indexOf("\n", offset) + 1;
  }
  const before = text.slice(0, offset);
  const last = (_b = before.trimEnd().split("\n").pop()) == null ? void 0 : _b.trim();
  const divider = format.repeatHeadingSeparator && lines.slice(start, at).some((line) => line.trim()) && last && !/^-{3,}$/.test(last) ? "---" + eol + eol : "";
  const header = heading2 && !section ? "#".repeat(format.repeatHeadingLevel) + " " + heading2 + eol + eol : "";
  const gap = !before || /\n\r?\n$/.test(before) ? "" : before.endsWith("\n") ? eol : eol + eol;
  const tail = eol + (at < lines.length && lines[at].trim() ? eol : "") + text.slice(offset);
  const after = before + gap + divider + header + block.replace(/\n/g, eol) + tail;
  const parsed = parseRepeatRules(after);
  if (parsed.length !== rules.length + 1 || !parsed.some((item) => item.id === rule.id)) {
    throw new Error("Check for an unclosed Markdown fence in the rules note.");
  }
  return after;
}

// src/notes/repeat-pattern.ts
function seriesBlock(pattern, link, raw) {
  if (!ruleId.test(link.id)) throw new Error("Enter a valid rule ID using letters, digits, underscores or hyphens.");
  const fields3 = ["id: " + link.id, "start: " + link.date, "frequency: " + pattern.frequency, "interval: " + pattern.interval];
  if (pattern.lastDay) fields3.push("monthly: last");
  if (pattern.frequency === "weekly") {
    if (!pattern.days.length) throw new Error("Select at least one weekday.");
    fields3.push("week-start: " + pattern.weekStart, "days: " + pattern.days.join(","));
  }
  if (pattern.until !== void 0) fields3.push("until: " + pattern.until);
  if (pattern.count !== void 0) fields3.push("count: " + pattern.count);
  const template = raw.map((line) => line.replace(/\s+\^[\w-]+\s*$/, "").replace(/^(\s*(?:[-*+]|\d+[.)])\s+)\[[xX]\]/, "$1[ ]"));
  const block = ["```tasktime-repeat", ...fields3, "", ...template, "```"].join("\n");
  const rules = parseRepeatRules(block);
  if (rules.length !== 1 || rules[0].template.raw.join("\n") !== template.join("\n")) throw new Error("Invalid repeat template.");
  return { block, rule: rules[0] };
}
function previewDates(rule, from = rule.start, limit = 3, plannedOnly = false) {
  var _a, _b, _c, _d;
  const dates2 = [];
  const start = parseKey(rule.start), cursor = parseKey(from);
  const offset = (start.getDay() - dayCodes.indexOf(rule.weekStart) + 7) % 7;
  const width = rule.frequency === "weekly" ? 7 : 1;
  const elapsed2 = (Date.parse(from) - Date.parse(rule.start)) / 864e5;
  const units = rule.frequency === "monthly" ? (cursor.getFullYear() - start.getFullYear()) * 12 + cursor.getMonth() - start.getMonth() : (elapsed2 + (width === 7 ? offset : 0)) / width;
  const first = Math.max(0, Math.floor(units / rule.interval));
  const exceptions = rule.generated.size + rule.skipped.size + ((_b = (_a = rule.inherited) == null ? void 0 : _a.size) != null ? _b : 0);
  const bound = first + 10 * (limit + exceptions + 2);
  for (let n = first; n < bound && dates2.length < limit; n++) {
    const step = rule.interval * n;
    if (step > 366e4) break;
    for (let i = 0; i < width && dates2.length < limit; i++) {
      let date;
      if (rule.frequency === "monthly") {
        const d = new Date(start.getFullYear(), start.getMonth() + step + (rule.lastDay ? 1 : 0), rule.lastDay ? 0 : start.getDate());
        if (d.getFullYear() > 9999 || !Number.isFinite(d.getTime())) return dates2;
        if (!rule.lastDay && d.getDate() !== start.getDate()) continue;
        date = dateKey(d);
      } else {
        date = addDays(rule.start, step * width + i - (width === 7 ? offset : 0));
      }
      if (date < from || date < rule.start) continue;
      if (rule.stop && date >= rule.stop || rule.until && date > rule.until) return dates2;
      if (!validOccurrence(rule, date)) {
        if (rule.frequency !== "weekly" || rule.days.includes(dayCodes[parseKey(date).getDay()])) return dates2;
        continue;
      }
      if (plannedOnly && (rule.generated.has(date) || ((_c = rule.inherited) == null ? void 0 : _c.has(date)) || rule.skipped.has(date) || ((_d = rule.pending) == null ? void 0 : _d.date) === date)) continue;
      dates2.push(date);
    }
  }
  return dates2;
}

// src/notes/repeat-record.ts
function occurrenceRule(text, link) {
  const rule = parseRepeatRules(text).find((item) => item.id === link.id);
  if (!rule || !validOccurrence(rule, link.date)) throw new Error("Unknown rule or invalid original occurrence date. Check repeat rules.");
  return rule;
}
function field(text, rule, name, value) {
  var _a, _b;
  const { lines, eol } = splitEol(text);
  let index = rule.fieldStart;
  while (((_a = lines[index]) == null ? void 0 : _a.trim()) && !lines[index].startsWith(name + ":")) index++;
  const replace = ((_b = lines[index]) == null ? void 0 : _b.startsWith(name + ":")) ? 1 : 0;
  lines.splice(index, replace, ...value ? [name + ": " + value] : []);
  return lines.join(eol);
}
function reserve(text, link, target, scope) {
  var _a;
  const rule = occurrenceRule(text, link);
  if (rule.pending) throw new Error("An interrupted save needs review. Open Repeat settings.");
  if (rule.stop && link.date >= rule.stop) throw new Error("This series has stopped.");
  if (rule.generated.has(link.date) || ((_a = rule.inherited) == null ? void 0 : _a.has(link.date)) || rule.skipped.has(link.date)) {
    throw new Error("Occurrence already generated or skipped. Check repeat rules.");
  }
  if (!isRepeatDate(target)) throw new Error("Invalid destination.");
  return field(text, rule, "pending", [link.date, target, scope].join(" "));
}
function changeSchedule(text, link, action) {
  var _a;
  const rule = occurrenceRule(text, link);
  if (rule.pending || action !== "undo" && rule.stop && link.date >= rule.stop) throw new Error("This series is pending recovery or already stopped.");
  if (action === "stop") return field(text, rule, "stop", link.date);
  if (rule.generated.has(link.date) || ((_a = rule.inherited) == null ? void 0 : _a.has(link.date)) || rule.skipped.has(link.date) !== (action === "undo")) {
    throw new Error("This occurrence changed. Refresh the calendar.");
  }
  if (action === "skip") rule.skipped.add(link.date);
  else rule.skipped.delete(link.date);
  return field(text, rule, "skipped", [...rule.skipped].join(","));
}
function finishReservation(text, link, commit) {
  var _a;
  const rule = occurrenceRule(text, link);
  if (((_a = rule.pending) == null ? void 0 : _a.date) !== link.date) throw new Error("Repeat transaction changed. Check repeat rules.");
  const clean = field(text, rule, "pending", "");
  if (!commit || rule.pending.creating && rule.pending.target !== link.date) return clean;
  rule.generated.add(link.date);
  return field(clean, rule, "generated", [...rule.generated].sort().join(","));
}

// src/notes/series.ts
function history(rules, rule) {
  const result = [rule];
  while (rule.previous) {
    const parent = rules.find((r) => r.id === rule.previous);
    if (!parent || result.includes(parent)) throw new Error("Invalid series history.");
    result.push(parent);
    rule = parent;
  }
  return result;
}
function activeSegment(rules, rule, date) {
  let current = rule;
  while (current.stop && date >= current.stop) {
    const next = rules.find((r) => r.previous === current.id);
    if (!next) return;
    current = next;
  }
  return validOccurrence(current, date) ? current : void 0;
}
function remainingPattern(rule, date) {
  if (!validOccurrence(rule, date)) throw new Error("Choose a date in the current schedule.");
  return { ...rule, count: rule.count ? rule.count - occurrenceNumber(rule, date) + 1 : void 0 };
}
function splitSeries(edit, start, pattern, task, format, nested, unit) {
  const { snapshot, date, rule } = edit;
  const chain = history(snapshot.rules, rule);
  if (chain.some((r) => r.pending)) throw new Error("Review recovery before editing this series.");
  if (rule.stop || snapshot.rules.some((r) => r.previous === rule.id)) throw new Error("Choose the current segment of the series.");
  if (start < date) throw new Error("The new schedule cannot start before " + date + ".");
  const raw = editedLines(rule.template, { ...task, done: false }, "24h", task.plainBullet ? "bullet" : "checkbox");
  if (nested !== void 0) raw.splice(1, raw.length - 1, ...nestedLines(nested, raw, unit));
  const id = crypto.randomUUID();
  const { block, rule: successor } = seriesBlock(pattern, { id, date: start }, raw);
  const closed = changeSchedule(snapshot.text, { id: rule.id, date }, "stop");
  const linked = block.replace("\nstart:", "\nprevious: " + rule.id + "\nstart:");
  return insertRepeatRule(closed, linked, successor, format);
}

// src/ui/confirm-action.ts
var import_obsidian6 = require("obsidian");
function confirmAction(app, title, message, action = "Delete", paths) {
  return new Promise((resolve) => {
    class TaskTimeConfirmation extends import_obsidian6.Modal {
      constructor() {
        super(...arguments);
        this.approved = false;
      }
      onOpen() {
        this.contentEl.addClass("tasktime-dialog");
        this.contentEl.createEl("h3", { text: title });
        this.contentEl.createEl("p", { text: message });
        if (paths == null ? void 0 : paths.length) {
          const list2 = this.contentEl.createEl("ul", { cls: "tasktime-update-files" });
          for (const path of paths) list2.createEl("li", { text: path });
        }
        new import_obsidian6.Setting(this.contentEl).addButton((button) => button.setButtonText("Cancel").onClick(() => this.close())).addButton((button) => button.setButtonText(action).setCta().onClick(() => {
          this.approved = true;
          this.close();
        }));
      }
      onClose() {
        this.contentEl.empty();
        resolve(this.approved);
      }
    }
    new TaskTimeConfirmation(app).open();
  });
}

// src/ui/series-manager.ts
var SeriesManager = class extends import_obsidian7.Modal {
  constructor(plugin, snapshot) {
    super(plugin.app);
    this.plugin = plugin;
    this.snapshot = snapshot;
  }
  onOpen() {
    const root = this.contentEl;
    root.empty();
    root.addClass("tasktime-series");
    const { rules } = this.snapshot;
    const today = dateKey(/* @__PURE__ */ new Date());
    new import_obsidian7.Setting(root).setName("Manage repeats").setHeading().addButton((b) => b.setButtonText("Open rules").onClick(() => {
      const file = this.app.vault.getFileByPath(this.snapshot.path);
      if (!file) {
        new import_obsidian7.Notice("Rules note missing.");
        return;
      }
      this.close();
      void this.app.workspace.getLeaf(false).openFile(file);
    }));
    if (!rules.length) root.createEl("p", { text: "Choose Repeat in a daily task or event dialog to start a series." });
    const parents = new Set(rules.map((r) => r.previous));
    for (const rule of rules.filter((r) => !parents.has(r.id))) this.card(root, rule, today);
  }
  card(root, rule, today) {
    var _a;
    const { rules } = this.snapshot;
    const chain = history(rules, rule);
    const pending = chain.some((r) => r.pending);
    const next = previewDates(rule, today, 1, true)[0];
    const first = previewDates(rule, today, 1)[0];
    const status = pending ? "Review recovery" : rule.stop ? "Stops " + rule.stop : first ? "Active" : "Ended";
    const time = rule.template.allDay ? "All-day" : formatClock(rule.template.start, this.plugin.data.clockFormat);
    const unit = { daily: "day", weekly: "week", monthly: "month" }[rule.frequency];
    const cadence = rule.interval === 1 ? "Every " + unit : "Every " + rule.interval + " " + unit + "s";
    const detail = rule.lastDay ? "last day" : rule.days.join(", ");
    const box = root.createDiv({ cls: "tasktime-series-card" });
    box.createEl("strong", { text: rule.template.name });
    box.createDiv({ cls: "tasktime-hint", text: [time, cadence, detail, status, next && "Next planned " + next].filter(Boolean).join(" \xB7 ") });
    if (!pending && !rule.stop) {
      let date = (_a = next != null ? next : first) != null ? _a : rule.start;
      const row = new import_obsidian7.Setting(box).setName("Occurrence").addText((input) => {
        input.inputEl.type = "date";
        input.inputEl.min = rule.start;
        input.setValue(date).onChange((value) => {
          date = value;
        });
      });
      const act = async (action) => {
        if (!validOccurrence(rule, date)) {
          new import_obsidian7.Notice("Choose an occurrence in this schedule.");
          return;
        }
        const edit = { snapshot: this.snapshot, rule, date };
        if (action === "edit") {
          this.close();
          this.plugin.editSeries(edit);
          return;
        }
        if (action === "stop" && !await confirmAction(this.app, "Stop repeating?", "Remove planned entries from " + date + " onward? Saved entries will remain.", "Stop repeating")) return;
        if (await this.plugin.manageDate(edit, action)) this.reload();
      };
      row.addButton((b) => b.setButtonText("Edit from here").onClick(() => void act("edit"))).addButton((b) => b.setButtonText("Skip").onClick(() => void act("skip"))).addButton((b) => b.setButtonText("Stop\u2026").onClick(() => void act("stop")));
    }
    const entries = chain.flatMap((owner) => [...owner.generated, ...owner.skipped].map((date) => ({ owner, date }))).sort((a, b) => a.date.localeCompare(b.date));
    const details = box.createEl("details");
    details.createEl("summary", { text: "Exceptions (" + entries.length + ") \xB7 History (" + chain.length + ")" });
    details.ontoggle = () => {
      if (!details.open || details.childElementCount > 1) return;
      for (const { owner, date } of entries) {
        const active3 = activeSegment(rules, owner, date);
        const desc = owner.generated.has(date) ? "Independent copy created" : active3 ? "Skipped" : "Skipped \xB7 outside current schedule";
        const row = new import_obsidian7.Setting(details).setName(date).setDesc(desc);
        if (owner.skipped.has(date) && active3 && !pending) row.addButton((b) => b.setButtonText("Restore").onClick(() => {
          void this.plugin.manageDate({ snapshot: this.snapshot, rule: owner, date }, "undo").then((ok) => {
            if (ok) this.reload();
          });
        }));
      }
      for (const segment of chain) details.createDiv({ cls: "tasktime-hint", text: segment.start + " \xB7 " + segment.template.name + " \xB7 " + segment.frequency + (segment.stop ? " \xB7 before " + segment.stop : "") });
    };
  }
  reload() {
    this.close();
    void this.plugin.manageRepeats();
  }
  onClose() {
    this.contentEl.empty();
  }
};

// src/domain/duplicate.ts
function duplicatePreset(task, start, siblings = []) {
  var _a, _b, _c;
  const stripId = (text) => text.replace(/[ \t]+\^[\w-]+[ \t]*$/gm, "");
  const nested = (_c = (_a = task.repeat) == null ? void 0 : _a.nested) != null ? _c : nestedDraft((_b = task.raw) != null ? _b : []);
  const lines = nested.split("\n");
  const fenced = fencedLines(lines.map((line) => line.trimStart()));
  const base = stripId(task.name);
  let name = base;
  if (task.allDay) {
    name = base + " (copy)";
    for (let i = 2; siblings.some((a) => a.name === name); i++) name = base + " (copy " + i + ")";
  }
  return {
    name,
    start,
    duration: task.allDay ? 30 : task.duration,
    allDay: !!task.allDay,
    plainBullet: !!task.plainBullet,
    nested: lines.map((line, i) => fenced.has(i) ? line : stripId(line).replace(/^(\s*(?:[-*+]|\d+[.)])\s+\[)[xX]\]/, "$1 ]")).join("\n")
  };
}

// src/application/repeat-transaction.ts
function ruleFile(vault, data) {
  const file = data.repeatsEnabled && data.repeatNotePath && vault.getFileByPath(data.repeatNotePath);
  if (!file) throw new Error("Choose an available repeat rules note in settings.");
  return file;
}
function transactionScope(data, target) {
  return [
    data.noteSource,
    data.noteSource === "journals" ? data.journalName : "",
    data.noteHeading,
    target.path
  ].map(encodeURIComponent).join("|");
}
async function fingerprint(text) {
  const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return Array.from(new Uint8Array(bytes), (byte) => byte.toString(16).padStart(2, "0")).join("");
}
async function prepareCopy(data, file, before, link, day, target, original2, updated, series) {
  if (file.path === target.path) {
    throw new Error("Choose a separate rules note.");
  }
  let base = before;
  if (series) {
    const { block, rule } = seriesBlock(series.pattern, link, series.raw);
    base = insertRepeatRule(before, block, rule, data);
    link = { ...link, date: firstOccurrence(rule) };
  }
  const scope = (series ? "new:" : "") + "copy:" + await fingerprint(original2) + ":" + await fingerprint(updated) + ":" + transactionScope(data, target);
  const pending = reserve(base, link, day, scope);
  return { file, before, pending, after: finishReservation(pending, link, true) };
}
async function planRecovery(vault, data, lookup) {
  const file = ruleFile(vault, data);
  const before = await vault.read(file);
  const pendingRule = parseRepeatRules(before).find((rule) => rule.pending);
  if (!(pendingRule == null ? void 0 : pendingRule.pending)) return null;
  const pending = pendingRule.pending;
  const link = { id: pendingRule.id, date: pending.date };
  const note = await lookup(pending.target);
  if (!note || note.path === file.path || pending.scope !== transactionScope(data, note)) {
    throw new Error("Provider, heading or note path changed. Restore the original settings before recovery.");
  }
  const text = await vault.read(note);
  const digest = await fingerprint(text);
  const commit = digest === pending.after;
  if (!commit && digest !== pending.before) throw new Error("Daily Note changed. Review " + note.path + " before recovery.");
  let after = finishReservation(before, link, commit);
  if (!commit && pending.creating) after = changeSchedule(after, link, "stop");
  const action = commit ? pending.creating && pending.date !== pending.target ? "Finish creating template" : "Record independent copy" : pending.creating ? "Disable unfinished template" : "Cancel unfinished change";
  return {
    before,
    after,
    notePath: note.path,
    noteText: text,
    summary: action + " for " + occurrenceKey(link) + " in " + note.path + ". Only the rules note will change."
  };
}

// src/application/recurrence-service.ts
function ruleVersion(rule, path) {
  return JSON.stringify([
    path,
    rule.start,
    rule.frequency,
    rule.interval,
    rule.days,
    rule.weekStart,
    rule.until,
    rule.count,
    rule.stop,
    rule.previous,
    rule.lastDay,
    rule.template.raw
  ]);
}
function describe(rule, date, path) {
  const unit = { daily: "day", weekly: "week", monthly: "month" }[rule.frequency];
  const cadence = rule.interval === 1 ? "Every " + unit : `Every ${rule.interval} ${unit}s`;
  const days = rule.lastDay ? " \xB7 last day" : rule.days.length ? " \xB7 " + rule.days.join(", ") : "";
  const template = rule.template.raw.map((line, i) => {
    var _a;
    return ((_a = rule.template.children) == null ? void 0 : _a.some((c) => c.line === i && c.checked)) ? line.replace(/\[[xX]\]/, "[ ]") : line;
  });
  return {
    occurrence: { id: rule.id, date },
    version: ruleVersion(rule, path),
    nested: nestedDraft(template),
    description: cadence + days + " \xB7 Planned \xB7 not in Daily Note yet"
  };
}
function mergeDay(date, entries, rules, path = "") {
  var _a, _b, _c;
  if (!rules.length) return entries;
  const items = [...entries];
  for (const rule of rules) {
    const key3 = occurrenceKey({ id: rule.id, date });
    if (((_a = rule.pending) == null ? void 0 : _a.creating) || rule.stop && date >= rule.stop || rule.generated.has(date) || ((_b = rule.inherited) == null ? void 0 : _b.has(date)) || rule.skipped.has(date) || ((_c = rule.pending) == null ? void 0 : _c.date) === date || !validOccurrence(rule, date)) continue;
    const { name, start, duration: duration2, allDay, plainBullet, children } = rule.template;
    items.push({
      id: "repeat:" + key3,
      name,
      start,
      duration: duration2,
      allDay,
      plainBullet,
      done: plainBullet ? void 0 : false,
      repeat: describe(rule, date, path),
      children: children == null ? void 0 : children.map((item) => item.checked === void 0 ? { ...item } : { ...item, checked: false })
    });
  }
  items.sort((a, b) => a.start - b.start);
  const timed = items.filter((item) => !item.allDay);
  let end = 0;
  for (const [index, item] of timed.entries()) {
    const next = timed[index + 1];
    if (item.repeat && (item.start < end || next && next.start < item.start + item.duration)) {
      item.repeat.conflict = true;
      item.repeat.description += " \xB7 Time conflict";
    }
    end = Math.max(end, item.start + item.duration);
  }
  return items;
}
var RepeatPreview = class {
  constructor() {
    this.source = "";
    this.rules = [];
    this.path = "";
    this.error = "";
    this.days = /* @__PURE__ */ new Map();
  }
  async refresh(vault, data, report, strict = false) {
    const path = data.repeatsEnabled ? data.repeatNotePath : "";
    let rules = [];
    let message = "";
    let source = "";
    try {
      if (path) source = await vault.read(ruleFile(vault, data));
      if (!this.error && path === this.path && source === this.source) return false;
      if (path) rules = parseRepeatRules(source);
    } catch (error) {
      if (strict) throw error;
      message = "Repeat preview unavailable. " + (error instanceof Error ? error.message : String(error));
    }
    if (message && message !== this.error) report(message);
    this.replace(path, rules, message);
    this.source = source;
    return true;
  }
  replace(path, rules, message = "") {
    this.source = void 0;
    this.error = message;
    this.path = path;
    this.rules = rules;
    this.days.clear();
  }
  display(date, entries, data) {
    if (!data.repeatsEnabled || this.path !== data.repeatNotePath || !this.rules.length) return entries;
    const cached = this.days.get(date);
    if (cached) return cached;
    const items = mergeDay(date, entries, this.rules, this.path);
    this.days.set(date, items);
    return items;
  }
  invalidate(day) {
    this.days.delete(day);
  }
};

// src/main.ts
var import_obsidian42 = require("obsidian");

// src/application/commands.ts
function registerPlannerCommands(plugin, openSidebar) {
  plugin.addCommand({ id: "getting-started", name: "Open getting started guide", callback: () => plugin.openGuide() });
  plugin.addRibbonIcon("clock", "Open TaskTime", () => void openSidebar());
  plugin.addCommand({ id: "open-sidebar", name: "Open weekly planner in sidebar", callback: () => void openSidebar() });
  plugin.addCommand({ id: "open-main-pane", name: "Open weekly planner in main pane", callback: () => void plugin.openInMainPane() });
  plugin.addCommand({
    id: "undo-schedule",
    name: "Undo last schedule change",
    checkCallback: (checking) => {
      if (!plugin.canUndoSchedule) return false;
      if (!checking) void plugin.undoSchedule();
      return true;
    }
  });
  plugin.addCommand({ id: "activity-timer", name: timerLabels.feature, checkCallback: (checking) => {
    var _a;
    if (!plugin.data.activityTimerEnabled && !((_a = plugin.activityTimer) == null ? void 0 : _a.active)) return false;
    if (!checking) plugin.activityTimer.open();
    return true;
  } });
  plugin.addCommand({ id: "open-focus", name: "Open focus mode", callback: () => plugin.openFocus() });
  plugin.addCommand({ id: "add-activity", name: "Add timed task for today", callback: () => plugin.openActivityModal(dateKey(/* @__PURE__ */ new Date())) });
  plugin.addCommand({ id: "sync-daily-notes", name: "Reload Daily Notes", callback: () => void plugin.syncAll() });
  for (const [id, name, run] of [
    ["create-repeat-rule", "Create repeat rule", () => plugin.createRepeatRule()],
    ["manage-repeats", "Manage repeats", () => plugin.manageRepeats()],
    ["add-todays-repeats", "Add today\u2019s repeats to Daily Note", () => plugin.addTodaysRepeats()]
  ]) plugin.addCommand({
    id,
    name,
    checkCallback: (checking) => {
      if (!plugin.data.repeatsEnabled || !plugin.data.repeatNotePath) return false;
      if (!checking) void run();
      return true;
    }
  });
  plugin.addCommand({
    id: "add-future-repeats",
    name: "Add repeats to open future Daily Note",
    checkCallback: (checking) => {
      const data = plugin.data;
      if (!data.repeatsEnabled || !data.generateFutureRepeats || !data.repeatNotePath) return false;
      const file = plugin.app.workspace.getActiveFile();
      if ((file == null ? void 0 : file.extension) !== "md" || file.path === data.repeatNotePath) return false;
      if (!checking) void plugin.addFutureRepeats(file);
      return true;
    }
  });
  const views = [
    ["day-blocks", "Open Day: Blocks"],
    ["week-blocks", "Open Week: Blocks"],
    ["day-clock", "Open Day: Clock"],
    ["day-timeline", "Open Day: Timeline"],
    ["day-vertical", "Open Day: Vertical"],
    ["week-vertical", "Open Week: Vertical"],
    ["week-horizontal", "Open Week: Horizontal"],
    ["week-list", "Open Week: Tasks list"],
    ["previous", "Previous period"],
    ["next", "Next period"],
    ["month", "Open Month in Cycle"],
    ["cycle", "Open Cycle"],
    ["cycle-month", "Open Cycle calendar month"],
    ["today", "Go to today in current view"]
  ];
  for (const [target, name] of views) plugin.addCommand({
    id: `planner-${target}`,
    name,
    checkCallback: (checking) => {
      if ((target === "month" || target === "cycle" || target === "cycle-month") && !plugin.data.cycleEnabled) return false;
      if (target === "week-horizontal" && !plugin.data.enableWeekHorizontal) return false;
      if (target === "day-timeline" && !plugin.data.showDayTimeline) return false;
      if (!checking) void plugin.openPlannerView(target === "month" ? "cycle-month" : target);
      return true;
    }
  });
}

// src/application/future-repeats.ts
var import_obsidian10 = require("obsidian");

// src/integrations/moment.ts
var import_obsidian8 = require("obsidian");
function moment(input) {
  const factory = import_obsidian8.moment;
  return factory(input);
}

// src/integrations/journals.ts
function apiFor(app) {
  var _a, _b, _c;
  const api = (_c = (_b = (_a = app.plugins) == null ? void 0 : _a.plugins) == null ? void 0 : _b.journals) == null ? void 0 : _c.api;
  if (!api || api.apiVersion !== 1) throw new Error("Enable a Journals version with public API v1 to sync journal notes.");
  return api;
}
async function dailyJournals(app) {
  return (await apiFor(app).listJournals({ writeType: "day" })).filter((j) => j.write.type === "day").map((j) => j.name).sort();
}
async function selected(app, journal, type = "day") {
  if (!journal) throw new Error(type === "week" ? "Choose a weekly journal in TaskTime settings." : "Choose a daily journal in TaskTime settings.");
  const api = apiFor(app);
  const selector = { journal, writeType: type };
  const matches = await api.listJournals(selector);
  if (matches.length !== 1 || matches[0].name !== journal || matches[0].write.type !== type) {
    throw new Error(`${type === "week" ? "Weekly" : "Daily"} journal \u201C${journal}\u201D is unavailable. Select a ${type === "week" ? "weekly" : "daily"} journal in TaskTime settings.`);
  }
  return { api, selector };
}
async function journalFile(app, journal, date, create = false, interactive = false) {
  const { api, selector } = await selected(app, journal);
  const notes = await api.notesFor(selector, date);
  if (notes.length > 1) throw new Error("Journals returned multiple notes for this day; sync stopped.");
  const note = notes[0];
  if (note && (note.journal !== journal || note.date !== date || note.endDate !== date)) {
    throw new Error("Journals returned a different period; sync stopped.");
  }
  if (note == null ? void 0 : note.file) return note.file;
  if (!create) return null;
  try {
    const result = await api.ensureNote(selector, date, { confirm: false, prompt: interactive });
    if (result.note.journal !== journal || result.note.date !== date || result.note.endDate !== date) {
      throw new Error("Journals created a different period; sync stopped.");
    }
    return result.note.file;
  } catch (error) {
    if (error.code === "prompts-required") {
      throw new Error("Create this daily note in Journals and answer its questions, then sync again.");
    }
    throw error;
  }
}
async function journalPeriod(app, file) {
  return apiFor(app).journalOf(file);
}
async function journalDate(app, journal, file) {
  var _a;
  const { api } = await selected(app, journal);
  const note = await api.journalOf(file);
  if (!note || note.journal !== journal || note.date !== note.endDate || ((_a = note.file) == null ? void 0 : _a.path) !== file.path) return null;
  const canonical = await journalFile(app, journal, note.date);
  return (canonical == null ? void 0 : canonical.path) === file.path ? note.date : null;
}
async function weeklyJournals(app) {
  return (await apiFor(app).listJournals({ writeType: "week" })).filter((j) => j.write.type === "week").map((j) => j.name).sort();
}
async function weeklyJournalFile(app, journal, start, create = false) {
  if (!journal) throw new Error("Choose a weekly journal in TaskTime settings.");
  const { api, selector } = await selected(app, journal, "week");
  const notes = await api.notesFor(selector, start);
  const validate = (note) => {
    const end = /* @__PURE__ */ new Date(`${start}T12:00:00`);
    end.setDate(end.getDate() + 6);
    const endKey = `${end.getFullYear()}-${String(end.getMonth() + 1).padStart(2, "0")}-${String(end.getDate()).padStart(2, "0")}`;
    if (note.journal !== journal || note.date !== start || note.endDate !== endKey) throw new Error("Match TaskTime's week start to the selected Journals weekly period.");
    return note.file;
  };
  if (notes.length > 1) throw new Error("Journals returned multiple weekly notes; sync stopped.");
  if (notes[0]) {
    const file = validate(notes[0]);
    if (file) return file;
  }
  if (!create) return null;
  return validate((await api.ensureNote(selector, start, { confirm: false, prompt: true })).note);
}
async function journalFiles(app, day, week) {
  var _a, _b, _c;
  const api = apiFor(app);
  if (day !== void 0) await selected(app, day);
  if (week !== void 0) await selected(app, week, "week");
  const daily = [], weekly = [];
  for (const file of app.vault.getMarkdownFiles()) {
    const note = await api.journalOf(file);
    if (!note || ((_a = note.file) == null ? void 0 : _a.path) !== file.path) continue;
    if (note.journal === day && ((_b = await journalFile(app, day, note.date)) == null ? void 0 : _b.path) === file.path) daily.push(file);
    if (note.journal === week && ((_c = await weeklyJournalFile(app, week, note.date)) == null ? void 0 : _c.path) === file.path) weekly.push(file);
  }
  return { daily, weekly };
}

// node_modules/obsidian-daily-notes-interface/dist/index.mjs
var import_obsidian9 = require("obsidian");
function validateString(value) {
  return typeof value === "string" ? value : "";
}
function shouldUsePeriodicNotesSettings(periodicity) {
  var _a, _b, _c;
  return !!((_c = (_b = (_a = window.app.plugins.getPlugin("periodic-notes")) == null ? void 0 : _a.settings) == null ? void 0 : _b[periodicity]) == null ? void 0 : _c.enabled);
}
function getDailyNoteSettings() {
  var _a, _b, _c, _d;
  try {
    const { internalPlugins, plugins } = window.app;
    if (shouldUsePeriodicNotesSettings("daily")) {
      const { format: format2, folder: folder2, template: template2 } = ((_b = (_a = plugins.getPlugin("periodic-notes")) == null ? void 0 : _a.settings) == null ? void 0 : _b.daily) || {};
      return {
        format: format2 || "YYYY-MM-DD",
        folder: validateString(folder2).trim(),
        template: validateString(template2).trim()
      };
    }
    const { folder, format, template } = ((_d = (_c = internalPlugins.getPluginById("daily-notes")) == null ? void 0 : _c.instance) == null ? void 0 : _d.options) || {};
    return {
      format: format || "YYYY-MM-DD",
      folder: validateString(folder).trim(),
      template: validateString(template).trim()
    };
  } catch (err) {
    console.info("No custom daily note settings found!", err);
  }
}
function getWeeklyNoteSettings() {
  var _a, _b, _c;
  try {
    const pluginManager = window.app.plugins;
    const calendarSettings = (_a = pluginManager.getPlugin("calendar")) == null ? void 0 : _a.options;
    const periodicNotesSettings = (_c = (_b = pluginManager.getPlugin("periodic-notes")) == null ? void 0 : _b.settings) == null ? void 0 : _c.weekly;
    if (shouldUsePeriodicNotesSettings("weekly") && periodicNotesSettings) return {
      format: periodicNotesSettings.format || "gggg-[W]ww",
      folder: validateString(periodicNotesSettings.folder).trim(),
      template: validateString(periodicNotesSettings.template).trim()
    };
    const settings = calendarSettings || {};
    return {
      format: settings.weeklyNoteFormat || "gggg-[W]ww",
      folder: validateString(settings.weeklyNoteFolder).trim(),
      template: validateString(settings.weeklyNoteTemplate).trim()
    };
  } catch (err) {
    console.info("No custom weekly note settings found!", err);
  }
}
function getMonthlyNoteSettings() {
  var _a, _b;
  const pluginManager = window.app.plugins;
  try {
    const settings = shouldUsePeriodicNotesSettings("monthly") && ((_b = (_a = pluginManager.getPlugin("periodic-notes")) == null ? void 0 : _a.settings) == null ? void 0 : _b.monthly) || {};
    return {
      format: settings.format || "YYYY-MM",
      folder: validateString(settings.folder).trim(),
      template: validateString(settings.template).trim()
    };
  } catch (err) {
    console.info("No custom monthly note settings found!", err);
  }
}
function getQuarterlyNoteSettings() {
  var _a, _b;
  const pluginManager = window.app.plugins;
  try {
    const settings = shouldUsePeriodicNotesSettings("quarterly") && ((_b = (_a = pluginManager.getPlugin("periodic-notes")) == null ? void 0 : _a.settings) == null ? void 0 : _b.quarterly) || {};
    return {
      format: settings.format || "YYYY-[Q]Q",
      folder: validateString(settings.folder).trim(),
      template: validateString(settings.template).trim()
    };
  } catch (err) {
    console.info("No custom quarterly note settings found!", err);
  }
}
function getYearlyNoteSettings() {
  var _a, _b;
  const pluginManager = window.app.plugins;
  try {
    const settings = shouldUsePeriodicNotesSettings("yearly") && ((_b = (_a = pluginManager.getPlugin("periodic-notes")) == null ? void 0 : _a.settings) == null ? void 0 : _b.yearly) || {};
    return {
      format: settings.format || "YYYY",
      folder: validateString(settings.folder).trim(),
      template: validateString(settings.template).trim()
    };
  } catch (err) {
    console.info("No custom yearly note settings found!", err);
  }
}
function join(...partSegments) {
  let parts = [];
  for (let i = 0, l = partSegments.length; i < l; i++) parts = parts.concat(partSegments[i].split("/"));
  const newParts = [];
  for (let i = 0, l = parts.length; i < l; i++) {
    const part = parts[i];
    if (!part || part === ".") continue;
    else newParts.push(part);
  }
  if (parts[0] === "") newParts.unshift("");
  return newParts.join("/");
}
async function ensureFolderExists(path) {
  const dirs = path.replace(/\\/g, "/").split("/");
  dirs.pop();
  if (dirs.length) {
    const dir = join(...dirs);
    if (!window.app.vault.getAbstractFileByPath(dir)) await window.app.vault.createFolder(dir);
  }
}
async function getNotePath(directory, filename) {
  if (!filename.endsWith(".md")) filename += ".md";
  const path = (0, import_obsidian9.normalizePath)(join(directory, filename));
  await ensureFolderExists(path);
  return path;
}
async function getTemplateInfo(template) {
  const { metadataCache, vault } = window.app;
  const templatePath = (0, import_obsidian9.normalizePath)(template);
  if (templatePath === "/") return ["", null];
  try {
    const templateFile = metadataCache.getFirstLinkpathDest(templatePath, "");
    return [await vault.cachedRead(templateFile), window.app.foldManager.load(templateFile)];
  } catch (err) {
    console.error(`Failed to read the daily note template '${templatePath}'`, err);
    new import_obsidian9.Notice("Failed to read the daily note template");
    return ["", null];
  }
}
function getDateUID(date, granularity = "day") {
  return `${granularity}-${date.clone().startOf(granularity).format()}`;
}
function removeEscapedCharacters(format) {
  return format.replace(/\[[^\]]*\]/g, "");
}
function isFormatAmbiguous(format, granularity) {
  if (granularity === "week") {
    const cleanFormat = removeEscapedCharacters(format);
    return /w{1,2}/i.test(cleanFormat) && (/M{1,4}/.test(cleanFormat) || /D{1,4}/.test(cleanFormat));
  }
  return false;
}
function getDateFromFile(file, granularity) {
  return getDateFromFilename(file.basename, granularity);
}
function getDateFromFilename(filename, granularity) {
  const format = {
    day: getDailyNoteSettings,
    week: getWeeklyNoteSettings,
    month: getMonthlyNoteSettings,
    quarter: getQuarterlyNoteSettings,
    year: getYearlyNoteSettings
  }[granularity]().format.split("/").pop();
  const noteDate = window.moment(filename, format, true);
  if (!noteDate.isValid()) return null;
  if (isFormatAmbiguous(format, granularity)) {
    if (granularity === "week") {
      const cleanFormat = removeEscapedCharacters(format);
      if (/w{1,2}/i.test(cleanFormat)) return window.moment(filename, format.replace(/M{1,4}/g, "").replace(/D{1,4}/g, ""), false);
    }
  }
  return noteDate;
}
var DailyNotesFolderMissingError = class extends Error {
};
async function createDailyNote(date) {
  var _a;
  const { app } = window;
  const { vault } = app;
  const moment2 = window.moment;
  const { template = "", format = "", folder = "" } = (_a = getDailyNoteSettings()) != null ? _a : {};
  const [templateContents, IFoldInfo] = await getTemplateInfo(template);
  const filename = date.format(format);
  const normalizedPath = await getNotePath(folder, filename);
  try {
    const createdFile = await vault.create(normalizedPath, templateContents.replace(/{{\s*date\s*}}/gi, filename).replace(/{{\s*time\s*}}/gi, moment2().format("HH:mm")).replace(/{{\s*title\s*}}/gi, filename).replace(/{{\s*(date|time)\s*(([+-]\d+)([yqmwdhs]))?\s*(:.+?)?}}/gi, (_, _timeOrDate, calc, timeDelta, unit, momentFormat) => {
      const now = moment2();
      const currentDate = date.clone().set({
        hour: now.get("hour"),
        minute: now.get("minute"),
        second: now.get("second")
      });
      if (calc) currentDate.add(parseInt(timeDelta, 10), unit);
      if (momentFormat) return currentDate.format(momentFormat.substring(1).trim());
      return currentDate.format(format);
    }).replace(/{{\s*yesterday\s*}}/gi, date.clone().subtract(1, "day").format(format)).replace(/{{\s*tomorrow\s*}}/gi, date.clone().add(1, "d").format(format)));
    app.foldManager.save(createdFile, IFoldInfo);
    return createdFile;
  } catch (err) {
    console.error(`Failed to create file: '${normalizedPath}'`, err);
    new import_obsidian9.Notice("Unable to create new file.");
  }
}
function getDailyNote(date, dailyNotes) {
  var _a;
  return (_a = dailyNotes[getDateUID(date, "day")]) != null ? _a : null;
}
function getAllDailyNotes() {
  const { vault } = window.app;
  const { folder = "" } = getDailyNoteSettings();
  const dailyNotesFolder = vault.getAbstractFileByPath((0, import_obsidian9.normalizePath)(folder));
  if (!(dailyNotesFolder instanceof import_obsidian9.TFolder)) throw new DailyNotesFolderMissingError("Failed to find daily notes folder");
  const dailyNotes = {};
  import_obsidian9.Vault.recurseChildren(dailyNotesFolder, (note) => {
    if (note instanceof import_obsidian9.TFile) {
      const date = getDateFromFile(note, "day");
      if (date) {
        const dateString = getDateUID(date, "day");
        dailyNotes[dateString] = note;
      }
    }
  });
  return dailyNotes;
}
var WeeklyNotesFolderMissingError = class extends Error {
};
function getDaysOfWeek() {
  const { moment: moment2 } = window;
  let weekStart2 = moment2.localeData().firstDayOfWeek();
  const daysOfWeek = [
    "sunday",
    "monday",
    "tuesday",
    "wednesday",
    "thursday",
    "friday",
    "saturday"
  ];
  while (weekStart2) {
    daysOfWeek.push(daysOfWeek.shift());
    weekStart2--;
  }
  return daysOfWeek;
}
function getDayOfWeekNumericalValue(dayOfWeekName) {
  return getDaysOfWeek().indexOf(dayOfWeekName.toLowerCase());
}
async function createWeeklyNote(date) {
  var _a;
  const { vault } = window.app;
  const { template = "", format = "", folder = "" } = (_a = getWeeklyNoteSettings()) != null ? _a : {};
  const [templateContents, IFoldInfo] = await getTemplateInfo(template);
  const filename = date.format(format);
  const normalizedPath = await getNotePath(folder, filename);
  try {
    const createdFile = await vault.create(normalizedPath, templateContents.replace(/{{\s*(date|time)\s*(([+-]\d+)([yqmwdhs]))?\s*(:.+?)?}}/gi, (_, _timeOrDate, calc, timeDelta, unit, momentFormat) => {
      const now = window.moment();
      const currentDate = date.clone().set({
        hour: now.get("hour"),
        minute: now.get("minute"),
        second: now.get("second")
      });
      if (calc) currentDate.add(parseInt(timeDelta, 10), unit);
      if (momentFormat) return currentDate.format(momentFormat.substring(1).trim());
      return currentDate.format(format);
    }).replace(/{{\s*title\s*}}/gi, filename).replace(/{{\s*time\s*}}/gi, window.moment().format("HH:mm")).replace(/{{\s*(sunday|monday|tuesday|wednesday|thursday|friday|saturday)\s*:(.*?)}}/gi, (_, dayOfWeek, momentFormat) => {
      const day = getDayOfWeekNumericalValue(dayOfWeek);
      return date.weekday(day).format(momentFormat.trim());
    }));
    window.app.foldManager.save(createdFile, IFoldInfo);
    return createdFile;
  } catch (err) {
    console.error(`Failed to create file: '${normalizedPath}'`, err);
    new import_obsidian9.Notice("Unable to create new file.");
  }
}
function getWeeklyNote(date, weeklyNotes) {
  var _a;
  return (_a = weeklyNotes[getDateUID(date, "week")]) != null ? _a : null;
}
function getAllWeeklyNotes() {
  var _a;
  const weeklyNotes = {};
  if (!appHasWeeklyNotesPluginLoaded()) return weeklyNotes;
  const { vault } = window.app;
  const { folder = "" } = (_a = getWeeklyNoteSettings()) != null ? _a : {};
  const weeklyNotesFolder = vault.getAbstractFileByPath((0, import_obsidian9.normalizePath)(folder));
  if (!(weeklyNotesFolder instanceof import_obsidian9.TFolder)) throw new WeeklyNotesFolderMissingError("Failed to find weekly notes folder");
  import_obsidian9.Vault.recurseChildren(weeklyNotesFolder, (note) => {
    if (note instanceof import_obsidian9.TFile) {
      const date = getDateFromFile(note, "week");
      if (date) {
        const dateString = getDateUID(date, "week");
        weeklyNotes[dateString] = note;
      }
    }
  });
  return weeklyNotes;
}
function appHasDailyNotesPluginLoaded() {
  var _a, _b, _c;
  const { app } = window;
  const dailyNotesPlugin = app.internalPlugins.plugins["daily-notes"];
  if (dailyNotesPlugin && dailyNotesPlugin.enabled) return true;
  return !!((_c = (_b = (_a = app.plugins.getPlugin("periodic-notes")) == null ? void 0 : _a.settings) == null ? void 0 : _b.daily) == null ? void 0 : _c.enabled);
}
function appHasWeeklyNotesPluginLoaded() {
  var _a, _b, _c;
  const { app } = window;
  if (app.plugins.getPlugin("calendar")) return true;
  return !!((_c = (_b = (_a = app.plugins.getPlugin("periodic-notes")) == null ? void 0 : _a.settings) == null ? void 0 : _b.weekly) == null ? void 0 : _c.enabled);
}

// src/integrations/daily.ts
var cache = null;
function allNotes() {
  if (cache && Date.now() - cache.at < 3e3) return cache.notes;
  cache = { at: Date.now(), notes: getAllDailyNotes() };
  return cache.notes;
}
function dailyFiles() {
  if (!appHasDailyNotesPluginLoaded()) throw new Error("Enable Daily Notes or Periodic Notes to update daily tasks.");
  return Object.values(getAllDailyNotes());
}
function invalidateDailyNotes() {
  cache = null;
}
async function findDailyNote(date, context) {
  var _a;
  if (context.noteSource === "journals") return journalFile(context.app, context.journalName, date);
  try {
    return (_a = getDailyNote(moment(parseKey(date)), allNotes())) != null ? _a : null;
  } catch (e) {
    return null;
  }
}
async function createNoteFor(date, context, interactive = false) {
  var _a;
  if (context.noteSource === "journals") return journalFile(context.app, context.journalName, date, true, interactive);
  try {
    const file = (_a = await createDailyNote(moment(parseKey(date)))) != null ? _a : null;
    cache = null;
    return file;
  } catch (e) {
    return null;
  }
}
async function dateOfNote(file, context) {
  var _a, _b;
  if (context.noteSource === "journals") return journalDate(context.app, context.journalName, file);
  try {
    return (_b = (_a = getDateFromFile(file, "day")) == null ? void 0 : _a.format("YYYY-MM-DD")) != null ? _b : null;
  } catch (e) {
    return null;
  }
}

// src/application/future-repeats.ts
var FutureRepeats = class {
  constructor(app, data, tasks, report) {
    this.app = app;
    this.data = data;
    this.tasks = tasks;
    this.report = report;
    this.recent = /* @__PURE__ */ new WeakMap();
    this.timers = /* @__PURE__ */ new Map();
    this.stopped = false;
  }
  created(file) {
    const { repeatsEnabled, generateFutureRepeats, repeatNotePath: repeatNotePath2, noteSource, journalName, noteHeading } = this.data();
    if (!repeatsEnabled || !generateFutureRepeats || !repeatNotePath2 || !(file instanceof import_obsidian10.TFile) || file.extension !== "md") return;
    const active3 = () => {
      const data = this.data();
      return !this.stopped && data.repeatsEnabled && data.generateFutureRepeats && data.repeatNotePath === repeatNotePath2 && data.noteSource === noteSource && data.journalName === journalName && data.noteHeading === noteHeading;
    };
    this.recent.set(file, { at: Date.now(), active: active3 });
    this.schedule(file);
  }
  schedule(note) {
    if (!(note instanceof import_obsidian10.TFile)) return;
    const entry = this.recent.get(note);
    if (!entry || Date.now() - entry.at > 6e4) return;
    window.clearTimeout(this.timers.get(note));
    this.timers.set(note, window.setTimeout(() => {
      this.timers.delete(note);
      void this.fill(note, entry.active).catch(this.report);
    }, 1e3));
  }
  async fill(file, active3) {
    const path = file.path;
    const current = () => active3() && file.path === path && this.app.vault.getFileByPath(path) === file;
    if (!current() || path === this.data().repeatNotePath) return;
    const { noteSource, journalName } = this.data();
    const day = await dateOfNote(file, { app: this.app, noteSource, journalName });
    if (!day || !current()) return;
    this.recent.delete(file);
    if (day > dateKey(/* @__PURE__ */ new Date())) {
      await this.tasks.generateDay(day, true, () => current() && day > dateKey(/* @__PURE__ */ new Date()), file);
    }
  }
  stop() {
    this.stopped = true;
    for (const timer of this.timers.values()) window.clearTimeout(timer);
    this.timers.clear();
  }
};

// src/integrations/weekly-notes.ts
async function weeklyNote(start, context, create = false) {
  var _a;
  if (context.noteSource === "journals") return weeklyJournalFile(context.app, context.weeklyJournalName, start, create);
  if (!appHasWeeklyNotesPluginLoaded()) throw new Error("Enable weekly notes in Periodic Notes before using weekly tasks.");
  const date = moment(parseKey(start));
  if (date.clone().startOf("week").format("YYYY-MM-DD") !== start) throw new Error("Match TaskTime's week start to your Periodic Notes calendar week start.");
  let existing = null;
  try {
    existing = getWeeklyNote(date, getAllWeeklyNotes());
  } catch (error) {
    if (!(error instanceof WeeklyNotesFolderMissingError)) throw error;
  }
  return existing != null ? existing : create ? (_a = await createWeeklyNote(date)) != null ? _a : null : null;
}
function weeklyFiles() {
  if (!appHasWeeklyNotesPluginLoaded()) throw new Error("Enable Periodic Notes to update weekly tasks.");
  return Object.values(getAllWeeklyNotes());
}

// src/notes/weekly-store.ts
function readWeeklyEntries(text, heading2) {
  const section = sectionLines(splitEol(text).lines, heading2);
  if (!section) return [];
  return readAllEntries(text, heading2).filter((entry) => entry.line > section.start && entry.line < section.end);
}
function locateWeeklyEntry(text, heading2, original2) {
  const matches = readWeeklyEntries(text, heading2).filter((entry) => entry.raw.join("\n") === original2.raw.join("\n"));
  if (matches.length !== 1) throw new Error("The weekly task changed or is ambiguous. Refresh before moving it.");
  return matches[0];
}

// src/notes/category-update.ts
function updateCategoryText(text, source, data, replacements) {
  var _a, _b;
  const lines = text.split("\n");
  const indices = [];
  if (source === "rules") {
    for (const rule of parseRepeatRules(text)) {
      if (rule.pending) throw new Error("Finish repeat recovery before updating category tags.");
      let i = rule.fieldStart;
      while ((_a = lines[i]) == null ? void 0 : _a.trim()) i++;
      while (i < lines.length && !lines[i].trim()) i++;
      if (((_b = lines[i]) == null ? void 0 : _b.trimEnd()) !== rule.template.raw[0].trimEnd()) throw new Error("Cannot locate repeat template.");
      indices.push(i);
    }
  } else {
    const entries = source === "daily" ? readAllEntries(text, data.noteHeading) : readWeeklyEntries(text, data.weeklyTaskHeading);
    for (const entry of entries) indices.push(entry.line);
  }
  for (const i of indices) lines[i] = replaceCategoryTags(lines[i], replacements);
  return lines.join("\n");
}

// src/application/category-update.ts
async function planCategoryUpdates(app, data, rules) {
  var _a;
  const replacements = /* @__PURE__ */ new Map();
  for (const rule of rules) for (const previous of (_a = rule.pendingTags) != null ? _a : []) replacements.set(previous.toLowerCase(), rule.tag);
  const writes = [];
  if (!replacements.size) return writes;
  const sources2 = /* @__PURE__ */ new Map();
  function add(files, source) {
    for (const file of files) {
      if (file.extension !== "md") continue;
      if (sources2.has(file) && sources2.get(file) !== source) throw new Error("Conflicting note sources for " + file.path);
      sources2.set(file, source);
    }
  }
  if (data.noteSource === "journals") {
    const files = await journalFiles(app, data.journalName, data.weeklyTasksEnabled ? data.weeklyJournalName : void 0);
    add(files.daily, "daily");
    if (data.weeklyTasksEnabled) add(files.weekly, "weekly");
  } else {
    add(dailyFiles(), "daily");
    if (data.weeklyTasksEnabled) add(weeklyFiles(), "weekly");
  }
  if (data.repeatsEnabled && data.repeatNotePath) {
    const file = app.vault.getFileByPath(data.repeatNotePath);
    if (!file) throw new Error("Repeat rules note missing. Check the selected path.");
    add([file], "rules");
  }
  for (const [file, source] of sources2) {
    const path = file.path;
    const before = await app.vault.read(file);
    const after = updateCategoryText(before, source, data, replacements);
    if (before !== after) writes.push({ file, path, before, after });
  }
  return writes;
}
async function applyCategoryUpdates(vault, writes, current) {
  function check(write, text) {
    if (!current() || write.file.path !== write.path || vault.getFileByPath(write.path) !== write.file || text !== write.before) {
      throw new Error("Note or settings changed. Review " + write.path + " and save again.");
    }
  }
  for (const write of writes) check(write, await vault.read(write.file));
  for (const write of writes) {
    await vault.process(write.file, (latest) => {
      check(write, latest);
      return write.after;
    });
  }
}

// src/application/note-move.ts
async function moveBetweenNotes(vault, destination2, source, guard) {
  const paths = new Map([destination2, source].map(({ file }) => [file, file.path]));
  const review = () => new Error("Move interrupted. Check " + source.file.path + " and " + destination2.file.path + " before retrying.");
  const checkFile = ({ file }) => {
    if (file.path !== paths.get(file) || vault.getFileByPath && vault.getFileByPath(file.path) !== file) throw review();
  };
  const read = async (write) => {
    const text = await vault.read(write.file).catch(() => {
      throw review();
    });
    checkFile(write);
    return text;
  };
  const apply = async (write) => {
    let attempted = false;
    try {
      await vault.process(write.file, (latest) => {
        guard();
        checkFile(write);
        if (latest !== write.before) throw review();
        attempted = true;
        return write.after;
      });
    } catch (error) {
      const actual = await read(write);
      if (attempted && actual === write.after) return;
      if (actual !== write.before) throw review();
      if (write === source) {
        try {
          await vault.process(destination2.file, (latest) => {
            checkFile(destination2);
            if (latest !== destination2.after) throw review();
            return destination2.before;
          });
        } catch (e) {
          throw review();
        }
      }
      throw error;
    }
  };
  await apply(destination2);
  if (await read(destination2) !== destination2.after) throw review();
  await apply(source);
  if (await read(destination2) !== destination2.after) throw review();
}

// src/application/schedule-undo.ts
var ScheduleUndo = class {
  constructor(writes, dates2, signature) {
    this.dates = dates2;
    this.signature = signature;
    this.writes = writes.map((write) => ({ ...write, path: write.file.path })).reverse();
  }
  async restore(vault, current) {
    const check = (write, text) => {
      if (!current() || write.file.path !== write.path || text !== write.after || vault.getFileByPath && vault.getFileByPath(write.path) !== write.file) {
        throw new Error("Undo stopped because a note or its settings changed. Check the schedule.");
      }
    };
    const seen = /* @__PURE__ */ new Set();
    for (const write of this.writes) {
      if (!seen.has(write.path)) check(write, await vault.read(write.file));
      seen.add(write.path);
    }
    const applied = [];
    try {
      for (const write of this.writes) {
        await vault.process(write.file, (latest) => {
          check(write, latest);
          return write.before;
        });
        applied.push(write);
      }
    } catch (error) {
      const failed = this.writes[applied.length];
      if (applied.length && await vault.read(failed.file) !== failed.after) {
        throw new Error("Undo interrupted. Review the affected notes before retrying.");
      }
      for (const write of applied.reverse()) {
        await vault.process(write.file, (latest) => {
          if (write.file.path !== write.path || latest !== write.before) throw new Error("Undo interrupted. Review both notes.");
          return write.after;
        });
      }
      throw error;
    }
  }
};

// src/application/task-service.ts
var import_obsidian12 = require("obsidian");

// src/integrations/indentation.ts
function editorIndent(vault) {
  var _a, _b;
  const config = vault;
  const size = (_a = config == null ? void 0 : config.getConfig) == null ? void 0 : _a.call(config, "tabSize");
  const width = typeof size === "number" && Number.isInteger(size) && size >= 2 && size <= 16 ? size : 4;
  return { width, unit: ((_b = config == null ? void 0 : config.getConfig) == null ? void 0 : _b.call(config, "useTab")) === true ? "	" : " ".repeat(width) };
}

// src/ui/confirm-note.ts
var import_obsidian11 = require("obsidian");
function confirmDailyNoteCreation(app, date, journal, kind = "daily") {
  return new Promise((resolve) => {
    class CreateDailyNoteModal extends import_obsidian11.Modal {
      constructor() {
        super(...arguments);
        this.approved = false;
      }
      onOpen() {
        this.contentEl.addClass("tasktime-dialog");
        this.contentEl.createEl("h3", { text: `Create ${kind} note?` });
        this.contentEl.createEl("p", { text: journal ? `There is no ${kind} note for ${date} in \u201C${journal}\u201D. Create it before saving this task?` : `There is no ${kind} note for ${date}. Create it before saving this task?` });
        new import_obsidian11.Setting(this.contentEl).addButton((button) => button.setButtonText("Cancel").onClick(() => this.close())).addButton((button) => button.setButtonText("Create note and continue").setCta().onClick(() => {
          this.approved = true;
          this.close();
        }));
      }
      onClose() {
        this.contentEl.empty();
        resolve(this.approved);
      }
    }
    new CreateDailyNoteModal(app).open();
  });
}

// src/application/task-service.ts
function sameEntries(a, b) {
  return a === b || !!a && !!b && a.length === b.length && a.every((item, i) => item.id === b[i].id);
}
var TaskService = class {
  constructor(host) {
    this.host = host;
    this.sources = /* @__PURE__ */ new Map();
    this.weeklyPlans = /* @__PURE__ */ new Map();
    this.weeklyErrors = /* @__PURE__ */ new Map();
    this.preview = new RepeatPreview();
    this.plans = /* @__PURE__ */ new Map();
    this.queue = Promise.resolve();
    this.revision = 0;
  }
  get canUndoSchedule() {
    var _a;
    return ((_a = this.lastSchedule) == null ? void 0 : _a.signature) === this.signature();
  }
  undoSchedule() {
    const action = this.lastSchedule;
    return this.enqueue(async () => {
      if (!action || action !== this.lastSchedule) return false;
      this.lastSchedule = void 0;
      let restored = false;
      try {
        await action.restore(this.app.vault, () => this.signature() === action.signature);
        restored = true;
      } catch (error) {
        this.report(error);
      }
      if (this.data.repeatsEnabled) await this.refreshPreview();
      for (const date of action.dates) {
        try {
          await this.readDay(date);
        } catch (error) {
          this.report(error);
        }
      }
      this.host.onChange();
      return restored;
    });
  }
  copyActivity(from, id, to, start) {
    const task = this.getPlan(from).find((a) => a.id === id);
    if (!task || !weekDays(from, this.data.weekStartsOn).includes(to)) {
      this.report("This entry or week changed. Refresh before copying.");
      return Promise.resolve(false);
    }
    const preset = duplicatePreset(task, start);
    return this.addActivity(to, { name: preset.name, start, duration: task.duration, plainBullet: task.plainBullet }, preset.nested);
  }
  get app() {
    return this.host.getApp();
  }
  get data() {
    return this.host.getData();
  }
  refreshPreview(strict = false) {
    return this.preview.refresh(this.app.vault, this.data, (message) => this.report(message), strict);
  }
  displayDay(date, includeHidden = false) {
    const entries = this.plans.get(date);
    if (!entries) return [];
    const hide = !includeHidden && !this.data.showFutureRepeats && date > dateKey(/* @__PURE__ */ new Date());
    return this.preview.display(date, entries, this.data).filter((entry) => this.acceptsEntry(entry) && !(hide && entry.repeat));
  }
  // Hidden timed entries still reserve time, just as they do in the write guard.
  timerSchedule(date) {
    const entries = this.plans.get(date);
    return entries && this.preview.display(date, entries, this.data);
  }
  getPlan(date) {
    return this.displayDay(date).filter((entry) => !entry.allDay);
  }
  getAllDay(date) {
    return this.displayDay(date).filter((entry) => entry.allDay);
  }
  getWeeklyTasks(start) {
    var _a;
    return this.data.weeklyTasksEnabled ? (_a = this.weeklyPlans.get(start)) != null ? _a : [] : [];
  }
  getWeeklyError(start) {
    return this.weeklyErrors.get(start);
  }
  resetNoteCache() {
    this.sources.clear();
    this.lastSchedule = void 0;
    this.preview = new RepeatPreview();
    this.weeklyPlans.clear();
    this.weeklyErrors.clear();
    this.revision++;
    for (const day of this.plans.keys()) this.plans.set(day, []);
    this.host.onChange();
  }
  acceptsEntry(entry) {
    return entry.allDay || this.data.timedTaskFormat === "mixed" || !!entry.plainBullet === (this.data.timedTaskFormat === "bullet");
  }
  notePath(date) {
    var _a;
    return (_a = this.sources.get(date)) != null ? _a : "";
  }
  get sourceSignature() {
    return this.signature();
  }
  signature() {
    return `${this.revision}
${this.data.repeatsEnabled}
${this.data.repeatNotePath}
${this.data.timedTaskFormat}
${this.data.noteSource}
${this.data.journalName}
${this.data.noteHeading}
${this.data.weeklyTasksEnabled}
${this.data.weeklyJournalName}
${this.data.weeklyTaskHeading}
${this.data.weekStartsOn}`;
  }
  enqueue(work) {
    const next = this.queue.then(work);
    this.queue = next.catch(() => {
    });
    return next;
  }
  planCategoryUpdates(rules) {
    const signature = this.signature();
    return this.enqueue(async () => ({ signature, writes: await planCategoryUpdates(this.app, this.data, rules) }));
  }
  applyCategoryUpdates(plan, rules) {
    return this.enqueue(async () => {
      this.lastSchedule = void 0;
      await applyCategoryUpdates(this.app.vault, plan.writes, () => this.signature() === plan.signature && this.data.activityColors === rules);
    });
  }
  // Isolate overnight ranges from editable plans and the planner's repeat cache.
  notificationEntries(days) {
    const signature = this.signature();
    return this.enqueue(async () => {
      const preview = new RepeatPreview();
      await preview.refresh(this.app.vault, this.data, () => {
      });
      const results = [];
      for (const day of days) {
        const file = await findDailyNote(day, this.context());
        const text = file ? await this.app.vault.cachedRead(file) : "";
        const entries = readAllEntries(text, this.data.noteHeading, "notifications");
        const plan = preview.display(day, entries, this.data);
        for (const task of plan) {
          if (!task.allDay && this.acceptsEntry(task)) results.push({ day, task, file });
        }
      }
      return signature === this.signature() ? results : [];
    });
  }
  async readDay(date) {
    var _a, _b;
    if (isWeeklyKey(date)) {
      const start = endpointDate(date);
      if (!this.data.weeklyTasksEnabled) {
        this.weeklyPlans.delete(start);
        return;
      }
      const signature2 = this.signature();
      try {
        const file2 = await weeklyNote(start, { app: this.app, ...this.data });
        const entries2 = file2 ? readWeeklyEntries(await this.app.vault.read(file2), this.data.weeklyTaskHeading) : [];
        if (signature2 !== this.signature()) return;
        this.sources.set(date, (_a = file2 == null ? void 0 : file2.path) != null ? _a : "");
        this.weeklyPlans.set(start, entries2.filter((entry) => this.acceptsEntry(entry)));
        this.weeklyErrors.delete(start);
      } catch (error) {
        this.weeklyPlans.set(start, []);
        this.weeklyErrors.set(start, error instanceof Error ? error.message : String(error));
      }
      return;
    }
    const signature = this.signature();
    const file = await findDailyNote(date, this.context());
    const text = file ? await this.app.vault.read(file) : "";
    if (signature !== this.signature()) return;
    this.sources.set(date, (_b = file == null ? void 0 : file.path) != null ? _b : "");
    const entries = readAllEntries(text, this.data.noteHeading).sort((a, b) => a.start - b.start);
    if (sameEntries(this.plans.get(date), entries)) return;
    this.preview.invalidate(date);
    this.plans.set(date, entries);
  }
  syncDay(date) {
    return this.syncBatch([date]);
  }
  // Resolve paths inside the queue so edits during a first read cannot be missed.
  syncModified(paths) {
    return this.syncBatch([], paths);
  }
  syncDays(dates2) {
    const days = [...new Set(dates2)];
    if (this.data.weeklyTasksEnabled) for (const start of new Set(days.filter((day) => !isWeeklyKey(day)).map((day) => weekStart(day, this.data.weekStartsOn)))) days.push(weeklyKey(start));
    return this.syncBatch([...new Set(days)]);
  }
  syncInsightDays(dates2, isCurrent) {
    return this.syncBatch([...dates2], void 0, isCurrent);
  }
  async syncTimerDay(day) {
    const signature = this.signature();
    await this.syncBatch([day], void 0, void 0, true);
    if (signature !== this.signature()) throw new Error("Note settings changed. Review the timer.");
  }
  syncBatch(days, paths, insightActive, strict = false) {
    return this.enqueue(async () => {
      if (insightActive && !insightActive()) return;
      if (paths) {
        const affected = /* @__PURE__ */ new Set();
        for (const [day, path] of this.sources) if (paths.has(path)) affected.add(day);
        if (this.sources.size && this.data.noteSource === "journals") {
          for (const path of paths) {
            const file = this.app.vault.getFileByPath(path);
            if (!file) continue;
            try {
              const period = await journalPeriod(this.app, file);
              if (!period) continue;
              if (period.journal === this.data.journalName && this.plans.has(period.date)) affected.add(period.date);
              if (this.data.weeklyTasksEnabled && period.journal === this.data.weeklyJournalName && this.weeklyPlans.has(period.date)) affected.add(weeklyKey(period.date));
            } catch (e) {
              for (const day of this.sources.keys()) affected.add(day);
              break;
            }
          }
        }
        days.push(...affected);
        if (!days.length && !paths.has(this.data.repeatNotePath)) return;
      }
      const rulesChanged = await this.refreshPreview(strict);
      const changed = /* @__PURE__ */ new Set();
      let failed = false;
      for (const day of days) {
        if (insightActive && !insightActive()) break;
        const weekly = isWeeklyKey(day), key3 = endpointDate(day);
        const plans = weekly ? this.weeklyPlans : this.plans;
        const before = plans.get(key3), errorBefore = this.weeklyErrors.get(key3);
        try {
          await this.readDay(day);
          const after = plans.get(key3);
          const emptyFirstRead = !before && !(after == null ? void 0 : after.length) && (weekly || !this.data.repeatsEnabled);
          if (!emptyFirstRead && !sameEntries(before, after) || weekly && errorBefore !== this.weeklyErrors.get(key3)) changed.add(day);
        } catch (error) {
          if (strict) throw error;
          if (insightActive) {
            failed = true;
            break;
          }
          this.report(error);
        }
      }
      if (rulesChanged) this.host.onChange();
      else if (changed.size) this.host.onChange(changed);
      if (failed) throw new Error("Could not read all comparison notes.");
    });
  }
  async syncAll() {
    await this.syncDays([...this.plans.keys(), ...[...this.weeklyPlans.keys()].map(weeklyKey)]);
  }
  async destination(date, signature, automatic) {
    var _a;
    if (isWeeklyKey(date)) {
      const start = endpointDate(date), context2 = { app: this.app, ...this.data };
      let file2 = await weeklyNote(start, context2);
      if (!file2) {
        if (!await confirmDailyNoteCreation(this.app, start, context2.noteSource === "journals" ? context2.weeklyJournalName : void 0, "weekly")) return null;
        if (signature !== this.signature()) throw new Error("Note settings changed. Please retry.");
        file2 = await weeklyNote(start, context2, true);
      }
      if (signature !== this.signature()) throw new Error("Note settings changed. Please retry.");
      if (!file2) throw new Error("Could not create the weekly note. Task unchanged.");
      return file2;
    }
    const context = this.context();
    let file = await findDailyNote(date, context);
    if ((automatic == null ? void 0 : automatic.expectedFile) && file !== automatic.expectedFile) return null;
    if (!file) {
      if (automatic && (automatic.existingOnly || !automatic.current())) return null;
      if (!await confirmDailyNoteCreation(this.app, date, context.noteSource === "journals" ? context.journalName : void 0)) return null;
      if (signature !== this.signature()) throw new Error("Daily-note settings changed. Please retry.");
      if (automatic && !automatic.current()) return null;
      file = (_a = await findDailyNote(date, context)) != null ? _a : await createNoteFor(date, context, true);
      if (!file) throw new Error("Could not create the Daily Note. The task was not changed.");
    }
    if (signature !== this.signature()) throw new Error("Daily-note settings changed. Please retry.");
    return file;
  }
  async generateDay(day, existingOnly, active3, expectedFile, review) {
    const signature = this.signature();
    const current = () => active3() && signature === this.signature();
    if (!current()) return;
    if (existingOnly) {
      const file = await findDailyNote(day, this.context());
      if (!file || expectedFile && file !== expectedFile) {
        if (review) throw new Error("Open the configured Daily Note for this date.");
        return;
      }
    }
    const planned = await this.enqueue(async () => {
      if (!current()) return;
      const snapshot = await this.seriesSnapshot();
      if (snapshot.rules.some((rule) => rule.pending)) {
        if (review) throw new Error("Review recovery before adding repeats.");
        return;
      }
      if (!current()) return;
      await this.readDay(day);
      if (!current()) return;
      this.preview.replace(snapshot.path, snapshot.rules);
      this.host.onChange();
      return this.displayDay(day, true).filter((item) => item.repeat);
    });
    if (!planned || !current()) return;
    const due = planned.filter((item) => {
      var _a;
      return !((_a = item.repeat) == null ? void 0 : _a.conflict);
    });
    if (review && !await review(due, planned.filter((item) => {
      var _a;
      return (_a = item.repeat) == null ? void 0 : _a.conflict;
    }))) return;
    let saved = 0;
    for (const item of due) {
      if (!current()) break;
      if (!await this.mutate(
        day,
        day,
        void 0,
        item,
        void 0,
        true,
        void 0,
        { automatic: { existingOnly, current, expectedFile } }
      )) break;
      saved++;
    }
    return { saved, total: due.length };
  }
  /** Internal storage primitive for a single explicitly supplied occurrence. No expansion. */
  saveRepeatCopy(link, day, input, nested) {
    return this.mutate(null, day, void 0, { ...input, id: "" }, void 0, true, nested, { occurrence: link });
  }
  recoverRepeat(confirm) {
    const signature = this.signature();
    return this.enqueue(async () => {
      const guard = () => {
        if (signature !== this.signature()) throw new Error("Note settings changed. Run recovery again.");
      };
      guard();
      const vault = this.app.vault;
      const file = ruleFile(vault, this.data);
      const inspect = () => planRecovery(vault, this.data, (day) => findDailyNote(day, this.context()));
      const plan = await inspect();
      guard();
      if (!plan) return "No pending repeat operation.";
      if (!await confirm(plan.summary)) return "Recovery canceled.";
      guard();
      const fresh = await inspect();
      if (!fresh || fresh.before !== plan.before || fresh.after !== plan.after || fresh.notePath !== plan.notePath || fresh.noteText !== plan.noteText) {
        throw new Error("A note changed. Review recovery again.");
      }
      await vault.process(file, (latest) => {
        guard();
        if (latest !== plan.before) throw new Error("Rules changed during recovery.");
        return plan.after;
      });
      await this.refreshPreview();
      this.host.onChange();
      return "Repeat record recovered. Run Check to verify remaining entries.";
    });
  }
  async seriesSnapshot() {
    const file = ruleFile(this.app.vault, this.data);
    const text = await this.app.vault.read(file);
    return { text, path: file.path, rules: parseRepeatRules(text) };
  }
  writeSeries(write) {
    return this.enqueue(async () => {
      try {
        await write(ruleFile(this.app.vault, this.data));
        await this.refreshPreview();
        this.host.onChange();
        return true;
      } catch (error) {
        this.report(error);
        return false;
      }
    });
  }
  updateSeries(snapshot, transform) {
    const signature = this.signature();
    return this.writeSeries(async (file) => {
      const after = await transform();
      parseRepeatRules(after);
      await this.app.vault.process(file, (latest) => {
        if (signature !== this.signature() || file.path !== snapshot.path || latest !== snapshot.text) {
          throw new Error("Repeat rules changed. Reopen Manage repeats to review the latest version.");
        }
        return after;
      });
    });
  }
  appendRepeatRule({ path }, link, pattern, item, nested) {
    return this.writeSeries(async (file) => {
      const parent = item.allDay ? "- [ ] " + item.name : serializeNoteBlock(item, "24h", item.plainBullet ? "bullet" : "checkbox");
      const { block, rule } = seriesBlock(pattern, link, [parent, ...nestedLines(nested, [], editorIndent(this.app.vault).unit)]);
      const vault = this.app.vault;
      await vault.process(file, (text) => {
        if (file.path !== path || ruleFile(vault, this.data).path !== path) {
          throw new Error("The selected rules note changed. Reopen Create repeat rule.");
        }
        return insertRepeatRule(text, block, rule, this.data);
      });
    });
  }
  reviseSeries(edit, start, pattern, task, nested) {
    return this.updateSeries(edit.snapshot, async () => splitSeries(edit, start, pattern, task, this.data, nested, editorIndent(this.app.vault).unit));
  }
  manageDate(edit, action) {
    const { snapshot, rule, date } = edit;
    return this.updateSeries(snapshot, async () => {
      const active3 = activeSegment(snapshot.rules, rule, date);
      if (!active3 || action === "stop" && rule.stop || action !== "undo" && active3 !== rule) throw new Error("This date is outside the active schedule.");
      const chain = history(snapshot.rules, active3);
      if (chain.some((r) => r.pending)) throw new Error("Review recovery first.");
      return changeSchedule(snapshot.text, { id: rule.id, date }, action);
    });
  }
  startSeries(date, item, pattern, nested) {
    var _a;
    const original2 = (_a = this.plans.get(date)) == null ? void 0 : _a.find((entry) => entry.id === item.id);
    if (item.repeat || item.id && !original2) {
      this.report("This entry changed or already belongs to a series. Refresh before editing.");
      return Promise.resolve(false);
    }
    const link = { id: crypto.randomUUID(), date };
    return this.mutate(original2 ? date : null, date, original2, item, void 0, true, nested, { occurrence: link, pattern });
  }
  updateSchedule(item, action) {
    const signature = this.signature();
    return this.enqueue(async () => {
      try {
        const info = item.repeat, link = info == null ? void 0 : info.occurrence;
        if (!info || !link) throw new Error("Choose a planned occurrence.");
        const vault = this.app.vault, file = ruleFile(vault, this.data);
        const before = await vault.read(file);
        if (ruleVersion(occurrenceRule(before, link), this.data.repeatNotePath) !== info.version) throw new Error("The series changed. Refresh and retry.");
        const after = changeSchedule(before, link, action);
        await vault.process(file, (latest) => {
          if (signature !== this.signature() || latest !== before) throw new Error("Repeat settings or rules changed. Please retry.");
          return after;
        });
        await this.refreshPreview();
        this.host.onChange();
        return true;
      } catch (error) {
        this.report(error);
        return false;
      }
    });
  }
  async mutate(from, to, original2, change, child, allowAnyDate = false, nested, options = {}) {
    const { pattern, automatic, timer } = options;
    let occurrence = options.occurrence;
    const signature = this.signature();
    return this.enqueue(async () => {
      var _a, _b, _c, _d, _e;
      let uncertainWrite = false;
      const writes = [];
      try {
        const guard = () => {
          if (automatic && !automatic.current() || signature !== this.signature()) throw new Error("Daily-note settings changed. Please retry.");
        };
        guard();
        const preview = change == null ? void 0 : change.repeat;
        let expectedRules;
        if (preview && change) {
          const ref = preview.occurrence;
          if (!ref || ref.date !== from || change.id !== "repeat:" + occurrenceKey(ref) || original2 || !this.displayDay(ref.date, !!automatic).some((a) => {
            var _a2;
            return a.id === change.id && ((_a2 = a.repeat) == null ? void 0 : _a2.version) === preview.version;
          })) {
            throw new Error("This occurrence changed. Refresh the calendar.");
          }
          if (!allowAnyDate && !weekDays(ref.date, this.data.weekStartsOn).includes(to)) throw new Error("Choose a date in this week.");
          occurrence = ref;
          from = null;
          nested != null ? nested : nested = preview.nested;
          if (child) nested = nestedDraft(toggleChild(["", ...nestedLines(nested != null ? nested : "")], child.line, child.done));
        }
        if (pattern && occurrence) {
          expectedRules = await this.app.vault.read(ruleFile(this.app.vault, this.data));
          guard();
          if (parseRepeatRules(expectedRules).some((rule2) => {
            var _a2;
            return (_a2 = rule2.pending) == null ? void 0 : _a2.creating;
          })) {
            throw new Error("Review recovery in TaskTime settings before creating another series.");
          }
          const { rule } = seriesBlock(pattern, occurrence, ["- [ ] Preview"]);
          if (!original2) to = firstOccurrence(rule);
          if (change == null ? void 0 : change.name.includes("\u{1F501}")) throw new Error("Remove the Tasks recurrence marker first.");
        }
        if (occurrence && isWeeklyKey(to)) throw new Error("Choose a Daily Note for this copy.");
        if (occurrence && !pattern) {
          const rules = ruleFile(this.app.vault, this.data);
          expectedRules = await this.app.vault.read(rules);
          guard();
          const rule = occurrenceRule(expectedRules, occurrence);
          if (preview && ruleVersion(rule, this.data.repeatNotePath) !== preview.version) throw new Error("The series changed. Refresh and retry.");
          const { date } = occurrence;
          if (rule.pending || rule.generated.has(date) || ((_a = rule.inherited) == null ? void 0 : _a.has(date)) || rule.skipped.has(date) || rule.stop && date >= rule.stop) throw new Error("Occurrence unavailable. Refresh the calendar.");
        }
        if (original2 && !this.acceptsEntry(original2)) throw new Error("Timed task format changed. Refresh before editing.");
        const { clockFormat, timedTaskFormat } = this.data;
        const asEvent = (_b = change == null ? void 0 : change.plainBullet) != null ? _b : original2 == null ? void 0 : original2.plainBullet;
        const format = timedTaskFormat === "mixed" ? asEvent ? "bullet" : "checkbox" : timedTaskFormat;
        if ((change == null ? void 0 : change.done) && !change.allDay && format === "bullet") {
          throw new Error("Uncheck the task before scheduling it as a plain bullet.");
        }
        if (from && !original2) throw new Error("The task changed. Refresh before editing it.");
        if (change && (!change.name.trim() || !validActivityInput(endpointDate(to), change.allDay ? 0 : change.start, change.allDay ? 10 : change.duration))) throw new Error("Choose a name and valid time within one day (at least 10 minutes).");
        if (from && !allowAnyDate && !weekDays(from, this.data.weekStartsOn).includes(to)) throw new Error("Choose a day within the selected week.");
        const sourceFile = from ? isWeeklyKey(from) ? await weeklyNote(endpointDate(from), { app: this.app, ...this.data }) : await findDailyNote(from, this.context()) : null;
        if (from && !sourceFile) throw new Error("The source note is missing. The task was not changed.");
        const scheduling = change && !change.allDay && !isWeeklyKey(to) && (!original2 || from !== to || original2.allDay || change.start !== original2.start || change.duration !== original2.duration);
        const checkPreview = async (entries) => {
          if (!scheduling && !timer || !change || !this.data.repeatsEnabled || !this.data.repeatNotePath) return entries;
          const rules = parseRepeatRules(await this.app.vault.read(ruleFile(this.app.vault, this.data)));
          guard();
          const plan = mergeDay(to, entries, rules);
          const projected = plan.filter((item) => item.repeat && !item.allDay);
          if (findOverlap(projected, change.start, change.duration, occurrence && "repeat:" + occurrenceKey(occurrence))) {
            throw new Error("A repeating entry occupies that time. Choose another time.");
          }
          return plan;
        };
        if (scheduling && from !== to && this.data.repeatsEnabled && this.data.repeatNotePath) {
          const existing = await findDailyNote(to, this.context());
          if (!existing) await checkPreview([]);
          guard();
        }
        const targetFile = change ? from === to ? sourceFile : await this.destination(to, signature, automatic) : sourceFile;
        if (!targetFile) {
          this.host.onChange();
          return false;
        }
        guard();
        if (from !== to && (sourceFile == null ? void 0 : sourceFile.path) === targetFile.path) throw new Error("Weekly and daily notes must be separate files.");
        const weekly = isWeeklyKey(to);
        const heading2 = weekly ? this.data.weeklyTaskHeading : this.data.noteHeading;
        const headingFormat = weekly ? { level: this.data.weeklyHeadingLevel, separator: this.data.weeklyHeadingSeparator } : { level: this.data.dailyHeadingLevel, separator: this.data.dailyHeadingSeparator };
        const sourceHeading = from && isWeeklyKey(from) ? this.data.weeklyTaskHeading : this.data.noteHeading;
        const sourceText = sourceFile ? await this.app.vault.read(sourceFile) : "";
        const entry = original2 ? (from && isWeeklyKey(from) ? locateWeeklyEntry : locateEntry)(sourceText, sourceHeading, original2) : void 0;
        const targetText = (sourceFile == null ? void 0 : sourceFile.path) === targetFile.path ? sourceText : await this.app.vault.read(targetFile);
        guard();
        if ((scheduling || timer) && change) {
          const entries = readAllEntries(targetText, heading2);
          const plan = await checkPreview(entries);
          if (timer) {
            const r = timer.recording;
            if (timer.auto && scheduledStop(r, plan) !== r.stopped) {
              throw new Error("The next activity changed. Review the recording.");
            }
            timerTarget(r, this.data, plan, change.start, change.duration);
          }
          const conflict = findOverlap(entries.filter((item) => !item.allDay), change.start, change.duration, from === to ? entry == null ? void 0 : entry.id : void 0);
          if (conflict && !this.acceptsEntry(conflict)) {
            throw new Error("That time is occupied by an entry hidden by your timed task format. Check the daily note.");
          }
          if (conflict) throw new Error("That time is occupied. Choose another time.");
        }
        const raw = !change ? null : entry && child ? toggleChild(entry.raw, child.line, child.done) : entry ? editedLines(entry, change, clockFormat, format) : change.allDay ? [`- [${change.done ? "x" : " "}] ${change.name.replace(/\s+/g, " ").trim()}`] : [serializeNoteBlock(change, clockFormat, format)];
        if (raw && nested !== void 0) raw.splice(1, raw.length - 1, ...nestedLines(nested, raw, editorIndent(this.app.vault).unit));
        let updated;
        if (from === to && entry) {
          const section = sectionLines(splitEol(sourceText).lines, heading2);
          const relocate = entry.allDay && change && !change.allDay && (!section || entry.line <= section.start || entry.line >= section.end);
          updated = relocate ? appendEntry(replaceEntry(sourceText, entry, null), heading2, raw, headingFormat) : replaceEntry(sourceText, entry, raw);
        } else updated = appendEntry(targetText, heading2, raw, headingFormat);
        if (occurrence && raw && !readAllEntries(updated, heading2).some((item) => item.raw.join("\n") === raw.join("\n"))) {
          throw new Error("The copy would not be readable in the selected note.");
        }
        const repeat = occurrence && raw && expectedRules !== void 0 ? await prepareCopy(
          this.data,
          ruleFile(this.app.vault, this.data),
          expectedRules,
          occurrence,
          to,
          targetFile,
          targetText,
          updated,
          pattern ? { pattern, raw } : void 0
        ) : void 0;
        const write = async (file, before, after) => {
          guard();
          if (before === after) return;
          let attempted = false;
          try {
            await this.app.vault.process(file, (latest) => {
              guard();
              if (latest !== before) throw new Error("The note changed while saving. Please retry.");
              attempted = true;
              return after;
            });
          } catch (error) {
            if (repeat && attempted) {
              uncertainWrite = true;
              const current = await this.app.vault.read(file);
              if (occurrence && file === repeat.file && after === repeat.after && current === after) {
                uncertainWrite = false;
                return;
              }
              uncertainWrite = current !== before;
            }
            throw error;
          }
          writes.push({ file, before, after });
        };
        const moving = from !== to && !!entry && !!sourceFile;
        if (moving) {
          const destination2 = { file: targetFile, before: targetText, after: updated };
          const source = { file: sourceFile, before: sourceText, after: replaceEntry(sourceText, entry, null) };
          await moveBetweenNotes(this.app.vault, destination2, source, guard);
          writes.push(destination2, source);
        } else {
          if (repeat) await write(repeat.file, repeat.before, repeat.pending);
          await write(targetFile, targetText, updated);
        }
        if (repeat) {
          if (occurrence && await this.app.vault.read(targetFile) !== updated) {
            uncertainWrite = true;
            throw new Error("Daily Note changed while creating a copy.");
          }
          for (const saved of writes) {
            if (await this.app.vault.read(saved.file) !== saved.after) throw new Error("A note changed while saving.");
          }
          await write(repeat.file, repeat.pending, repeat.after);
        }
        const scheduled = change && !pattern && !automatic && (scheduling || !original2 || from !== to || !!original2.allDay !== !!change.allDay);
        const undo = scheduled && writes.length ? new ScheduleUndo(
          writes,
          Array.from(/* @__PURE__ */ new Set([(_d = from != null ? from : (_c = preview == null ? void 0 : preview.occurrence) == null ? void 0 : _c.date) != null ? _d : to, to])),
          signature
        ) : void 0;
        if (repeat || moving || timer) {
          writes.length = 0;
        }
        guard();
        if (repeat) await this.refreshPreview();
        for (const day of /* @__PURE__ */ new Set([from, to])) {
          if (!day) continue;
          try {
            await this.readDay(day);
          } catch (error) {
            if (!moving && !timer) throw error;
            this.report(error);
          }
        }
        if (!automatic) this.lastSchedule = undo;
        this.host.onChange();
        if (!automatic && this.host.onCommit) {
          const completion = (_e = child == null ? void 0 : child.done) != null ? _e : change && !!(original2 == null ? void 0 : original2.done) !== !!change.done ? !!change.done : void 0;
          const kind = child ? "Subtask" : "Task";
          const message = completion !== void 0 ? kind + (completion ? " completed" : " reopened") : !undo ? "" : !original2 ? (change == null ? void 0 : change.plainBullet) ? "Event added" : "Task added" : from !== to ? "Activity moved" : (change == null ? void 0 : change.allDay) ? "Moved to all-day" : "Schedule updated";
          try {
            this.host.onCommit(
              message,
              undo ? () => this.lastSchedule === undo && this.canUndoSchedule : void 0,
              completion === true,
              undo && scheduling && change ? { date: to, start: change.start } : void 0
            );
          } catch (error) {
            console.error("TaskTime feedback failed", error);
          }
        }
        return true;
      } catch (error) {
        if (uncertainWrite) this.report(new Error("Write outcome uncertain. Check repeat rules before retrying."));
        for (const write of uncertainWrite ? [] : writes.reverse()) {
          try {
            await this.app.vault.process(write.file, (latest) => {
              if (latest !== write.after) throw new Error("A note changed after saving; automatic rollback was stopped. Review both notes for duplicate entries.");
              return write.before;
            });
          } catch (rollbackError) {
            this.report(rollbackError);
            break;
          }
        }
        if (!(error && typeof error === "object" && "code" in error && error.code === "aborted")) this.report(error);
        if (this.data.repeatsEnabled) await this.refreshPreview();
        for (const day of /* @__PURE__ */ new Set([from, to])) if (day) {
          try {
            await this.readDay(day);
          } catch (e) {
          }
        }
        this.host.onChange();
        return false;
      }
    });
  }
  saveRecording(recording, start, duration2, auto) {
    var _a;
    const { day, name, event } = recording;
    const target = timerTarget(recording, this.data, this.getPlan(day), start, duration2);
    const original2 = target && ((_a = this.plans.get(day)) == null ? void 0 : _a.find((entry) => entry.id === target.id));
    const activity = { ...target != null ? target : { id: "", name, plainBullet: event }, start, duration: duration2 };
    return this.mutate(
      target ? day : null,
      day,
      original2,
      activity,
      void 0,
      false,
      void 0,
      { timer: { recording, auto } }
    );
  }
  async addActivity(date, input, nested) {
    return this.mutate(null, date, void 0, { ...input, id: "" }, void 0, false, nested);
  }
  async saveActivityEdit(from, to, activity, nested) {
    var _a;
    return this.mutate(from, to, (_a = this.plans.get(from)) == null ? void 0 : _a.find((a) => a.id === activity.id), activity, void 0, true, nested);
  }
  async deleteActivity(date, id) {
    var _a;
    return this.mutate(date, date, (_a = this.plans.get(date)) == null ? void 0 : _a.find((a) => a.id === id), null);
  }
  occurrence(date, id) {
    return this.displayDay(date).find((item) => item.id === id && item.repeat);
  }
  async markBlockDone(date, id, done = true) {
    var _a;
    const planned = this.occurrence(date, id);
    if (planned && !planned.plainBullet) return this.mutate(date, date, void 0, { ...planned, done });
    const a = (_a = this.plans.get(date)) == null ? void 0 : _a.find((entry) => entry.id === id);
    return a && !a.plainBullet ? this.mutate(date, date, a, { ...a, done }) : false;
  }
  async markChildDone(date, id, line, done) {
    var _a;
    const planned = this.occurrence(date, id);
    if (planned) return this.mutate(date, date, void 0, planned, { line, done });
    const entry = (_a = this.plans.get(date)) == null ? void 0 : _a.find((item) => item.id === id);
    return entry ? this.mutate(date, date, entry, entry, { line, done }) : false;
  }
  async moveTaskToDate(from, id, to) {
    var _a, _b;
    if (isWeeklyKey(from) && this.data.cycleEnabled && this.data.weeklyTasksEnabled) {
      const task = (_a = this.weeklyPlans.get(endpointDate(from))) == null ? void 0 : _a.find((entry2) => entry2.id === id);
      if (!task) {
        new import_obsidian12.Notice("This weekly task changed. Refresh before moving it.");
        return false;
      }
      return this.mutate(from, to, task, { ...task, allDay: true, start: 0, duration: 0 }, void 0, true);
    }
    const planned = this.occurrence(from, id);
    if (planned) return this.mutate(from, to, void 0, planned, void 0, true);
    const entry = (_b = this.plans.get(from)) == null ? void 0 : _b.find((item) => item.id === id);
    if (!entry) {
      new import_obsidian12.Notice("This task changed. Refresh before moving it.");
      return false;
    }
    if (from === to) return true;
    return this.mutate(from, to, entry, { ...entry }, void 0, true);
  }
  async addWeeklyTask(start, name, nested) {
    if (!this.data.weeklyTasksEnabled) return false;
    return this.mutate(null, weeklyKey(start), void 0, { id: "", name, allDay: true, start: 0, duration: 0 }, void 0, true, nested);
  }
  async saveWeeklyTask(start, task, nested) {
    var _a;
    if (!this.data.weeklyTasksEnabled) return false;
    return this.mutate(weeklyKey(start), weeklyKey(start), (_a = this.weeklyPlans.get(start)) == null ? void 0 : _a.find((entry) => entry.id === task.id), task, void 0, true, nested);
  }
  async deleteWeeklyTask(start, id) {
    var _a;
    if (!this.data.weeklyTasksEnabled) return false;
    return this.mutate(weeklyKey(start), weeklyKey(start), (_a = this.weeklyPlans.get(start)) == null ? void 0 : _a.find((entry) => entry.id === id), null, void 0, true);
  }
  async transferWeekly(start, fromWeekly, id, day, time) {
    var _a, _b, _c;
    if (!this.data.weeklyTasksEnabled) return false;
    if (!weekDays(start, this.data.weekStartsOn).includes(day)) {
      new import_obsidian12.Notice("Choose a day in this weekly plan.");
      return false;
    }
    const entry = (_a = fromWeekly ? this.weeklyPlans.get(start) : this.plans.get(day)) == null ? void 0 : _a.find((item) => item.id === id);
    if (!entry) {
      new import_obsidian12.Notice("The task changed. Refresh before moving it.");
      return false;
    }
    const change = { ...entry, allDay: !time, start: (_b = time == null ? void 0 : time.start) != null ? _b : 0, duration: (_c = time == null ? void 0 : time.duration) != null ? _c : 0 };
    return this.mutate(fromWeekly ? weeklyKey(start) : day, fromWeekly ? day : weeklyKey(start), entry, change, void 0, true);
  }
  async markWeeklyDone(start, id, done, childLine) {
    var _a;
    if (!this.data.weeklyTasksEnabled) return false;
    const entry = (_a = this.weeklyPlans.get(start)) == null ? void 0 : _a.find((item) => item.id === id);
    return entry ? this.mutate(
      weeklyKey(start),
      weeklyKey(start),
      entry,
      childLine === void 0 ? { ...entry, done } : entry,
      childLine === void 0 ? void 0 : { line: childLine, done },
      true
    ) : false;
  }
  async moveAllDay(from, id, to, start, duration2 = 30) {
    var _a;
    const planned = this.occurrence(from, id);
    if (planned) return this.mutate(from, to, void 0, { ...planned, allDay: start === void 0, start: start != null ? start : 0, duration: start === void 0 ? 0 : duration2 });
    if (isWeeklyKey(from)) return this.transferWeekly(endpointDate(from), true, id, to, start === void 0 ? void 0 : { start, duration: duration2 });
    if (isWeeklyKey(to)) return this.transferWeekly(endpointDate(to), false, id, from);
    const entry = (_a = this.plans.get(from)) == null ? void 0 : _a.find((item) => item.id === id && item.allDay);
    if (!entry) {
      new import_obsidian12.Notice("This all-day task changed. Refresh before moving it.");
      return false;
    }
    return this.mutate(from, to, entry, { ...entry, allDay: start === void 0, start: start != null ? start : 0, duration: start === void 0 ? 0 : duration2 });
  }
  async moveTimedToAllDay(from, id, to, allowAnyDate = false) {
    var _a;
    const planned = this.occurrence(from, id);
    if (planned) return this.mutate(from, to, void 0, { ...planned, allDay: true, start: 0, duration: 0 }, void 0, allowAnyDate);
    if (isWeeklyKey(to)) return this.transferWeekly(endpointDate(to), false, id, from);
    const entry = (_a = this.plans.get(from)) == null ? void 0 : _a.find((item) => item.id === id && !item.allDay);
    if (!entry) {
      new import_obsidian12.Notice("This timed task changed. Refresh before moving it.");
      return false;
    }
    return this.mutate(from, to, entry, { ...entry, allDay: true, start: 0, duration: 0 }, void 0, allowAnyDate);
  }
  async moveActivity(date, id, start, duration2) {
    return this.moveActivityToDay(date, id, date, start, duration2);
  }
  async moveActivityToDay(from, id, to, start, duration2) {
    var _a;
    const planned = this.occurrence(from, id);
    if (planned) return this.mutate(from, to, void 0, { ...planned, start, duration: duration2 });
    const a = (_a = this.plans.get(from)) == null ? void 0 : _a.find((entry) => entry.id === id);
    return a ? this.mutate(from, to, a, { ...a, start, duration: duration2 }) : false;
  }
  context() {
    return { app: this.app, noteSource: this.data.noteSource, journalName: this.data.journalName };
  }
  report(error) {
    new import_obsidian12.Notice(`TaskTime: ${error instanceof Error ? error.message : String(error)}`, 1e4);
  }
};

// src/ui/repeat-editor.ts
var import_obsidian13 = require("obsidian");
var RepeatEditor = class {
  constructor(root, date, first, initial, ruleOnly = false, existing = false) {
    this.date = date;
    this.first = first;
    this.initial = initial;
    this.ruleOnly = ruleOnly;
    this.existing = existing;
    this.preset = "";
    this.frequency = "weekly";
    this.interval = 1;
    this.selected = /* @__PURE__ */ new Set();
    this.end = "";
    this.until = "";
    this.count = 10;
    this.lastDay = false;
    this.daysTouched = false;
    var _a, _b;
    if (initial) {
      this.preset = "custom";
      this.frequency = initial.frequency;
      this.interval = initial.interval;
      this.selected = new Set(initial.days);
      this.lastDay = !!initial.lastDay;
      this.end = initial.count ? "count" : initial.until ? "until" : "";
      this.until = (_a = initial.until) != null ? _a : "";
      this.count = (_b = initial.count) != null ? _b : 10;
    }
    if (ruleOnly) this.preset = "custom";
    else new import_obsidian13.Setting(root).setName("Repeat").addDropdown((dd) => {
      if (!initial) dd.addOption("", "Does not repeat");
      dd.addOption("daily", "Daily").addOption("weekdays", "Weekdays").addOption("weekly", "Weekly").addOption("monthly", "Monthly").addOption("custom", "Custom").setValue(this.preset).onChange((value) => {
        this.preset = value;
        this.render();
      });
    });
    this.controls = root.createDiv({ cls: "tasktime-repeat-options" });
    this.summary = root.createDiv({ cls: "tasktime-hint tasktime-repeat-summary" });
    if (initial || ruleOnly) this.render();
    else this.refresh();
  }
  get enabled() {
    return !!this.preset;
  }
  pattern() {
    if (!this.preset) return;
    const custom = this.preset === "custom";
    const frequency = custom ? this.frequency : this.preset === "daily" || this.preset === "monthly" ? this.preset : "weekly";
    const start = dayCodes[parseKey(this.date()).getDay()];
    const ordered = Array.from({ length: 7 }, (_, i) => dayCodes[(this.first + i) % 7]);
    const days = this.preset === "weekdays" ? dayCodes.slice(1, 6) : custom ? ordered.filter((day) => this.selected.has(day)) : [start];
    if (frequency === "weekly" && !days.length) throw new Error("Select at least one weekday.");
    const pattern = {
      frequency,
      lastDay: frequency === "monthly" && this.lastDay,
      interval: custom ? this.interval : 1,
      days: frequency === "weekly" ? days : [],
      weekStart: dayCodes[this.first],
      until: this.end === "until" ? this.until : void 0,
      count: this.end === "count" ? this.count : void 0
    };
    const { rule } = seriesBlock(pattern, { id: "preview", date: this.date() }, ["- [ ] Preview"]);
    return { ...rule, firstDate: firstOccurrence(rule), lastDate: lastOccurrence(rule) };
  }
  refresh() {
    if (this.ruleOnly && !this.daysTouched && this.frequency === "weekly") {
      const start = dayCodes[parseKey(this.date()).getDay()];
      if (start && !this.selected.has(start)) {
        this.selected = /* @__PURE__ */ new Set([start]);
        this.render();
        return;
      }
    }
    if (this.endDate) this.endDate.min = this.date();
    this.summary.toggle(!!this.preset);
    try {
      const rule = this.pattern();
      if (!rule) return;
      const format = (date) => parseKey(date).toLocaleDateString(void 0, { weekday: "short" }) + " " + date;
      const lines = [
        "First occurrence \xB7 " + format(rule.firstDate),
        "Last occurrence \xB7 " + (rule.lastDate ? format(rule.lastDate) : "No end date")
      ];
      const next = previewDates(rule).slice(1).filter((date) => date !== rule.lastDate);
      if (next.length) lines.push("Next \xB7 " + next.join(" \xB7 "));
      if (this.initial) lines.push("Saved and skipped dates stay fixed.");
      else if (!this.ruleOnly) lines.push(this.existing && rule.firstDate !== rule.start ? "This entry stays on its date and does not count toward the schedule." : "Only the first occurrence is saved now.");
      this.summary.setText(lines.join("\n"));
    } catch (error) {
      this.summary.setText(error instanceof Error ? error.message : String(error));
    }
  }
  render() {
    const root = this.controls;
    root.empty();
    this.endDate = void 0;
    if (this.preset === "custom") {
      new import_obsidian13.Setting(root).setName("Every").addText((t) => {
        t.inputEl.type = "number";
        t.inputEl.min = "1";
        t.setValue(String(this.interval)).onChange((v) => {
          this.interval = Number(v);
          this.refresh();
        });
      }).addDropdown((dd) => dd.addOption("daily", "Days").addOption("weekly", "Weeks").addOption("monthly", "Months").setValue(this.frequency).onChange((v) => {
        this.frequency = v;
        this.render();
      }));
      if (this.frequency === "weekly") {
        const start = dayCodes[parseKey(this.date()).getDay()];
        if (start && !this.selected.size && !this.daysTouched) this.selected.add(start);
        if (this.ruleOnly) new import_obsidian13.Setting(root).setName("Week starts on").addDropdown((dd) => {
          for (const [index, code] of dayCodes.entries()) dd.addOption(String(index), code);
          dd.setValue(String(this.first)).onChange((value) => {
            this.first = Number(value);
            this.render();
          });
        });
        const row = root.createDiv({ cls: "tasktime-repeat-days" });
        for (let i = 0; i < 7; i++) {
          const day = dayCodes[(this.first + i) % 7];
          const button = row.createEl("button", { text: day, attr: { type: "button", "aria-pressed": String(this.selected.has(day)) } });
          button.onclick = () => {
            this.daysTouched = true;
            if (this.selected.has(day)) this.selected.delete(day);
            else this.selected.add(day);
            button.setAttribute("aria-pressed", String(this.selected.has(day)));
            this.refresh();
          };
        }
      }
    }
    if (this.preset === "monthly" || this.preset === "custom" && this.frequency === "monthly") {
      new import_obsidian13.Setting(root).setName("Monthly on").addDropdown((dd) => dd.addOption("date", "Same date").addOption("last", "Last day of month").setValue(this.lastDay ? "last" : "date").onChange((value) => {
        this.lastDay = value === "last";
        this.refresh();
      }));
    }
    if (this.preset) {
      const ends = new import_obsidian13.Setting(root).setName("Ends").addDropdown((dd) => dd.addOption("", "Never").addOption("until", "On date").addOption("count", "After occurrences").setValue(this.end).onChange((v) => {
        this.end = v;
        this.render();
      }));
      if (this.end) ends.addText((t) => {
        const until = this.end === "until";
        if (until) this.endDate = t.inputEl;
        t.inputEl.type = until ? "date" : "number";
        t.inputEl.min = until ? this.date() : "1";
        t.setValue(until ? this.until : String(this.count)).onChange((v) => {
          if (until) this.until = v;
          else this.count = Number(v);
          this.refresh();
        });
      });
    }
    this.refresh();
  }
};

// src/ui/duration-fields.ts
var import_obsidian14 = require("obsidian");
var presets = [10, 15, 30, 45, 60, 120];
function renderDurationFields(parent, format, start, duration2, onChange) {
  const fields3 = parent.createDiv({ cls: "tasktime-editor-fields" });
  let minutes;
  new import_obsidian14.Setting(fields3).setName("Start").addText((input) => {
    input.inputEl.type = "time";
    input.setValue(start).onChange((value) => {
      start = value;
      refresh();
    });
  });
  new import_obsidian14.Setting(fields3).setName("Duration (min)").addText((input) => {
    minutes = input;
    input.inputEl.type = "number";
    input.inputEl.min = String(MIN_ACTIVITY);
    input.inputEl.step = "1";
    input.setValue(duration2).onChange((value) => {
      duration2 = value;
      refresh();
    });
  });
  const choices = parent.createDiv({
    cls: "tasktime-duration-options",
    attr: { role: "group", "aria-label": "Quick duration" }
  });
  const buttons = presets.map((value) => {
    const button = choices.createEl("button", {
      text: value < 60 ? value + "m" : value / 60 + "h",
      attr: { type: "button", "aria-label": value + " minutes" }
    });
    button.onclick = () => {
      duration2 = String(value);
      minutes.setValue(duration2);
      refresh();
    };
    return { button, value };
  });
  const summary = parent.createDiv({ cls: "tasktime-editor-end", attr: { role: "status", "aria-live": "polite" } });
  function refresh() {
    const from = toMinutes(start);
    const length = Number(duration2);
    const available = Number.isFinite(from) ? 1440 - from : 1440;
    minutes.inputEl.max = String(available);
    for (const { button, value } of buttons) {
      button.disabled = value > available;
      button.setAttribute("aria-pressed", String(length === value));
    }
    const error = !Number.isFinite(from) ? "Choose a start time." : available < MIN_ACTIVITY ? "Choose an earlier start to fit at least 10 minutes." : !Number.isInteger(length) || length < MIN_ACTIVITY ? "Enter at least 10 whole minutes." : length > available ? "Only " + available + " minutes left before midnight." : "";
    summary.setAttribute("data-invalid", String(!!error));
    summary.setText(error || "Ends at " + (length === available ? "midnight" : formatClock(from + length, format)));
    onChange(start, duration2);
  }
  refresh();
}

// src/ui/note-link-suggest.ts
function linkQuery(value, caret) {
  const before = value.slice(0, caret), start = before.lastIndexOf("[[");
  if (start < 0) return null;
  const query = before.slice(start + 2);
  if (/[[\]\n|#]/.test(query)) return null;
  const tail = value.slice(caret), close = tail.indexOf("]]");
  const end = close >= 0 && !/[[\]\n]/.test(tail.slice(0, close)) ? caret + close + 2 : caret;
  return { start, end, query };
}
function completeLink(value, query, path) {
  const link = `[[${path.replace(/\.md$/i, "")}]]`;
  return { value: value.slice(0, query.start) + link + value.slice(query.end), caret: query.start + link.length };
}
var sequence = 0;
var NoteLinkSuggest = class {
  constructor(app, input, change, source = () => "") {
    this.app = app;
    this.input = input;
    this.change = change;
    this.source = source;
    this.paths = [];
    this.selected = 0;
    this.query = null;
    this.removers = [];
    var _a;
    const doc = input.ownerDocument;
    this.list = doc.body.createDiv({ cls: "tasktime-note-suggest", attr: { id: `tasktime-note-suggest-${++sequence}`, role: "listbox", "aria-label": "Note suggestions" } });
    this.list.hidden = true;
    input.setAttribute("aria-autocomplete", "list");
    input.setAttribute("aria-controls", this.list.id);
    const listen = (target, type, fn) => {
      target.addEventListener(type, fn);
      this.removers.push(() => target.removeEventListener(type, fn));
    };
    if (input.parentElement) {
      const wrap = doc.createElement("div");
      wrap.className = "tasktime-linked-field";
      input.before(wrap);
      wrap.appendChild(input);
      this.preview = wrap.createDiv({ cls: "tasktime-field-label" });
      this.refreshLabel();
    }
    listen(input, "pointerdown", () => this.edit());
    listen(input, "input", () => {
      this.edit();
      this.update();
    });
    listen(input, "click", () => this.update());
    listen(input, "keyup", (event) => {
      if (["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) this.update();
    });
    listen(input, "blur", () => {
      this.close();
      if (!this.preview || this.preview.hidden) this.refreshLabel();
    });
    listen(input, "keydown", (event) => {
      const e = event;
      if (e.key !== "Tab" && e.key !== "Enter" && !e.metaKey && !e.ctrlKey) this.edit();
      if (this.list.hidden || e.isComposing) return;
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        this.close();
      } else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault();
        e.stopPropagation();
        this.selected = (this.selected + (e.key === "ArrowDown" ? 1 : -1) + this.paths.length) % this.paths.length;
        this.render();
      } else if ((e.key === "Enter" || e.key === "Tab") && !e.ctrlKey && !e.metaKey && !e.shiftKey) {
        e.preventDefault();
        e.stopPropagation();
        this.choose(this.selected);
      }
    });
    const reposition = () => {
      if (!this.list.hidden) this.position();
    };
    if (doc.defaultView) listen(doc.defaultView, "resize", reposition);
    const viewport = (_a = doc.defaultView) == null ? void 0 : _a.visualViewport;
    if (viewport) {
      listen(viewport, "resize", reposition);
      listen(viewport, "scroll", reposition);
    }
  }
  /** Keep native editing, selection and IME behavior. Only the resting label is projected. */
  refreshLabel() {
    const { input } = this;
    if (!input.value.includes("[[") || !input.value.includes("]]") || !input.parentElement) {
      this.edit();
      return;
    }
    if (!this.preview) return;
    this.preview.empty();
    renderTaskTitle(this.preview, input.value, (target, newLeaf) => {
      void this.app.workspace.openLinkText(target, this.source(), newLeaf);
    });
    const linked = !!this.preview.querySelector("a");
    this.preview.hidden = !linked;
    input.classList.toggle("tasktime-show-label", linked);
  }
  edit() {
    if (!this.preview) return;
    this.preview.hidden = true;
    this.input.classList.remove("tasktime-show-label");
  }
  close() {
    this.list.hidden = true;
    this.query = null;
    this.input.setAttribute("aria-expanded", "false");
    this.input.removeAttribute("aria-activedescendant");
  }
  update() {
    var _a;
    this.query = this.input.selectionStart === this.input.selectionEnd ? linkQuery(this.input.value, (_a = this.input.selectionStart) != null ? _a : 0) : null;
    if (!this.query) {
      this.close();
      return;
    }
    const query = this.query.query.toLocaleLowerCase();
    this.paths = this.app.vault.getMarkdownFiles().map((file) => file.path).filter((path) => path.toLocaleLowerCase().includes(query)).sort((a, b) => a.localeCompare(b)).slice(0, 30);
    if (!this.paths.length) {
      this.close();
      return;
    }
    this.selected = 0;
    this.list.hidden = false;
    this.input.setAttribute("aria-expanded", "true");
    this.render();
  }
  position() {
    var _a, _b, _c, _d;
    const rect = this.input.getBoundingClientRect(), win = this.input.ownerDocument.defaultView;
    const height = (_a = win == null ? void 0 : win.innerHeight) != null ? _a : 800, width = (_b = win == null ? void 0 : win.innerWidth) != null ? _b : 1200;
    const listWidth = Math.min(Math.max(rect.width, 240), width - 16);
    const viewport = win == null ? void 0 : win.visualViewport;
    const top = (_c = viewport == null ? void 0 : viewport.offsetTop) != null ? _c : 0;
    const below2 = top + ((_d = viewport == null ? void 0 : viewport.height) != null ? _d : height) - rect.bottom;
    const above = below2 < 160 && rect.top - top > below2;
    this.list.style.left = `${Math.max(8, Math.min(rect.left, width - listWidth - 8))}px`;
    this.list.style.width = `${listWidth}px`;
    this.list.style.top = above ? "auto" : `${rect.bottom + 4}px`;
    this.list.style.bottom = above ? `${height - rect.top + 4}px` : "auto";
    this.list.style.maxHeight = `${Math.max(0, Math.min(240, (above ? rect.top - top : below2) - 12))}px`;
  }
  render() {
    var _a;
    this.list.empty();
    this.position();
    this.paths.forEach((path, index) => {
      const row = this.list.createDiv({
        cls: `tasktime-note-suggestion${index === this.selected ? " is-selected" : ""}`,
        text: path.replace(/\.md$/i, ""),
        attr: { id: `${this.list.id}-${index}`, role: "option", "aria-selected": String(index === this.selected) }
      });
      row.onpointerdown = (event) => {
        event.preventDefault();
        this.choose(index);
      };
      if (index === this.selected) this.input.setAttribute("aria-activedescendant", row.id);
    });
    (_a = this.list.children[this.selected]) == null ? void 0 : _a.scrollIntoView({ block: "nearest" });
  }
  choose(index) {
    if (!this.query || !this.paths[index]) return;
    const file = this.app.vault.getFileByPath(this.paths[index]);
    if (!file) {
      this.close();
      return;
    }
    const target = this.app.metadataCache.fileToLinktext(file, this.source(), true);
    const result = completeLink(this.input.value, this.query, target);
    this.input.value = result.value;
    this.change(result.value);
    this.close();
    this.input.focus();
    this.input.setSelectionRange(result.caret, result.caret);
    this.refreshLabel();
  }
  destroy() {
    var _a;
    if (this.preview) {
      this.edit();
      (_a = this.preview.parentElement) == null ? void 0 : _a.replaceWith(this.input);
      this.preview = void 0;
    }
    this.close();
    this.removers.forEach((remove) => remove());
    this.list.remove();
    this.input.removeAttribute("aria-autocomplete");
    this.input.removeAttribute("aria-controls");
    this.input.removeAttribute("aria-expanded");
  }
};

// src/ui/calendar/edge-scroll.ts
function edgeStep(point, start, end, step) {
  const zone = Math.min(48, (end - start) / 4);
  const gap = Math.min(point - start, end - point);
  if (gap < 0 || gap >= zone) return 0;
  const pressure = Math.min(1, (zone - gap) / Math.max(1, zone - Math.min(10, zone / 2)));
  const pixels = Math.max(1, Math.round(step * pressure * pressure));
  return point - start < end - point ? -pixels : pixels;
}
function scrollDragPane(node, y, x, step = 10, axis = "both") {
  var _a, _b, _c, _d, _e, _f, _g, _h, _i, _j;
  while (node) {
    const pane = node;
    if ((_b = (_a = pane.classList) == null ? void 0 : _a.contains) == null ? void 0 : _b.call(_a, "tasktime-view")) break;
    const vertical = axis !== "x" && pane.clientHeight > 0 && pane.scrollHeight > pane.clientHeight;
    const horizontal = axis !== "y" && x !== void 0 && pane.clientWidth > 0 && pane.scrollWidth > pane.clientWidth;
    if (vertical || horizontal) {
      const css = (_e = (_d = (_c = pane.ownerDocument) == null ? void 0 : _c.defaultView) == null ? void 0 : _d.getComputedStyle) == null ? void 0 : _e.call(_d, pane);
      const canY = vertical && (!css || /auto|scroll/.test(css.overflowY));
      const canX = horizontal && (!css || /auto|scroll/.test(css.overflowX));
      if (canX || canY) {
        const rect = pane.getBoundingClientRect();
        const heading2 = ((_g = (_f = pane.classList) == null ? void 0 : _f.contains) == null ? void 0 : _g.call(_f, "tasktime-week-horizontal")) ? pane.querySelector(".tasktime-week-horizontal-heading") : null;
        const fixed = (_h = heading2 == null ? void 0 : heading2.querySelector(".tasktime-week-horizontal-allday")) != null ? _h : heading2 == null ? void 0 : heading2.querySelector(".tasktime-week-horizontal-label");
        const left = (_i = fixed == null ? void 0 : fixed.getBoundingClientRect().right) != null ? _i : rect.left;
        const top = (_j = heading2 == null ? void 0 : heading2.getBoundingClientRect().bottom) != null ? _j : rect.top;
        if (y >= top && y <= rect.bottom && (x === void 0 || !rect.width || x >= left && x <= rect.right)) {
          const beforeY = pane.scrollTop, beforeX = pane.scrollLeft;
          const dy = canY ? edgeStep(y, top, rect.bottom, step) : 0;
          const dx = canX && x !== void 0 ? edgeStep(x, left, rect.right, step) : 0;
          if (dy) pane.scrollTop = Math.max(0, Math.min(pane.scrollHeight - pane.clientHeight, beforeY + dy));
          if (dx) pane.scrollLeft = Math.max(0, Math.min(pane.scrollWidth - pane.clientWidth, beforeX + dx));
          if (pane.scrollTop !== beforeY || pane.scrollLeft !== beforeX) return true;
        }
      }
    }
    node = node.parentElement;
  }
  return false;
}
function edgeScroll(host, replay, followPointer = false, axis = "both", project) {
  var _a;
  const win = host.ownerDocument.defaultView;
  const reduced = (_a = win == null ? void 0 : win.matchMedia) == null ? void 0 : _a.call(win, "(prefers-reduced-motion: reduce)");
  let frame, point, previous = 0;
  const tick = (time) => {
    var _a2, _b;
    frame = void 0;
    if (!point || host.isConnected === false) return;
    const speed = (reduced == null ? void 0 : reduced.matches) ? 240 : 600;
    const step = Math.max(1, Math.round(speed * (previous ? Math.min(32, time - previous) : 1e3 / 60) / 1e3));
    const node = followPointer ? host.ownerDocument.elementFromPoint(point.clientX, point.clientY) : host;
    const root = (_a2 = host.closest) == null ? void 0 : _a2.call(host, ".tasktime-view");
    if (root && node && !root.contains(node)) return;
    const position = (_b = project == null ? void 0 : project(point)) != null ? _b : point;
    if (!scrollDragPane(node, position.clientY, position.clientX, step, axis)) {
      previous = 0;
      return;
    }
    previous = time;
    replay(point);
  };
  return {
    update(event) {
      var _a2;
      point = event;
      if (frame === void 0) frame = (_a2 = win == null ? void 0 : win.requestAnimationFrame) == null ? void 0 : _a2.call(win, tick);
    },
    stop() {
      if (frame !== void 0) win == null ? void 0 : win.cancelAnimationFrame(frame);
      previous = 0;
      point = void 0;
      frame = void 0;
    }
  };
}

// src/ui/calendar/drag-lifecycle.ts
var gestures = /* @__PURE__ */ new Set();
function trackTaskDrag(host, cancel) {
  const gesture = { host, cancel };
  gestures.add(gesture);
  return () => gestures.delete(gesture);
}
function taskDragActive(doc) {
  return [...gestures].some((gesture) => gesture.host.ownerDocument === doc);
}
function cancelTaskDrags(root) {
  for (const gesture of [...gestures]) {
    if (root.contains(gesture.host)) {
      gestures.delete(gesture);
      gesture.cancel();
    }
  }
}

// src/ui/calendar/touch-selection.ts
var selections = /* @__PURE__ */ new WeakMap();
var direct = /* @__PURE__ */ new WeakMap();
function selectedTouch(event) {
  return direct.get(event);
}
function touchEdge(event, el, horizontal, startVisible, endVisible) {
  const rect = el.getBoundingClientRect();
  const length = horizontal ? rect.width : rect.height;
  const position = horizontal ? event.clientX - rect.left : event.clientY - rect.top;
  const edge = Math.min(16, length * 0.28);
  if (length <= 0) return "move";
  if (startVisible && position <= edge) return "start";
  if (endVisible && position >= length - edge) return "end";
  return "move";
}
function gripProjection(down, el, horizontal, end) {
  if (selectedTouch(down) !== "grip" || down.pointerType !== "touch") return;
  const r = el.getBoundingClientRect();
  const inset = Math.min(16, (horizontal ? r.height : r.width) / 2);
  const x = (end ? r.right : r.left) + (horizontal ? 0 : end ? -inset : inset);
  const y = (end ? r.bottom : r.top) + (horizontal ? end ? -inset : inset : 0);
  return (event) => ({
    clientX: x + event.clientX - down.clientX,
    clientY: y + event.clientY - down.clientY
  });
}
function clearTouchSelection(root) {
  const selected2 = selections.get(root.ownerDocument);
  if (selected2 && root.contains(selected2.host)) selected2.clear();
}
function selectTouch(parts, start, end) {
  var _a;
  const host = parts[0];
  if (!(host == null ? void 0 : host.isConnected)) return;
  const doc = host.ownerDocument, win = doc.defaultView;
  if (!win) return;
  (_a = selections.get(doc)) == null ? void 0 : _a.clear();
  const handles = [];
  const status = doc.body.createDiv({ cls: "tasktime-touch-status", attr: { role: "status", "aria-atomic": "true" } });
  status.textContent = [
    host.getAttribute("aria-label"),
    "Selected. Drag the center to move.",
    start || end ? "Drag an edge or a handle to resize." : ""
  ].filter(Boolean).join(" ");
  function clear() {
    var _a2;
    if (((_a2 = selections.get(doc)) == null ? void 0 : _a2.clear) !== clear) return;
    selections.delete(doc);
    untrack();
    status.remove();
    for (const node of handles) node.remove();
    for (const part of parts) part.classList.remove("tasktime-touch-selected");
    doc.removeEventListener("pointerdown", outside, true);
    doc.removeEventListener("scroll", clear, true);
    doc.removeEventListener("keydown", key3, true);
    win == null ? void 0 : win.removeEventListener("blur", clear);
    win == null ? void 0 : win.removeEventListener("resize", clear);
  }
  function outside(event) {
    if (handles.includes(event.target)) return;
    if (event.pointerType === "touch" && parts.some((part) => part.contains(event.target))) direct.set(event, "body");
    clear();
  }
  function key3(event) {
    if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      clear();
    }
  }
  const untrack = trackTaskDrag(host, clear);
  selections.set(doc, { host, clear });
  for (const part of parts) part.classList.add("tasktime-touch-selected");
  const spacing = 60;
  const margin = spacing / 2 + 24;
  const close = start && end && Math.max(Math.abs(start.x - end.x), Math.abs(start.y - end.y)) < spacing;
  for (const [index, grip] of [start, end].entries()) {
    if (!grip) continue;
    const handle = doc.body.createDiv({ cls: "tasktime-resize-grip", attr: { "aria-hidden": "true" } });
    handles.push(handle);
    const shift = close && start && end ? (index ? 1 : -1) * (end.x >= start.x ? 1 : -1) * (spacing - Math.abs(end.x - start.x)) / 2 : 0;
    const center = close && start && end ? (start.x + end.x) / 2 : 0;
    const correction = close ? Math.max(margin, Math.min(win.innerWidth - margin, center)) - center : 0;
    handle.setCssProps({ "--tt-x": grip.x + shift + correction + "px", "--tt-y": grip.y + "px" });
    handle.oncontextmenu = (event) => event.preventDefault();
    handle.onpointerdown = (event) => {
      if (!event.isPrimary || event.button !== 0) return;
      event.preventDefault();
      event.stopPropagation();
      clear();
      direct.set(event, "grip");
      grip.begin(event);
    };
  }
  doc.addEventListener("pointerdown", outside, true);
  doc.addEventListener("scroll", clear, true);
  doc.addEventListener("keydown", key3, true);
  win.addEventListener("blur", clear);
  win.addEventListener("resize", clear);
  return clear;
}
function barGrip(el, horizontal, end, begin) {
  var _a, _b;
  const rect = el.getBoundingClientRect();
  const x = end ? rect.right : rect.left, y = end ? rect.bottom : rect.top;
  const week = el.closest(".tasktime-week-horizontal");
  const heading2 = week == null ? void 0 : week.querySelector(".tasktime-week-horizontal-heading");
  const fixed = (_a = heading2 == null ? void 0 : heading2.querySelector(".tasktime-week-horizontal-allday")) != null ? _a : heading2 == null ? void 0 : heading2.querySelector(".tasktime-week-horizontal-label");
  if (heading2 && fixed && (x < fixed.getBoundingClientRect().right || y < heading2.getBoundingClientRect().bottom)) return;
  const viewport = (_b = week != null ? week : el.closest(".tasktime-week-body, .tasktime-tl-scroll")) == null ? void 0 : _b.getBoundingClientRect();
  if (viewport && (rect.right <= viewport.left || rect.left >= viewport.right || rect.bottom <= viewport.top || rect.top >= viewport.bottom || (horizontal ? x < viewport.left || x > viewport.right : y < viewport.top || y > viewport.bottom))) return;
  return { x, y, begin };
}
function touchOrigin(el) {
  const parent = el.offsetParent;
  if (!parent) return;
  const marker = parent.createDiv({ cls: "tasktime-touch-footprint" });
  marker.setCssProps({
    "--tt-left": el.offsetLeft + "px",
    "--tt-top": el.offsetTop + "px",
    "--tt-width": el.offsetWidth + "px",
    "--tt-height": el.offsetHeight + "px"
  });
  const tint = el.style.getPropertyValue("--tt-tint");
  if (tint) marker.style.setProperty("--tt-tint", tint);
  return marker;
}

// src/ui/calendar/touch-hold.ts
var HOLD_MS = 350;
var touches = /* @__PURE__ */ new WeakMap();
function registerTimeTouch(doc, id, ready, cancel) {
  const touch = { id, ready, cancel };
  touches.set(doc, touch);
  const interrupt = (event) => {
    if (event.pointerType === "touch" && event.pointerId !== id) cancel();
  };
  doc.addEventListener("pointerdown", interrupt, { capture: true });
  return () => {
    doc.removeEventListener("pointerdown", interrupt, { capture: true });
    if (touches.get(doc) === touch) touches.delete(doc);
  };
}
function selectingTime(doc, event) {
  const touch = touches.get(doc);
  if (!touch || touch.id !== event.pointerId) return false;
  if (touch.ready()) return true;
  touch.cancel();
  return false;
}
function positionTouchPreview(el, event) {
  var _a, _b, _c, _d, _e, _f;
  const win = el.ownerDocument.defaultView;
  const width = (_c = (_b = (_a = win == null ? void 0 : win.visualViewport) == null ? void 0 : _a.width) != null ? _b : win == null ? void 0 : win.innerWidth) != null ? _c : 0;
  const height = (_f = (_e = (_d = win == null ? void 0 : win.visualViewport) == null ? void 0 : _d.height) != null ? _e : win == null ? void 0 : win.innerHeight) != null ? _f : 0;
  const y = event.clientY - el.offsetHeight - 64;
  el.style.left = Math.max(6, Math.min(event.clientX - el.offsetWidth / 2, width - el.offsetWidth - 6)) + "px";
  el.style.top = Math.max(6, Math.min(y >= 6 ? y : event.clientY + 48, height - el.offsetHeight - 6)) + "px";
}
var weekday = new Intl.DateTimeFormat(void 0, { weekday: "short", month: "short", day: "numeric" });
function touchDay(date) {
  return date ? weekday.format(parseKey(date)) : "";
}
function styleTouchPreview(tip, source, title) {
  var _a, _b;
  tip.classList.add("tasktime-touch-detail");
  tip.setAttribute("data-task", title);
  const tint = (_b = (_a = source.ownerDocument.defaultView) == null ? void 0 : _a.getComputedStyle) == null ? void 0 : _b.call(_a, source).getPropertyValue("--tt-tint");
  if (tint) tip.style.setProperty("--tt-tint", tint);
}
function touchPreview(doc, action, fmt, source, title) {
  let tip;
  return {
    show(event, span, date, error) {
      if (!tip) {
        tip = doc.body.createDiv({ cls: "tasktime-all-day-drag-preview tasktime-touch-preview" });
        if (source && title) styleTouchPreview(tip, source, title);
      }
      tip.classList.toggle("is-invalid-preview", !!error);
      const label = error != null ? error : [
        action,
        touchDay(date),
        formatClock(span.start, fmt) + "\u2013" + formatClock(span.start + span.duration, fmt),
        formatDuration(span.duration)
      ].filter(Boolean).join(" \xB7 ");
      if (tip.textContent !== label) tip.textContent = label;
      positionTouchPreview(tip, event);
    },
    hide() {
      tip == null ? void 0 : tip.remove();
      tip = void 0;
    }
  };
}
function armTimedTouch(host, down, action, span, fmt, cancel, source, title, onSelect) {
  const doc = host.ownerDocument;
  if (down.pointerType !== "touch" || !mobileUI(doc)) return;
  const preview = touchPreview(doc, action, fmt, source, title);
  let ready = false, travelled = false;
  let clear;
  const begin = () => {
    ready = true;
    if (!onSelect) host.classList.add("tasktime-touch-ready");
    preview.show(down, span);
    if (!direct2) clear = onSelect == null ? void 0 : onSelect();
  };
  const direct2 = selectedTouch(down);
  const timer = direct2 ? void 0 : window.setTimeout(begin, HOLD_MS);
  if (direct2) begin();
  const release = registerTimeTouch(doc, down.pointerId, () => ready, cancel);
  return {
    waiting(event) {
      if (Math.hypot(event.clientX - down.clientX, event.clientY - down.clientY) < 6) return true;
      clear == null ? void 0 : clear();
      travelled = true;
      return !ready;
    },
    ...preview,
    select: () => ready && !direct2 && !travelled,
    finish(commit = false) {
      if (!commit) clear == null ? void 0 : clear();
      if (timer !== void 0) window.clearTimeout(timer);
      release();
      preview.hide();
      host.classList.remove("tasktime-touch-ready");
      return travelled || ready && direct2 !== "body";
    }
  };
}

// src/ui/calendar/all-day-drag.ts
var zones = /* @__PURE__ */ new WeakMap();
var active;
function cancelAllDayDrag(root) {
  if (active && root.contains(active.handle)) active.cancel();
}
function bindAllDayTarget(host, resolve, drop, preview) {
  zones.set(host, { resolve, drop, preview });
}
function scheduledDestination(task, plan, date, start, end = 1440) {
  var _a;
  const duration2 = (_a = task.reschedule) == null ? void 0 : _a.duration;
  if (!duration2 || start + duration2 > end || findOverlap(plan, start, duration2, task.date === date ? task.id : void 0)) return null;
  return { date, start, duration: duration2, label: date + " \xB7 " + toTime(start) + " \xB7 " + formatDuration(duration2) };
}
function bindAllDayTimeTarget(host, plan, minuteAt, drop, date = "", preview, scheduledDate = date) {
  if (!drop) return;
  bindAllDayTarget(host, (point, task) => {
    const minute2 = minuteAt(point);
    if (!Number.isFinite(minute2) || minute2 < 0 || minute2 >= 1440) return null;
    if ((task == null ? void 0 : task.reschedule) && scheduledDate) return scheduledDestination(task, plan, scheduledDate, snap(minute2));
    const span = freeSlotAt(plan, minute2);
    return span ? { date, ...span } : null;
  }, (task, destination2) => drop(task.date, task.id, { start: destination2.start, duration: destination2.duration }), (destination2) => preview == null ? void 0 : preview(destination2 ? { start: destination2.start, duration: destination2.duration } : null));
}
function bindAllDaySource(handle, task, busy) {
  let dragged = false;
  handle.addEventListener("click", (event) => {
    if (dragged) {
      event.preventDefault();
      event.stopPropagation();
      dragged = false;
    }
  }, true);
  handle.addEventListener("pointerdown", (down) => {
    var _a;
    if (down.button !== 0 || down.isPrimary === false) return;
    dragged = false;
    down.preventDefault();
    down.stopPropagation();
    active == null ? void 0 : active.cancel();
    const doc = handle.ownerDocument;
    let previewZone;
    let dragging = false, ghost, highlighted;
    const find = (point) => {
      let node = doc.elementFromPoint(point.clientX, point.clientY);
      while (node) {
        const zone = zones.get(node);
        if (zone) {
          const destination2 = zone.resolve(point, task);
          return destination2 && (!task.preserveTime || destination2.preserveTime || destination2.convertToAllDay || task.reschedule && destination2.start !== void 0 && destination2.date) ? { node, zone, destination: destination2 } : null;
        }
        node = node.parentElement;
      }
      return null;
    };
    const move = (event) => {
      var _a2, _b, _c;
      if (event.pointerId !== down.pointerId) return;
      if (!dragging && Math.hypot(event.clientX - down.clientX, event.clientY - down.clientY) < 5) return;
      event.preventDefault();
      event.stopPropagation();
      if (!dragging) {
        dragging = true;
        dragged = true;
        busy(true);
        ghost = doc.body.createDiv({ cls: "tasktime-all-day-drag-preview" });
      }
      pan.update(event);
      const target = find(event);
      if (previewZone !== (target == null ? void 0 : target.zone)) (_a2 = previewZone == null ? void 0 : previewZone.preview) == null ? void 0 : _a2.call(previewZone, null);
      previewZone = target == null ? void 0 : target.zone;
      (_b = previewZone == null ? void 0 : previewZone.preview) == null ? void 0 : _b.call(previewZone, target.destination);
      if (highlighted !== (target == null ? void 0 : target.node)) {
        highlighted == null ? void 0 : highlighted.classList.remove("tasktime-all-day-drop-target");
        highlighted = target == null ? void 0 : target.node;
        highlighted == null ? void 0 : highlighted.classList.add("tasktime-all-day-drop-target");
      }
      if (target) ghost.classList.remove("is-invalid-preview");
      else ghost.classList.add("is-invalid-preview");
      ghost.textContent = target ? `${(_c = target.destination.label) != null ? _c : `${target.destination.date} \xB7 ${task.preserveTime && target.destination.preserveTime ? "Keep time" : target.destination.start === void 0 ? "All-day" : toTime(target.destination.start)}`} \xB7 ${task.name}` : task.preserveTime && !task.reschedule ? "Unavailable \xB7 Choose a day or all-day section" : "Unavailable \xB7 Choose a day or free time";
      if (event.pointerType === "touch") {
        if (!task.reschedule && (target == null ? void 0 : target.destination.duration)) ghost.textContent += " \xB7 " + formatDuration(target.destination.duration);
        positionTouchPreview(ghost, event);
      } else {
        ghost.style.left = `${event.clientX + 12}px`;
        ghost.style.top = `${event.clientY + 12}px`;
      }
    };
    const pan = edgeScroll(handle, move, true);
    const cleanup = () => {
      var _a2, _b;
      pan.stop();
      (_a2 = previewZone == null ? void 0 : previewZone.preview) == null ? void 0 : _a2.call(previewZone, null);
      previewZone = void 0;
      doc.removeEventListener("pointerdown", secondTouch, true);
      doc.removeEventListener("pointermove", move, true);
      doc.removeEventListener("pointerup", up, true);
      doc.removeEventListener("pointercancel", cancel, true);
      doc.removeEventListener("keydown", key3, true);
      (_b = doc.defaultView) == null ? void 0 : _b.removeEventListener("blur", abort);
      highlighted == null ? void 0 : highlighted.classList.remove("tasktime-all-day-drop-target");
      ghost == null ? void 0 : ghost.remove();
      try {
        handle.releasePointerCapture(down.pointerId);
      } catch (e) {
      }
      active = void 0;
    };
    const finish = async (event) => {
      const target = dragging && event ? find(event) : null;
      cleanup();
      try {
        if (task.reschedule && (target == null ? void 0 : target.destination.start) !== void 0) {
          await task.reschedule.move(target.destination.date, target.destination.start);
        } else if (target) await target.zone.drop(task, target.destination);
      } catch (error) {
        console.error("TaskTime: all-day drop failed", error);
      } finally {
        if (dragging) busy(false);
      }
    };
    const up = (event) => {
      if (event.pointerId === down.pointerId) void finish(event);
    };
    const cancel = (event) => {
      if (event.pointerId === down.pointerId) void finish();
    };
    const abort = () => {
      void finish();
    };
    const key3 = (event) => {
      if (event.key === "Escape") {
        event.preventDefault();
        abort();
      }
    };
    const secondTouch = (event) => {
      if (event.pointerType === "touch" && event.pointerId !== down.pointerId) abort();
    };
    doc.addEventListener("pointerdown", secondTouch, true);
    active = { handle, cancel: abort };
    try {
      handle.setPointerCapture(down.pointerId);
    } catch (e) {
    }
    doc.addEventListener("pointermove", move, { capture: true, passive: false });
    doc.addEventListener("pointerup", up, true);
    doc.addEventListener("pointercancel", cancel, true);
    doc.addEventListener("keydown", key3, true);
    (_a = doc.defaultView) == null ? void 0 : _a.addEventListener("blur", abort);
  });
}
function timedAllDayHover(doc, drop, days) {
  let hovered;
  let date;
  const clear = () => {
    hovered == null ? void 0 : hovered.classList.remove("tasktime-all-day-drop-target");
    hovered = void 0;
    date = void 0;
  };
  return {
    get destination() {
      return date;
    },
    update(point, hit) {
      var _a;
      clear();
      if (!drop) return false;
      let node = hit === void 0 ? (_a = doc.elementFromPoint) == null ? void 0 : _a.call(doc, point.clientX, point.clientY) : hit;
      while (node) {
        const zone = zones.get(node);
        if (zone) {
          const target = zone.resolve(point);
          if (!target || target.start !== void 0 || target.preserveTime || days && !days.includes(target.date)) return false;
          hovered = node;
          date = target.date;
          hovered.classList.add("tasktime-all-day-drop-target");
          return true;
        }
        node = node.parentElement;
      }
      return false;
    },
    finish(commit) {
      const target = date;
      clear();
      if (!commit || target === void 0 || !drop) return false;
      void drop(target).catch((error) => console.error("TaskTime: conversion to all-day failed", error));
      return true;
    }
  };
}

// src/ui/nested-editor.ts
var editorIndentDefaults = { unit: "    ", width: 4 };
var NestedDraft = class {
  constructor(text, indentStyle = editorIndentDefaults) {
    this.indentStyle = indentStyle;
    this.prefix = [];
    this.rows = [];
    if (!text) return;
    const lines = text.split("\n"), fenced = fencedLines(lines.map((line) => line.trimStart()));
    lines.forEach((line, i) => {
      var _a, _b;
      const m = !fenced.has(i) && line.match(/^(\s*)([-*+]|\d+[.)])\s+(?:\[([ xX])\]\s*)?(.*)$/);
      if (m) this.rows.push({ indent: m[1], marker: m[2], checked: m[3] === void 0 ? void 0 : m[3].toLowerCase() === "x", text: m[4], raw: line, tail: [] });
      else ((_b = (_a = this.rows[this.rows.length - 1]) == null ? void 0 : _a.tail) != null ? _b : this.prefix).push(line);
    });
  }
  depth(i) {
    return this.rows[i].indent.replace(/\t/g, " ".repeat(this.indentStyle.width)).length;
  }
  end(i) {
    let end = i + 1;
    while (end < this.rows.length && this.depth(end) > this.depth(i)) end++;
    return end;
  }
  text() {
    return [...this.prefix, ...this.rows.flatMap((row) => [row.dirty ? `${row.indent}${row.marker} ${row.checked === void 0 ? "" : `[${row.checked ? "x" : " "}] `}${row.text}` : row.raw, ...row.tail])].join("\n");
  }
  shift(from, to, target) {
    const prefix = this.rows[from].indent;
    if (prefix === target) return;
    const rebase = (line) => line.startsWith(prefix) ? target + line.slice(prefix.length) : line;
    for (let i = from; i < to; i++) {
      const row = this.rows[i];
      row.indent = rebase(row.indent);
      row.tail = row.tail.map((line) => line.trim() ? rebase(line) : line);
      row.dirty = true;
    }
  }
  sibling(i, direction) {
    if (direction > 0) {
      const next = this.end(i);
      return next < this.rows.length && this.depth(next) === this.depth(i) ? next : -1;
    }
    for (let n = i - 1; n >= 0; n--) {
      if (this.depth(n) < this.depth(i)) return -1;
      if (this.depth(n) === this.depth(i)) return n;
    }
    return -1;
  }
  move(from, target, after = false) {
    if (!this.rows[from] || !this.rows[target]) return false;
    const end = this.end(from);
    if (target >= from && target < end) return false;
    let at = after ? this.end(target) : target;
    this.shift(from, end, this.rows[target].indent);
    const group = this.rows.splice(from, end - from);
    if (at > from) at -= group.length;
    this.rows.splice(at, 0, ...group);
    return true;
  }
  split(i, start, end = start) {
    const row = this.rows[i], at = this.end(i);
    const tail = row.text.slice(end);
    row.text = row.text.slice(0, start);
    row.dirty = true;
    const numbered = row.marker.match(/^(\d+)([.)])$/);
    this.rows.splice(at, 0, {
      indent: row.indent,
      marker: numbered ? `${Number(numbered[1]) + 1}${numbered[2]}` : row.marker,
      checked: row.checked === void 0 ? void 0 : false,
      text: tail,
      raw: "",
      tail: [],
      dirty: true
    });
    return at;
  }
  indent(i, out = false) {
    const depth = this.depth(i);
    let target;
    if (out) {
      let parent = i - 1;
      while (parent >= 0 && this.depth(parent) >= depth) parent--;
      target = parent < 0 ? "" : this.rows[parent].indent;
    } else {
      const previous = this.sibling(i, -1);
      if (previous < 0) return false;
      target = previous + 1 < i ? this.rows[previous + 1].indent : this.rows[previous].indent + this.indentStyle.unit;
    }
    if (target === this.rows[i].indent) return false;
    this.shift(i, this.end(i), target);
    return true;
  }
};
var NestedEditor = class {
  constructor(app, host, text, changed) {
    this.app = app;
    this.host = host;
    this.changed = changed;
    this.suggestions = [];
    this.undo = [];
    this.disposed = false;
    this.model = new NestedDraft(text, editorIndent(this.app.vault));
    this.render();
  }
  get itemCount() {
    return this.model.rows.length;
  }
  commit() {
    this.changed(this.model.text());
  }
  action(fn) {
    this.undo.push(this.model.text());
    fn();
    this.commit();
    this.render();
  }
  render(focus = -1) {
    var _a;
    (_a = this.cancelDrag) == null ? void 0 : _a.call(this);
    this.suggestions.forEach((s) => s.destroy());
    this.suggestions = [];
    this.host.empty();
    const toolbar = this.host.createDiv({ cls: "tasktime-nested-toolbar" });
    for (const [label, checked] of [["+ Subtask", false], ["+ Bullet", void 0]]) {
      toolbar.createEl("button", { text: label }).onclick = () => {
        this.undo.push(this.model.text());
        this.model.rows.push({ indent: "", marker: "-", checked, text: "", raw: "", tail: [], dirty: true });
        this.commit();
        this.render(this.model.rows.length - 1);
      };
    }
    const undo = toolbar.createEl("button", { text: "Undo", attr: { "aria-label": "Undo list change" } });
    undo.disabled = !this.undo.length;
    undo.onclick = () => {
      const text = this.undo.pop();
      if (text !== void 0) {
        this.model = new NestedDraft(text, editorIndent(this.app.vault));
        this.commit();
        this.render();
      }
    };
    if (this.model.prefix.length || this.model.rows.some((row) => row.tail.some((line) => line.trim()))) this.host.createDiv({ cls: "tasktime-hint", text: "Additional note content is preserved with its item. Edit that content in the note." });
    const list2 = this.host.createDiv({ cls: "tasktime-nested-rows" });
    if (!this.model.rows.length) list2.createDiv({ cls: "tasktime-hint", text: "Add a subtask or bullet to get started." });
    this.model.rows.forEach((row, i) => {
      const el = list2.createDiv({ cls: "tasktime-nested-row", attr: { "data-row": String(i) } });
      el.style.paddingInlineStart = `${Math.min(this.model.depth(i) * 6, 72)}px`;
      const grip = el.createEl("button", { text: "\u283F", cls: "tasktime-nested-grip", attr: { "aria-label": `Drag item ${i + 1} to reorder`, title: "Drag to reorder with nested items" } });
      this.bindDrag(grip, list2, i);
      if (row.checked !== void 0) {
        const check = el.createEl("input", { attr: { type: "checkbox", "aria-label": `Complete item ${i + 1}` } });
        check.checked = row.checked;
        check.onchange = () => {
          this.undo.push(this.model.text());
          undo.disabled = false;
          row.checked = check.checked;
          row.dirty = true;
          this.commit();
        };
      } else el.createSpan({ cls: "tasktime-nested-bullet", text: /^\d/.test(row.marker) ? row.marker : "\u2022" });
      const input = el.createEl("input", { cls: "tasktime-nested-text", attr: { type: "text", "aria-label": `Item ${i + 1}`, placeholder: row.checked === void 0 ? "Bullet text" : "Subtask" } });
      input.value = row.text;
      let edited = false;
      const change = (value) => {
        if (!edited) {
          this.undo.push(this.model.text());
          undo.disabled = false;
          edited = true;
        }
        row.text = value;
        row.dirty = true;
        this.commit();
      };
      input.oninput = () => change(input.value);
      this.suggestions.push(new NoteLinkSuggest(this.app, input, change));
      input.addEventListener("keydown", (event) => {
        var _a2, _b, _c;
        if (event.defaultPrevented || event.isComposing || event.ctrlKey || event.metaKey || event.altKey) return;
        if (event.key === "Tab") {
          const before = this.model.text();
          if (!this.model.indent(i, event.shiftKey)) return;
          event.preventDefault();
          event.stopPropagation();
          const start = input.selectionStart, end = input.selectionEnd;
          this.undo.push(before);
          this.commit();
          this.render(i);
          (_a2 = this.host.querySelectorAll(".tasktime-nested-text")[i]) == null ? void 0 : _a2.setSelectionRange(start, end);
          return;
        }
        if (event.key !== "Enter" || event.shiftKey) return;
        event.preventDefault();
        event.stopPropagation();
        this.undo.push(this.model.text());
        const next2 = this.model.split(i, (_b = input.selectionStart) != null ? _b : row.text.length, (_c = input.selectionEnd) != null ? _c : row.text.length);
        this.commit();
        this.render(next2);
        const field2 = this.host.querySelector(`[data-row="${next2}"] .tasktime-nested-text`);
        field2 == null ? void 0 : field2.setSelectionRange(0, 0);
      });
      const actions = el.createDiv({ cls: "tasktime-nested-row-actions" });
      const button = (label, symbol, fn, disabled = false) => {
        const b = actions.createEl("button", { text: symbol, attr: { "aria-label": `${label} item ${i + 1}`, title: label } });
        b.disabled = disabled;
        b.onclick = fn;
      };
      const previous = this.model.sibling(i, -1), next = this.model.sibling(i, 1);
      button("Move up", "\u2191", () => this.action(() => {
        this.model.move(i, previous);
      }), previous < 0);
      button("Move down", "\u2193", () => this.action(() => {
        this.model.move(i, next, true);
      }), next < 0);
      button("Indent", "\u2192", () => this.action(() => {
        this.model.indent(i);
      }), previous < 0);
      button("Outdent", "\u2190", () => this.action(() => {
        this.model.indent(i, true);
      }), !this.model.depth(i));
      button(row.checked === void 0 ? "Make subtask" : "Make bullet", row.checked === void 0 ? "\u2611" : "\u2022", () => this.action(() => {
        row.checked = row.checked === void 0 ? false : void 0;
        row.dirty = true;
      }));
      button("Remove", "\xD7", () => {
        void this.removeRow(row);
      });
      if (i === focus) input.focus();
    });
  }
  async removeRow(row) {
    let index = this.model.rows.indexOf(row);
    if (index < 0 || this.disposed) return;
    if (this.model.end(index) > index + 1 || row.tail.some((line) => line.trim())) {
      if (!await confirmAction(this.app, "Remove item?", "Remove this item and its nested items and details?", "Remove")) return;
    }
    index = this.model.rows.indexOf(row);
    if (index < 0 || this.disposed) return;
    this.action(() => {
      this.model.rows.splice(index, this.model.end(index) - index);
    });
  }
  bindDrag(grip, list2, from) {
    grip.onpointerdown = (down) => {
      var _a, _b;
      if (down.button !== 0) return;
      down.preventDefault();
      (_a = this.cancelDrag) == null ? void 0 : _a.call(this);
      const doc = grip.ownerDocument;
      let target = -1, after = false, highlight = null;
      let point = down, frame;
      const update = () => {
        var _a2;
        highlight == null ? void 0 : highlight.classList.remove("drop-before", "drop-after");
        highlight = null;
        target = -1;
        const row = (_a2 = doc.elementFromPoint(point.clientX, point.clientY)) == null ? void 0 : _a2.closest(".tasktime-nested-row");
        if (!row || !list2.contains(row)) return;
        const index = Number(row.dataset.row);
        if (index >= from && index < this.model.end(from)) return;
        target = index;
        const rect = row.getBoundingClientRect();
        after = point.clientY > rect.top + rect.height / 2;
        highlight = row;
        row.classList.add(after ? "drop-after" : "drop-before");
      };
      const tick = () => {
        var _a2;
        scrollDragPane(doc.elementFromPoint(point.clientX, point.clientY), point.clientY);
        update();
        frame = (_a2 = doc.defaultView) == null ? void 0 : _a2.requestAnimationFrame(tick);
      };
      const move = (e) => {
        var _a2;
        if (e.pointerId !== down.pointerId) return;
        e.preventDefault();
        point = e;
        update();
        if (frame === void 0) frame = (_a2 = doc.defaultView) == null ? void 0 : _a2.requestAnimationFrame(tick);
      };
      const cleanup = () => {
        var _a2, _b2;
        if (frame !== void 0) (_a2 = doc.defaultView) == null ? void 0 : _a2.cancelAnimationFrame(frame);
        highlight == null ? void 0 : highlight.classList.remove("drop-before", "drop-after");
        doc.removeEventListener("pointermove", move);
        doc.removeEventListener("pointerup", up);
        doc.removeEventListener("pointercancel", cancel);
        doc.removeEventListener("keydown", key3);
        (_b2 = doc.defaultView) == null ? void 0 : _b2.removeEventListener("blur", abort);
        this.cancelDrag = void 0;
      };
      const up = (e) => {
        if (e.pointerId !== down.pointerId) return;
        point = e;
        update();
        cleanup();
        if (target >= 0) this.action(() => {
          this.model.move(from, target, after);
        });
      };
      const abort = () => cleanup();
      const cancel = (e) => {
        if (e.pointerId === down.pointerId) cleanup();
      };
      const key3 = (e) => {
        if (e.key === "Escape") {
          e.preventDefault();
          e.stopPropagation();
          cleanup();
        }
      };
      this.cancelDrag = cleanup;
      doc.addEventListener("pointermove", move, { passive: false });
      doc.addEventListener("pointerup", up);
      doc.addEventListener("pointercancel", cancel);
      doc.addEventListener("keydown", key3);
      (_b = doc.defaultView) == null ? void 0 : _b.addEventListener("blur", abort);
    };
  }
  destroy() {
    var _a;
    this.disposed = true;
    (_a = this.cancelDrag) == null ? void 0 : _a.call(this);
    this.suggestions.forEach((s) => s.destroy());
  }
};

// src/ui/editor-categories.ts
var import_obsidian15 = require("obsidian");
function editorCategoryTitle(initial, rules) {
  const match = activityColor(initial, rules);
  const label = match ? categoryLabel(match) : "";
  const initialName = match && initial.trim() === match.tag ? label + " " + match.tag : initial;
  let generated = match && initialName.trim() === label + " " + match.tag ? label : "";
  return {
    initialName,
    typed() {
      generated = "";
    },
    choose(name, tag) {
      const rule = rules.find((item) => item.tag === tag);
      const base = generated && name.startsWith(generated + " ") ? name.slice(generated.length).trimStart() : name;
      const tagged = withCategory(base, tag, rules);
      const title = compactBlockTitle(tagged.replace(/(?:^|\s)\^[\w-]+$/, ""));
      generated = rule && !title ? categoryLabel(rule) : "";
      return generated ? generated + " " + tagged : tagged;
    }
  };
}
function categoryShortcuts(rules, order, hidden) {
  return quickCategories(rules, order, hidden).slice(0, 3);
}
function renderCategories(editor, rules, shortcuts, choose) {
  const section = editor.createEl("details", { cls: "tasktime-editor-section tasktime-editor-category" });
  section.open = true;
  const summary = section.createEl("summary", { text: "Category" }).createSpan();
  const host = section.createDiv({ cls: "tasktime-editor-details" });
  const trigger = host.createEl("button", {
    cls: "tasktime-category-trigger",
    type: "button",
    attr: { "aria-expanded": "false" }
  });
  if (!shortcuts.length) trigger.addClass("is-wide");
  const dot = trigger.createSpan({ cls: "tasktime-category-dot", attr: { "aria-hidden": "true" } });
  const label = trigger.createSpan();
  (0, import_obsidian15.setIcon)(trigger.createSpan(), "chevron-down");
  const groups = categoryTree(rules);
  const parents = new Map(groups.map(({ rule, ancestors }) => [rule, ancestors]));
  const path = (rule) => {
    var _a;
    return [...(_a = parents.get(rule)) != null ? _a : [], rule].map(categoryLabel).join(" \u203A ");
  };
  const list2 = shortcuts.length ? host.createDiv({ cls: "tasktime-category-shortcuts", attr: { role: "group", "aria-label": "Quick Add shortcuts" } }) : void 0;
  const buttons = list2 ? shortcuts.map((rule) => {
    const button = list2.createEl("button", { text: categoryLabel(rule), attr: { type: "button", title: rule.tag } });
    button.setAttribute("aria-label", path(rule));
    addCategoryIcon(button, rule.icon);
    button.style.setProperty("--tt-tint", rule.color);
    button.onclick = () => choose(button.getAttribute("aria-pressed") === "true" ? "" : rule.tag);
    return { button, rule };
  }) : [];
  let selected2;
  const sheet = () => {
    var _a;
    return (_a = host.closest) == null ? void 0 : _a.call(host, ".tasktime-sheet-host");
  };
  let panel;
  const close = () => {
    var _a;
    (_a = sheet()) == null ? void 0 : _a.removeClass("tasktime-category-open");
    panel == null ? void 0 : panel.remove();
    panel = void 0;
    trigger.setAttribute("aria-expanded", "false");
  };
  section.ontoggle = () => {
    if (!section.open) close();
  };
  const expanded = /* @__PURE__ */ new Set();
  trigger.onclick = () => {
    var _a, _b;
    if (panel) return close();
    trigger.setAttribute("aria-expanded", "true");
    const picker = host.createDiv({ cls: "tasktime-category-options" });
    panel = picker;
    (_a = sheet()) == null ? void 0 : _a.addClass("tasktime-category-open");
    const search = picker.createEl("input", {
      type: "search",
      placeholder: "Find category",
      attr: { "aria-label": "Find category" }
    });
    const results = picker.createDiv({ cls: "tasktime-category-results" });
    const empty = picker.createDiv({ cls: "tasktime-hint", text: "No matching categories", attr: { role: "status" } });
    const option = (rule, container = results) => {
      var _a2, _b2;
      const name = rule ? path(rule) : "None";
      const button = container.createEl("button", { type: "button", attr: {
        "aria-label": name,
        "aria-pressed": String(selected2 === rule),
        title: (_a2 = rule == null ? void 0 : rule.tag) != null ? _a2 : "Clear category"
      } });
      if (rule) {
        button.style.setProperty("--tt-tint", rule.color);
        button.toggleClass("is-child", !!((_b2 = parents.get(rule)) == null ? void 0 : _b2.length));
        if (!addCategoryIcon(button, rule.icon)) button.createSpan({ cls: "tasktime-category-dot" });
      } else (0, import_obsidian15.setIcon)(button.createSpan(), "circle-slash");
      button.createSpan({ text: rule ? categoryLabel(rule) : name });
      if (selected2 === rule) (0, import_obsidian15.setIcon)(button.createSpan({ cls: "tasktime-category-check" }), "check");
      button.onclick = () => {
        var _a3;
        close();
        choose((_a3 = rule == null ? void 0 : rule.tag) != null ? _a3 : "");
        trigger.focus({ preventScroll: true });
      };
      return button;
    };
    const none = option();
    const searching = /* @__PURE__ */ new Set();
    const rows2 = groups.map(({ rule, children, ancestors }) => {
      const row = children.length || !ancestors.length ? results.createDiv({ cls: "tasktime-category-parent" }) : void 0;
      const fold = children.length ? row == null ? void 0 : row.createEl("button", {
        type: "button",
        cls: "tasktime-category-disclosure",
        attr: { "aria-label": "Subcategories of " + categoryLabel(rule) }
      }) : void 0;
      const button = option(rule, row);
      const host2 = row != null ? row : button;
      host2.style.setProperty("--tt-level", String(ancestors.length));
      if (fold) {
        (0, import_obsidian15.setIcon)(fold, "chevron-right");
        fold.onclick = () => {
          const open = search.value.trim() ? searching : expanded;
          if (open.has(rule)) open.delete(rule);
          else open.add(rule);
          refresh();
        };
      }
      return { rule, ancestors, host: host2, fold, text: (path(rule) + " " + rule.tag).toLowerCase() };
    });
    function refresh() {
      const query = search.value.trim().toLowerCase();
      const open = query ? searching : expanded;
      none.hidden = !!query;
      const found = /* @__PURE__ */ new Set();
      for (const row of rows2) {
        if (!row.text.includes(query)) continue;
        found.add(row.rule);
        for (const parent of row.ancestors) found.add(parent);
      }
      for (const { host: host2, fold, rule, ancestors } of rows2) {
        host2.hidden = !found.has(rule) || ancestors.some((parent) => !open.has(parent));
        fold == null ? void 0 : fold.setAttribute("aria-expanded", String(open.has(rule)));
      }
      empty.hidden = !query || found.size > 0;
    }
    refresh();
    search.oninput = () => {
      for (const { rule } of rows2) searching.add(rule);
      refresh();
      results.scrollTop = 0;
    };
    picker.onkeydown = (e) => {
      var _a2;
      if (e.isComposing || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
      e.preventDefault();
      const options = [search, ...Array.from(results.querySelectorAll("button:not([hidden])")).filter((button) => !button.closest("[hidden]"))];
      const index = options.findIndex((el) => el === e.target);
      (_a2 = options[index + (e.key === "ArrowDown" ? 1 : -1)]) == null ? void 0 : _a2.focus();
    };
    if (mobileUI(host.ownerDocument)) {
      const form = host.closest(".tasktime-editor");
      if (form) pinSearch(form, picker, search);
      results.prepend(empty);
    } else search.focus({ preventScroll: true });
    picker.scrollIntoView({ block: "nearest" });
    (_b = results.querySelector('[aria-pressed="true"]')) == null ? void 0 : _b.scrollIntoView({ block: "nearest" });
  };
  host.addEventListener("focusout", (e) => {
    if (panel && e.relatedTarget && !host.contains(e.relatedTarget)) close();
  });
  return (name) => {
    var _a, _b, _c;
    close();
    const match = activityColor(name, rules);
    if (match && match !== selected2) {
      for (const parent of (_a = parents.get(match)) != null ? _a : []) expanded.add(parent);
    }
    selected2 = match;
    summary.setText(selected2 ? " \xB7 " + path(selected2) : " \xB7 None");
    trigger.value = (_b = selected2 == null ? void 0 : selected2.tag) != null ? _b : "";
    trigger.title = selected2 ? path(selected2) : "Choose a category";
    label.setText(selected2 ? path(selected2) : "None");
    dot.style.setProperty("--tt-tint", (_c = selected2 == null ? void 0 : selected2.color) != null ? _c : "var(--text-faint)");
    for (const { rule, button } of buttons) button.setAttribute("aria-pressed", String(rule === selected2));
  };
}

// src/ui/modal.ts
var import_obsidian16 = require("obsidian");
var ActivityModal = class extends import_obsidian16.Modal {
  constructor(app, plugin, date, existing, preset, onSaved, onClosed, weekly = false, series) {
    var _a, _b, _c, _d, _e, _f, _g, _h, _i, _j, _k;
    super(app);
    this.plugin = plugin;
    this.date = date;
    this.existing = existing;
    this.onSaved = onSaved;
    this.onClosed = onClosed;
    this.weekly = weekly;
    this.series = series;
    this.saving = false;
    this.scope = new import_obsidian16.Scope(this.scope);
    this.scope.register([], "Escape", (event) => {
      const trigger = this.contentEl.querySelector('.tasktime-category-trigger[aria-expanded="true"]');
      if (!trigger || event.isComposing) return;
      event.preventDefault();
      event.stopPropagation();
      trigger.click();
      trigger.focus();
      return false;
    });
    this.nested = this.originalNested = (_c = (_a = existing == null ? void 0 : existing.repeat) == null ? void 0 : _a.nested) != null ? _c : nestedDraft((_b = existing == null ? void 0 : existing.raw) != null ? _b : []);
    if (!existing && (preset == null ? void 0 : preset.nested)) this.nested = preset.nested;
    this.name = (_e = (_d = existing == null ? void 0 : existing.name) != null ? _d : preset == null ? void 0 : preset.name) != null ? _e : "";
    this.allDay = existing ? !!existing.allDay : (_f = preset == null ? void 0 : preset.allDay) != null ? _f : false;
    this.done = !!(existing == null ? void 0 : existing.done);
    this.event = existing ? !!existing.plainBullet : !weekly && ((_g = preset == null ? void 0 : preset.plainBullet) != null ? _g : newEntryType(plugin.data) === "event");
    const start = (_i = (_h = existing == null ? void 0 : existing.start) != null ? _h : preset == null ? void 0 : preset.start) != null ? _i : 9 * 60;
    this.duration = String((_k = (_j = existing == null ? void 0 : existing.duration) != null ? _j : preset == null ? void 0 : preset.duration) != null ? _k : 30);
    this.selectedDate = date;
    this.selectedTime = !existing && !!(preset == null ? void 0 : preset.fromSelection);
    this.start = toTime(start);
  }
  onOpen() {
    var _a, _b, _c, _d, _e, _f;
    this.contentEl.addClass("tasktime-dialog", "tasktime-editor");
    const { contentEl } = this;
    const mobile = mobileUI(contentEl.ownerDocument);
    (_a = this.editorEvents) == null ? void 0 : _a.abort();
    this.editorEvents = new AbortController();
    const { signal } = this.editorEvents;
    (_b = this.releaseSheet) == null ? void 0 : _b.call(this);
    (_c = this.noteSuggest) == null ? void 0 : _c.destroy();
    (_d = this.nestedEditor) == null ? void 0 : _d.destroy();
    contentEl.empty();
    const header = contentEl.createEl("h3");
    const item = this.existing;
    const canTime = () => !this.weekly && !this.series && this.plugin.data.activityTimerEnabled && !this.plugin.activityTimer.active && !!item && currentTimerTask(this.date, item, /* @__PURE__ */ new Date());
    const canFocus = () => !this.weekly && !this.series && !!item && currentFocusTask(this.date, item, /* @__PURE__ */ new Date());
    const showFocus = canFocus();
    const heading2 = showFocus ? header.createSpan() : header;
    let focusButton;
    let timer;
    let submit;
    let typeSetting;
    let typePicker;
    let allDayToggle;
    let scheduleSection;
    let refreshSchedule;
    let completedSetting;
    let prioritySetting;
    let syncPriority;
    const updateType = () => {
      var _a2;
      const event = this.event && !this.allDay;
      const priority = !!prioritySetting && !event;
      advanced.toggle(priority || repeatEnabled);
      advancedTitle.setText(priority && repeatEnabled ? "Priority and repeat" : priority ? "Priority" : "Repeat");
      prioritySetting == null ? void 0 : prioritySetting.settingEl.toggle(!event);
      typePicker == null ? void 0 : typePicker.setValue(event ? "event" : "task");
      typeSetting == null ? void 0 : typeSetting.setDesc(event && ((_a2 = this.existing) == null ? void 0 : _a2.done) ? "Saving as an event removes the completed checkbox." : "");
      if (typeSetting) completedSetting == null ? void 0 : completedSetting.settingEl.toggle(!event);
      const kind = event ? "event" : this.weekly ? "weekly task" : "task";
      if (this.series) {
        heading2.textContent = "Edit this and following occurrences";
        submit.setButtonText("Update series");
        return;
      }
      heading2.textContent = `${this.existing ? "Edit" : "Add"} ${kind}`;
      submit.setButtonText(this.existing ? "Save" : `Add ${kind}`);
    };
    let nameInput = null;
    let syncCategory;
    const updateName = (value) => {
      var _a2;
      (_a2 = this.clearError) == null ? void 0 : _a2.call(this);
      this.name = value;
      syncPriority == null ? void 0 : syncPriority();
      syncCategory == null ? void 0 : syncCategory(value);
    };
    const rules = enabledActivityColors(this.plugin.data);
    const categoryTitle2 = editorCategoryTitle(this.name, rules ? this.plugin.data.activityColors : []);
    this.name = categoryTitle2.initialName;
    const actions = showFocus ? header.createSpan({ cls: "tasktime-editor-live-actions" }) : void 0;
    if (item && actions) {
      header.addClass("tasktime-editor-timer-heading");
      focusButton = actions.createEl("button", {
        cls: "tasktime-editor-focus",
        type: "button",
        attr: { "aria-label": "Open focus mode", title: "Show the scheduled countdown" }
      });
      (0, import_obsidian16.setIcon)(focusButton.createSpan(), "focus");
      focusButton.createSpan({ text: "Focus mode" });
      focusButton.onclick = () => {
        var _a2;
        if (this.saving) return;
        if (!canFocus()) {
          actions.hide();
          new import_obsidian16.Notice("This activity is no longer in progress.");
          return;
        }
        if (this.hasEdits(item, categoryTitle2.initialName) || ((_a2 = this.repeats) == null ? void 0 : _a2.enabled)) {
          new import_obsidian16.Notice("Save your changes before opening Focus mode.");
          return;
        }
        this.close();
        this.plugin.openFocus(item.id);
      };
    }
    if (item && actions && canTime()) {
      timer = actions.createEl("button", { cls: "tasktime-editor-timer", type: "button" });
      (0, import_obsidian16.setIcon)(timer.createSpan(), "timer");
      timer.createSpan({ text: timerLabels.setup });
      timer.onclick = async () => {
        var _a2;
        if (this.saving) return;
        if (!canTime()) {
          timer == null ? void 0 : timer.hide();
          new import_obsidian16.Notice("This entry is no longer available for timing.");
          return;
        }
        if (this.hasEdits(item, categoryTitle2.initialName) || ((_a2 = this.repeats) == null ? void 0 : _a2.enabled)) {
          new import_obsidian16.Notice("Save your changes and reopen the entry before starting a timer.");
          return;
        }
        row.controlEl.inert = contentEl.inert = true;
        try {
          await this.plugin.activityTimer.fromEditor(item, () => {
            if (signal.aborted || !header.isConnected) return;
            this.releaseEditor();
            this.containerEl.removeClass("tasktime-sheet-host");
            this.modalEl.removeClass("tasktime-sheet");
            contentEl.removeClass("tasktime-editor");
            contentEl.inert = false;
            contentEl.scrollTop = 0;
            return this;
          });
        } catch (e) {
          new import_obsidian16.Notice("Could not prepare the timer. Try again.");
        } finally {
          if (!signal.aborted) row.controlEl.inert = contentEl.inert = false;
        }
      };
    }
    const typeName = (value) => {
      categoryTitle2.typed();
      updateName(value);
    };
    const title = contentEl.createDiv({ cls: "tasktime-editor-title" });
    new import_obsidian16.Setting(title).setName("Name").addText((t) => {
      nameInput = t;
      t.setPlaceholder("Deep work").setValue(this.name).onChange(typeName);
      this.noteSuggest = new NoteLinkSuggest(this.app, t.inputEl, typeName, () => this.plugin.notePath(this.weekly ? weeklyKey(this.date) : this.selectedDate));
      if (!mobile || !this.name) window.setTimeout(() => {
        if (t.inputEl.isConnected) t.inputEl.focus();
      }, 0);
    }).settingEl.addClass("tasktime-primary-field");
    const identity = contentEl.createDiv({ cls: "tasktime-editor-identity" });
    const canChooseType = this.existing ? !this.allDay : !this.weekly;
    if (canChooseType && this.plugin.data.timedTaskFormat === "mixed") {
      typeSetting = new import_obsidian16.Setting(identity).setName("Type").addDropdown((dd) => {
        typePicker = dd;
        dd.addOption("task", "Task").addOption("event", "Event").onChange((value) => {
          this.event = value === "event";
          if (this.event && this.allDay) {
            this.allDay = false;
            allDayToggle == null ? void 0 : allDayToggle.setValue(false);
            if (scheduleSection) scheduleSection.open = true;
            refreshSchedule == null ? void 0 : refreshSchedule();
          }
          updateType();
        });
      });
      typeSetting.settingEl.addClass("tasktime-primary-field");
    }
    if (!this.series && this.existing && (!this.existing.plainBullet || typeSetting)) {
      completedSetting = new import_obsidian16.Setting(identity).setName("Completed").addToggle((toggle) => toggle.setValue(this.done).onChange((done) => {
        this.done = done;
        focusButton == null ? void 0 : focusButton.toggle(!done && canFocus());
        timer == null ? void 0 : timer.toggle(!done && canTime());
      }));
    }
    if (rules == null ? void 0 : rules.length) {
      const { quickCategoryOrder, hiddenQuickCategories } = this.plugin.data;
      const shortcuts = categoryShortcuts(rules, quickCategoryOrder, hiddenQuickCategories);
      syncCategory = renderCategories(contentEl, rules, shortcuts, (tag) => {
        var _a2;
        updateName(categoryTitle2.choose(this.name, tag));
        nameInput == null ? void 0 : nameInput.setValue(this.name);
        (_a2 = this.noteSuggest) == null ? void 0 : _a2.refreshLabel();
      });
      syncCategory(this.name);
    }
    if (this.weekly) contentEl.createEl("p", { cls: "tasktime-hint", text: `Week of ${this.date} \xB7 ${this.plugin.data.weeklyTaskHeading}. Save to the weekly note; schedule on a day later.` });
    if (!this.weekly) {
      scheduleSection = contentEl.createEl("details", { cls: "tasktime-editor-section tasktime-editor-when" });
      scheduleSection.open = !this.selectedTime;
      const when = scheduleSection.createEl("summary");
      const schedule = scheduleSection.createDiv({ cls: "tasktime-editor-schedule" });
      const dateRow = schedule.createDiv({ cls: "tasktime-editor-date" });
      new import_obsidian16.Setting(dateRow).setName("Date").setDesc(this.series ? "First date of the new schedule. Earlier dates stay unchanged." : "").addText((t) => {
        t.inputEl.type = "date";
        t.setValue(this.selectedDate).onChange((value) => {
          var _a2;
          this.selectedDate = value;
          refreshSchedule == null ? void 0 : refreshSchedule();
          (_a2 = this.repeats) == null ? void 0 : _a2.refresh();
        });
      });
      const timing = schedule.createDiv({ cls: "tasktime-editor-timing" });
      refreshSchedule = () => {
        timing.toggle(!this.allDay);
        const from = toMinutes(this.start), minutes = Number(this.duration);
        const format = this.plugin.data.clockFormat;
        const end = from + minutes === 1440 ? "midnight" : formatClock(from + minutes, format);
        const range3 = this.allDay ? "All-day" : validActivityInput(this.selectedDate, from, minutes) ? formatClock(from, format) + "\u2013" + end + " \xB7 " + formatDuration(minutes) : "Check schedule";
        when.setText("Schedule \xB7 " + (this.selectedDate || "Choose date") + " \xB7 " + range3);
      };
      if (!this.existing) {
        new import_obsidian16.Setting(dateRow).setName("All-day").addToggle((toggle) => {
          allDayToggle = toggle;
          toggle.setValue(this.allDay).onChange((value) => {
            this.allDay = value;
            refreshSchedule == null ? void 0 : refreshSchedule();
            updateType();
          });
        });
      }
      refreshSchedule();
      if (!this.existing || !this.allDay) {
        renderDurationFields(timing, this.plugin.data.clockFormat, this.start, this.duration, (start, duration2) => {
          var _a2;
          (_a2 = this.clearError) == null ? void 0 : _a2.call(this);
          this.start = start;
          this.duration = duration2;
          refreshSchedule == null ? void 0 : refreshSchedule();
        });
      }
    }
    const repeatEnabled = !this.weekly && this.plugin.data.repeatsEnabled;
    const advanced = contentEl.createEl("details", { cls: "tasktime-editor-section tasktime-editor-advanced" });
    const advancedTitle = advanced.createEl("summary");
    advanced.open = !!this.series || !!((_e = this.existing) == null ? void 0 : _e.repeat) || !this.selectedTime && this.plugin.data.prioritiesEnabled && !this.event && !!priorityChoice(this.name, this.plugin.data.priorityTags);
    if (this.plugin.data.prioritiesEnabled) {
      const { priorityTags: tags, priorityFormat } = this.plugin.data;
      prioritySetting = new import_obsidian16.Setting(advanced).setName("Priority").addDropdown((dd) => {
        dd.addOption("", "None");
        if (priorityFormat !== "emoji") for (const level2 of ["high", "medium", "low"]) {
          if (tags[level2]) dd.addOption(level2, level2[0].toUpperCase() + level2.slice(1) + " \xB7 " + tags[level2]);
        }
        if (priorityFormat !== "tags") for (const [level2, emoji] of Object.entries(TASKS_EMOJIS)) {
          dd.addOption(emoji, emoji + " " + level2[0].toUpperCase() + level2.slice(1));
        }
        let current;
        syncPriority = () => {
          var _a2;
          const choice = priorityChoice(this.name, tags);
          current == null ? void 0 : current.remove();
          current = void 0;
          if (choice && priorityFormat !== "both" && !Array.from(dd.selectEl.options).some((option) => option.value === choice.value)) {
            current = dd.selectEl.createEl("option", { text: "Current \xB7 " + choice.level, value: choice.value });
            current.disabled = true;
          }
          dd.setValue((_a2 = choice == null ? void 0 : choice.value) != null ? _a2 : "");
        };
        syncPriority();
        dd.onChange((value) => {
          var _a2;
          updateName(withPriority(this.name, value, tags));
          nameInput == null ? void 0 : nameInput.setValue(this.name);
          (_a2 = this.noteSuggest) == null ? void 0 : _a2.refreshLabel();
        });
      });
    }
    if (repeatEnabled) {
      if (this.series) {
        const { rule, snapshot, date } = this.series;
        const chain = history(snapshot.rules, rule);
        const saved = chain.flatMap((r) => [...r.generated]).filter((d) => d >= date).length;
        const skips = chain.flatMap((r) => [...r.skipped]).filter((d) => d >= date).length;
        advanced.createEl("p", { cls: "tasktime-hint", text: "Replace the schedule from " + date + " \xB7 " + saved + " saved and " + skips + " skipped dates will stay unchanged." });
        this.repeats = new RepeatEditor(advanced, () => this.selectedDate, dayCodes.indexOf(rule.weekStart), remainingPattern(rule, date));
      } else if ((_f = this.existing) == null ? void 0 : _f.repeat) {
        const occurrence = this.existing;
        new import_obsidian16.Setting(advanced).setName("This occurrence").setDesc(this.existing.repeat.description).addButton((b) => b.setButtonText("Edit this and following\u2026").onClick(() => {
          if (this.saving) return;
          void this.switchScope(occurrence);
        }));
      } else if (this.plugin.data.repeatNotePath) {
        this.repeats = new RepeatEditor(advanced, () => this.selectedDate, this.plugin.data.weekStartsOn, void 0, false, !!this.existing);
      } else advanced.createEl("p", { cls: "tasktime-hint", text: "To repeat, choose or create a rules note in TaskTime settings." });
    }
    const children = contentEl.createEl("details", { cls: "tasktime-editor-section tasktime-editor-children" });
    children.open = !!this.nested.trim();
    const summary = children.createEl("summary");
    const countItems = () => {
      var _a2;
      const count = (_a2 = this.nestedEditor) == null ? void 0 : _a2.itemCount;
      summary.setText("Subtasks and notes" + (count ? " \xB7 " + count : ""));
    };
    this.nestedEditor = new NestedEditor(this.app, children.createDiv({ cls: "tasktime-nested-editor" }), this.nested, (value) => {
      this.nested = value;
      countItems();
    });
    countItems();
    const saveError = contentEl.createDiv({ cls: "tasktime-editor-error", attr: { role: "alert" } });
    let alert = saveError;
    let invalid;
    this.clearError = () => {
      if (alert !== saveError) alert.remove();
      saveError.empty();
      alert = saveError;
      invalid == null ? void 0 : invalid.removeClass("is-invalid");
      invalid = void 0;
    };
    this.showError = (field2, message) => {
      var _a2, _b2;
      (_a2 = this.clearError) == null ? void 0 : _a2.call(this);
      if (field2 === "advanced") advanced.open = true;
      if (scheduleSection && (field2 === "date" || field2 === "timing")) scheduleSection.open = true;
      const target = field2 === "save" ? contentEl : (_b2 = contentEl.querySelector(".tasktime-editor-" + field2)) != null ? _b2 : contentEl;
      if (target !== contentEl) {
        invalid = target;
        target.addClass("is-invalid");
        alert = target.createDiv({ cls: "tasktime-editor-error", attr: { role: "alert" } });
      }
      alert.setText(message);
      alert.scrollIntoView({ block: "nearest" });
    };
    contentEl.addEventListener("input", () => {
      var _a2;
      return (_a2 = this.clearError) == null ? void 0 : _a2.call(this);
    }, { signal });
    contentEl.addEventListener("change", () => {
      var _a2;
      return (_a2 = this.clearError) == null ? void 0 : _a2.call(this);
    }, { signal });
    const row = new import_obsidian16.Setting(contentEl);
    row.settingEl.addClass("tasktime-editor-actions");
    if (this.existing && !this.series) row.addButton((b) => {
      var _a2;
      return b.setButtonText(((_a2 = this.existing) == null ? void 0 : _a2.repeat) ? "Skip" : "Delete").setDestructive().onClick(() => void this.remove());
    });
    row.addButton((b) => {
      b.setButtonText("Cancel").onClick(() => this.close());
      if (mobile) row.controlEl.prepend(b.buttonEl);
    });
    row.addButton((b) => {
      submit = b.setCta().onClick(() => void this.save());
      if (mobile) row.controlEl.prepend(b.buttonEl);
    });
    updateType();
    this.setBusy = (busy) => {
      submit.setDisabled(busy);
      contentEl.inert = busy;
      if (busy) submit.setButtonText("Saving\u2026");
      else updateType();
    };
    if (mobile) {
      row.controlEl.removeClass("setting-item-control");
      this.releaseSheet = presentTaskSheet(this, row.controlEl);
      row.settingEl.remove();
    } else row.setDesc("Ctrl / \u2318 + Enter to save");
    contentEl.addEventListener("keydown", (event) => {
      if (event.defaultPrevented || event.isComposing || event.repeat || this.saving) return;
      if (event.key === "Escape") {
        event.stopPropagation();
        event.preventDefault();
        this.close();
        return;
      }
      const plain = !event.altKey && !event.shiftKey && event.target === (nameInput == null ? void 0 : nameInput.inputEl);
      if (event.key === "Enter" && (event.metaKey || event.ctrlKey || plain)) {
        event.preventDefault();
        void this.save();
      }
    }, { signal });
  }
  hasEdits(item, initialName) {
    return this.name !== initialName || this.nested !== this.originalNested || this.selectedDate !== this.date || this.done !== !!item.done || this.event !== !!item.plainBullet || this.start !== toTime(item.start) || Number(this.duration) !== item.duration;
  }
  async switchScope(item) {
    if (this.hasEdits(item, item.name) && !await confirmAction(
      this.app,
      "Switch to the series template?",
      "Discard unsaved edits to this occurrence and open the series template?",
      "Switch"
    )) return;
    this.close();
    await this.plugin.editFollowing(item);
  }
  fail(field2, message) {
    if (this.showError) this.showError(field2, message);
    else new import_obsidian16.Notice(message);
    return null;
  }
  build(copyDate) {
    var _a, _b;
    if (!validActivityInput(this.selectedDate, 0, 10)) {
      return this.fail("date", "Choose a valid date.");
    }
    const name = this.name.trim();
    if (!name) {
      return this.fail("title", "Give the activity a name.");
    }
    if (this.allDay) return { name, start: 0, duration: 0, allDay: true };
    const start = toMinutes(this.start);
    const duration2 = Number(this.duration);
    if (!validActivityInput(this.selectedDate, start, duration2)) {
      return this.fail("timing", "Choose a start and at least 10 whole minutes, ending by midnight.");
    }
    const sameSlot = this.selectedDate === this.date && ((_a = this.existing) == null ? void 0 : _a.start) === start && this.existing.duration === duration2;
    if (!this.series && !this.weekly && !sameSlot) {
      const clash = findOverlap(this.plugin.getPlan(copyDate), start, duration2, copyDate === this.date ? (_b = this.existing) == null ? void 0 : _b.id : void 0);
      if (clash) {
        return this.fail("timing", `Overlaps with \u201C${clash.name}\u201D. Choose another time.`);
      }
    }
    return { name, start, duration: duration2, allDay: false, ...this.event || this.existing ? { plainBullet: this.event } : {} };
  }
  async save() {
    var _a, _b, _c;
    if (this.saving) return;
    (_a = this.clearError) == null ? void 0 : _a.call(this);
    let ok;
    try {
      ok = await this.writeDraft();
    } catch (error) {
      this.fail("save", "Could not save. " + (error instanceof Error ? error.message : String(error)));
    } finally {
      if (this.saving) (_b = this.setBusy) == null ? void 0 : _b.call(this, false);
      this.saving = false;
    }
    if (ok === false) this.fail("save", "Not saved. Your changes are still here. Review them and try again.");
    if (ok) {
      this.close();
      (_c = this.onSaved) == null ? void 0 : _c.call(this);
    }
  }
  async writeDraft() {
    var _a, _b;
    let pattern;
    try {
      pattern = (_a = this.repeats) == null ? void 0 : _a.pattern();
    } catch (error) {
      this.fail("advanced", error instanceof Error ? error.message : String(error));
      return;
    }
    const built = this.build(pattern && !this.existing ? pattern.firstDate : this.selectedDate);
    if (!built) return;
    if (!this.series && pattern && this.existing && this.date !== this.selectedDate) {
      this.fail("advanced", "Move this entry to its new date before making it repeat.");
      return;
    }
    const nested = this.nested === this.originalNested ? [] : [this.nested];
    const edited = this.existing ? { ...this.existing, ...built, done: !built.plainBullet && this.done } : void 0;
    if (this.series && (!pattern || !edited)) {
      this.fail("advanced", "Repeat settings changed. Reopen Manage repeats.");
      return;
    }
    this.saving = true;
    (_b = this.setBusy) == null ? void 0 : _b.call(this, true);
    return this.series && pattern && edited ? await this.plugin.reviseSeries(this.series, this.selectedDate, pattern, edited, ...nested) : pattern ? await this.plugin.startSeries(this.selectedDate, edited != null ? edited : { ...built, id: "" }, pattern, ...nested) : this.weekly ? edited ? await this.plugin.saveWeeklyTask(this.date, edited, ...nested) : await this.plugin.addWeeklyTask(this.date, built.name, ...nested) : edited ? await this.plugin.saveActivityEdit(this.date, this.selectedDate, edited, ...nested) : await this.plugin.addActivity(this.selectedDate, built, ...nested);
  }
  async remove() {
    if (this.saving || !this.existing) return;
    this.saving = true;
    try {
      if (this.existing.repeat) {
        if (await this.plugin.skipOccurrence(this.existing)) this.close();
        return;
      }
      const kind = this.existing.plainBullet ? "event" : "task";
      if (!await confirmAction(this.app, `Delete ${kind}?`, `Delete this ${kind} and its nested items from its ${this.weekly ? "weekly" : "daily"} note?`)) return;
      const ok = this.weekly ? await this.plugin.deleteWeeklyTask(this.date, this.existing.id) : await this.plugin.deleteActivity(this.date, this.existing.id);
      if (ok) this.close();
    } finally {
      this.saving = false;
    }
  }
  releaseEditor() {
    var _a, _b, _c, _d, _e, _f;
    if ((_a = this.editorEvents) == null ? void 0 : _a.signal.aborted) return;
    (_b = this.editorEvents) == null ? void 0 : _b.abort();
    (_c = this.releaseSheet) == null ? void 0 : _c.call(this);
    this.releaseSheet = void 0;
    (_d = this.noteSuggest) == null ? void 0 : _d.destroy();
    (_e = this.nestedEditor) == null ? void 0 : _e.destroy();
    this.contentEl.empty();
    (_f = this.onClosed) == null ? void 0 : _f.call(this);
  }
  onClose() {
    this.releaseEditor();
  }
};

// src/ui/repeat-rule-modal.ts
var import_obsidian17 = require("obsidian");
var RepeatRuleModal = class extends import_obsidian17.Modal {
  constructor(app, first, path, saveRule, defaultType, showNotifications = true) {
    super(app);
    this.first = first;
    this.path = path;
    this.saveRule = saveRule;
    this.defaultType = defaultType;
    this.showNotifications = showNotifications;
  }
  onOpen() {
    this.contentEl.addClass("tasktime-dialog");
    const root = this.contentEl;
    root.createEl("h3", { text: "Create repeat rule" });
    root.createEl("p", { cls: "tasktime-hint", text: "Append to " + this.path + ". No Daily Notes will be created." });
    let name = "", id = "", date = dateKey(/* @__PURE__ */ new Date()), kind = this.defaultType, start = "09:00", end = "09:30", nested = "";
    let saving = false;
    const suggestId = () => name.toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 80).replace(/^-|-$/g, "");
    const idField = new import_obsidian17.Setting(root).setName("Rule ID").setDesc("Unique within this note. Leave blank to use the suggested ID.");
    let idInput;
    idField.addText((t) => {
      idInput = t.inputEl;
      t.setPlaceholder("team-meeting").onChange((value) => {
        id = value.trim();
      });
    });
    new import_obsidian17.Setting(root).setClass("tasktime-primary-field").setName("Name").addText((t) => {
      const update = (value) => {
        name = value.trim();
        idInput.placeholder = suggestId() || "Enter a rule ID";
      };
      t.setPlaceholder("Team meeting").onChange(update);
      this.suggest = new NoteLinkSuggest(this.app, t.inputEl, update, () => this.path);
    });
    new import_obsidian17.Setting(root).setName("Start date").addText((t) => {
      t.inputEl.type = "date";
      t.setValue(date).onChange((value) => {
        date = value;
        repeat.refresh();
      });
    });
    new import_obsidian17.Setting(root).setClass("tasktime-primary-field").setName("Type").addDropdown((dd) => dd.addOption("task", "Task").addOption("event", "Event").addOption("all", "All-day task").setValue(kind).onChange((value) => {
      kind = value;
      time.settingEl.toggle(value !== "all");
    }));
    const time = new import_obsidian17.Setting(root).setName("Time").addText((t) => {
      t.inputEl.type = "time";
      t.inputEl.setAttribute("aria-label", "Start time");
      t.setValue(start).onChange((value) => {
        start = value;
      });
    }).addText((t) => {
      t.inputEl.type = "time";
      t.inputEl.setAttribute("aria-label", "End time");
      t.setValue(end).onChange((value) => {
        end = value;
      });
    });
    const repeat = new RepeatEditor(root, () => date, this.first, void 0, true);
    new import_obsidian17.Setting(root).setName("Subtasks and notes");
    this.children = new NestedEditor(this.app, root.createDiv({ cls: "tasktime-nested-editor" }), "", (value) => {
      nested = value;
    });
    const save = async () => {
      if (saving) return;
      const key3 = id || suggestId();
      if (!name) {
        new import_obsidian17.Notice("Enter a name.");
        return;
      }
      if (!ruleId.test(key3)) {
        new import_obsidian17.Notice("Use up to 80 letters, digits, underscores or hyphens. Start with a letter or digit.");
        return;
      }
      const allDay = kind === "all";
      const minutes = allDay ? 0 : toMinutes(start);
      const duration2 = allDay ? 0 : (end === "00:00" ? 1440 : toMinutes(end)) - minutes;
      if (!validActivityInput(date, minutes, allDay ? 10 : duration2)) {
        new import_obsidian17.Notice("Choose a valid start date and a time range of at least 10 minutes ending by midnight.");
        return;
      }
      saving = true;
      try {
        const pattern = repeat.pattern();
        if (!pattern) throw new Error("Choose a repeat schedule.");
        if (await this.saveRule({ id: key3, date }, pattern, { name, start: minutes, duration: duration2, allDay, plainBullet: kind === "event" }, nested)) {
          this.close();
          if (this.showNotifications) new import_obsidian17.Notice("Added " + key3 + " to " + this.path);
        }
      } catch (error) {
        new import_obsidian17.Notice(error instanceof Error ? error.message : String(error));
      } finally {
        saving = false;
      }
    };
    new import_obsidian17.Setting(root).addButton((b) => b.setButtonText("Cancel").onClick(() => this.close())).addButton((b) => b.setButtonText("Create rule").setCta().onClick(() => void save()));
  }
  onClose() {
    var _a, _b;
    (_a = this.suggest) == null ? void 0 : _a.destroy();
    (_b = this.children) == null ? void 0 : _b.destroy();
    this.contentEl.empty();
  }
};

// src/ui/planner/icon-button.ts
var import_obsidian18 = require("obsidian");
function plannerTooltip(element, text) {
  var _a;
  if (!((_a = element.closest) == null ? void 0 : _a.call(element, ".tasktime-no-tooltips"))) (0, import_obsidian18.setTooltip)(element, text);
}
function iconButton(nav, icon, label, onClick, tooltip = true) {
  const b = nav.createEl("button", { cls: "clickable-icon tasktime-icon-button", attr: { type: "button", "aria-label": label } });
  (0, import_obsidian18.setIcon)(b, icon);
  b.onclick = onClick;
  if (tooltip) plannerTooltip(b, label);
  return b;
}
function oncePerOpening(action) {
  let handled = false;
  return () => {
    if (handled) return;
    handled = true;
    action();
  };
}
var active2 = /* @__PURE__ */ new WeakMap();
var dismissed = /* @__PURE__ */ new WeakMap();
function bindMenuTap(trigger, begin, toggle) {
  let press;
  let handled = false;
  const cancel = () => {
    press = void 0;
  };
  const moved = (point) => !press || Math.hypot(point.clientX - press.x, point.clientY - press.y) > 12;
  const finish = (event) => {
    cancel();
    if (event.cancelable) event.preventDefault();
    toggle();
  };
  trigger.addEventListener("pointerdown", (event) => {
    begin();
    handled = event.pointerType === "touch";
    cancel();
    if (!handled || !event.isPrimary) return;
    if (event.cancelable) event.preventDefault();
    press = { id: event.pointerId, x: event.clientX, y: event.clientY, touch: false };
  });
  trigger.addEventListener("pointermove", (event) => {
    if (press && !press.touch && moved(event)) cancel();
  });
  trigger.addEventListener("pointercancel", cancel);
  trigger.addEventListener("pointerup", (event) => {
    if (!press || press.touch || event.pointerId !== press.id) return;
    if (moved(event)) cancel();
    else finish(event);
  });
  trigger.addEventListener("touchstart", (event) => {
    if (!press) begin();
    handled = true;
    if (event.touches.length !== 1) return cancel();
    const finger = event.touches[0];
    press = { id: finger.identifier, x: finger.clientX, y: finger.clientY, touch: true };
  }, { passive: true });
  trigger.addEventListener("touchmove", (event) => {
    if (event.touches.length !== 1 || moved(event.touches[0])) cancel();
  }, { passive: true });
  trigger.addEventListener("touchcancel", cancel);
  trigger.addEventListener("touchend", (event) => {
    const finger = event.changedTouches[0];
    if (!(press == null ? void 0 : press.touch) || event.touches.length || !finger || press.id !== finger.identifier || moved(finger)) return cancel();
    finish(event);
  }, { passive: false });
  return () => handled;
}
function menuButton(trigger) {
  if (trigger.getAttribute("data-tt-nav") === "reset") return "zoom";
  if (trigger.classList.contains("tasktime-cycle-period")) return "cycle-period";
  return trigger.classList.contains("tasktime-visibility-menu") ? "options" : "layout";
}
function mobileMenuTrigger(trigger, pane, populate) {
  let pressed;
  const begin = () => {
    pressed = active2.get(pane);
    dismissed.delete(pane);
  };
  const toggle = () => {
    const current = active2.get(pane);
    const previous = current != null ? current : pressed;
    pressed = void 0;
    current == null ? void 0 : current.close();
    if ((previous == null ? void 0 : previous.button) === menuButton(trigger)) return;
    showPlannerMenu(trigger, populate, pane);
  };
  const tapped = pane.contains(trigger) ? bindMenuTap(trigger, begin, toggle) : void 0;
  if (!tapped) trigger.addEventListener("pointerdown", begin);
  return (event) => {
    if ((event == null ? void 0 : event.detail) > 0) {
      if (tapped == null ? void 0 : tapped()) return;
      const lastHide = dismissed.get(pane);
      if (!pressed && (active2.has(pane) || lastHide !== void 0 && Date.now() - lastHide < 350)) return;
    }
    toggle();
  };
}
function showPlannerMenu(trigger, populate, pane) {
  if (trigger.getAttribute("aria-expanded") === "true") return;
  const menu = new import_obsidian18.Menu();
  populate(menu);
  const bounds = trigger.getBoundingClientRect();
  trigger.setAttribute("aria-expanded", "true");
  const release = oncePerOpening(() => {
    trigger.setAttribute("aria-expanded", "false");
    if (pane) {
      active2.delete(pane);
      dismissed.set(pane, Date.now());
    }
  });
  if (pane) active2.set(pane, {
    button: menuButton(trigger),
    close() {
      release();
      menu.hide();
    }
  });
  menu.onHide(release);
  try {
    menu.showAtPosition({ x: bounds.left, y: bounds.bottom }, trigger.ownerDocument);
  } catch (error) {
    release();
    throw error;
  }
}

// src/ui/mobile-settings.ts
var help = /* @__PURE__ */ new Map([
  ["Plan your first day", "Try your settings without changing notes."],
  ["Daily schedule heading", "New timed entries go here. Existing headings stay unchanged."],
  ["Weekly tasks heading", "Includes nested tasks. Dates stay unchanged."],
  ["Daily heading level", "New sections only."],
  ["Weekly heading level", "New sections only."],
  ["Add separator before daily heading", "Insert --- before new sections."],
  ["Add separator before weekly heading", "Insert --- before new sections."],
  ["Timed task format", "Mixed combines tasks and events. Existing notes stay unchanged."],
  ["Default entry type", "Events always have a time."],
  ["Enable Weekly Tasks", "Move tasks between daily and weekly notes in Week."],
  ["Week starts on", ""],
  ["Weekend days", "Workweek skips these days. Keep at least one working day."],
  ["Shade weekends", "In Week and Cycle. Counts stay unchanged."],
  ["Clock format", "Applies to labels and new or edited times."],
  ["Configure appearance", "Custom layouts override shared defaults."],
  ["Show category tags", "Affects titles only."],
  ["Show event diamond", ""],
  ["Task status indicator", "A filled dot means complete."],
  ["Soften completed activities", ""],
  ["Strike through completed titles", ""],
  ["Show planner tooltips", "Show details on hover or keyboard focus."],
  ["Show notifications", "Off also hides Undo popups. Toolbar Undo, errors and confirmations remain."],
  ["Open Focus mode in full screen", ""],
  ["Grid line interval", "Day and Week only. Drag snapping stays unchanged."],
  ["Light mode line visibility", "0 hides lines. 100 gives maximum contrast."],
  ["Dark mode line visibility", ""],
  ["Show horizontal timeline in Day", "Below the Clock."],
  ["Clock ring", ""],
  ["Clock ticks", "Independent of the grid."],
  ["Clock numbers", ""],
  ["Days shown on mobile", "Workweek skips your weekend days."],
  ["Days shown on desktop", ""],
  ["Enable horizontal Week view", "Off switches Horizontal to Vertical."],
  ["Enable Cycle view", "Browse longer periods without creating notes."],
  ["Planning period", ""],
  ["Cycle length", "Keeps your start date."],
  ["Cycle start date", "Starts on your week start in the chosen week."],
  ["Show activity dots", "Task status markers stay visible."],
  ["Hide week numbers in Cycle", "You can still select weeks in Tasks."],
  ["Calendar week numbers", "Use calendar numbering instead of cycle positions."],
  ["Exclude weekends from Cycle totals", "Weekend dates stay visible."],
  ["Enable time insights", "Compare periods. Activity colors add category totals."],
  ["Block shape", ""],
  ["Block density", "Row height in Day and Week."],
  ["Block spacing", ""],
  ["Enable Minimal Blocks", "Off restores the previous layout."],
  ["Connect consecutive blocks", "Join matching rectangles visually. Entries stay separate."],
  ["Show block progress", "Fill tiles as time passes."],
  ["Enable day hours", "Limit or shade Day and Week. Off also hides the timer."],
  ["Hide hours outside day hours", "Off shades these hours. Hidden tasks stay in notes and lists."],
  ["Day hours preview", "00:00 as the end means midnight."],
  ["Start time", ""],
  ["End time", ""],
  ["Save day hours", ""],
  ["Enable time blocks", "Show progress and availability."],
  ["Day blocks", "Off uses 10 minutes in Blocks."],
  ["Week blocks", "Off uses 60 minutes in Blocks."],
  ["Cycle blocks", "Off shows calendar progress."],
  ["Week block calculation scope", "Full weeks start with the week of the first displayed day."],
  ["Enable day slices", "Group Day blocks by name."],
  ["Day slices", "Start at 00:00. Enter one time and name per line in order."],
  ["Enable activity timer", "Record to a Daily Note. Turning off keeps the current timer."],
  ["Sync activity timer across devices", "Enable on each device and sync ActivityTimer.json in the plugin folder. Done stops and saves on that device."],
  ["Open activity timer in full screen", ""],
  ["Keep screen on while timing", "While Obsidian is visible. May use more battery."],
  ["Stop at next scheduled activity", "Saves valid ranges automatically. Adjustable per timer."],
  ["Maximum duration (min)", "New timers stop for review here or at midnight, whichever comes first."],
  ["Enable activity colors", "The first matching tag sets the color."],
  ["Show Paint in Blocks", "Book several slots with one brush."],
  ["Quick Add initial focus", ""],
  ["Hide category tags in notes", "Reading view and Live Preview only. Markdown stays unchanged."],
  ["Show activity legend", "Tap a tag to highlight its activities."],
  ["Maximum category depth", "Save all to apply. Deeper tags stay in notes and count toward visible parents."],
  ["Category list", "Tap a parent before adding a child. Use the pencil to edit or drag the grip to move."],
  ["Enable priorities", "For checkbox tasks. Off preserves tags and emojis."],
  ["Priority format", "Existing tags and emojis remain readable."],
  ["High priority", ""],
  ["Medium priority", ""],
  ["Low priority", ""],
  ["Enable repeating tasks and events", "Templates create independent Daily Note entries."],
  ["Manage repeats", "Edit templates, skip or restore dates."],
  ["Choose folder", "Search or type a folder. Blank uses the vault root."],
  ["Note source", "Applies to daily and weekly notes. Switching reloads the schedule without moving notes."],
  ["Sync now", "Refresh loaded notes without changing Markdown."]
]);
var inline = /* @__PURE__ */ new Set([
  "Clock format",
  "Clock ring",
  "Clock numbers",
  "Week starts on",
  "Days shown on desktop",
  "Block shape",
  "Block spacing",
  "Cycle length",
  "Default entry type",
  "Day blocks",
  "Week blocks",
  "Cycle blocks"
]);
function followKeyboard(row) {
  let stop;
  const focus = () => {
    var _a;
    stop == null ? void 0 : stop();
    const doc = row.ownerDocument;
    const field2 = doc.activeElement;
    const viewport = (_a = doc.defaultView) == null ? void 0 : _a.visualViewport;
    if (!viewport || !(field2 == null ? void 0 : field2.matches("textarea, input:not([type=checkbox], [type=range])")) || !row.contains(field2)) return;
    const reveal = () => {
      if (!field2.isConnected || doc.activeElement !== field2) return;
      const bounds = field2.getBoundingClientRect();
      if (bounds.bottom > viewport.offsetTop + viewport.height - 64 || bounds.top < viewport.offsetTop) {
        field2.scrollIntoView({ block: "center" });
      }
    };
    viewport.addEventListener("resize", reveal);
    stop = () => viewport.removeEventListener("resize", reveal);
    reveal();
  };
  const blur = () => {
    stop == null ? void 0 : stop();
    stop = void 0;
  };
  row.addEventListener("focusin", focus);
  row.addEventListener("focusout", blur);
  return () => {
    blur();
    row.removeEventListener("focusin", focus);
    row.removeEventListener("focusout", blur);
  };
}
function compactSettings(pages) {
  var _a, _b, _c;
  for (const page of pages) {
    page.desc = void 0;
    for (const group of (_a = page.items) != null ? _a : []) {
      if (!("type" in group) || group.type !== "group") continue;
      group.cls = "tasktime-mobile-group";
      for (const item of (_b = group.items) != null ? _b : []) {
        if (!("render" in item) || !item.render) continue;
        const short6 = help.get(item.name);
        if (short6 !== void 0 && typeof item.desc === "string") {
          item.aliases = [...(_c = item.aliases) != null ? _c : [], item.desc];
          item.desc = short6;
        }
        const render = item.render;
        item.render = (setting, parent) => {
          var _a2, _b2, _c2, _d, _e, _f, _g, _h;
          setting.settingEl.addClass("tasktime-mobile-setting");
          if (inline.has(item.name)) setting.settingEl.addClass("tasktime-inline-choice");
          const cleanup = render(setting, parent);
          const { controlEl, settingEl } = setting;
          if ((_a2 = controlEl == null ? void 0 : controlEl.querySelector) == null ? void 0 : _a2.call(controlEl, ":scope > textarea")) controlEl.addClass("tasktime-textarea");
          if ((_b2 = controlEl == null ? void 0 : controlEl.querySelector) == null ? void 0 : _b2.call(controlEl, ':scope > input[type="range"]')) controlEl.addClass("tasktime-slider");
          if ((_c2 = controlEl == null ? void 0 : controlEl.querySelector) == null ? void 0 : _c2.call(controlEl, ":scope > .checkbox-container")) controlEl.addClass("tasktime-toggle");
          if ((_d = controlEl == null ? void 0 : controlEl.querySelector) == null ? void 0 : _d.call(controlEl, ':scope > input[type="time"]')) {
            settingEl.addClass("tasktime-time-row");
            (_e = settingEl.parentElement) == null ? void 0 : _e.addClass("tasktime-time-group");
          }
          if (!((_g = (_f = setting.settingEl).querySelector) == null ? void 0 : _g.call(_f, "input:not([type=checkbox], [type=range]), textarea")) && !((_h = setting.settingEl.classList) == null ? void 0 : _h.contains("tasktime-category-editor"))) return cleanup;
          const detach = followKeyboard(setting.settingEl);
          return () => {
            detach();
            cleanup == null ? void 0 : cleanup();
          };
        };
      }
    }
  }
}

// src/ui/settings-sections.ts
var import_obsidian19 = require("obsidian");
var fields2 = {
  "Notes and storage": [
    "noteHeading",
    "dailyHeadingLevel",
    "dailyHeadingSeparator",
    "timedTaskFormat",
    "defaultEntryType",
    "weeklyTasksEnabled",
    "weeklyTaskHeading",
    "weeklyHeadingLevel",
    "weeklyHeadingSeparator"
  ],
  "Calendar preferences": ["weekStartsOn", "weekendDays", "shadeWeekends", "clockFormat"],
  "Activity timer": ["activityTimerEnabled", "activityTimerSync", "activityTimerFullScreen", "activityTimerAwake", "activityTimerMinutes", "activityTimerStopNext"],
  Appearance: ["blockLabelMode", "blockTaskStatus", "showBlockEventDiamond", "softenCompletedBlocks", "showBlockTags", "strikeCompletedTitles", "activityDisplayOverrides", "focusFullScreen", "showPlannerTooltips", "showNotifications", "notifyAtStart", "notifyAtEnd", "notificationType", "desktopViewOptions", "desktopTaskPanel", "gridInterval", "gridLightVisibility", "gridDarkVisibility"],
  Day: ["nowNext", "nowNextPosition", "showNowActivityTimer", "showNowFocusButton", "showDayTimeline", "ringHours", "clockTickInterval", "clockLabelInterval"],
  Week: ["weekDaysShown", "mobileWeekDaysShown", "enableWeekHorizontal"],
  Cycle: ["cycleEnabled", "cyclePanelMode", "continuousCycleAgenda", "cycleLayout", "timeInsightsEnabled", "cyclePeriod", "cycleWeeks", "cycleAnchor", "excludeCycleWeekends", "showCycleActivityDots", "showCycleWeekNumbers", "hideCycleWeekNumbers"],
  Blocks: ["enableMinimalBlocks", "blockDensity", "blockShape", "blockSpacing", "connectBlocks", "showBlockProgress"],
  "Day hours": ["dayHoursEnabled", "hideOutsideHours", "startHour", "startMinute", "endHour", "endMinute"],
  "Time blocks": [
    "timeBlocksEnabled",
    "cycleBlockDuration",
    "cycleRange",
    "showCycleBlocks",
    "blockDurations",
    "timeBlockCalculationRanges",
    "weekBlockScope",
    "daySlicesEnabled",
    "daySliceSchedule"
  ],
  Categories: ["activityColorsEnabled", "activityColors", "categoryRootTag", "categoryDepth", "hideCategoryTagsInNotes", "quickAddFocus", "quickCategoryOrder", "hiddenQuickCategories", "showActivityLegend", "showMobileActivityLegend", "showPaintButton"],
  Priorities: ["prioritiesEnabled", "priorityFormat", "priorityTags"],
  "Repeating activities": [
    "repeatsEnabled",
    "showFutureRepeats",
    "autoGenerateRepeats",
    "generateFutureRepeats",
    "askForRepeatNote",
    "generateMissedRepeats",
    "repeatNotePath",
    "repeatHeading",
    "repeatHeadingLevel",
    "repeatHeadingSeparator"
  ],
  Integrations: ["noteSource", "journalName", "weeklyJournalName"]
};
function resetGroup(plugin, section, update) {
  var _a;
  const impact = {
    "Activity timer": "Turns off new timers and disconnects sync. The shared recording stays in the plugin folder.",
    Categories: "Custom names, colors, tag mappings and unsaved edits will be discarded.",
    "Repeating activities": "Repeats will turn off and the rules note selection will be cleared.",
    Integrations: "Restores the default note source and clears journal selections.",
    "Notes and storage": "Restores default headings and turns off Weekly Tasks. Existing sections stay in place.",
    "Time blocks": "Restores default durations and replaces custom day slices."
  };
  const detail = (_a = impact[section]) != null ? _a : "Restores the defaults for this page only.";
  const desc = detail + " Markdown files stay unchanged.";
  return { type: "group", heading: "Defaults", items: [{
    name: "Reset " + section,
    desc,
    render: (setting) => {
      setting.addButton((button) => button.setButtonText("Reset").onClick(async () => {
        if (!await confirmAction(plugin.app, "Reset " + section + "?", desc, "Reset")) return;
        const pick = (data) => Object.fromEntries(fields2[section].map((key3) => [key3, data[key3]]));
        const before = pick(plugin.data);
        Object.assign(plugin.data, pick(configuration(null)));
        try {
          if (["Notes and storage", "Integrations", "Repeating activities"].includes(section)) plugin.resetNoteCache();
          await plugin.persist();
          if (plugin.data.showNotifications) new import_obsidian19.Notice(section + " reset to defaults.");
        } catch (error) {
          Object.assign(plugin.data, before);
          new import_obsidian19.Notice("Could not reset " + section + ". " + String(error));
        }
        update();
      }));
    }
  }] };
}

// src/ui/activity-label.ts
function renderActivityLabel(host, title, colors, open) {
  const { name, categories } = categoryParts(title, colors);
  renderTaskTitle(host, open ? name : taskTitleParts(name).map((part) => part.text).join(""), open);
  for (const rule of categories) {
    const label = categoryLabel(rule);
    const chip = host.createSpan({ cls: "tasktime-category-chip", text: label, attr: { "aria-label": "Category " + label } });
    chip.style.setProperty("--tt-tint", rule.color);
  }
}

// src/ui/calendar/dial.ts
var import_obsidian20 = require("obsidian");

// src/ui/calendar/touch-snap.ts
function withinTouchHours(mode, original2, span, from, to) {
  const end = span.start + span.duration;
  return span.start < to && end > from && (span.start >= from || mode === "right" && span.start === original2.start) && (end <= to || mode === "left" && end === original2.start + original2.duration);
}
function touchSnap(mode, orig, from, to, step) {
  const end = orig.start + orig.duration;
  const anchor = mode === "right" ? end : orig.start;
  let last = anchor;
  let page;
  return (minute2, plan, ignore, date) => {
    const offset = mode === "move" ? orig.duration : 0;
    let next = Math.round(minute2 / step) * step;
    let distance = step * 0.45;
    function near(value) {
      const d = Math.abs(value - minute2);
      if (d <= distance) {
        next = value;
        distance = d;
      }
    }
    near(from);
    near(to - offset);
    for (const item of plan) {
      if (item.id === ignore) continue;
      if (mode !== "left") near(item.start - offset);
      if (mode !== "right") near(item.start + item.duration);
    }
    near(anchor);
    if (date === page && Math.abs(minute2 - last) < step * 0.6 && distance === step * 0.45) next = last;
    last = next;
    page = date;
    const start = mode === "right" ? orig.start : next;
    const duration2 = mode === "move" ? orig.duration : (mode === "left" ? end : next) - start;
    const error = duration2 < Math.min(orig.duration, MIN_ACTIVITY) ? "Minimum duration is 10 minutes" : !withinTouchHours(mode, orig, { start, duration: duration2 }, from, to) ? "Outside visible hours" : findOverlap(plan, start, duration2, ignore) ? "Time occupied" : void 0;
    return { span: { start, duration: duration2 }, error };
  };
}

// src/ui/calendar/range-selection.ts
function bindRangeSelection(surface, options) {
  var _a;
  const host = (_a = options.host) != null ? _a : surface;
  if (mobileUI(host.ownerDocument)) surface.addEventListener("contextmenu", (event) => {
    if (!options.ignore || !event.target.closest(options.ignore)) event.preventDefault();
  });
  let suppress = false;
  surface.addEventListener("pointerdown", (down) => {
    var _a2, _b, _c;
    if (down.defaultPrevented || down.button !== 0 || down.ctrlKey || down.isPrimary === false) return;
    suppress = false;
    if (options.ignore && down.target.closest(options.ignore)) return;
    const anchor = options.minuteAt(down);
    const gap = freeGapAt(options.plan, anchor);
    if (!gap) return;
    const resolve = (_a2 = options.resolve) != null ? _a2 : selectedSpan;
    const doc = host.ownerDocument;
    const touch = down.pointerType === "touch";
    const id = down.pointerId;
    const action = options.quickAdd ? "Quick add" : options.previewAction;
    const tip = action || touch && mobileUI(doc) ? touchPreview(doc, action != null ? action : "New", (_b = options.clockFormat) != null ? _b : "24h") : void 0;
    let previous = anchor;
    let span;
    let held = false;
    let finished = false;
    const capture = () => {
      try {
        host.setPointerCapture(id);
      } catch (e) {
      }
    };
    const timer = touch ? window.setTimeout(() => {
      capture();
      held = true;
      options.onBusy(true);
      const initial = resolve(gap, anchor, anchor);
      options.preview(initial);
      tip == null ? void 0 : tip.show(down, initial);
    }, HOLD_MS) : void 0;
    const move = (event) => {
      if (event.pointerId !== id) return;
      if (!span && Math.hypot(event.clientX - down.clientX, event.clientY - down.clientY) < 6) return;
      if (touch && !held) {
        cancel();
        return;
      }
      event.preventDefault();
      if (!span && !held) {
        options.onBusy(true);
        capture();
      }
      pan.update(event);
      previous = options.minuteAt(event, previous);
      const next = resolve(gap, anchor, previous);
      tip == null ? void 0 : tip.show(event, next);
      if ((span == null ? void 0 : span.start) === next.start && span.duration === next.duration) return;
      span = next;
      options.preview(span);
    };
    const pan = edgeScroll(host, move, false, options.scrollAxis);
    const finish = (commit) => {
      var _a3, _b2;
      if (finished) return;
      finished = true;
      pan.stop();
      if (timer !== void 0) window.clearTimeout(timer);
      if ((_a3 = host.hasPointerCapture) == null ? void 0 : _a3.call(host, id)) host.releasePointerCapture(id);
      untrack();
      releaseTouch == null ? void 0 : releaseTouch();
      tip == null ? void 0 : tip.hide();
      doc.removeEventListener("pointermove", move, true);
      doc.removeEventListener("pointerup", up, true);
      doc.removeEventListener("pointercancel", interrupted, true);
      doc.removeEventListener("keydown", key3, true);
      (_b2 = doc.defaultView) == null ? void 0 : _b2.removeEventListener("blur", cancel);
      suppress = !commit || !!span || held;
      if (span || held) {
        options.preview();
        options.onBusy(false);
      }
      if (commit && span) options.onNew(span.start, span.duration);
    };
    const cancel = () => finish(false);
    const up = (event) => {
      if (event.pointerId !== id) return;
      if (span) move(event);
      if (span && options.quickAdd && !host.contains(doc.elementFromPoint(event.clientX, event.clientY))) {
        cancel();
        return;
      }
      finish(!span || !options.canCommit || options.canCommit(event));
    };
    const interrupted = (event) => {
      if (event.pointerId === id) cancel();
    };
    const key3 = (event) => {
      if (event.key === "Escape") {
        event.preventDefault();
        cancel();
      }
    };
    const untrack = trackTaskDrag(host, cancel);
    const releaseTouch = touch ? registerTimeTouch(doc, id, () => held, cancel) : void 0;
    doc.addEventListener("pointermove", move, { capture: true, passive: false });
    doc.addEventListener("pointerup", up, true);
    doc.addEventListener("pointercancel", interrupted, true);
    doc.addEventListener("keydown", key3, true);
    (_c = doc.defaultView) == null ? void 0 : _c.addEventListener("blur", cancel);
  });
  return () => suppress;
}

// src/ui/task-actions.ts
function bindEntryKeys(host, open) {
  host.setAttribute("tabindex", "0");
  host.setAttribute("aria-keyshortcuts", "Enter Space Shift+F10");
  host.addEventListener("keydown", (event) => {
    if (event.target !== host || event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey || event.key !== "Enter" && event.key !== " ") return;
    event.preventDefault();
    event.stopPropagation();
    if (!event.repeat) open();
  });
}
function bindTaskContext(element, open, allowMouseMenu) {
  element.addEventListener("contextmenu", (raw) => {
    const event = raw;
    event.preventDefault();
    event.stopPropagation();
    if (allowMouseMenu && !allowMouseMenu(event)) return;
    open({ x: event.clientX, y: event.clientY });
  });
  element.addEventListener("keydown", (raw) => {
    const event = raw;
    if (event.key !== "ContextMenu" && !(event.shiftKey && event.key === "F10")) return;
    event.preventDefault();
    event.stopPropagation();
    const rect = element.getBoundingClientRect();
    open({ x: rect.left, y: rect.bottom });
  });
}

// src/ui/calendar/timed-touch.ts
var TOUCH_HOLD_MS = 500;
function bindTimelineTask(block, open) {
  let mouseMenu = false;
  let menuAttempted = false;
  bindTaskContext(block, open, (event) => {
    const allow = mouseMenu && !("pointerType" in event && event.pointerType === "touch");
    mouseMenu = false;
    menuAttempted = !allow;
    return allow;
  });
  block.addEventListener("touchstart", (event) => {
    if (event.target.closest(".tasktime-children, .tasktime-task-link")) return;
    if (event.cancelable) event.preventDefault();
  }, { passive: false });
  return {
    begin(event) {
      if (event.isPrimary === false) return false;
      mouseMenu = event.pointerType === "mouse" && (event.button === 2 || event.ctrlKey);
      menuAttempted = false;
      return event.pointerType !== "mouse" || event.button === 0 && !event.ctrlKey;
    },
    held(down, up) {
      return down.pointerType === "touch" && (menuAttempted || up.timeStamp - down.timeStamp >= TOUCH_HOLD_MS);
    }
  };
}

// src/ui/calendar/touch-pan.ts
function touchPan(host, down, mobile) {
  var _a;
  const win = host.ownerDocument.defaultView;
  const parent = mobile && host.scrollHeight <= host.clientHeight + 1 && ((_a = host.matches) == null ? void 0 : _a.call(host, ".tasktime-dial-viewport, .tasktime-tl-scroll")) ? host.closest(".tasktime-clock-pane") : null;
  const vertical = parent && parent.scrollHeight > parent.clientHeight ? parent : host;
  const left = host.scrollLeft, top = vertical.scrollTop;
  let lastX = down.clientX, lastY = down.clientY, lastTime = down.timeStamp;
  let vx = 0, vy = 0;
  let axis;
  function move(event) {
    const dx = event.clientX - down.clientX, dy = event.clientY - down.clientY;
    if (!axis) {
      axis = !mobile ? "both" : Math.abs(dx) > 2 * Math.abs(dy) ? "x" : Math.abs(dy) > 2 * Math.abs(dx) ? "y" : "both";
    }
    const dt = Math.max(8, event.timeStamp - lastTime);
    const weight = dt > 60 ? 1 : 0.55;
    if (axis !== "y") {
      host.scrollLeft = left - dx;
      vx += weight * ((lastX - event.clientX) / dt - vx);
    }
    if (axis !== "x") {
      vertical.scrollTop = top - dy;
      vy += weight * ((lastY - event.clientY) / dt - vy);
    }
    lastTime = event.timeStamp;
    lastX = event.clientX;
    lastY = event.clientY;
  }
  function glide(up) {
    var _a2;
    if (!mobile || !(win == null ? void 0 : win.requestAnimationFrame) || up.timeStamp - lastTime > 65 || ((_a2 = win.matchMedia) == null ? void 0 : _a2.call(win, "(prefers-reduced-motion: reduce)").matches) || Math.hypot(vx, vy) < 0.18) return;
    const limit = (v) => Math.min(2, Math.max(-2, v));
    const x = host.scrollLeft, y = vertical.scrollTop;
    let start;
    const tick = (time) => {
      if (!host.isConnected || !vertical.isConnected) return;
      start != null ? start : start = time;
      const elapsed2 = time - start + 16;
      const distance = 135 * (1 - Math.exp(-elapsed2 / 135));
      if (vx) host.scrollLeft = x + limit(vx) * distance;
      if (vy) vertical.scrollTop = y + limit(vy) * distance;
      if (elapsed2 < 480) frame = win.requestAnimationFrame(tick);
    };
    let frame = win.requestAnimationFrame(tick);
    return () => win.cancelAnimationFrame(frame);
  }
  return { host, id: down.pointerId, x: down.clientX, y: down.clientY, time: down.timeStamp, move, glide };
}

// src/ui/calendar/zoom.ts
var MIN_ZOOM = 0.5;
var DAY_DEFAULT_ZOOM = 0.5;
var MAX_ZOOM = 4;
function clampZoom(value) {
  return Number.isFinite(value) ? Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, value)) : 1;
}
function zoomKey(mode, mobile) {
  return mobile ? `tasktime:zoom:mobile:${mode}` : `tasktime:zoom:${mode}`;
}
function loadZoom(app, mode, mobile = false) {
  const fallback = mode === "day" ? DAY_DEFAULT_ZOOM : 1;
  try {
    const saved = app == null ? void 0 : app.loadLocalStorage(zoomKey(mode, mobile));
    return typeof saved === "number" && Number.isFinite(saved) && saved > 0 ? clampZoom(saved) : fallback;
  } catch (e) {
    return fallback;
  }
}
function saveZoom(app, mode, value, mobile = false) {
  try {
    app == null ? void 0 : app.saveLocalStorage(zoomKey(mode, mobile), value);
  } catch (e) {
  }
}
function zoomScroll(scroll, anchor, before, after) {
  return Math.max(0, (scroll + anchor) * after / before - anchor);
}
function bindPlannerZoom(root, getZoom, change) {
  var _a;
  const doc = root.ownerDocument;
  const win = (_a = doc.defaultView) != null ? _a : window;
  const touches2 = /* @__PURE__ */ new Map();
  let pinchDistance = 0, pinchZoom = 1;
  let suppressClick = false;
  let resetTimer;
  let pan = null;
  let stopGlide;
  const interrupt = () => {
    stopGlide == null ? void 0 : stopGlide();
    stopGlide = void 0;
  };
  const surface = (target) => {
    var _a2;
    return (_a2 = target == null ? void 0 : target.closest) == null ? void 0 : _a2.call(target, ".tasktime-tl-scroll, .tasktime-week-body, .tasktime-dial-viewport");
  };
  const points = () => [...touches2.values()];
  const distance = () => {
    const [a, b] = points();
    return Math.hypot(a.x - b.x, a.y - b.y);
  };
  const wheel = (event) => {
    if (!event.ctrlKey && !event.metaKey || !surface(event.target)) return;
    event.preventDefault();
    event.stopPropagation();
    const delta = event.deltaY * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? 100 : 1);
    change(clampZoom(getZoom() * Math.exp(-delta * 5e-3)), { x: event.clientX, y: event.clientY });
  };
  const down = (event) => {
    var _a2;
    if (event.pointerType !== "touch" || !surface(event.target)) return;
    if (touches2.size >= 2) {
      event.preventDefault();
      event.stopPropagation();
      return;
    }
    if (!touches2.size) {
      suppressClick = false;
      win.clearTimeout(resetTimer);
    }
    touches2.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (touches2.size === 1) {
      const target = event.target;
      const children = target.closest(".tasktime-week-block .tasktime-children");
      if (children || mobileUI(doc) || !target.closest(".tasktime-bar, .tasktime-week-block, .tasktime-seg:not(.is-empty)")) {
        const host = (_a2 = children != null ? children : target.closest(".tasktime-week-horizontal")) != null ? _a2 : surface(event.target);
        pan = touchPan(host, event, mobileUI(doc));
      }
      return;
    }
    event.preventDefault();
    event.stopPropagation();
    const ids = [...touches2.keys()];
    const saved = [...touches2.entries()];
    for (const pointerId of ids) doc.dispatchEvent(new win.PointerEvent("pointercancel", { pointerId }));
    touches2.clear();
    for (const [id, point] of saved) touches2.set(id, point);
    pan = null;
    suppressClick = true;
    win.clearTimeout(resetTimer);
    pinchDistance = Math.max(1, distance());
    pinchZoom = getZoom();
    for (const id of ids) {
      try {
        root.setPointerCapture(id);
      } catch (e) {
      }
    }
  };
  const move = (event) => {
    if (!touches2.has(event.pointerId)) return;
    touches2.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (touches2.size === 2 && pinchDistance) {
      event.preventDefault();
      event.stopImmediatePropagation();
      const [a, b] = points();
      change(clampZoom(pinchZoom * distance() / pinchDistance), { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 });
    } else if (pan && pan.id === event.pointerId) {
      const dx = event.clientX - pan.x, dy = event.clientY - pan.y;
      if (Math.hypot(dx, dy) < 6 && !suppressClick) return;
      if (selectingTime(doc, event)) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      suppressClick = true;
      try {
        root.setPointerCapture(event.pointerId);
      } catch (e) {
      }
      pan.move(event);
    }
  };
  const up = (event) => {
    var _a2;
    if (!touches2.delete(event.pointerId)) return;
    if (event.type === "pointerup" && (pan == null ? void 0 : pan.id) === event.pointerId && suppressClick && mobileUI(doc)) {
      const host = pan.host;
      const dx = event.clientX - pan.x, dy = event.clientY - pan.y;
      const step = periodSwipe(dx, dy, event.timeStamp - pan.time);
      if (step && host.matches(".tasktime-week-body") && host.scrollWidth <= host.clientWidth + 1) {
        (_a2 = root.querySelector(step > 0 ? ".tasktime-next-period" : ".tasktime-previous-period")) == null ? void 0 : _a2.click();
      } else stopGlide = pan.glide(event);
    }
    try {
      root.releasePointerCapture(event.pointerId);
    } catch (e) {
    }
    if (touches2.size < 2) {
      pinchDistance = 0;
      pan = null;
    }
    if (!touches2.size) resetTimer = win.setTimeout(() => {
      suppressClick = false;
    }, 300);
  };
  const click = (event) => {
    if (suppressClick && surface(event.target)) {
      event.preventDefault();
      event.stopImmediatePropagation();
    }
  };
  const blur = () => {
    interrupt();
    for (const id of touches2.keys()) {
      try {
        root.releasePointerCapture(id);
      } catch (e) {
      }
    }
    touches2.clear();
    pan = null;
    pinchDistance = 0;
    suppressClick = false;
  };
  doc.addEventListener("pointerdown", interrupt, { capture: true });
  doc.addEventListener("wheel", interrupt, { passive: true, capture: true });
  doc.addEventListener("keydown", interrupt, { capture: true });
  root.addEventListener("wheel", wheel, { passive: false, capture: true });
  root.addEventListener("pointerdown", down, true);
  root.addEventListener("click", click, true);
  doc.addEventListener("pointermove", move, { passive: false, capture: true });
  doc.addEventListener("pointerup", up, true);
  doc.addEventListener("pointercancel", up, true);
  win.addEventListener("blur", blur);
  return () => {
    win.clearTimeout(resetTimer);
    blur();
    doc.removeEventListener("pointerdown", interrupt, { capture: true });
    doc.removeEventListener("wheel", interrupt, { capture: true });
    doc.removeEventListener("keydown", interrupt, { capture: true });
    root.removeEventListener("wheel", wheel, { capture: true });
    root.removeEventListener("pointerdown", down, { capture: true });
    root.removeEventListener("click", click, { capture: true });
    doc.removeEventListener("pointermove", move, { capture: true });
    doc.removeEventListener("pointerup", up, { capture: true });
    doc.removeEventListener("pointercancel", up, { capture: true });
    win.removeEventListener("blur", blur);
  };
}

// src/ui/calendar/fit.ts
function fittedMinuteScale(minutes, width, zoom = 1, fallback = 1) {
  return (Number.isFinite(width) && width > 0 ? width / Math.max(1, minutes) : fallback) * clampZoom(zoom);
}
function fittedTickStep(scale) {
  var _a;
  return (_a = [10, 15, 30, 60, 120, 180, 240, 360, 720].find((step) => step * scale >= 44)) != null ? _a : 720;
}
function fittedClockSize(width, height, zoom = 1, available) {
  if (available && width > 0) return Math.min(width, available) * clampZoom(zoom) / DAY_DEFAULT_ZOOM;
  return Math.max(1, Math.min(width > 0 ? width : 300, height > 0 ? height * 0.6 : 300)) * clampZoom(zoom);
}
function horizontalZoom(zoom = 1) {
  return Math.max(1, clampZoom(zoom));
}
function fittedHorizontalScale(minutes, width, zoom = 1, fallback = 1, mobile = false) {
  const base = fittedMinuteScale(minutes, width, 1, fallback);
  return (mobile ? Math.max(1.5, base) : base) * horizontalZoom(zoom);
}
function weekFixedWidth(hidden, compact = false) {
  return hidden ? 88 : compact ? 144 : 228;
}
function fittedVerticalScale(minutes, height, zoom = 1, fitHours = false, fallback = 44 / 60) {
  const fit = Number.isFinite(height) && height > 0 ? height / Math.max(1, minutes) : 0;
  const base = fitHours && fit > 0 ? fit : fallback;
  return Math.max(fit, base * clampZoom(zoom));
}
function clockCornerSpace(width, diameter, controlHeight) {
  if (!diameter || diameter > width) return 0;
  const depth = Math.min(controlHeight, diameter / 2);
  return width / 2 - Math.sqrt(depth * (diameter - depth));
}

// src/ui/children-view.ts
function checklistProgress(items) {
  const checks = items.filter((item) => item.checked !== void 0);
  return { done: checks.filter((item) => item.checked).length, total: checks.length };
}
function drawChildItems(parent, items, toggle, open, disclosure) {
  var _a;
  if (!(items == null ? void 0 : items.length)) return;
  const list2 = parent.createEl("ul", { cls: "tasktime-children", attr: { "aria-label": "Task checklist and notes", tabindex: "0" } });
  let collapsed = (_a = disclosure == null ? void 0 : disclosure.collapsed) != null ? _a : false;
  const control = list2.createEl("li", { cls: "tasktime-children-control" });
  const button = control.createEl("button", { cls: "tasktime-children-toggle", attr: { type: "button" } });
  const { done, total } = checklistProgress(items);
  const summary = total ? "Checklist " + done + "/" + total : "Notes \xB7 " + items.length;
  if (total) {
    list2.setAttribute("aria-label", "Checklist: " + done + " of " + total + " complete");
    button.style.setProperty("--tt-progress", 100 * done / total + "%");
    button.classList.add("has-progress");
  }
  const update = () => {
    list2.classList.toggle("is-collapsed", collapsed);
    button.textContent = `${collapsed ? "\u25B8" : "\u25BE"} ${summary}`;
    button.setAttribute("aria-expanded", String(!collapsed));
  };
  update();
  button.onclick = (event) => {
    event.stopPropagation();
    collapsed = !collapsed;
    disclosure == null ? void 0 : disclosure.onChange(collapsed);
    update();
  };
  list2.addEventListener("pointerdown", (event) => event.stopPropagation());
  list2.addEventListener("click", (event) => event.stopPropagation());
  list2.addEventListener("keydown", (event) => event.stopPropagation());
  for (const item of items) {
    const row = list2.createEl("li", { cls: item.checked ? "tasktime-child is-done" : "tasktime-child" });
    row.style.paddingInlineStart = `${item.depth * 12}px`;
    if (item.checked !== void 0) {
      const check = row.createEl("input", { attr: { type: "checkbox", "aria-label": item.text || "Checklist item" } });
      check.checked = item.checked;
      check.disabled = !toggle;
      check.onchange = async () => {
        const done2 = check.checked;
        check.disabled = true;
        try {
          if (!await (toggle == null ? void 0 : toggle(item.line, done2))) check.checked = item.checked;
        } catch (e) {
          check.checked = item.checked;
        } finally {
          check.disabled = !toggle;
        }
      };
    } else row.createSpan({ cls: "tasktime-child-marker", text: /^\d/.test(item.marker) ? item.marker : "\u2022", attr: { "aria-hidden": "true" } });
    renderTaskTitle(row.createSpan({ cls: "tasktime-child-text" }), item.text, open);
  }
}

// src/ui/task-tooltip.ts
function markRepeat(host, task) {
  if (!task.repeat) return;
  host.classList.toggle("is-repeat", true);
  host.classList.toggle("is-projected", true);
  host.classList.toggle("has-repeat-conflict", !!task.repeat.conflict);
  host.setAttribute("aria-description", task.repeat.description);
}
var activeClose;
var nextId = 0;
function bindTaskTooltip(host, task, time, tags = DEFAULT_PRIORITY_TAGS, colors, open) {
  var _a;
  if ((_a = host.closest) == null ? void 0 : _a.call(host, ".tasktime-no-tooltips")) return;
  let close;
  const hide = () => close == null ? void 0 : close();
  let leave = (_event) => hide();
  const show = (event) => {
    var _a2;
    if ("buttons" in event && event.buttons || event.type === "focus" && !host.matches(":focus-visible")) return;
    activeClose == null ? void 0 : activeClose();
    const doc = host.ownerDocument, win = doc.defaultView;
    if (!win || !host.isConnected) return;
    const popup = doc.body.createDiv({ cls: "tasktime-task-tooltip" });
    popup.id = `tasktime-task-tooltip-${++nextId}`;
    popup.setAttribute("role", "tooltip");
    const add = (cls, text) => {
      return popup.createDiv({ cls, text });
    };
    tintActivity(popup, task.name, colors);
    const kind = task.plainBullet ? "Event" : task.done ? "Completed task" : "Task";
    const header = add("tasktime-tooltip-kind", kind);
    if (task.plainBullet) header.addClass("is-event");
    const priority = !task.plainBullet && priorityFromTitle(task.name, tags);
    if (priority) header.createSpan({ cls: "tasktime-priority", text: priority + " priority" });
    renderActivityLabel(add("tasktime-tooltip-name", ""), displayTaskName(task.name, tags, task.plainBullet), colors, open);
    add("tasktime-tooltip-time", time);
    if (task.repeat) add("tasktime-tooltip-meta", "\u21BB " + task.repeat.description);
    const children = (_a2 = task.children) != null ? _a2 : [];
    const { done, total } = checklistProgress(children);
    if (children.length) add("tasktime-tooltip-summary", total ? done + "/" + total + " complete" : "Notes");
    for (const item of children.slice(0, 6)) {
      const row = add("tasktime-tooltip-child", item.checked === void 0 ? "\u2022 " : item.checked ? "\u2611 " : "\u2610 ");
      if (open) renderTaskTitle(row.createSpan(), item.text, open);
      else row.appendText(readableTitle(item.text));
      if (item.checked) row.addClass("is-done");
      row.style.paddingInlineStart = String(item.depth * 12) + "px";
    }
    if (children.length > 6) add("tasktime-tooltip-meta", "+" + (children.length - 6) + " more");
    host.setAttribute("aria-describedby", popup.id);
    const r = host.getBoundingClientRect(), p = popup.getBoundingClientRect();
    popup.style.left = `${Math.max(8, Math.min(r.left, win.innerWidth - p.width - 8))}px`;
    popup.style.top = `${Math.max(8, r.bottom + p.height + 16 < win.innerHeight ? r.bottom + 8 : r.top - p.height - 8)}px`;
    const key3 = (e) => {
      if (e.key === "Escape") hide();
    };
    const observer = new win.MutationObserver(() => {
      if (!host.isConnected) hide();
    });
    let timer;
    if (popup.querySelector(".tasktime-task-link")) {
      popup.addClass("has-links");
      const stay = () => win.clearTimeout(timer);
      leave = (event2) => {
        if (!event2.relatedTarget) return hide();
        stay();
        timer = win.setTimeout(hide, 220);
      };
      popup.addEventListener("mouseenter", stay);
      popup.addEventListener("focusin", stay);
      popup.addEventListener("mouseleave", hide);
      popup.addEventListener("focusout", leave);
    }
    close = () => {
      win.clearTimeout(timer);
      leave = () => hide();
      popup.remove();
      host.removeAttribute("aria-describedby");
      observer.disconnect();
      doc.removeEventListener("scroll", hide, true);
      doc.removeEventListener("keydown", key3);
      win.removeEventListener("blur", hide);
      win.removeEventListener("resize", hide);
      if (activeClose === close) activeClose = void 0;
      close = void 0;
    };
    activeClose = close;
    observer.observe(doc.body, { childList: true, subtree: true });
    doc.addEventListener("scroll", hide, true);
    doc.addEventListener("keydown", key3);
    win.addEventListener("blur", hide);
    win.addEventListener("resize", hide);
  };
  host.addEventListener("mouseenter", show);
  host.addEventListener("focus", show);
  host.addEventListener("mouseleave", (event) => leave(event));
  host.addEventListener("blur", (event) => leave(event));
  host.addEventListener("pointerdown", hide);
}
function taskIsPast(task, pastDay, now) {
  return !task.allDay && (pastDay || now !== null && task.start + task.duration <= now);
}

// src/ui/calendar/dial.ts
var NS = "http://www.w3.org/2000/svg";
var SIZE = 280;
var C = SIZE / 2;
var R_OUT = 128;
var R_IN = 104;
var INSET = 2.5;
var HALF = 720;
var EDGE_MIN = 15;
var DRAG_MIN = 2;
function pt(r, min, cycle2 = HALF) {
  const a = min / (cycle2 / (2 * Math.PI)) - Math.PI / 2;
  return [C + r * Math.cos(a), C + r * Math.sin(a)];
}
function band(start, len, cycle2 = HALF) {
  const ro = R_OUT - INSET;
  const ri = R_IN + INSET;
  const d = INSET / ((ro + ri) / 2) * (cycle2 / (2 * Math.PI));
  const s = start + d;
  const e = start + Math.max(len - d, d + 0.5);
  const large = e - s > cycle2 / 2 ? 1 : 0;
  const [ox1, oy1] = pt(ro, s, cycle2);
  const [ox2, oy2] = pt(ro, e, cycle2);
  const [ix2, iy2] = pt(ri, e, cycle2);
  const [ix1, iy1] = pt(ri, s, cycle2);
  return `M${ox1} ${oy1}A${ro} ${ro} 0 ${large} 1 ${ox2} ${oy2}L${ix2} ${iy2}A${ri} ${ri} 0 ${large} 0 ${ix1} ${iy1}Z`;
}
function svg(parent, tag, attrs = {}) {
  const el = parent.ownerDocument.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, String(v));
  parent.appendChild(el);
  return el;
}
function dialMinute(x, y, cycle2 = HALF) {
  const a = Math.atan2(y - C, x - C);
  const m = (a + Math.PI / 2) * (cycle2 / (2 * Math.PI));
  return (m % cycle2 + cycle2) % cycle2;
}
function unwrapMinutes(from, to, cycle2 = HALF) {
  let d = to - from;
  if (d > cycle2 / 2) d -= cycle2;
  if (d < -cycle2 / 2) d += cycle2;
  return d;
}
function trackPointer(track, local, cycle2 = HALF) {
  return { abs: track.abs + unwrapMinutes(track.local, local, cycle2), local };
}
function visibleEdgeMode(at, start, end, base, threshold = EDGE_MIN, cycle2 = HALF, visibleStart = base, visibleEnd = base + cycle2) {
  const left = start - base;
  const right = end - base;
  const dLeft = start >= visibleStart && start <= visibleEnd ? Math.abs(unwrapMinutes(left, at, cycle2)) : Infinity;
  const dRight = end >= visibleStart && end <= visibleEnd ? Math.abs(unwrapMinutes(right, at, cycle2)) : Infinity;
  if (dLeft <= threshold && dLeft <= dRight) return "left";
  if (dRight <= threshold) return "right";
  return "move";
}
function dialCenter(el, slots, base, startBound, endBound, fmt) {
  const center = svg(el, "g", { class: "tasktime-dial-center", "text-anchor": "middle", "dominant-baseline": "central" });
  const caption = svg(center, "text", { x: C, y: C - 27, class: "tasktime-dial-caption" });
  const value = svg(center, "text", { x: C, y: C, class: "tasktime-dial-value" });
  const detail = svg(center, "text", { x: C, y: C + 27, class: "tasktime-dial-detail" });
  let tasks = 0, events = 0, planned = 0, covered = startBound;
  for (const task of slots) {
    if (task.empty) continue;
    const start = Math.max(base + task.start, startBound), end = Math.min(base + task.start + task.duration, endBound);
    if (end <= start) continue;
    if (task.plainBullet) events++;
    else tasks++;
    planned += Math.max(0, end - Math.max(start, covered));
    covered = Math.max(covered, end);
  }
  const summary = [
    tasks || !events ? `${tasks} ${tasks === 1 ? "task" : "tasks"}` : "",
    events ? `${events} ${events === 1 ? "event" : "events"}` : ""
  ].filter(Boolean).join(" \xB7 ");
  return (span, action) => {
    caption.textContent = span ? action != null ? action : "New task" : "Planned";
    value.textContent = span ? formatClock(span.start, fmt) : formatDuration(planned).replace("hr", "h");
    detail.textContent = span ? `to ${formatClock(span.start + span.duration, fmt)}` : summary;
  };
}
function drawDial(parent, o) {
  var _a, _b, _c;
  const fmt = o.clockFormat;
  const fullDay = o.ringHours === 24;
  const { from, to } = visibleHours(o.hours);
  const interactionPlan = hourBoundedPlan(o.plan, o.hours);
  const cycle2 = fullDay ? 1440 : HALF;
  const viewport = o.zoom === void 0 ? parent : parent.createDiv({ cls: "tasktime-dial-viewport" });
  const host = viewport.createDiv({ cls: "tasktime-dial" });
  if (o.zoom !== void 0) {
    if (o.available) viewport.style.maxHeight = o.available + "px";
    host.style.width = `${fittedClockSize(parent.clientWidth, (_c = (_b = (_a = parent.ownerDocument) == null ? void 0 : _a.defaultView) == null ? void 0 : _b.innerHeight) != null ? _c : 0, o.zoom, o.available)}px`;
    host.classList.add("tasktime-centered");
  }
  if (fullDay) host.classList.add("is-24h");
  const el = svg(host, "svg", {
    viewBox: `0 0 ${SIZE} ${SIZE}`,
    role: "group",
    "aria-label": `${o.half ? "PM" : "AM"} dial`
  });
  let half = o.half;
  let drag = null;
  let draft;
  let mouseMenuTarget = null;
  let touchMenuAttempted = false;
  el.addEventListener("pointerdown", (event) => {
    mouseMenuTarget = event.pointerType === "mouse" && (event.button === 2 || event.ctrlKey) ? event.target : null;
  }, true);
  el.addEventListener("contextmenu", (event) => {
    const allow = mouseMenuTarget === event.target && mouseMenuTarget !== null && !drag && !("pointerType" in event && event.pointerType === "touch");
    mouseMenuTarget = null;
    if (allow) return;
    touchMenuAttempted = true;
    event.preventDefault();
    event.stopPropagation();
  }, true);
  const minuteAt = (e) => {
    const rect = el.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width * SIZE;
    const y = (e.clientY - rect.top) / rect.height * SIZE;
    return dialMinute(x, y, cycle2);
  };
  let dropPreview;
  let showCenter;
  bindAllDayTimeTarget(el, interactionPlan, (point) => {
    const rect = el.getBoundingClientRect();
    const x = (point.clientX - rect.left) / rect.width * SIZE;
    const y = (point.clientY - rect.top) / rect.height * SIZE;
    const radius = Math.hypot(x - C, y - C);
    if (radius < R_IN || radius > R_OUT) return NaN;
    return minuteAt(point) + (fullDay ? 0 : half * HALF);
  }, o.onAllDayDrop ? (...args) => o.onAllDayDrop(...args) : void 0, "", (span) => {
    showCenter(span != null ? span : void 0, "Schedule");
    if (!span) {
      dropPreview == null ? void 0 : dropPreview.remove();
      dropPreview = void 0;
      return;
    }
    dropPreview != null ? dropPreview : dropPreview = svg(el, "path", { class: "tasktime-selection-arc tasktime-drop-preview" });
    const base = fullDay ? 0 : half * HALF;
    const end = Math.min(base + cycle2, span.start + span.duration);
    dropPreview.setAttribute("d", band(span.start - base, end - span.start, cycle2));
    dropPreview.setAttribute("aria-label", `Drop at ${range3(span.start, span.duration)}`);
  }, o.date);
  const range3 = (start, duration2) => `${formatClock(start, fmt)}\u2013${formatClock(start + duration2, fmt)} \xB7 ${formatDuration(duration2)}`;
  const previewPlan = () => {
    const active3 = drag;
    if (!active3 || active3.copying) return o.plan;
    return o.plan.map((a) => a.id === active3.id ? { ...a, start: active3.cur.start, duration: active3.cur.duration } : a).sort((a, b) => a.start - b.start);
  };
  const paint = () => {
    var _a2, _b2;
    const base = fullDay ? 0 : half * HALF;
    const plan = previewPlan();
    const slots = fullDay ? fillEmptyTime(plan) : splitHalves(fillEmptyTime(plan))[half];
    while (el.firstChild) el.removeChild(el.firstChild);
    svg(el, "circle", { cx: C, cy: C, r: (R_OUT + R_IN) / 2, class: "tasktime-plate" });
    const startBound = Math.max(from, base), endBound = Math.min(to, base + cycle2);
    showCenter = dialCenter(el, slots, base, startBound, endBound, fmt);
    const selection = o.selection && o.selection.start < endBound && o.selection.start + o.selection.duration > startBound ? o.selection : void 0;
    if (drag) {
      const action = drag.copying ? "Copy" : drag.mode === "move" ? "Move" : "Resize";
      showCenter(drag.cur, drag.valid ? action + " \xB7 " + formatDuration(drag.cur.duration) : "Unavailable");
    } else if (draft) showCenter(draft, formatDuration(draft.duration));
    else showCenter(selection);
    el.setAttribute("aria-label", fullDay ? "24-hour dial" : `${half ? "PM" : "AM"} dial`);
    for (const originalSlot of slots) {
      const start = Math.max(originalSlot.start, from - base);
      const end = Math.min(originalSlot.start + originalSlot.duration, to - base);
      if (end <= start) continue;
      const slot = { ...originalSlot, start, duration: end - start };
      const path = svg(el, "path", {
        d: band(slot.start, slot.duration, cycle2),
        class: slot.empty ? "tasktime-seg is-empty" : "tasktime-seg",
        "stroke-width": INSET * 2,
        "stroke-linejoin": "round"
      });
      const abs = slot.start + base;
      if (!slot.empty && slot.duration >= 10) {
        const [x1, y1] = pt(R_IN, slot.start, cycle2);
        const [x2, y2] = pt(R_OUT, slot.start, cycle2);
        svg(el, "line", { x1, y1, x2, y2, class: "tasktime-dial-divider" });
      }
      path.setAttribute("role", "button");
      path.setAttribute("tabindex", "0");
      if (slot.empty) {
        path.setAttribute("aria-label", `Free ${range3(abs, slot.duration)}. Add task`);
        let preview;
        const clear = () => {
          preview == null ? void 0 : preview.remove();
          preview = void 0;
          if (!drag && !dropPreview && !draft) showCenter(selection);
        };
        const suggest = (minute2) => {
          if (drag || dropPreview || draft) return;
          const free = freeSlotAt(interactionPlan, minute2);
          if (!free) {
            clear();
            return;
          }
          preview != null ? preview : preview = svg(el, "path", { class: "tasktime-dial-suggestion", "aria-hidden": "true" });
          const start2 = Math.max(base, free.start), end2 = Math.min(base + cycle2, free.start + free.duration);
          preview.setAttribute("d", band(start2 - base, end2 - start2, cycle2));
          showCenter(free, o.quickAdd ? "Quick add" : void 0);
        };
        path.addEventListener("pointermove", (e) => suggest(minuteAt(e) + base));
        path.addEventListener("pointerleave", clear);
        path.addEventListener("focus", () => {
          if (path.matches(":focus-visible")) suggest(abs);
        });
        path.addEventListener("blur", clear);
        const create = (minute2) => {
          const free = freeSlotAt(interactionPlan, minute2);
          if (free) o.onNew(free.start, free.duration);
        };
        const suppressClick = bindRangeSelection(path, {
          quickAdd: o.quickAdd,
          host: el,
          clockFormat: fmt,
          plan: interactionPlan,
          onNew: (start2, duration2) => o.onNew(start2, duration2),
          onBusy: (busy) => o.onBusy(busy),
          minuteAt(event, previous) {
            const local = minuteAt(event);
            if (previous === void 0) return base + local;
            return trackPointer({ abs: previous, local: (previous % cycle2 + cycle2) % cycle2 }, local, cycle2).abs;
          },
          preview(span) {
            draft = span;
            if (!fullDay) {
              const next = span && base === 0 && span.start + span.duration > HALF ? 1 : span && base === HALF && span.start < HALF ? 0 : o.half;
              if (next !== half) {
                half = next;
                o.onHalf(half);
              }
            }
            paint();
          }
        });
        path.addEventListener("click", (e) => {
          if (!suppressClick()) create(e.detail === 0 ? abs : minuteAt(e) + base);
        });
        path.addEventListener("keydown", (e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            create(abs);
          }
        });
        continue;
      }
      const original2 = o.plan.find((a) => a.id === slot.id);
      if (!original2) continue;
      if (o.date) path.setAttribute("data-tt-slot", o.date + "/" + original2.start);
      const active3 = drag && !drag.copying && drag.id === slot.id ? drag : null;
      const shown = active3 ? active3.cur : { start: original2.start, duration: original2.duration };
      const label = range3(shown.start, shown.duration);
      path.setAttribute("aria-label", `${original2.plainBullet ? "Event \xB7 " : ""}${readableTitle(original2.name)} ${label}`);
      if (o.trackActivity) applyActivityTint(path, o.trackActivity(path, original2));
      else tintActivity(path, original2.name, o.activityColors);
      if (original2.plainBullet) path.classList.toggle("is-event", true);
      if (o.blockLabelMode !== "none") {
        const mid = slot.start + slot.duration / 2;
        const radius = (R_IN + R_OUT) / 2;
        const length = 2 * Math.PI * radius * slot.duration / cycle2;
        const status = indicator(original2, o);
        const rule = o.activityColors && activityColor(original2.name, o.activityColors);
        const icon = (rule == null ? void 0 : rule.icon) && o.blockLabelMode !== "text" && length >= 20 ? (0, import_obsidian20.getIcon)(rule.icon) : null;
        const symbols = svg(el, "g", { class: "tt-clock-label", "aria-hidden": "true" });
        const pair = !!status && length >= 36;
        if (length >= 20 && (!status || pair)) {
          const [x, y] = pt(radius, mid + (pair ? 8 * cycle2 / (2 * Math.PI * radius) : 0), cycle2);
          if (icon) {
            const box = svg(symbols, "svg", { x: x - 7, y: y - 7, width: 14, height: 14, class: "tt-clock-symbol", "aria-hidden": "true" });
            icon.setAttribute("width", "14");
            icon.setAttribute("height", "14");
            box.appendChild(icon);
          } else {
            const title = displayTaskName(original2.name, o.priorityTags, original2.plainBullet, o.activityColors, o.showBlockTags);
            svg(symbols, "text", { x, y, class: "tt-clock-symbol" + (original2.done && o.strikeCompletedTitles ? " tt-strike" : ""), "aria-hidden": "true" }).textContent = blockInitials(title);
          }
        }
        if (status) {
          const [x, y] = pt(radius, mid - (pair ? 8 * cycle2 / (2 * Math.PI * radius) : 0), cycle2);
          if (original2.plainBullet) {
            const r = Math.min(4, length / 3);
            svg(symbols, "polygon", { points: `${x},${y - r} ${x + r},${y} ${x},${y + r} ${x - r},${y}`, class: "tasktime-dial-event" });
          } else svg(symbols, "text", { x, y, class: "tt-clock-symbol" }).textContent = status;
        }
      }
      bindTaskTooltip(path, original2, label, o.priorityTags, o.activityColors, o.onLink);
      path.classList.toggle("is-past", taskIsPast(original2, !!o.pastDay, o.nowMin));
      if (original2.done) path.classList.toggle("is-done", o.softenCompletedBlocks !== false);
      else if (o.nowMin !== null && o.nowMin >= original2.start && o.nowMin < original2.start + original2.duration) path.classList.add("is-current");
      if (active3) path.classList.add("is-dragging");
      if (active3 && !active3.valid) path.classList.add("is-invalid-drop");
      markRepeat(path, original2);
      path.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          o.onOpen(original2);
        }
      });
      if (o.onMenu) bindTaskContext(path, (point) => o.onMenu(point, original2));
      const grab = Math.max(2, Math.min(EDGE_MIN, original2.duration / 4));
      path.addEventListener("pointermove", (e) => {
        if (drag) return;
        const mode = e.altKey ? "move" : visibleEdgeMode(minuteAt(e), original2.start, original2.start + original2.duration, base, grab, cycle2);
        path.classList.toggle("tasktime-cursor-move", mode === "move");
        path.classList.toggle("tasktime-cursor-resize", !(mode === "move"));
      });
      path.addEventListener("pointerleave", () => {
        if (!drag) path.classList.remove("tasktime-cursor-move", "tasktime-cursor-resize");
      });
      path.addEventListener("touchstart", (event) => {
        if (event.cancelable) event.preventDefault();
      }, { passive: false });
      path.addEventListener("pointerdown", (e) => beginGesture(e));
      const beginGesture = (e, edge) => {
        var _a3;
        if (drag || e.isPrimary === false) return;
        if (e.pointerType === "mouse" && (e.button !== 0 || e.ctrlKey)) return;
        e.preventDefault();
        e.stopPropagation();
        const touch = e.pointerType === "touch";
        touchMenuAttempted = false;
        const downLocal = minuteAt(e);
        const mobile = touch && mobileUI(el.ownerDocument);
        const end2 = original2.start + original2.duration;
        const mode = edge != null ? edge : e.altKey ? "move" : visibleEdgeMode(
          downLocal,
          original2.start,
          end2,
          base,
          mobile ? Math.min(grab, slot.duration * 0.28) : grab,
          cycle2,
          mobile ? startBound : base,
          mobile ? endBound : base + cycle2
        );
        const snapTouch = touchSnap(mode, original2, from, to, 5);
        const startHalf = half;
        const state = {
          mobile,
          copying: !!e.altKey,
          valid: true,
          id: original2.id,
          mode,
          orig: { start: original2.start, duration: original2.duration },
          bounds: neighbours(interactionPlan, original2.id),
          cur: { start: original2.start, duration: original2.duration },
          downAbs: base + downLocal,
          abs: base + downLocal,
          lastLocal: downLocal,
          pointerId: e.pointerId,
          moved: false
        };
        drag = state;
        if (touch) o.onBusy(true);
        const doc = el.ownerDocument;
        const allDay = timedAllDayHover(doc, !state.copying && mode === "move" && o.onToAllDay ? (to2) => o.onToAllDay(original2.id, to2) : void 0);
        const downX = e.clientX;
        const downY = e.clientY;
        try {
          el.setPointerCapture(state.pointerId);
        } catch (e2) {
        }
        const onPointerMove = (ev) => {
          if (ev.pointerId !== state.pointerId || drag !== state) return;
          const firstMove = !state.moved;
          if (firstMove && (hold == null ? void 0 : hold.waiting(ev))) return;
          if (!state.moved) {
            if (Math.abs(ev.clientX - downX) < DRAG_MIN && Math.abs(ev.clientY - downY) < DRAG_MIN) return;
            state.moved = true;
            if (!touch) o.onBusy(true);
          }
          pan.update(ev);
          if (allDay.update(ev)) {
            hold == null ? void 0 : hold.hide();
            return;
          }
          const tracked = trackPointer({ abs: state.abs, local: state.lastLocal }, minuteAt(ev), cycle2);
          state.abs = tracked.abs;
          state.lastLocal = tracked.local;
          const d = state.abs - state.downAbs;
          const previous = state.cur, wasValid = state.valid, oldHalf = half;
          if (state.copying) {
            const start2 = snap(state.orig.start + d);
            const r = el.getBoundingClientRect();
            const radius = Math.hypot(ev.clientX - r.left - r.width / 2, ev.clientY - r.top - r.height / 2) * SIZE / r.width;
            state.valid = radius >= R_IN && radius <= R_OUT && start2 >= from && start2 + state.orig.duration <= to && !findOverlap(o.plan, start2, state.orig.duration);
            state.cur = { start: start2, duration: state.orig.duration };
          } else if (mobile) {
            const rect = el.getBoundingClientRect();
            const radius = Math.hypot(ev.clientX - rect.left - rect.width / 2, ev.clientY - rect.top - rect.height / 2) * SIZE / rect.width;
            const anchor = mode === "right" ? original2.start + original2.duration : original2.start;
            const result = snapTouch(anchor + d, o.plan, original2.id);
            const error = radius < R_IN - 28 || radius > R_OUT + 28 ? "Outside the clock" : result.error;
            state.valid = !error;
            if (error) {
              hold == null ? void 0 : hold.show(ev, state.cur, void 0, error);
              if (firstMove || wasValid) paint();
              return;
            }
            state.cur = result.span;
          } else state.cur = state.mode === "move" ? { start: moveTarget(interactionPlan, state.id, state.orig, d), duration: state.orig.duration } : applyDrag(state.mode, state.orig, d, state.bounds);
          hold == null ? void 0 : hold.show(ev, state.cur);
          const focus = state.mode === "move" ? state.abs : state.mode === "left" ? state.cur.start : state.cur.start + state.cur.duration;
          const next = state.mode === "right" ? focus > HALF ? 1 : 0 : focus >= HALF ? 1 : 0;
          if (!fullDay && next !== half) {
            half = next;
            o.onHalf(half);
          }
          if (firstMove || oldHalf !== half || wasValid !== state.valid || previous.start !== state.cur.start || previous.duration !== state.cur.duration) paint();
        };
        const pan = edgeScroll(viewport, onPointerMove);
        const finish = (commit, held = false) => {
          var _a4, _b3;
          pan.stop();
          const selecting = commit && !(drag == null ? void 0 : drag.moved) && (hold == null ? void 0 : hold.select());
          if (hold == null ? void 0 : hold.finish(commit)) held = true;
          untrack();
          doc.removeEventListener("pointermove", onPointerMove, true);
          doc.removeEventListener("pointerup", onUp, true);
          doc.removeEventListener("pointercancel", onCancel, true);
          doc.removeEventListener("keydown", onKey, true);
          (_a4 = doc.defaultView) == null ? void 0 : _a4.removeEventListener("blur", onCancel);
          const state2 = drag;
          if (!state2) return;
          drag = null;
          if (!state2.moved) {
            if (!selecting) paint();
            if (touch) o.onBusy(false);
            if (commit && !held) o.onOpen(original2);
            return;
          }
          if (allDay.finish(commit)) {
            paint();
            o.onBusy(false);
            return;
          }
          const changed = state2.cur.start !== state2.orig.start || state2.cur.duration !== state2.orig.duration;
          if (state2.copying) {
            paint();
            o.onBusy(false);
            if (commit && changed && state2.valid) (_b3 = o.onCopy) == null ? void 0 : _b3.call(o, state2.id, state2.cur.start);
            return;
          }
          if (!commit || !changed || !state2.valid) {
            if (half !== startHalf) {
              half = startHalf;
              o.onHalf(half);
            }
            paint();
            o.onBusy(false);
            return;
          }
          o.onMove(state2.id, state2.cur.start, state2.cur.duration);
          o.onBusy(false);
        };
        const onUp = (ev) => {
          if (ev.pointerId !== state.pointerId) return;
          if (touch || state.moved) onPointerMove(ev);
          finish(true, touch && (touchMenuAttempted || ev.timeStamp - e.timeStamp >= TOUCH_HOLD_MS));
        };
        const onCancel = (ev) => {
          if ("pointerId" in ev && ev.pointerId !== state.pointerId) return;
          finish(false);
        };
        const onKey = (event) => {
          if (event.key === "Escape") {
            event.preventDefault();
            finish(false);
          }
        };
        const selectArc = () => {
          const rect = el.getBoundingClientRect();
          const grip = (minute2, side) => {
            if (minute2 < startBound || minute2 > endBound) return;
            const [x, y] = pt(side === "left" ? R_IN : R_OUT, minute2 - base, cycle2);
            return {
              x: rect.left + x * rect.width / SIZE,
              y: rect.top + y * rect.height / SIZE,
              begin: (event) => beginGesture(event, side)
            };
          };
          return selectTouch([path], grip(original2.start, "left"), grip(original2.start + original2.duration, "right"));
        };
        const hold = armTimedTouch(el, e, mode === "move" ? "Move" : mode === "left" ? "Resize start" : "Resize end", state.orig, fmt, () => finish(false), path, original2.name, selectArc);
        const untrack = trackTaskDrag(host, () => finish(false));
        doc.addEventListener("keydown", onKey, true);
        doc.addEventListener("pointermove", onPointerMove, true);
        doc.addEventListener("pointerup", onUp, true);
        doc.addEventListener("pointercancel", onCancel, true);
        (_a3 = doc.defaultView) == null ? void 0 : _a3.addEventListener("blur", onCancel);
      };
    }
    for (const span of outsideHours(o.hours, Math.max(base, from), Math.min(base + cycle2, to))) {
      svg(el, "path", { d: band(span.start - base, span.duration, cycle2), class: "tasktime-hours-arc", "aria-hidden": "true" });
    }
    if ((drag == null ? void 0 : drag.mobile) && drag.moved && !drag.copying) {
      const start = Math.max(startBound, drag.orig.start), end = Math.min(endBound, drag.orig.start + drag.orig.duration);
      if (end > start) svg(el, "path", {
        d: band(start - base, end - start, cycle2),
        class: "tasktime-touch-arc-origin",
        "aria-hidden": "true"
      });
    }
    const highlighted = (drag == null ? void 0 : drag.copying) && drag.valid ? drag.cur : draft != null ? draft : o.selection;
    if (highlighted) {
      const start = Math.max(base, from, highlighted.start);
      const end = Math.min(base + cycle2, to, highlighted.start + highlighted.duration);
      if (end > start) {
        const preview = svg(el, "path", { d: band(start - base, end - start, cycle2), class: "tasktime-selection-arc", "aria-label": `New task ${range3(highlighted.start, highlighted.duration)}` });
        svg(preview, "title").textContent = `New task \xB7 ${range3(highlighted.start, highlighted.duration)}`;
      }
    }
    const visibleMark = (offset) => {
      if (startBound >= endBound) return false;
      if (offset === 0 && endBound === base + cycle2) return true;
      return base + offset >= startBound && base + offset <= endBound;
    };
    const tickStep = (_a2 = o.clockTickInterval) != null ? _a2 : 10;
    for (let minute2 = 0; minute2 < cycle2; minute2 += tickStep) {
      if (!visibleMark(minute2)) continue;
      const hour = minute2 % 60 === 0, halfHour = minute2 % 30 === 0;
      const length = hour ? minute2 % 180 === 0 ? 10 : 8 : halfHour ? 5 : 2.5;
      const [x1, y1] = pt(R_IN - 1, minute2, cycle2);
      const [x2, y2] = pt(R_IN - 1 - length, minute2, cycle2);
      svg(el, "line", { x1, y1, x2, y2, class: `tasktime-dial-minute ${hour ? "is-hour" : halfHour ? "is-half-hour" : "is-minor"}` });
    }
    const labelStep = (_b2 = o.clockLabelInterval) != null ? _b2 : 1;
    const hours4 = fullDay ? Array.from({ length: 24 }, (_, i) => i) : Array.from({ length: 12 }, (_, i) => i || 12);
    for (const h of hours4) {
      if (!labelStep || h % labelStep !== 0) continue;
      if (!visibleMark((fullDay ? h : h % 12) * 60)) continue;
      const [x, y] = pt(R_IN - 22, fullDay ? h * 60 : h % 12 * 60, cycle2);
      const t = svg(el, "text", { x, y, class: h % 3 === 0 ? "tasktime-num is-major" : "tasktime-num is-minor", "text-anchor": "middle", "dominant-baseline": "central" });
      t.textContent = fullDay ? fmt === "24h" ? String(h === 0 && from > 0 && to === 1440 ? 24 : h).padStart(2, "0") : `${h % 12 || 12}${h % 3 === 0 ? h < 12 ? "a" : "p" : ""}` : String(h);
    }
    if (o.nowMin !== null && o.nowMin >= from && o.nowMin < to && (fullDay || (o.nowMin >= HALF ? 1 : 0) === half)) {
      const [x1, y1] = pt(R_IN - 8, o.nowMin % cycle2, cycle2);
      const [x2, y2] = pt(R_OUT + 4, o.nowMin % cycle2, cycle2);
      svg(el, "line", { x1, y1, x2, y2, class: "tasktime-hand-halo" });
      svg(el, "line", { x1, y1, x2, y2, class: "tasktime-hand" });
      svg(el, "circle", { cx: x2, cy: y2, r: 5, class: "tasktime-pin" });
    }
  };
  paint();
}

// src/ui/calendar/lanes.ts
function calendarLanes(plan, from, to) {
  const lanes = /* @__PURE__ */ new Map();
  const ends = [];
  const group = [];
  const finish = () => {
    if (ends.length > 1) for (const item of group) lanes.get(item).count = ends.length;
    else if (group.length) lanes.delete(group[0]);
    ends.length = 0;
    group.length = 0;
  };
  let until = -Infinity;
  const visible = plan.filter((item) => item.start < to && item.start + item.duration > from);
  visible.sort((a, b) => a.start - b.start || b.duration - a.duration);
  for (const item of visible) {
    if (item.start >= until) finish();
    const free = ends.findIndex((end) => end <= item.start);
    const index = free < 0 ? ends.length : free;
    ends[index] = item.start + item.duration;
    until = Math.max(until, ends[index]);
    lanes.set(item, { index, count: 1 });
    group.push(item);
  }
  finish();
  return lanes;
}
function applyLane(element, lane) {
  if (!lane) return;
  element.classList.add("has-lane");
  element.style.setProperty("--tt-lane-start", 100 * lane.index / lane.count + "%");
  element.style.setProperty("--tt-lane-end", 100 * (lane.count - lane.index - 1) / lane.count + "%");
}

// src/domain/category-groups.ts
function categoryGroups(items, rules) {
  const leaves = new Map(items.map((item) => {
    var _a;
    return [item.tag, { ...item, previous: (_a = item.previous) != null ? _a : 0, children: [] }];
  }));
  for (const { rule, children } of categoryTree(rules).reverse()) {
    if (!children.length) continue;
    const members = [];
    for (const child of [...children, rule]) {
      const item = leaves.get(child.tag);
      if (!item) continue;
      leaves.delete(child.tag);
      members.push(child === rule ? { ...item, name: item.name + " only" } : item);
    }
    if (members.length) leaves.set(rule.tag, {
      tag: rule.tag + "/*",
      name: categoryLabel(rule),
      color: rule.color,
      children: members,
      minutes: members.reduce((sum, item) => sum + item.minutes, 0),
      previous: members.reduce((sum, item) => sum + item.previous, 0)
    });
  }
  return [...leaves.values()].sort((a, b) => b.minutes - a.minutes || b.previous - a.previous);
}
function flattenGroups(groups, expanded) {
  return groups.flatMap((group) => !expanded || expanded.has(group.tag) ? [group, ...flattenGroups(group.children, expanded)] : [group]);
}
function groupMinutes(item, amounts) {
  var _a;
  if (!item.children.length) return (_a = amounts.get(item.tag)) != null ? _a : 0;
  return item.children.reduce((sum, child) => sum + groupMinutes(child, amounts), 0);
}
function legendBranch(groups, selected2) {
  var _a;
  const rows2 = flattenGroups(groups);
  return (_a = rows2.find((group) => group.children.length && group.tag === selected2)) != null ? _a : rows2.find((group) => group.children.some((child) => child.tag === selected2));
}
function categoryMatches(filter, tag) {
  if (!filter) return true;
  if (!filter.endsWith("/*")) return filter === tag;
  const parent = filter.slice(0, -2).toLowerCase();
  const value = tag == null ? void 0 : tag.toLowerCase();
  return value === parent || !!value && value.startsWith(parent + "/");
}

// src/ui/calendar/activity-legend.ts
function activityLegend(root, days, plans, rules, from, to, selection = {}, show = true) {
  var _a;
  if (!(rules == null ? void 0 : rules.length)) {
    selection.tag = void 0;
    return () => void 0;
  }
  const summary = activitySummary(days, plans, rules, from, to);
  const chips = /* @__PURE__ */ new Map();
  const tags = /* @__PURE__ */ new WeakMap();
  function update(el) {
    el.classList.toggle("is-muted-activity", !categoryMatches(selection.tag, tags.get(el)));
  }
  if (show && selection.untimed) {
    for (const activity of selection.untimed) {
      const rule = activityColor(activity.name, rules);
      if (rule && !summary.totals.has(rule.tag)) summary.totals.set(rule.tag, 0);
    }
  }
  if (show && selection.tag) {
    const path = selection.tag.replace("/*", "");
    if (rules.some((rule) => rule.tag === path) && !summary.totals.has(path) && !Array.from(summary.totals.keys()).some((tag) => categoryMatches(selection.tag, tag))) summary.totals.set(path, 0);
  }
  if (show && summary.totals.size) {
    let choose = function(tag) {
      var _a2;
      selection.tag = tag;
      refresh();
      root.querySelectorAll(".tasktime-highlightable").forEach(update);
      (_a2 = selection.changed) == null ? void 0 : _a2.call(selection);
    }, refresh = function() {
      const branch = legendBranch(groups, selection.tag);
      const ancestor = rows2.find((item) => branch && item.children.includes(branch));
      if (up) up.hidden = !ancestor;
      if (up && ancestor) {
        up.setText("\u2190 " + ancestor.name);
        up.onclick = () => {
          var _a2;
          choose(ancestor.tag);
          (_a2 = chips.get(ancestor.tag)) == null ? void 0 : _a2.focus();
        };
      }
      clear.hidden = !selection.tag;
      revealFilter(legend);
      const visible = new Set((branch ? [branch, ...branch.children] : groups).map((item) => item.tag));
      for (const [key3, button] of chips) {
        button.hidden = !visible.has(key3);
        button.setAttribute("aria-pressed", String(key3 === selection.tag));
        if (key3.endsWith("/*")) button.setAttribute("aria-expanded", String((branch == null ? void 0 : branch.tag) === key3));
      }
    };
    const legend = root.createDiv({ cls: "tasktime-activity-legend", attr: { role: "group", "aria-label": "Filter by category" } });
    const groups = categoryGroups(rules.filter((rule) => summary.totals.has(rule.tag)).map((rule) => ({
      tag: rule.tag,
      name: categoryLabel(rule),
      color: rule.color,
      minutes: summary.totals.get(rule.tag)
    })), rules);
    const order = rules.map((rule) => rule.tag);
    groups.sort((a, b) => order.indexOf(a.tag.replace("/*", "")) - order.indexOf(b.tag.replace("/*", "")));
    const clear = legend.createEl("button", { cls: "tasktime-all-categories", text: "\u2190 All", attr: { "aria-label": "All categories" } });
    clear.onclick = () => {
      var _a2, _b, _c;
      const parent = legendBranch(groups, selection.tag);
      const previous = selection.tag;
      choose(void 0);
      if (previous) (_c = chips.get((_b = (_a2 = groups.find((g) => {
        var _a3;
        return categoryMatches(g.tag, (_a3 = parent == null ? void 0 : parent.tag) != null ? _a3 : previous);
      })) == null ? void 0 : _a2.tag) != null ? _b : previous)) == null ? void 0 : _c.focus({ preventScroll: true });
    };
    const rows2 = flattenGroups(groups);
    const up = rows2.some((item) => item.children.some((child) => child.children.length)) ? legend.createEl("button", { cls: "tasktime-legend-up" }) : void 0;
    for (const item of rows2) {
      const { tag, name, color, minutes } = item;
      const path = tag.replace("/*", "");
      const time = minutes ? " \xB7 " + formatDuration(minutes) : "";
      const chip = legend.createEl("button", { attr: { title: path + time, "aria-label": name + time } });
      addCategoryIcon(chip, (_a = rules.find((rule) => rule.tag === path)) == null ? void 0 : _a.icon);
      chip.createSpan({ cls: "tasktime-legend-name", text: name });
      chip.createSpan({ cls: "tasktime-legend-time", text: time });
      const count = item.children.filter((child) => child.tag !== path).length;
      if (count) chip.createSpan({ cls: "tasktime-branch-count", text: "+" + count, attr: { title: "Show subcategories" } });
      if (color) chip.style.setProperty("--tt-tint", color);
      chip.onclick = () => {
        var _a2;
        choose(selection.tag === tag ? void 0 : tag);
        if (chip.hidden) (_a2 = legend.querySelector("button:not([hidden])")) == null ? void 0 : _a2.focus();
      };
      chips.set(tag, chip);
    }
    if (selection.tag && !chips.has(selection.tag)) selection.tag = void 0;
    refresh();
  } else selection.tag = void 0;
  return (el, activity) => {
    const rule = activity && summary.colors.get(activity);
    if (chips.size) {
      tags.set(el, rule == null ? void 0 : rule.tag);
      el.classList.add("tasktime-highlightable");
      update(el);
    }
    return rule;
  };
}

// src/ui/calendar/axis.ts
function axisLabel(minute2, fmt) {
  if (minute2 % 60) return formatClock(minute2, fmt);
  const hour = minute2 / 60;
  if (fmt === "24h") return String(hour).padStart(2, "0");
  return `${hour % 12 || 12} ${hour % 24 >= 12 ? "PM" : "AM"}`;
}
function* clockTicks(from, to, step) {
  yield from;
  for (let minute2 = from + step - from % step; minute2 < to; minute2 += step) yield minute2;
}
function horizontalTicks(from, to, scale, showEnd, fmt) {
  const step = fittedTickStep(scale);
  const ticks = [];
  for (const minute2 of clockTicks(from, to, step)) {
    if (from % 60 && minute2 !== from && (minute2 - from) * scale < (fmt === "12h" ? 62 : 40)) continue;
    if (showEnd && minute2 !== from && (to - minute2) * scale < (fmt === "12h" ? 96 : 54)) break;
    ticks.push(minute2);
  }
  if (showEnd) ticks.push(to);
  return ticks;
}

// src/domain/block-paint.ts
function tileGaps(cell, entries) {
  const gaps = [];
  let cursor = cell.start;
  const end = cell.start + cell.duration;
  for (const a of [...entries].sort((a2, b) => a2.start - b.start)) {
    if (a.start >= end || cursor >= end) break;
    if (a.start > cursor) gaps.push({ start: cursor, duration: a.start - cursor });
    cursor = Math.max(cursor, a.start + a.duration);
  }
  if (cursor < end) gaps.push({ start: cursor, duration: end - cursor });
  return gaps;
}
function paintRange(gap, anchor, at, from, to, size) {
  const first = from + Math.floor((anchor - from) / size) * size;
  at = from + Math.floor((at - from) / size) * size;
  const start = Math.max(from, gap.freeStart, Math.min(first, at));
  const end = Math.min(to, gap.freeEnd, Math.max(first, at) + size);
  return { start, duration: end - start };
}
function categoryTitle(rule) {
  return categoryLabel(rule) + " " + rule.tag;
}
function paintName(brush, rules) {
  const rule = rules.find((item) => item.tag === brush.tag);
  const title = brush.name.trim();
  if (!rule) return title;
  return title ? withCategory(title, rule.tag, rules) : categoryTitle(rule);
}
function paintChoices(data, entries) {
  const choices = [];
  const rules = data.activityColorsEnabled ? visibleCategories(data) : [];
  const seen = /* @__PURE__ */ new Set();
  for (const entry of entries) {
    if (entry.allDay) continue;
    const rule = data.activityColorsEnabled && activityColor(entry.name, data.activityColors);
    if (rule && !rules.includes(rule)) continue;
    const name = entry.name.replace(/(?:^|\s)\^[\w-]+\s*$/, "").trim();
    const event = data.timedTaskFormat === "mixed" ? !!entry.plainBullet : data.timedTaskFormat === "bullet";
    const key3 = Number(event) + name;
    if (!name || seen.has(key3)) continue;
    seen.add(key3);
    choices.push({ name, event });
  }
  return choices;
}

// src/ui/calendar/block-appearance.ts
function blockAppearance(o, trackActivity) {
  function track(button, activity) {
    const rule = trackActivity(button, activity);
    if (rule) button.style.setProperty("--tt-tint", rule.color);
    if ((activity == null ? void 0 : activity.done) && !activity.plainBullet) {
      button.addClass("is-block-done");
      if (o.strikeCompletedTitles) button.addClass("tt-strike");
      if (o.softenCompletedBlocks !== false) button.addClass("is-block-softened");
    }
    return rule;
  }
  function run(across, day) {
    const rectangle = !o.blockShape || o.blockShape === "rectangle";
    const connect = rectangle && o.connectBlocks !== false;
    let content, length = 1;
    let previous;
    return (button, index, cell, until, activity, name, text, category) => {
      var _a;
      const alone = !button.classList.contains("has-lane");
      const prior = previous == null ? void 0 : previous.activity;
      const aligned = across === 1 ? o.showDayHeaders !== false || !button.classList.contains("is-partial") && !(previous == null ? void 0 : previous.button.classList.contains("is-partial")) : index % across !== 0;
      const continuation = alone && previous && previous.index + 1 === index && prior && (prior === activity || aligned && o.connectBlocks !== false && prior.start + prior.duration === activity.start && previous.name === name && previous.tag === (category == null ? void 0 : category.tag) && !!prior.plainBullet === !!activity.plainBullet && !!prior.done === !!activity.done);
      const adjacent = continuation && rectangle && aligned;
      if (connect && adjacent && previous) {
        previous.button.addClass("joins-next");
        button.addClass("joins-previous");
      }
      previous = alone ? { button, index, activity, name, tag: category == null ? void 0 : category.tag } : void 0;
      const mode = (_a = o.blockLabelMode) != null ? _a : "both";
      const firstVisible = index === 0 || activity.start >= cell.start;
      if (firstVisible && !continuation && mode !== "none") {
        content = button.createSpan({ cls: "tasktime-block-content" });
        const label = content.createSpan({ cls: "tasktime-block-label" });
        if (mode !== "icon") renderTaskTitle(label, text, text.includes("[[") && o.onLink && !o.paint ? (target, newLeaf) => o.onLink(day, target, newLeaf) : void 0);
        const hasIcon = mode !== "text" && addCategoryIcon(label, category == null ? void 0 : category.icon);
        if (mode === "icon") label.addClass("is-icon-only");
        const status = indicator(activity, o);
        if (!o.minimalBlocks && !hasIcon && (mode !== "icon" || !status)) label.setAttribute("data-initials", blockInitials(activity.name));
        if (status) {
          if (mode === "icon" && hasIcon) {
            label.addClass("has-status-badge");
            content.createSpan({ cls: "tasktime-block-badge", text: status, attr: { "aria-hidden": "true" } });
          } else label.setAttribute("data-status", status);
        }
        length = 1;
      } else if (content && adjacent) {
        content.style.setProperty("--tt-run", String(++length));
        content.style.setProperty("--tt-run-end", until);
      } else content = void 0;
      if (!alone || !rectangle || mode === "icon" || across === 1 && o.showDayHeaders === false) content = void 0;
    };
  }
  return { track, run };
}

// src/ui/calendar/block-clipboard.ts
var import_obsidian21 = require("obsidian");
var BlockClipboard = class {
  constructor(save, first, open) {
    this.save = save;
    this.first = first;
    this.open = open;
    this.copies = /* @__PURE__ */ new Map();
  }
  copy(single, source, task) {
    this.copies.set(single, { source, preset: duplicatePreset(task, task.start) });
  }
  available(single, day) {
    const copy = this.copies.get(single);
    if (!copy) return false;
    return single ? copy.source === day : weekStart(copy.source, this.first()) === weekStart(day, this.first());
  }
  paste(single, day, start) {
    const copy = this.copies.get(single);
    if (!copy || !this.available(single, day)) return Promise.resolve(false);
    const { name, duration: duration2, plainBullet, nested } = copy.preset;
    return this.save(day, { name, start, duration: duration2, plainBullet }, nested);
  }
  actions(single) {
    return {
      copy: (day, task) => {
        this.copy(single, day, task);
        new import_obsidian21.Notice(noticeText("Copied \xB7 " + task.name, (target, newLeaf) => this.open(day, target, newLeaf)), 1800);
      },
      available: (day) => this.available(single, day),
      paste: (day, start) => {
        void this.paste(single, day, start);
      },
      clear: () => this.copies.delete(single)
    };
  }
};
function bindBlockShortcut(button, key3, run) {
  button.setAttribute("aria-keyshortcuts", key3 === "c" ? "Control+C Meta+C" : "Control+V Meta+V");
  button.addEventListener("pointerdown", (event) => {
    if (event.pointerType !== "mouse" || event.button || !event.shiftKey || event.altKey) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    button.focus({ preventScroll: true });
  });
  button.addEventListener("keydown", (event) => {
    var _a;
    if (event.target !== button || event.defaultPrevented || event.isComposing || event.altKey || event.shiftKey || !(event.metaKey || event.ctrlKey) || event.key.toLowerCase() !== key3) return;
    const doc = button.ownerDocument;
    if (doc.activeElement !== button || taskDragActive(doc) || doc.querySelector(".modal-container, [role=dialog], .menu") || ((_a = doc.getSelection()) == null ? void 0 : _a.toString())) return;
    event.preventDefault();
    event.stopPropagation();
    if (!event.repeat) run();
  });
}
function bindPaste(button, actions, day, start, create) {
  const paste = () => actions.paste(day, start);
  bindBlockShortcut(button, "v", () => {
    if (actions.available(day)) paste();
    else new import_obsidian21.Notice("Copy a block in this period first.");
  });
  const open = (point) => {
    if (!actions.available(day)) return;
    const menu = new import_obsidian21.Menu();
    menu.addItem((item) => item.setTitle("Paste here").setIcon("clipboard-paste").onClick(paste));
    menu.addItem((item) => item.setTitle("Add task or event\u2026").setIcon("plus").onClick(create));
    menu.addItem((item) => item.setTitle("Clear copy").setIcon("x").onClick(() => {
      actions.clear();
    }));
    menu.showAtPosition(point);
  };
  bindTaskContext(button, open);
  return (event) => {
    if (event.shiftKey) return;
    if (actions.available(day) && (mobileUI(button.ownerDocument) || "pointerType" in event && event.pointerType === "touch")) {
      open({ x: event.clientX, y: event.clientY });
    } else create();
  };
}

// src/ui/calendar/block-gestures.ts
function blockDestination(mode, task, source, target, first) {
  if (mode !== "move" && source.day !== target.day) return;
  if (source.start === target.start && source.day === target.day) {
    return { day: source.day, start: task.start, duration: task.duration };
  }
  const start = mode === "move" ? target.start - (source.start - first) : mode === "start" ? target.start : task.start;
  const end = mode === "end" ? target.start + target.duration : task.start + task.duration;
  return { day: target.day, start, duration: mode === "move" ? task.duration : end - start };
}
function blockGestures(body, o, horizontal, range3) {
  const { from, to } = visibleHours(o.hours);
  const tiles = /* @__PURE__ */ new Map();
  const groups = /* @__PURE__ */ new Map();
  const columns = /* @__PURE__ */ new Map();
  function register(element, day, span) {
    const tile = { element, day, start: span.start, duration: span.duration };
    tiles.set(element, tile);
    if (!columns.has(day)) columns.set(day, []);
    columns.get(day).push(tile);
  }
  function bind(button, day, cell, task) {
    var _a;
    const source = { day, start: cell.start, duration: cell.duration };
    const begins = task.start >= cell.start;
    const ends = task.start + task.duration <= cell.start + cell.duration;
    const gesture = bindTimelineTask(button, (point) => {
      var _a2;
      return (_a2 = o.onMenu) == null ? void 0 : _a2.call(o, point, day, task);
    });
    const modeAt = (event) => {
      const rect = button.getBoundingClientRect();
      const length = horizontal ? rect.width : rect.height;
      const pos = horizontal ? event.clientX - rect.left : event.clientY - rect.top;
      if (pos < 0 || pos > length) return "move";
      const edge = Math.min(event.pointerType === "touch" ? 16 : 9, length * 0.28);
      return begins && pos <= edge ? "start" : ends && pos >= length - edge ? "end" : "move";
    };
    button.addEventListener("pointermove", (event) => {
      button.classList.toggle("is-resizing", modeAt(event) !== "move");
    });
    button.onclick = (event) => {
      if (!event.detail) o.onOpen(day, task);
    };
    const parts = (_a = groups.get(task)) != null ? _a : [];
    groups.set(task, parts);
    const part = { button };
    parts.push(part);
    if (begins) part.start = (event) => beginGesture(event, "start");
    if (ends) part.end = (event) => beginGesture(event, "end");
    button.addEventListener("pointerdown", (down) => beginGesture(down));
    function beginGesture(down, forced) {
      if (!gesture.begin(down) || down.button !== 0 || down.isPrimary === false) return;
      down.preventDefault();
      down.stopPropagation();
      const copying = !!down.altKey;
      const mobile = down.pointerType === "touch" && mobileUI(body.ownerDocument);
      const alongRow = horizontal && (!mobile || body.getAttribute("data-run-axis") !== "vertical");
      const mode = forced != null ? forced : copying ? "move" : mobile ? touchEdge(down, button, alongRow, begins, ends) : modeAt(down);
      const dragMode = mode === "start" ? "left" : mode === "end" ? "right" : "move";
      const action = copying ? "Copy" : mode === "move" ? "Move" : mode === "start" ? "Resize start" : "Resize end";
      const touch = down.pointerType === "touch";
      const doc = body.ownerDocument;
      const weeklyStart = o.weeklyTarget && endpointDate(o.weeklyTarget);
      const destinations = o.weeklyTarget && weeklyStart && !task.repeat && day >= weeklyStart && day < addDays(weeklyStart, 7) ? [...o.days, o.weeklyTarget] : o.days;
      const allDay = timedAllDayHover(doc, !copying && mode === "move" && o.onToAllDay ? (to2) => o.onToAllDay(day, task.id, to2) : void 0, destinations);
      const win = doc.defaultView;
      const id = down.pointerId;
      const first = columns.get(day).find((t) => t.start + t.duration > task.start).start;
      if (touch) o.onBusy(true);
      let active3 = false, moved = false, finished = false;
      let popup;
      let painted = [];
      let lastTile;
      const clear = () => {
        for (const el of painted) el.classList.remove("is-block-preview", "is-block-invalid");
        painted = [];
        lastTile = void 0;
      };
      const showPreview = (event, text, invalid = false) => {
        var _a2;
        if (!popup) {
          popup = doc.body.createDiv({ cls: "tasktime-all-day-drag-preview" });
          if (mobile) styleTouchPreview(popup, button, task.name);
        }
        popup.classList.toggle("is-invalid-preview", invalid);
        if (popup.textContent !== text) popup.textContent = text;
        if (touch) return positionTouchPreview(popup, event);
        popup.style.left = Math.max(4, Math.min(event.clientX + 12, ((_a2 = win == null ? void 0 : win.innerWidth) != null ? _a2 : 0) - popup.offsetWidth - 6)) + "px";
        popup.style.top = Math.max(4, event.clientY - 16 - popup.offsetHeight) + "px";
      };
      const rect = forced && button.getBoundingClientRect();
      const dx = rect ? rect.left + rect.width / 2 - down.clientX : 0;
      const dy = rect ? rect.top + rect.height / 2 - down.clientY : 0;
      const paint = (event) => {
        var _a2;
        const element = doc.elementFromPoint(event.clientX + dx, event.clientY + dy);
        if (allDay.update(event, element)) {
          clear();
          if (allDay.destination === o.weeklyTarget) showPreview(event, "Move to Weekly Tasks");
          else showPreview(event, (task.plainBullet ? "Convert to all-day task" : "Move to all-day") + " \xB7 " + allDay.destination);
          return;
        }
        const hit = element == null ? void 0 : element.closest(".tasktime-block-tile");
        let tile = hit && tiles.get(hit);
        if (mobile && tile && lastTile && tile !== lastTile) {
          const r = lastTile.element.getBoundingClientRect();
          const x = event.clientX + dx, y = event.clientY + dy;
          if (x >= r.left - 3 && x <= r.right + 3 && y >= r.top - 3 && y <= r.bottom + 3) tile = lastTile;
        }
        if (!tile) {
          clear();
          showPreview(event, action + " \xB7 Outside the grid", true);
          return;
        }
        const result = blockDestination(mode, task, source, tile, first);
        const error = !result ? "Resize on the original day" : result.duration < MIN_ACTIVITY ? "Minimum duration is 10 minutes" : !withinTouchHours(mobile ? dragMode : "move", task, result, from, to) ? "Outside visible hours" : findOverlap((_a2 = o.plans[result.day]) != null ? _a2 : [], result.start, result.duration, !copying && day === result.day ? task.id : void 0) ? "Time occupied" : void 0;
        const valid = result && !error;
        if (lastTile !== tile) {
          clear();
          lastTile = tile;
          painted = valid ? columns.get(result.day).filter((t) => t.start < result.start + result.duration && t.start + t.duration > result.start).map((t) => t.element) : [tile.element];
          for (const el of painted) el.addClass(valid ? "is-block-preview" : "is-block-invalid");
        }
        showPreview(event, [
          action,
          error,
          mobile ? touchDay(result == null ? void 0 : result.day) : result == null ? void 0 : result.day,
          result && result.duration > 0 ? range3(result) : "",
          result && result.duration > 0 ? formatDuration(result.duration) : ""
        ].filter(Boolean).join(" \xB7 "), !valid);
        return valid ? result : void 0;
      };
      let clearSelection;
      const begin = () => {
        active3 = true;
        if (!touch) o.onBusy(true);
        try {
          button.setPointerCapture(id);
        } catch (e) {
        }
        body.addClass("is-block-dragging");
        paint(down);
        if (mobile && !direct2) {
          const first2 = parts[0], last = parts[parts.length - 1];
          clearSelection = selectTouch(
            parts.map((p) => p.button),
            first2.start && barGrip(first2.button, alongRow, false, first2.start),
            last.end && barGrip(last.button, alongRow, true, last.end)
          );
        }
      };
      const direct2 = selectedTouch(down);
      const timer = touch && !direct2 ? window.setTimeout(begin, HOLD_MS) : void 0;
      if (direct2) begin();
      const move = (event) => {
        if (event.pointerId !== id) return;
        if (!moved && Math.hypot(event.clientX - down.clientX, event.clientY - down.clientY) < 6) return;
        if (touch && !active3) {
          cancel();
          return;
        }
        event.preventDefault();
        if (!active3) begin();
        if (!moved) clearSelection == null ? void 0 : clearSelection();
        if (!moved && mobile) for (const p of parts) p.button.classList.add("tasktime-touch-origin");
        moved = true;
        paint(event);
        pan.update(event);
      };
      const pan = edgeScroll(body, move, false, mode === "move" || alongRow ? "both" : "y");
      const finish = (up) => {
        var _a2, _b;
        if (finished) return;
        finished = true;
        const result = up && moved ? paint(up) : void 0;
        if (timer !== void 0) window.clearTimeout(timer);
        pan.stop();
        releaseTouch == null ? void 0 : releaseTouch();
        untrack();
        doc.removeEventListener("pointermove", move, true);
        doc.removeEventListener("pointerup", release, true);
        doc.removeEventListener("pointercancel", interrupted, true);
        doc.removeEventListener("keydown", key3, true);
        win == null ? void 0 : win.removeEventListener("blur", cancel);
        if ((_a2 = button.hasPointerCapture) == null ? void 0 : _a2.call(button, id)) button.releasePointerCapture(id);
        clear();
        popup == null ? void 0 : popup.remove();
        body.classList.remove("is-block-dragging");
        if (mobile && moved) for (const p of parts) p.button.classList.remove("tasktime-touch-origin");
        if (!up) clearSelection == null ? void 0 : clearSelection();
        const converted = allDay.finish(!!up && moved);
        if (active3 || touch) o.onBusy(false);
        if (converted) return;
        if (up && (!active3 || direct2 && !forced && !moved) && !gesture.held(down, up)) {
          if (direct2 && o.clipboard && o.onMenu) o.onMenu({ x: up.clientX, y: up.clientY }, day, task);
          else o.onOpen(day, task);
        }
        if (result && (result.day !== day || result.start !== task.start || result.duration !== task.duration)) {
          if (copying) (_b = o.onCopy) == null ? void 0 : _b.call(o, day, task.id, result.day, result.start);
          else o.onMove(day, task.id, result.day, result.start, result.duration);
        }
      };
      const release = (event) => {
        if (event.pointerId === id) finish(event);
      };
      const cancel = () => finish();
      const interrupted = (event) => {
        if (event.pointerId === id) cancel();
      };
      const key3 = (event) => {
        if (event.key === "Escape") {
          event.preventDefault();
          cancel();
        }
      };
      const untrack = trackTaskDrag(button, cancel);
      const releaseTouch = touch ? registerTimeTouch(doc, id, () => active3, cancel) : void 0;
      doc.addEventListener("pointermove", move, { capture: true, passive: false });
      doc.addEventListener("pointerup", release, true);
      doc.addEventListener("pointercancel", interrupted, true);
      doc.addEventListener("keydown", key3, true);
      win == null ? void 0 : win.addEventListener("blur", cancel);
    }
  }
  return { register, bind };
}

// src/ui/calendar/block-grid.ts
function blockCells(plan, from, to, size) {
  const cells = [];
  for (let start = from; start < to; start += size) {
    const end = Math.min(to, start + size);
    const entries = plan.filter((a) => a.start < end && a.start + a.duration > start);
    entries.sort((a, b) => a.start - b.start || b.duration - a.duration);
    cells.push({ start, duration: end - start, entries });
  }
  return cells;
}
function positionInTile(element, cell, span, now) {
  const start = Math.max(0, span.start - cell.start);
  const end = Math.min(cell.duration, span.start + span.duration - cell.start);
  if (!start && end === cell.duration) return "100%";
  if (now !== null && now >= cell.start && now < cell.start + cell.duration) {
    const elapsed2 = (now - cell.start - start) / (end - start);
    element.style.setProperty("--tt-progress", 100 * Math.min(1, Math.max(0, elapsed2)) + "%");
  }
  element.addClass("is-partial");
  element.style.setProperty("--tt-scale", String(cell.duration / (end - start)));
  element.style.setProperty("--tt-from", 100 * start / cell.duration + "%");
  const until = 100 * end / cell.duration + "%";
  element.style.setProperty("--tt-to", until);
  return until;
}
function drawBlockGrid(wrap, body, o, size, gutter, weekendClass, trackActivity) {
  var _a, _b, _c, _d, _e, _f;
  const { from, to } = visibleHours(o.hours);
  const single = o.showDayHeaders === false;
  const across = single ? 60 / size : 1;
  const step = size * across;
  const rows2 = Math.ceil((to - from) / step);
  const paint = o.paint;
  if (paint) body.addClass("is-painting");
  const appearance = blockAppearance(o, trackActivity);
  const density = o.blockDensity === "compact" ? 0.8 : o.blockDensity === "roomy" ? 1.4 : 1;
  const minimum = mobileUI(body.ownerDocument) ? density < 1 ? 38 : density > 1 ? 52 : 44 : 22;
  const height = Math.max(minimum, (single ? 64 : 30) * density * ((_a = o.zoom) != null ? _a : 1), (body.clientHeight - 18) / rows2);
  const clock = (m) => formatClock(m, o.clockFormat);
  const range3 = (a) => clock(a.start) + "\u2013" + clock(a.start + a.duration);
  body.addClass("tasktime-block-grid");
  body.addClass("tasktime-shape-" + ((_b = o.blockShape) != null ? _b : "rectangle"));
  body.setAttribute("data-run-axis", across === 1 ? "vertical" : "horizontal");
  body.setAttribute("data-hour-px", String(height * 60 / step));
  if (o.blockShape === "circle" || o.blockShape === "square") {
    const pitch = Math.max(64, height * 1.45);
    const width = Math.max(240, parseFloat(gutter) + pitch * across * o.days.length);
    wrap.addClass("has-shaped-blocks");
    wrap.style.setProperty("--tt-shaped-width", width + "px");
  }
  const cellWidth = (body.clientWidth - parseFloat(gutter)) / (o.days.length * across);
  const gap = (_c = o.blockSpacing) != null ? _c : 2;
  body.style.setProperty("--tt-gap", (cellWidth > 0 && cellWidth < 44 ? Math.min(gap, 2) : gap) + "px");
  body.style.setProperty("--tt-cell-height", height + "px");
  body.style.setProperty("--tt-cell-count", String(across));
  body.addEventListener("keydown", (event) => {
    var _a2;
    if (event.altKey || event.metaKey || event.ctrlKey || event.shiftKey || event.defaultPrevented) return;
    const steps = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -across, ArrowDown: across };
    if (!Object.prototype.hasOwnProperty.call(steps, event.key) && event.key !== "Home" && event.key !== "End") return;
    const tile = event.target.closest(".tasktime-block-tile");
    const column = tile == null ? void 0 : tile.parentElement;
    if (!column || !tile) return;
    const index = Array.from(column.children).indexOf(tile);
    const sideways = !single && (event.key === "ArrowLeft" || event.key === "ArrowRight");
    const target = sideways ? event.key === "ArrowLeft" ? column.previousElementSibling : column.nextElementSibling : column;
    if (!(target == null ? void 0 : target.classList.contains("tasktime-block-column"))) return;
    const next = event.key === "Home" ? 0 : event.key === "End" ? target.children.length - 1 : sideways ? index : index + steps[event.key];
    const button = (_a2 = target.children[next]) == null ? void 0 : _a2.querySelector("button:enabled");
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
  const gestures2 = blockGestures(body, o, single, range3);
  for (const day of o.days) {
    const col = body.createDiv({ cls: "tasktime-block-column" + weekendClass(day) });
    const cells = blockCells((_d = o.plans[day]) != null ? _d : [], from, to, size);
    const tiles = [];
    const targets = /* @__PURE__ */ new Map();
    const intersects = (a, b) => a.start < b.start + b.duration && a.start + a.duration > b.start;
    const preview = (span) => {
      for (const [button, gap2] of targets) {
        button.classList.toggle(paint ? "is-paint-preview" : "is-selected", !!span && intersects(gap2, span));
      }
      if (!paint) tiles.forEach((tile, i) => tile.classList.toggle(
        "is-selected",
        !cells[i].entries.length && !!span && intersects(cells[i], span)
      ));
    };
    const suppress = bindRangeSelection(col, {
      scrollAxis: across > 1 ? "both" : "y",
      plan: (_e = o.plans[day]) != null ? _e : [],
      clockFormat: o.clockFormat,
      ignore: paint ? void 0 : ".tasktime-block-task, .tasktime-block-event, :disabled",
      previewAction: paint ? "Paint" : void 0,
      canCommit: paint ? (event) => {
        const rect = col.getBoundingClientRect();
        const viewport = body.getBoundingClientRect();
        const index = Math.floor((event.clientY - rect.top) / height) * across + Math.floor((event.clientX - rect.left) / rect.width * across);
        return index < cells.length && event.clientX >= Math.max(rect.left, viewport.left) && event.clientX < Math.min(rect.right, viewport.right) && event.clientY >= Math.max(rect.top, viewport.top) && event.clientY < Math.min(rect.bottom, viewport.bottom);
      } : void 0,
      minuteAt(event, previous) {
        var _a2;
        if (previous === void 0) {
          const gap2 = targets.get(event.target);
          if (gap2 || paint) return (_a2 = gap2 == null ? void 0 : gap2.start) != null ? _a2 : NaN;
        }
        const rect = col.getBoundingClientRect();
        const x = Math.min(across - 1, Math.max(0, Math.floor((event.clientX - rect.left) / rect.width * across)));
        const y = Math.floor((event.clientY - rect.top) / height);
        if (previous === void 0 && y * across + x >= cells.length) return NaN;
        return cells[Math.min(cells.length - 1, Math.max(0, y * across + x))].start;
      },
      resolve: (gap2, anchor, at) => paintRange(gap2, anchor, at, from, to, size),
      preview,
      onBusy: (busy) => o.onBusy(busy),
      onNew: (start, duration2) => {
        if (duration2 < MIN_ACTIVITY) return;
        if (paint) paint.save(day, start, duration2);
        else o.onNew(day, start, duration2);
      }
    });
    const paintTarget = (button, span) => {
      targets.set(button, span);
      button.addClass("tasktime-paint-slot");
      const label = day + " \xB7 " + range3(span) + " \xB7 Paint activity";
      button.setAttribute("aria-label", label);
      button.setAttribute("title", label);
      button.onclick = (event) => {
        if (!event.detail || !suppress()) paint == null ? void 0 : paint.save(day, span.start, span.duration);
      };
    };
    const run = appearance.run(across, day);
    for (const [index, cell] of cells.entries()) {
      const { start, duration: duration2, entries } = cell;
      const end = start + duration2;
      const tile = col.createDiv({ cls: "tasktime-block-tile" });
      if (!entries.length || entries.length === 1 && entries[0].start <= start && entries[0].start + entries[0].duration >= end) tile.addClass("is-single");
      tiles.push(tile);
      gestures2.register(tile, day, cell);
      const now = day === o.todayKey ? o.nowMin : null;
      if (day < o.todayKey || now !== null && now >= end) {
        if (o.showBlockProgress !== false) tile.addClass("is-elapsed");
      } else if (now !== null && now >= start) {
        tile.addClass("is-current");
        const fraction = (now - start) / duration2;
        const position = 100 * fraction + "%";
        tile.style.setProperty("--tt-now-position", position);
        if (o.blockShape === "circle") {
          tile.style.setProperty("--tt-rim", 100 * (0.5 - Math.sqrt(fraction * (1 - fraction))) + "%");
        }
        if (o.showBlockProgress !== false) tile.style.setProperty("--tt-progress", position);
      }
      const free = (gap2) => {
        const partial = entries.length > 0;
        const short6 = gap2.duration < MIN_ACTIVITY;
        const label = day + " \xB7 " + range3(gap2) + (short6 ? " \xB7 Less than 10 minutes" : " \xB7 Add task or event");
        const button = tile.createEl("button", {
          cls: "tasktime-block-free",
          attr: { "aria-label": label, title: label }
        });
        if (single && !o.minimalBlocks && !partial && now !== null && cell.start <= now && now < end) {
          button.createSpan({ cls: "tasktime-block-now", text: clock(now) });
        }
        if (partial) {
          button.addClass(paint && !short6 ? "tasktime-paint-gap" : "tasktime-block-remainder");
          positionInTile(button, cell, gap2, o.showBlockProgress === false ? null : now);
          targets.set(button, gap2);
        }
        if (shaded.some((s) => gap2.start >= s.start && gap2.start + gap2.duration <= s.start + s.duration)) {
          (partial ? button : tile).addClass("is-outside");
        }
        appearance.track(button);
        button.disabled = short6;
        if (short6) return;
        const { start: start2, duration: duration3 } = gap2;
        if (o.onAllDayDrop) {
          bindAllDayTarget(
            partial ? button : tile,
            (_, task) => {
              var _a2;
              return (task == null ? void 0 : task.reschedule) ? scheduledDestination(task, (_a2 = o.plans[day]) != null ? _a2 : [], day, start2, to) : { date: day, start: start2, duration: duration3, label: day + " \xB7 " + range3(gap2) };
            },
            (task) => o.onAllDayDrop(task.date, task.id, day, { start: start2, duration: duration3 })
          );
        }
        if (paint) paintTarget(button, gap2);
        else {
          const create = () => o.onNew(day, start2, duration3);
          const activate = o.clipboard ? bindPaste(button, o.clipboard, day, start2, create) : create;
          button.onclick = (event) => {
            if (!event.detail || !suppress()) activate(event);
          };
        }
      };
      if (!entries.length) {
        free(cell);
        continue;
      }
      tile.addClass("is-occupied");
      const lanes = entries.length > 1 ? calendarLanes(entries, start, end) : void 0;
      for (const a of entries) {
        const name = displayTaskName(a.name, o.priorityTags, a.plainBullet, o.activityColors);
        const button = tile.createEl("button", {
          cls: a.plainBullet ? "tasktime-block-event" : "tasktime-block-task",
          attr: { "aria-label": [day, range3(a), a.plainBullet ? "Event" : a.done ? "Completed task" : "Task", readableTitle(name)].join(" \xB7 ") }
        });
        button.setAttribute("data-tt-slot", day + "/" + a.start);
        applyLane(button, lanes == null ? void 0 : lanes.get(a));
        const until = positionInTile(button, cell, a, o.showBlockProgress === false ? null : now);
        const category = appearance.track(button, a);
        const title = o.showBlockTags === false ? displayTaskName(a.name, o.priorityTags, a.plainBullet, o.activityColors, false) : name;
        run(button, index, cell, until, a, name.trim(), title, category);
        markRepeat(button, a);
        bindTaskTooltip(button, a, range3(a) + " \xB7 " + formatDuration(a.duration), o.priorityTags, o.activityColors, o.onLink ? (target, newLeaf) => o.onLink(day, target, newLeaf) : void 0);
        if (paint) button.disabled = true;
        else {
          const clipboard = o.clipboard;
          if (clipboard) bindBlockShortcut(button, "c", () => clipboard.copy(day, a));
          gestures2.bind(button, day, cell, a);
        }
      }
      for (const gap2 of tileGaps(cell, entries)) free(gap2);
    }
    if (((_f = o.selection) == null ? void 0 : _f.date) === day) preview(o.selection);
  }
  if (mobileUI(body.ownerDocument)) {
    const column = body.querySelector(".tasktime-block-column");
    if (column) body.style.setProperty("--tt-target-width", column.getBoundingClientRect().width / across + "px");
  }
}

// src/ui/calendar/timeline.ts
var PX_PER_MIN = 1;
function handleWidth(duration2) {
  if (duration2 <= 10) return 2;
  if (duration2 < 50) return 5;
  if (duration2 < 100) return 10;
  return 20;
}
function drawTimeline(parent, o) {
  var _a, _b, _c, _d, _e, _f, _g, _h, _i;
  const { from, to } = visibleHours(o.hours);
  const interactionPlan = hourBoundedPlan(o.plan, o.hours);
  const scroll = parent.createDiv({ cls: "tasktime-tl-scroll" });
  if (!o.hideTimeLabels) {
    scroll.addEventListener("wheel", (event) => {
      var _a2;
      if (event.ctrlKey || event.metaKey || !event.shiftKey || event.deltaX || !event.deltaY || scroll.scrollWidth <= scroll.clientWidth || ((_a2 = scroll.ownerDocument.defaultView) == null ? void 0 : _a2.matchMedia("(prefers-reduced-motion: reduce)").matches)) return;
      const step = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? scroll.clientWidth : 1;
      if (event.deltaMode === 0 && Math.abs(event.deltaY) < 80) return;
      event.preventDefault();
      scroll.scrollBy({ left: event.deltaY * step, behavior: "smooth" });
    }, { passive: false });
  }
  const pxPerMin = (_a = o.pixelsPerMinute) != null ? _a : fittedHorizontalScale(to - from, scroll.clientWidth || parent.clientWidth, o.zoom, PX_PER_MIN, mobileUI(scroll.ownerDocument));
  const place = (el, start, duration2) => {
    el.style.left = `${(start - from) * pxPerMin}px`;
    el.style.width = `${duration2 * pxPerMin}px`;
  };
  const fmt = o.clockFormat;
  const range3 = (start, duration2) => `${formatClock(start, fmt)}\u2013${formatClock(start + duration2, fmt)} \xB7 ${formatDuration(duration2)}`;
  const tl = scroll.createDiv({ cls: "tasktime-tl" });
  tl.style.width = `${(to - from) * pxPerMin}px`;
  const track = tl.createDiv({ cls: "tasktime-tl-track" });
  for (const span of outsideHours(o.hours)) {
    const shade = track.createDiv({ cls: "tasktime-hours-shade tasktime-hours-horizontal", attr: { "aria-hidden": "true" } });
    place(shade, span.start, span.duration);
  }
  const interval = (_b = o.gridInterval) != null ? _b : DEFAULT_GRID_INTERVAL;
  for (let minute2 = Math.ceil(from / interval) * interval; minute2 < to; minute2 += interval) {
    const line = track.createDiv({ cls: `tasktime-tl-grid-line${minute2 % 60 === 0 ? " is-major" : minute2 % 30 === 0 ? " is-half-hour" : ""}`, attr: { "aria-hidden": "true" } });
    line.style.left = `${(minute2 - from) * pxPerMin}px`;
  }
  if (!o.hideTimeLabels) {
    for (const minute2 of horizontalTicks(from, to, pxPerMin, !!((_c = o.hours) == null ? void 0 : _c.hideOutsideHours), fmt)) {
      const tick = track.createDiv({ cls: minute2 === to ? "tasktime-tl-tick is-last" : "tasktime-tl-tick" });
      if (minute2 !== to) tick.style.left = `${(minute2 - from) * pxPerMin}px`;
      tick.createSpan({ text: axisLabel(minute2, fmt) });
    }
  }
  if (o.nowMin !== null && o.nowMin >= from && o.nowMin < to) {
    const now = track.createDiv({ cls: "tasktime-tl-now" });
    now.style.left = `${(o.nowMin - from) * pxPerMin}px`;
  }
  if (o.selection) {
    const selection = track.createDiv({
      cls: "tasktime-selection tasktime-selection-horizontal",
      text: `New task \xB7 ${formatClock(o.selection.start, fmt)}\u2013${formatClock(o.selection.start + o.selection.duration, fmt)}`
    });
    place(selection, o.selection.start, o.selection.duration);
    selection.setAttribute("aria-label", (_d = selection.textContent) != null ? _d : "Selected time");
  }
  const tip = track.createDiv({ cls: "tasktime-tip" });
  const ghost = track.createDiv({ cls: "tasktime-ghost" });
  const minuteAt = (e) => from + (e.clientX - track.getBoundingClientRect().left) / pxPerMin;
  let dropPreview;
  bindAllDayTimeTarget(track, interactionPlan, minuteAt, o.onAllDayDrop ? (...args) => o.onAllDayDrop(...args) : void 0, "", (span) => {
    if (!span) {
      if (dropPreview) dropPreview.classList.toggle("tasktime-display-none", true);
      return;
    }
    dropPreview != null ? dropPreview : dropPreview = track.createDiv({ cls: "tasktime-selection tasktime-selection-horizontal tasktime-drop-preview" });
    dropPreview.classList.toggle("tasktime-display-none", false);
    dropPreview.classList.add("tasktime-display-flex");
    place(dropPreview, span.start, span.duration);
    dropPreview.textContent = range3(span.start, span.duration);
  }, (_f = (_e = o.dayDrag) == null ? void 0 : _e.date) != null ? _f : o.date);
  if ((_g = o.hours) == null ? void 0 : _g.hideOutsideHours) {
    tl.classList.add("tasktime-clip");
    tl.classList.add("tasktime-axis-padding");
    tl.classList.add("tasktime-axis-offset");
  }
  const lanes = calendarLanes(o.plan, from, to);
  for (const a of o.plan) {
    if (a.start >= to || a.start + a.duration <= from) continue;
    const bar = track.createDiv({ cls: "tasktime-bar" });
    if (o.trackActivity) applyActivityTint(bar, o.trackActivity(bar, a));
    else tintActivity(bar, a.name, o.activityColors);
    applyLane(bar, lanes.get(a));
    if (a.duration * pxPerMin < 56) bar.classList.add("is-compact");
    bar.dataset.id = a.id;
    const day = (_i = (_h = o.dayDrag) == null ? void 0 : _h.date) != null ? _i : o.date;
    if (day) bar.setAttribute("data-tt-slot", day + "/" + a.start);
    place(bar, a.start, a.duration);
    bar.classList.add("tasktime-task-background");
    bar.classList.add("tasktime-task-foreground");
    bar.classList.toggle("is-done", !!a.done && !a.plainBullet && o.softenCompletedBlocks !== false);
    if (!a.plainBullet) bar.setAttribute("aria-label", (a.done ? "Completed task" : "Task") + " \xB7 " + readableTitle(a.name) + " \xB7 " + range3(a.start, a.duration));
    if (a.plainBullet) {
      bar.classList.add("is-event");
      bar.setAttribute("aria-label", `Event \xB7 ${readableTitle(a.name)} \xB7 ${range3(a.start, a.duration)}`);
    }
    bindEntryKeys(bar, () => o.onOpen(a));
    calendarTitle(bar.createSpan({ cls: "tasktime-bar-name" }), a, o, o.onLink);
    if (o.blockLabelMode !== "icon" && o.blockLabelMode !== "none") {
      bar.createSpan({ cls: "tt-bar-time", text: formatClock(a.start, fmt) + "\u2013" + formatClock(a.start + a.duration, fmt) });
    }
    bindTaskTooltip(bar, a, range3(a.start, a.duration), o.priorityTags, o.activityColors, o.onLink);
    bar.classList.toggle("is-past", taskIsPast(a, !!o.pastDay, o.nowMin));
    markRepeat(bar, a);
    const gesture = bindTimelineTask(bar, (point) => {
      var _a2;
      return (_a2 = o.onMenu) == null ? void 0 : _a2.call(o, point, a);
    });
    const hw = mobileUI(track.ownerDocument) ? Math.min(16, a.duration * pxPerMin * 0.28) : handleWidth(a.duration);
    for (const side of ["l", "r"]) {
      const h = bar.createDiv({ cls: `tasktime-bar-h ${side}` });
      h.style.width = `${hw}px`;
    }
    bar.addEventListener("pointerdown", (e) => beginGesture(e));
    const beginGesture = (e, edge) => {
      var _a2, _b2;
      if (!gesture.begin(e)) return;
      e.preventDefault();
      e.stopPropagation();
      const target = e.target;
      const copying = !!e.altKey;
      let copyPreview;
      const mobile = e.pointerType === "touch" && mobileUI(bar.ownerDocument);
      const contact = mobile ? touchEdge(e, bar, true, a.start >= from, a.start + a.duration <= to) : void 0;
      const mode = edge != null ? edge : copying ? "move" : contact ? contact === "start" ? "left" : contact === "end" ? "right" : "move" : target.classList.contains("l") ? "left" : target.classList.contains("r") ? "right" : "move";
      const orig = { start: a.start, duration: a.duration };
      const bounds = neighbours(interactionPlan, a.id);
      const project = gripProjection(e, bar, true, mode === "right");
      const initialMinute = minuteAt(e);
      const snapTouch = touchSnap(mode, orig, from, to, pxPerMin >= 1.5 ? 5 : 10);
      let origin;
      const startX = e.clientX;
      const startY = e.clientY;
      const grab = minuteAt(e) - orig.start;
      const doc = bar.ownerDocument;
      const allDay = timedAllDayHover(doc, !copying && mode === "move" && o.onToAllDay ? (to2) => o.onToAllDay(a.id, to2) : void 0);
      const pointerId = e.pointerId;
      const touch = e.pointerType === "touch";
      if (touch) o.onBusy(true);
      let cur = { ...orig };
      let targetDay = (_a2 = o.dayDrag) == null ? void 0 : _a2.date;
      let valid = true;
      let moved = false;
      let finished = false;
      let highlighted = null;
      const highlight = (next) => {
        if (highlighted === next) return;
        highlighted == null ? void 0 : highlighted.removeClass("is-drop-target");
        highlighted = next;
        highlighted == null ? void 0 : highlighted.addClass("is-drop-target");
      };
      try {
        bar.setPointerCapture(pointerId);
      } catch (e2) {
      }
      const onMove = (ev) => {
        var _a3, _b3, _c2, _d2;
        if (ev.pointerId !== pointerId) return;
        if (!moved && (hold == null ? void 0 : hold.waiting(ev))) return;
        if (!moved && Math.abs(ev.clientX - startX) < 3 && (!o.dayDrag && !o.onToAllDay || mode !== "move" || Math.abs(ev.clientY - startY) < 3)) return;
        if (!moved) {
          moved = true;
          if (!touch) o.onBusy(true);
          if (mobile) origin = touchOrigin(bar);
          bar.addClass("is-dragging");
        }
        pan.update(ev);
        if (allDay.update(ev)) {
          invalidTip == null ? void 0 : invalidTip.remove();
          invalidTip = void 0;
          bar.classList.remove("is-invalid-drop");
          hold == null ? void 0 : hold.hide();
          tip.classList.toggle("tasktime-display-none", true);
          return;
        }
        const dMin = minuteAt(ev) - initialMinute;
        const viewport = scroll.getBoundingClientRect();
        const pos = (_a3 = project == null ? void 0 : project(ev)) != null ? _a3 : ev;
        if (!o.dayDrag && scroll.clientHeight && (pos.clientX < viewport.left || pos.clientX > viewport.right || pos.clientY < viewport.top || pos.clientY > viewport.bottom)) {
          unavailable(ev);
          return;
        }
        if (mobile && o.dayDrag && mode !== "move") {
          const inside = o.dayDrag.containsTime;
          if (inside && (!inside(pos.clientX, pos.clientY) || project && inside(e.clientX, pos.clientY) && !inside(ev.clientX, pos.clientY))) {
            unavailable(ev, "Outside the time grid");
            return;
          }
          if (pos.clientY < viewport.top || pos.clientY > viewport.bottom) {
            unavailable(ev, "Resize on the original day");
            return;
          }
        }
        valid = true;
        if (copying) {
          const destination2 = (_b3 = o.dayDrag) == null ? void 0 : _b3.targetAt(ev.clientX, ev.clientY, a, grab, true);
          const start = (_c2 = destination2 == null ? void 0 : destination2.start) != null ? _c2 : snap(minuteAt(ev) - grab);
          const rect = track.getBoundingClientRect();
          valid = o.dayDrag ? !!destination2 : ev.clientX >= rect.left && ev.clientX <= rect.right && ev.clientY >= rect.top && ev.clientY <= rect.bottom && start >= from && start + orig.duration <= to && !findOverlap(o.plan, start, orig.duration);
          targetDay = destination2 == null ? void 0 : destination2.date;
          cur = { start, duration: orig.duration };
          const host = (_d2 = destination2 == null ? void 0 : destination2.track) != null ? _d2 : track;
          copyPreview != null ? copyPreview : copyPreview = host.createDiv({ cls: "tasktime-selection tasktime-selection-horizontal" });
          if (copyPreview.parentElement !== host) host.appendChild(copyPreview);
          copyPreview.classList.toggle("tasktime-display-none", !valid);
          if (valid) place(copyPreview, start, orig.duration);
          if (tip.parentElement !== host) host.appendChild(tip);
        } else if (mode === "move" && o.dayDrag) {
          const destination2 = o.dayDrag.targetAt(ev.clientX, ev.clientY, a, grab, false, mobile ? snapTouch : void 0);
          if (destination2 == null ? void 0 : destination2.error) {
            if (destination2.error === "Time occupied") {
              if (bar.parentElement !== destination2.track) destination2.track.appendChild(bar);
              place(bar, destination2.start, orig.duration);
            }
            unavailable(ev, destination2.error);
            return;
          }
          valid = destination2 !== null;
          bar.classList.toggle("is-invalid-drop", !valid);
          if (!destination2) {
            unavailable(ev);
            return;
          }
          targetDay = destination2.date;
          cur = { start: destination2.start, duration: orig.duration };
          if (bar.parentElement !== destination2.track) destination2.track.appendChild(bar);
          if (tip.parentElement !== destination2.track) destination2.track.appendChild(tip);
          highlight(destination2.track);
        } else if (mobile) {
          const anchor = mode === "right" ? orig.start + orig.duration : orig.start;
          const result = snapTouch(anchor + dMin, o.plan, a.id);
          if (result.error) {
            if (result.error === "Time occupied") place(bar, result.span.start, result.span.duration);
            unavailable(ev, result.error);
            return;
          }
          cur = result.span;
        } else {
          cur = mode === "move" ? { start: moveTarget(interactionPlan, a.id, orig, dMin), duration: orig.duration } : applyDrag(mode, orig, dMin, bounds);
        }
        if (!valid) {
          unavailable(ev);
          return;
        }
        invalidTip == null ? void 0 : invalidTip.remove();
        invalidTip = void 0;
        bar.classList.remove("is-invalid-drop");
        if (!copying) place(bar, cur.start, cur.duration);
        tip.setText(`${copying ? "Copy" : mode === "move" ? "Move" : "Resize"} \xB7 ${targetDay && mode === "move" ? targetDay + " \xB7 " : ""}${range3(cur.start, cur.duration)}`);
        if (hold) hold.show(ev, cur, targetDay);
        else {
          tip.classList.toggle("tasktime-display-none", false);
          tip.classList.add("tasktime-display-block");
        }
        tip.style.left = `${(cur.start - from) * pxPerMin}px`;
      };
      const pan = edgeScroll(scroll, onMove, false, mode === "move" && o.dayDrag ? "both" : "x", project);
      let invalidTip;
      const unavailable = (event, reason) => {
        valid = false;
        hold == null ? void 0 : hold.hide();
        highlight(null);
        bar.classList.add("is-invalid-drop");
        tip.classList.toggle("tasktime-display-none", true);
        copyPreview == null ? void 0 : copyPreview.classList.add("tasktime-display-none");
        if (!doc.body) return;
        invalidTip != null ? invalidTip : invalidTip = doc.body.createDiv({ cls: "tasktime-all-day-drag-preview is-invalid-preview" });
        invalidTip.textContent = reason != null ? reason : copying ? "Copy unavailable \xB7 Choose free time" : "Outside the calendar";
        positionTouchPreview(invalidTip, event);
      };
      const finish = (commit, held = false) => {
        var _a3, _b3, _c2;
        pan.stop();
        invalidTip == null ? void 0 : invalidTip.remove();
        if (finished) return;
        finished = true;
        origin == null ? void 0 : origin.remove();
        if (hold == null ? void 0 : hold.finish(commit)) held = true;
        untrack();
        doc.removeEventListener("pointermove", onMove, true);
        doc.removeEventListener("pointerup", onUp, true);
        doc.removeEventListener("pointercancel", onCancel, true);
        doc.removeEventListener("keydown", onKey, true);
        (_a3 = doc.defaultView) == null ? void 0 : _a3.removeEventListener("blur", onBlur);
        try {
          bar.releasePointerCapture(pointerId);
        } catch (e2) {
        }
        tip.classList.toggle("tasktime-display-none", true);
        highlight(null);
        bar.removeClass("is-dragging", "is-invalid-drop");
        copyPreview == null ? void 0 : copyPreview.remove();
        track.appendChild(bar);
        track.appendChild(tip);
        place(bar, orig.start, orig.duration);
        if (!moved) {
          if (touch) o.onBusy(false);
          if (commit && !held) o.onOpen(a);
          return;
        }
        const converted = allDay.finish(commit);
        o.onBusy(false);
        if (converted) return;
        if (!commit || !valid) return;
        if (copying) {
          (_b3 = o.onCopy) == null ? void 0 : _b3.call(o, a.id, cur.start, targetDay);
          return;
        }
        if (targetDay === ((_c2 = o.dayDrag) == null ? void 0 : _c2.date) && cur.start === orig.start && cur.duration === orig.duration) return;
        if (mode === "move" && o.dayDrag && targetDay !== void 0) {
          o.dayDrag.onMove(a.id, targetDay, cur.start, cur.duration);
        } else o.onMove(a.id, cur.start, cur.duration);
      };
      const onUp = (ev) => {
        if (ev.pointerId !== pointerId) return;
        if (touch || moved) onMove(ev);
        finish(true, gesture.held(e, ev));
      };
      const onCancel = (ev) => {
        if (ev.pointerId === pointerId) finish(false);
      };
      const onBlur = () => finish(false);
      const onKey = (ev) => {
        if (ev.key === "Escape") {
          ev.preventDefault();
          finish(false);
        }
      };
      const hold = armTimedTouch(
        bar,
        e,
        mode === "move" ? "Move" : mode === "left" ? "Resize start" : "Resize end",
        orig,
        fmt,
        () => finish(false),
        bar,
        a.name,
        () => selectTouch(
          [bar],
          orig.start >= from ? barGrip(bar, true, false, (ev) => beginGesture(ev, "left")) : void 0,
          orig.start + orig.duration <= to ? barGrip(bar, true, true, (ev) => beginGesture(ev, "right")) : void 0
        )
      );
      const untrack = trackTaskDrag(track, () => finish(false));
      doc.addEventListener("pointermove", onMove, true);
      doc.addEventListener("pointerup", onUp, true);
      doc.addEventListener("pointercancel", onCancel, true);
      doc.addEventListener("keydown", onKey, true);
      (_b2 = doc.defaultView) == null ? void 0 : _b2.addEventListener("blur", onBlur);
    };
  }
  let draft;
  const suppressClick = bindRangeSelection(track, {
    scrollAxis: "x",
    quickAdd: o.quickAdd,
    clockFormat: fmt,
    plan: interactionPlan,
    ignore: ".tasktime-bar",
    minuteAt,
    onBusy: (busy) => o.onBusy(busy),
    onNew: (start, duration2) => o.onNew(start, duration2),
    preview(span) {
      ghost.classList.toggle("tasktime-display-none", true);
      if (!span) {
        draft == null ? void 0 : draft.remove();
        draft = void 0;
        return;
      }
      draft != null ? draft : draft = track.createDiv({ cls: "tasktime-selection tasktime-selection-horizontal" });
      place(draft, span.start, span.duration);
      draft.textContent = range3(span.start, span.duration);
    }
  });
  track.addEventListener("pointermove", (e) => {
    const minute2 = minuteAt(e);
    if (draft || e.pointerType !== "mouse" || e.target.closest(".tasktime-bar")) {
      ghost.classList.toggle("tasktime-display-none", true);
      return;
    }
    const slot = freeSlotAt(interactionPlan, minute2);
    if (!slot) {
      ghost.classList.toggle("tasktime-display-none", true);
      return;
    }
    place(ghost, slot.start, slot.duration);
    ghost.setText(slot.duration * pxPerMin >= 70 ? `+ ${formatClock(slot.start, fmt)}` : "+");
    ghost.classList.toggle("tasktime-display-none", false);
    ghost.classList.add("tasktime-display-flex");
  });
  track.addEventListener("pointerleave", () => {
    ghost.classList.toggle("tasktime-display-none", true);
  });
  track.addEventListener("click", (e) => {
    const minute2 = minuteAt(e);
    if (suppressClick() || e.target.closest(".tasktime-bar")) return;
    const slot = freeSlotAt(interactionPlan, minute2);
    if (slot) o.onNew(slot.start, slot.duration);
  });
  return scroll;
}

// src/ui/calendar/week.ts
var WEEK_HOUR_PX = 44;
function weekCorner(parent, cls, tasks, fallback = "") {
  if (!tasks) return parent.createDiv({ cls, text: fallback });
  const label = "Show all tasks for week " + tasks.number;
  const button = parent.createEl("button", {
    cls: cls + " tasktime-week-number",
    text: "W" + String(tasks.number).padStart(2, "0"),
    attr: { type: "button", "aria-label": label, title: label, "aria-pressed": String(tasks.selected) }
  });
  button.onclick = tasks.open;
  return button;
}
function drawWeek(root, o) {
  var _a, _b, _c, _d, _e, _f, _g, _h, _i, _j, _k, _l, _m, _n, _o;
  const { from, to } = visibleHours(o.hours);
  const trackActivity = activityLegend(root, o.days, o.plans, o.activityColors, from, to, o.blockHighlight, o.showActivityLegend);
  const weekendClass = (day) => o.shadeWeekends && isWeekend(day, o.weekendDays) ? " tasktime-weekend" : "";
  const zoom = clampZoom((_a = o.zoom) != null ? _a : 1);
  let hourPx = WEEK_HOUR_PX * zoom;
  let pxPerMin = PX_PER_MIN * zoom;
  if (o.layout === "horizontal") {
    const wrap2 = root.createDiv({ cls: "tasktime-week-horizontal" });
    const mobile = mobileUI(root.ownerDocument);
    const compact = mobile && !o.hideAllDay && wrap2.clientWidth > 0 && wrap2.clientWidth < 500;
    const fixedWidth = weekFixedWidth(!!o.hideAllDay, compact);
    if (compact) {
      wrap2.classList.add("is-compact-all-day");
      if (o.renderAllDay && o.expandedAllDay && o.days.includes(o.expandedAllDay)) {
        const drawer = root.createDiv({ cls: "tasktime-all-day-drawer" });
        root.insertBefore(drawer, wrap2);
        o.renderAllDay(drawer, o.expandedAllDay, "drawer");
      }
    }
    if (o.hideAllDay) wrap2.classList.add("without-all-day");
    pxPerMin = fittedHorizontalScale(to - from, wrap2.clientWidth ? Math.max(80, wrap2.clientWidth - fixedWidth) : 0, zoom, PX_PER_MIN, mobile);
    const width = (to - from) * pxPerMin;
    wrap2.style.setProperty("--tasktime-week-time-width", `${width}px`);
    const heading2 = wrap2.createDiv({ cls: "tasktime-week-horizontal-heading" });
    const label = weekCorner(heading2, "tasktime-week-horizontal-label", o.weekTasks, "Day");
    const fixed = o.hideAllDay ? label : heading2.createDiv({ cls: "tasktime-week-horizontal-allday", text: "All-day" });
    const containsTime = (x, y) => {
      if (!wrap2.clientWidth) return true;
      const viewport = wrap2.getBoundingClientRect();
      const left = mobile ? fixed.getBoundingClientRect().right : viewport.left + fixedWidth;
      return x >= left && x <= viewport.right && y >= heading2.getBoundingClientRect().bottom && y <= viewport.bottom;
    };
    const axis = heading2.createDiv({ cls: "tasktime-week-shared-axis" });
    for (const minute2 of horizontalTicks(from, to, pxPerMin, !!((_b = o.hours) == null ? void 0 : _b.hideOutsideHours), o.clockFormat)) {
      const label2 = axis.createSpan({ text: axisLabel(minute2, o.clockFormat) });
      if (minute2 === to) label2.classList.add("is-last");
      else label2.style.left = `${(minute2 - from) * pxPerMin}px`;
    }
    const targets = /* @__PURE__ */ new Map();
    for (const day of o.days) {
      const row = wrap2.createDiv({ cls: "tasktime-week-row" + weekendClass(day) });
      row.createEl("button", { attr: { "aria-label": "Show tasks for " + day, "aria-pressed": String(o.taskDay === day) }, cls: `tasktime-week-horizontal-label${day === o.todayKey ? " is-today" : ""}`, text: `${weekdayName(day)} ${moment(parseKey(day)).format("D MMM")}` }).onclick = () => o.onOpenDay(day);
      if (!o.hideAllDay) {
        const allDay = row.createDiv({ cls: "tasktime-week-horizontal-allday" });
        (_c = o.renderAllDay) == null ? void 0 : _c.call(o, allDay, day, compact ? "count" : void 0);
      }
      const scroll = drawTimeline(row, {
        gridInterval: o.gridInterval,
        pixelsPerMinute: pxPerMin,
        hideTimeLabels: true,
        pastDay: day < o.todayKey,
        quickAdd: o.quickAdd,
        trackActivity,
        showBlockTags: o.showBlockTags,
        blockLabelMode: o.blockLabelMode,
        blockTaskStatus: o.blockTaskStatus,
        showBlockEventDiamond: o.showBlockEventDiamond,
        softenCompletedBlocks: o.softenCompletedBlocks,
        strikeCompletedTitles: o.strikeCompletedTitles,
        activityColors: o.activityColors,
        priorityTags: o.priorityTags,
        onMenu: o.onMenu ? (point, task) => o.onMenu(point, day, task) : void 0,
        onToAllDay: o.onToAllDay ? (id, to2) => o.onToAllDay(day, id, to2) : void 0,
        onAllDayDrop: o.onAllDayDrop ? (from2, id, span) => o.onAllDayDrop(from2, id, day, span) : void 0,
        hours: o.hours,
        zoom,
        selection: ((_d = o.selection) == null ? void 0 : _d.date) === day ? o.selection : void 0,
        dayDrag: {
          date: day,
          containsTime,
          targetAt: (x, y, activity, grab, copy, touchTarget) => {
            var _a2;
            if (!containsTime(x, y)) return null;
            for (const [date, target] of targets) {
              const rect = target.scroll.getBoundingClientRect();
              if (x < rect.left || x > rect.right || y < rect.top || y > rect.bottom) continue;
              const plan = (_a2 = o.plans[date]) != null ? _a2 : [];
              const minute2 = from + (x - target.track.getBoundingClientRect().left) / pxPerMin - grab;
              if (touchTarget) {
                const result = touchTarget(minute2, plan, date === day ? activity.id : void 0, date);
                return { date, track: target.track, start: result.span.start, error: result.error };
              }
              const start = copy ? snap(minute2) : nearestFreeStart(hourBoundedPlan(plan, o.hours), snap(minute2), activity.duration, date === day ? activity.id : void 0);
              if (copy && (start === null || start < from || start + activity.duration > to || findOverlap(plan, start, activity.duration))) return null;
              return start === null ? null : { date, track: target.track, start };
            }
            return null;
          },
          onMove: (id, target, start, duration2) => o.onMove(day, id, target, start, duration2)
        },
        plan: (_e = o.plans[day]) != null ? _e : [],
        clockFormat: o.clockFormat,
        nowMin: day === o.todayKey ? o.nowMin : null,
        onBusy: (busy) => o.onBusy(busy),
        onOpen: (a) => o.onOpen(day, a),
        onNew: (start, duration2) => o.onNew(day, start, duration2),
        onCopy: (id, start, target) => {
          var _a2;
          return (_a2 = o.onCopy) == null ? void 0 : _a2.call(o, day, id, target != null ? target : day, start);
        },
        onMove: (id, start, duration2) => o.onMove(day, id, day, start, duration2),
        onLink: o.onLink ? (target, newLeaf) => o.onLink(day, target, newLeaf) : void 0
      });
      const track = scroll.querySelector(".tasktime-tl-track");
      targets.set(day, { scroll, track });
    }
    return;
  }
  const fmt = o.clockFormat;
  const precise = zoom >= 1.5 || from % 60 !== 0 || to % 60 !== 0;
  const gutterWidth = o.blockSize || precise ? fmt === "12h" ? "63px" : "42px" : fmt === "12h" ? "44px" : "34px";
  const wrap = root.createDiv({ cls: "tasktime-week" });
  root.classList.add("tasktime-has-week");
  if ((_f = o.showDayHeaders) != null ? _f : o.days.length > 1) {
    const head = wrap.createDiv({ cls: "tasktime-week-head" });
    weekCorner(head, "tasktime-week-gutter", o.weekTasks).style.flexBasis = gutterWidth;
    for (const day of o.days) {
      const isToday = day === o.todayKey;
      const cell = head.createEl("button", { attr: { type: "button", "aria-label": "Show tasks for " + day, "aria-pressed": String(o.taskDay === day) }, cls: `tasktime-week-day${isToday ? " is-today" : ""}${weekendClass(day)}` });
      cell.createSpan({ cls: "tasktime-week-dow", text: weekdayName(day) });
      const date = cell.createSpan({ cls: "tasktime-week-date", text: moment(parseKey(day)).format("D") });
      date.createSpan({ cls: "tasktime-week-month", text: " " + moment(parseKey(day)).format("MMM") });
      cell.title = "Show tasks for " + day;
      cell.onclick = () => o.onOpenDay(day);
    }
  }
  if (o.renderAllDay) {
    const band2 = wrap.createDiv({ cls: "tasktime-week-all-day-band" });
    const shaped = o.blockSize && (o.blockShape === "circle" || o.blockShape === "square");
    const compact = o.days.length > 1 && (shaped || wrap.clientWidth > 0 && (wrap.clientWidth - parseFloat(gutterWidth) - 16) / o.days.length < 180);
    if (compact) band2.addClass("is-compact-all-day");
    const gutter2 = band2.createDiv({ cls: "tasktime-week-gutter", text: compact ? "All-day" : "" });
    gutter2.style.flexBasis = gutterWidth;
    for (const day of o.days) {
      const cell = band2.createDiv({ cls: "tasktime-week-all-day-cell" + weekendClass(day) });
      o.renderAllDay(cell, day, compact ? "count" : void 0);
    }
    if (compact && o.expandedAllDay && o.days.includes(o.expandedAllDay)) {
      const drawer = wrap.createDiv({ cls: "tasktime-all-day-drawer" });
      o.renderAllDay(drawer, o.expandedAllDay, "drawer");
    }
  }
  if (o.showDayHeaders === false && o.blockSize && !o.minimalBlocks) {
    const minutes = wrap.createDiv({ cls: "tasktime-block-minutes", attr: { "aria-hidden": "true" } });
    minutes.style.paddingInlineStart = gutterWidth;
    for (let offset = 0; offset < 60; offset += o.blockSize) {
      minutes.createSpan({ text: ":" + String((from + offset) % 60).padStart(2, "0") });
    }
  }
  const body = wrap.createDiv({ cls: "tasktime-week-body" });
  body.setAttribute("data-period", o.showDayHeaders === false ? "day" : "week");
  if (o.blockSize) {
    drawBlockGrid(wrap, body, o, o.blockSize, gutterWidth, weekendClass, trackActivity);
    alignWeekColumns(wrap, body);
    return;
  }
  hourPx = fittedVerticalScale(to - from, body.clientHeight, zoom, !!((_g = o.hours) == null ? void 0 : _g.hideOutsideHours), WEEK_HOUR_PX / 60) * 60;
  body.setAttribute("data-hour-px", String(hourPx));
  const gutter = body.createDiv({ cls: "tasktime-week-hours" });
  gutter.style.flexBasis = gutterWidth;
  const tickStep = zoom >= 3 ? 15 : zoom >= 1.5 ? 30 : 60;
  const height = (to - from) / 60 * hourPx;
  gutter.style.height = `${height}px`;
  let previous = -Infinity;
  for (const minute2 of clockTicks(from, to, tickStep)) {
    const top = (minute2 - from) / 60 * hourPx;
    if (((_h = o.hours) == null ? void 0 : _h.hideOutsideHours) && minute2 !== from && (height - top < 22 || top - previous < (previous === 0 ? 22 : 14))) continue;
    const label = gutter.createDiv({ cls: minute2 === from ? "tasktime-week-hour is-first" : "tasktime-week-hour", text: axisLabel(minute2, fmt) });
    if (minute2 % 60 && minute2 !== from) label.classList.add("is-subhour");
    label.style.top = `${top}px`;
    previous = top;
  }
  if ((_i = o.hours) == null ? void 0 : _i.hideOutsideHours) gutter.createDiv({ cls: "tasktime-week-hour is-last", text: axisLabel(to, fmt) });
  const cols = body.createDiv({ cls: "tasktime-week-cols" });
  cols.style.height = `${height}px`;
  const colEls = [];
  const minuteAt = (clientY) => {
    const rect = cols.getBoundingClientRect();
    return from + (clientY - rect.top) / hourPx * 60;
  };
  const dayAt = (clientX) => {
    const rect = cols.getBoundingClientRect();
    const width = rect.width / o.days.length;
    const i = Math.max(0, Math.min(o.days.length - 1, Math.floor((clientX - rect.left) / width)));
    return o.days[i];
  };
  const placeBlock = (block, day, start, duration2) => {
    const col = colEls[o.days.indexOf(day)];
    if (col && block.parentElement !== col) col.appendChild(block);
    block.style.top = `${(start - from) / 60 * hourPx}px`;
    block.style.height = `${Math.max(duration2 / 60 * hourPx, 12)}px`;
  };
  const titleFor = (a, start, duration2) => `${a.plainBullet ? "Event \xB7 " : ""}${readableTitle(a.name)}
${formatClock(start, fmt)}\u2013${formatClock(start + duration2, fmt)}`;
  const edgeModeAt = (block, clientY) => {
    const rect = block.getBoundingClientRect();
    const relY = clientY - rect.top;
    const edge = Math.min(Math.max(3, rect.height / 4), mobileUI(block.ownerDocument) ? 14 : 8);
    return relY <= edge ? "top" : relY >= rect.height - edge ? "bottom" : "move";
  };
  for (const day of o.days) {
    const plan = (_j = o.plans[day]) != null ? _j : [];
    const interactionPlan = hourBoundedPlan(plan, o.hours);
    const isToday = day === o.todayKey;
    const col = cols.createDiv({ cls: `tasktime-week-col${isToday ? " is-today" : ""}${weekendClass(day)}` });
    col.style.height = `${height}px`;
    colEls.push(col);
    let dropPreview;
    if ((_k = o.hours) == null ? void 0 : _k.hideOutsideHours) col.classList.add("tasktime-clip");
    bindAllDayTimeTarget(
      col,
      interactionPlan,
      (point) => minuteAt(point.clientY),
      o.onAllDayDrop ? (from2, id, span) => o.onAllDayDrop(from2, id, day, span) : void 0,
      day,
      (span) => {
        if (!span) {
          if (dropPreview) dropPreview.classList.toggle("tasktime-display-none", true);
          return;
        }
        dropPreview != null ? dropPreview : dropPreview = col.createDiv({ cls: "tasktime-selection tasktime-selection-vertical tasktime-drop-preview" });
        dropPreview.classList.toggle("tasktime-display-none", false);
        dropPreview.classList.add("tasktime-display-block");
        dropPreview.style.top = `${(span.start - from) / 60 * hourPx}px`;
        dropPreview.style.height = `${span.duration / 60 * hourPx}px`;
        dropPreview.textContent = `${formatClock(span.start, fmt)}\u2013${formatClock(span.start + span.duration, fmt)}`;
      }
    );
    for (const span of outsideHours(o.hours)) {
      const shade = col.createDiv({ cls: "tasktime-hours-shade tasktime-hours-vertical", attr: { "aria-hidden": "true" } });
      shade.style.top = `${(span.start - from) / 60 * hourPx}px`;
      shade.style.height = `${span.duration / 60 * hourPx}px`;
    }
    const interval = (_l = o.gridInterval) != null ? _l : DEFAULT_GRID_INTERVAL;
    for (let minute3 = Math.ceil(from / interval) * interval; minute3 <= to; minute3 += interval) {
      const line = col.createDiv({ cls: `tasktime-week-line${minute3 % 60 === 0 ? " is-major" : minute3 % 30 === 0 ? " is-half-hour" : ""}`, attr: { "aria-hidden": "true" } });
      line.style.top = `${(minute3 - from) / 60 * hourPx}px`;
    }
    const minute2 = isToday && o.showDayHeaders === false ? o.nowMin : null;
    const current = (a) => minute2 !== null && a.start <= minute2 && minute2 < a.start + a.duration;
    if (isToday && o.nowMin !== null && o.nowMin >= from && o.nowMin < to) {
      const now = col.createDiv({ cls: "tasktime-week-now" });
      if (plan.some(current)) now.addClass("is-occupied");
      now.style.top = `${(o.nowMin - from) / 60 * hourPx}px`;
    }
    if (((_m = o.selection) == null ? void 0 : _m.date) === day) {
      const selection = col.createDiv({
        cls: "tasktime-selection tasktime-selection-vertical",
        text: `New task \xB7 ${formatClock(o.selection.start, fmt)}\u2013${formatClock(o.selection.start + o.selection.duration, fmt)}`
      });
      selection.style.top = `${(o.selection.start - from) / 60 * hourPx}px`;
      selection.style.height = `${o.selection.duration / 60 * hourPx}px`;
    }
    const lanes = calendarLanes(plan, from, to);
    for (const a of plan) {
      if (a.start >= to || a.start + a.duration <= from) continue;
      const block = col.createDiv({ cls: "tasktime-week-block" });
      block.setAttribute("data-tt-slot", day + "/" + a.start);
      if (current(a)) block.addClass("is-current");
      applyLane(block, lanes.get(a));
      applyActivityTint(block, trackActivity == null ? void 0 : trackActivity(block, a));
      block.style.top = `${(a.start - from) / 60 * hourPx}px`;
      block.style.height = `${Math.max(a.duration / 60 * hourPx, 12)}px`;
      block.classList.add("tasktime-task-background");
      block.classList.add("tasktime-task-foreground");
      block.classList.toggle("is-done", !!a.done && !a.plainBullet && o.softenCompletedBlocks !== false);
      block.classList.toggle("is-past", taskIsPast(a, day < o.todayKey, day === o.todayKey ? o.nowMin : null));
      bindEntryKeys(block, () => o.onOpen(day, a));
      block.setAttribute("aria-label", titleFor(a, a.start, a.duration));
      bindTaskTooltip(block, a, formatClock(a.start, fmt) + "\u2013" + formatClock(a.start + a.duration, fmt) + " \xB7 " + formatDuration(a.duration), o.priorityTags, o.activityColors, o.onLink ? (target, newLeaf) => o.onLink(day, target, newLeaf) : void 0);
      if (a.plainBullet) block.classList.add("is-event");
      calendarTitle(
        block.createDiv({ cls: "tasktime-week-block-name" }),
        a,
        o,
        o.onLink ? (target, newLeaf) => o.onLink(day, target, newLeaf) : void 0
      );
      if (o.blockLabelMode !== "none" && o.blockLabelMode !== "icon") block.createDiv({
        cls: "tasktime-week-block-time",
        text: formatClock(a.start, fmt) + "\u2013" + formatClock(a.start + a.duration, fmt)
      });
      if ((_n = a.children) == null ? void 0 : _n.length) block.classList.add("has-children");
      block.createSpan({ cls: "tasktime-block-grip", attr: { "aria-hidden": "true" } });
      drawChildItems(
        block,
        a.children,
        o.onChildDone ? (line, done) => o.onChildDone(day, a.id, line, done) : void 0,
        o.onLink ? (target, newLeaf) => o.onLink(day, target, newLeaf) : void 0,
        (_o = o.childDisclosure) == null ? void 0 : _o.call(o, day, a.id)
      );
      markRepeat(block, a);
      const gesture = bindTimelineTask(block, (point) => {
        var _a2;
        return (_a2 = o.onMenu) == null ? void 0 : _a2.call(o, point, day, a);
      });
      const moveSurface = (e) => {
        var _a2, _b2;
        const target = e.target;
        if ((_a2 = target == null ? void 0 : target.closest) == null ? void 0 : _a2.call(target, ".tasktime-block-grip")) return true;
        if (!((_b2 = target == null ? void 0 : target.closest) == null ? void 0 : _b2.call(target, ".tasktime-week-block-name, .tasktime-week-block-time"))) return false;
        const rect = block.getBoundingClientRect();
        return rect.height >= 36 && e.clientY > rect.top + 4 && e.clientY < rect.bottom - 4;
      };
      block.addEventListener("pointermove", (e) => {
        if (block.classList.contains("is-dragging")) return;
        const moving = e.altKey || moveSurface(e) || edgeModeAt(block, e.clientY) === "move";
        block.classList.toggle("tasktime-cursor-move", moving);
        block.classList.toggle("tasktime-cursor-resize", !moving);
      });
      block.addEventListener("pointerleave", () => {
        if (!block.classList.contains("is-dragging")) block.classList.remove("tasktime-cursor-move", "tasktime-cursor-resize");
      });
      block.addEventListener("pointerdown", (e) => beginGesture(e));
      const beginGesture = (e, edge) => {
        var _a2;
        if (!gesture.begin(e)) return;
        e.preventDefault();
        e.stopPropagation();
        const rect = block.getBoundingClientRect();
        const relY = e.clientY - rect.top;
        const copying = !!e.altKey;
        const mobile = e.pointerType === "touch" && mobileUI(block.ownerDocument);
        const contact = mobile ? touchEdge(e, block, false, a.start >= from, a.start + a.duration <= to) : void 0;
        const mode = edge != null ? edge : copying || moveSurface(e) ? "move" : contact ? contact === "start" ? "top" : contact === "end" ? "bottom" : "move" : edgeModeAt(block, e.clientY);
        const project = gripProjection(e, block, false, mode === "bottom");
        const grab = relY / hourPx * 60;
        const downX = e.clientX;
        const downY = e.clientY;
        const orig = { start: a.start, duration: a.duration };
        const bounds = neighbours(interactionPlan, a.id);
        const snapTouch = touchSnap(mode === "top" ? "left" : mode === "bottom" ? "right" : "move", orig, from, to, hourPx >= 90 ? 5 : 10);
        const downMinute = minuteAt(e.clientY);
        let origin;
        const doc = block.ownerDocument;
        const allDay = timedAllDayHover(doc, !copying && mode === "move" && o.onToAllDay ? (to2) => o.onToAllDay(day, a.id, to2) : void 0);
        const pointerId = e.pointerId;
        const touch = e.pointerType === "touch";
        if (touch) o.onBusy(true);
        let cur = { ...orig };
        let target = day;
        let ghost;
        let copyStart;
        let valid = true;
        let tip;
        let moved = false;
        try {
          block.setPointerCapture(pointerId);
        } catch (e2) {
        }
        const onPointerMove = (ev) => {
          var _a3, _b2, _c2, _d2, _e2, _f2;
          if (ev.pointerId !== pointerId) return;
          if (!moved && (hold == null ? void 0 : hold.waiting(ev))) return;
          if (!moved) {
            if (Math.abs(ev.clientX - downX) < 3 && Math.abs(ev.clientY - downY) < 3) return;
            moved = true;
            if (!touch) o.onBusy(true);
            if (mobile) origin = touchOrigin(block);
            block.classList.add("is-dragging");
          }
          pan.update(ev);
          if (allDay.update(ev)) {
            block.classList.remove("is-invalid-drop");
            hold == null ? void 0 : hold.hide();
            tip == null ? void 0 : tip.remove();
            tip = void 0;
            return;
          }
          const viewport = body.getBoundingClientRect();
          const area = cols.getBoundingClientRect();
          const pos = (_a3 = project == null ? void 0 : project(ev)) != null ? _a3 : ev;
          valid = !body.clientHeight || pos.clientY >= viewport.top && pos.clientY <= viewport.bottom && pos.clientX >= area.left && pos.clientX <= area.right;
          if (!valid) {
            unavailable(ev, "Outside the calendar");
            return;
          }
          block.classList.remove("is-invalid-drop");
          const minute3 = minuteAt(ev.clientY);
          if (copying) {
            target = dayAt(ev.clientX);
            const start = snap(minute3 - grab);
            const r = cols.getBoundingClientRect();
            const invalid = ev.clientX < r.left || ev.clientX > r.right || ev.clientY < r.top || ev.clientY > r.bottom || start < from || start + orig.duration > to || findOverlap((_b2 = o.plans[target]) != null ? _b2 : [], start, orig.duration);
            copyStart = invalid ? void 0 : start;
            cur = { start, duration: orig.duration };
            ghost != null ? ghost : ghost = col.createDiv({ cls: "tasktime-selection tasktime-selection-vertical" });
            ghost.classList.toggle("tasktime-display-none", !!invalid);
            if (!invalid) placeBlock(ghost, target, start, orig.duration);
          } else if (mobile) {
            const next = mode === "move" ? dayAt(ev.clientX) : day;
            const anchor = mode === "bottom" ? orig.start + orig.duration : orig.start;
            const result = snapTouch(anchor + minute3 - downMinute, (_c2 = o.plans[next]) != null ? _c2 : [], next === day ? a.id : void 0, next);
            if (result.error) {
              if (result.error === "Time occupied") placeBlock(block, next, result.span.start, result.span.duration);
              unavailable(ev, result.error);
              return;
            }
            target = next;
            cur = result.span;
          } else if (mode === "move") {
            const next = dayAt(ev.clientX);
            const start = nearestFreeStart(
              hourBoundedPlan((_d2 = o.plans[next]) != null ? _d2 : [], o.hours),
              snap(minute3 - grab),
              orig.duration,
              next === day ? a.id : void 0
            );
            if (start === null) {
              unavailable(ev, "No free time on " + next);
              return;
            }
            target = next;
            cur = { start, duration: orig.duration };
          } else {
            target = day;
            const anchor = mode === "top" ? orig.start : orig.start + orig.duration;
            cur = applyDrag(mode === "top" ? "left" : "right", orig, snap(minute3) - anchor, bounds);
          }
          if (hold) {
            tip == null ? void 0 : tip.remove();
            tip = void 0;
            hold.show(ev, cur, target);
          } else if (doc.body) {
            tip != null ? tip : tip = doc.body.createDiv({ cls: "tasktime-all-day-drag-preview" });
            tip.classList.toggle("is-invalid-preview", copying && copyStart === void 0);
            tip.textContent = copying && copyStart === void 0 ? "Copy \xB7 Unavailable" : [
              copying ? "Copy" : mode === "move" ? "Move" : "Resize",
              target,
              formatClock(cur.start, fmt) + "\u2013" + formatClock(cur.start + cur.duration, fmt),
              formatDuration(cur.duration)
            ].join(" \xB7 ");
            tip.style.left = Math.max(4, Math.min(ev.clientX + 10, ((_f2 = (_e2 = doc.defaultView) == null ? void 0 : _e2.innerWidth) != null ? _f2 : 0) - tip.offsetWidth - 6)) + "px";
            tip.style.top = Math.max(4, ev.clientY - tip.offsetHeight - (touch ? 65 : 12)) + "px";
          }
          if (copying) return;
          placeBlock(block, target, cur.start, cur.duration);
          block.setAttribute("aria-label", titleFor(a, cur.start, cur.duration));
          const time = block.querySelector(".tasktime-week-block-time");
          if (time) time.textContent = `${formatClock(cur.start, fmt)}\u2013${formatClock(cur.start + cur.duration, fmt)}`;
        };
        const pan = edgeScroll(body, onPointerMove, false, mode === "move" ? "both" : "y", project);
        const unavailable = (ev, reason) => {
          valid = false;
          copyStart = void 0;
          ghost == null ? void 0 : ghost.classList.add("tasktime-display-none");
          block.classList.add("is-invalid-drop");
          hold == null ? void 0 : hold.hide();
          if (!doc.body) return;
          tip != null ? tip : tip = doc.body.createDiv({ cls: "tasktime-all-day-drag-preview" });
          tip.classList.add("is-invalid-preview");
          tip.textContent = reason;
          positionTouchPreview(tip, ev);
        };
        const finish = (commit, held = false) => {
          var _a3, _b2;
          pan.stop();
          block.classList.remove("is-invalid-drop");
          origin == null ? void 0 : origin.remove();
          if (hold == null ? void 0 : hold.finish(commit)) held = true;
          untrack();
          ghost == null ? void 0 : ghost.remove();
          tip == null ? void 0 : tip.remove();
          doc.removeEventListener("pointermove", onPointerMove, true);
          doc.removeEventListener("pointerup", onUp, true);
          doc.removeEventListener("pointercancel", onCancel, true);
          doc.removeEventListener("keydown", onKey, true);
          (_a3 = doc.defaultView) == null ? void 0 : _a3.removeEventListener("blur", onCancel);
          block.classList.remove("is-dragging");
          if (!moved) {
            if (touch) o.onBusy(false);
            if (commit && !held) o.onOpen(day, a);
            return;
          }
          const converted = allDay.finish(commit);
          o.onBusy(false);
          if (copying) {
            if (commit && copyStart !== void 0) (_b2 = o.onCopy) == null ? void 0 : _b2.call(o, day, a.id, target, copyStart);
            return;
          }
          const unchanged = target === day && cur.start === orig.start && cur.duration === orig.duration;
          if (converted || !commit || !valid || unchanged) {
            placeBlock(block, day, orig.start, orig.duration);
            block.setAttribute("aria-label", titleFor(a, orig.start, orig.duration));
            const time = block.querySelector(".tasktime-week-block-time");
            if (time) time.textContent = `${formatClock(orig.start, fmt)}\u2013${formatClock(orig.start + orig.duration, fmt)}`;
            return;
          }
          o.onMove(day, a.id, target, cur.start, cur.duration);
        };
        const onUp = (ev) => {
          if (ev.pointerId !== pointerId) return;
          if (touch || moved) onPointerMove(ev);
          finish(true, gesture.held(e, ev));
        };
        const onCancel = (ev) => {
          if ("pointerId" in ev && ev.pointerId !== pointerId) return;
          finish(false);
        };
        const onKey = (event) => {
          if (event.key === "Escape") {
            event.preventDefault();
            finish(false);
          }
        };
        const hold = armTimedTouch(
          block,
          e,
          mode === "move" ? "Move" : mode === "top" ? "Resize start" : "Resize end",
          orig,
          fmt,
          () => finish(false),
          block,
          a.name,
          () => selectTouch(
            [block],
            orig.start >= from ? barGrip(block, false, false, (ev) => beginGesture(ev, "top")) : void 0,
            orig.start + orig.duration <= to ? barGrip(block, false, true, (ev) => beginGesture(ev, "bottom")) : void 0
          )
        );
        const untrack = trackTaskDrag(col, () => finish(false));
        doc.addEventListener("keydown", onKey, true);
        doc.addEventListener("pointermove", onPointerMove, true);
        doc.addEventListener("pointerup", onUp, true);
        doc.addEventListener("pointercancel", onCancel, true);
        (_a2 = doc.defaultView) == null ? void 0 : _a2.addEventListener("blur", onCancel);
      };
    }
    let draft;
    const suppressClick = bindRangeSelection(col, {
      scrollAxis: "y",
      quickAdd: o.quickAdd,
      clockFormat: fmt,
      plan: interactionPlan,
      ignore: ".tasktime-week-block",
      onBusy: (busy) => o.onBusy(busy),
      minuteAt: (event) => from + (event.clientY - col.getBoundingClientRect().top) * 60 / hourPx,
      onNew: (start, duration2) => o.onNew(day, start, duration2),
      preview(span) {
        if (!span) {
          draft == null ? void 0 : draft.remove();
          draft = void 0;
          return;
        }
        draft != null ? draft : draft = col.createDiv({ cls: "tasktime-selection tasktime-selection-vertical" });
        draft.style.top = `${(span.start - from) * hourPx / 60}px`;
        draft.style.height = `${span.duration * hourPx / 60}px`;
        draft.textContent = `${formatClock(span.start, fmt)}\u2013${formatClock(span.start + span.duration, fmt)} \xB7 ${formatDuration(span.duration)}`;
      }
    });
    col.onclick = (e) => {
      if (suppressClick() || e.target.closest(".tasktime-week-block")) return;
      const rect = col.getBoundingClientRect();
      const minute3 = from + (e.clientY - rect.top) / hourPx * 60;
      const slot = freeSlotAt(interactionPlan, minute3);
      if (slot) o.onNew(day, slot.start, slot.duration);
    };
  }
  alignWeekColumns(wrap, body);
}
function alignWeekColumns(wrap, body) {
  const scrollbar = body.offsetWidth - body.clientWidth;
  if (scrollbar > 0) wrap.style.setProperty("--tt-scrollbar", scrollbar + "px");
}

// src/ui/appearance-preview.ts
var sampleDay = "2026-01-05";
var noop = () => void 0;
var readOnly = { onOpen: noop, onMove: noop, onNew: noop, onBusy: noop };
var AppearancePreviews = class {
  constructor(data) {
    this.data = data;
    this.view = "all";
    this.blockPeriod = "day";
    this.drafts = /* @__PURE__ */ new Map();
    this.expanded = /* @__PURE__ */ new Set();
    this.hosts = /* @__PURE__ */ new Map();
  }
  clear() {
    this.hosts.clear();
    this.expanded.clear();
    this.drafts.clear();
    this.view = "all";
  }
  mount(key3, setting) {
    var _a, _b, _c, _d;
    setting.settingEl.addClass("tasktime-example-row");
    const host = (_a = setting.settingEl.querySelector(".tasktime-example")) != null ? _a : setting.settingEl.createDiv({ cls: "tasktime-example" });
    host.className = "tasktime-example tasktime-example-" + key3;
    if (key3 === "categories") host.addClass("tasktime-example-blocks");
    if (setting.settingEl.hasClass("tasktime-mobile-setting") && key3 !== "hours" && key3 !== "grid") {
      setting.settingEl.addClass("tasktime-folding-preview");
      const details = (_b = setting.settingEl.querySelector(".tasktime-preview-disclosure")) != null ? _b : setting.settingEl.createEl("details", { cls: "tasktime-preview-disclosure" });
      const summary = (_c = details.querySelector("summary")) != null ? _c : details.createEl("summary");
      summary.setText(key3 === "activity" ? "Activity preview" : key3 === "blocks" ? "Show example" : (_d = setting.nameEl.textContent) != null ? _d : "Preview");
      details.appendChild(host);
      details.open = this.expanded.has(key3);
      details.ontoggle = () => {
        if (this.hosts.get(key3) !== host) return;
        if (details.open) {
          this.expanded.add(key3);
          this.paint(key3, this.drafts.get(key3));
        } else this.expanded.delete(key3);
      };
    }
    host.inert = true;
    this.hosts.set(key3, host);
    this.paint(key3);
  }
  paintHours({ start, end }) {
    const host = this.hosts.get("hours");
    if (!host) return;
    host.empty();
    const from = toMinutes(start), to = end === "00:00" ? 1440 : toMinutes(end);
    if (!start || !end || !(to > from)) {
      host.setText("Choose an end time after the start.");
      return;
    }
    const track = host.createDiv({ cls: "tasktime-hours-track" });
    track.setCssProps({
      "--tt-hours-offset": from / 1440 * 100 + "%",
      "--tt-hours-length": (to - from) / 1440 * 100 + "%"
    });
    track.createDiv();
    host.createSpan({ text: start + " \u2013 " + toTime(to) + " \xB7 " + Math.floor((to - from) / 60) + "h " + (to - from) % 60 + "m" });
  }
  paint(key3, draft) {
    var _a;
    const host = this.hosts.get(key3);
    if (!host) return;
    if ((_a = host.parentElement) == null ? void 0 : _a.matches("details.tasktime-preview-disclosure")) {
      if (draft) this.drafts.set(key3, draft);
      else this.drafts.delete(key3);
      if (!host.parentElement.hasAttribute("open")) return;
    }
    host.empty();
    const d = this.data();
    if (key3 === "hours") {
      const { from, to } = configuredHours(d);
      this.paintHours({ start: toTime(from), end: toTime(to % 1440) });
      return;
    }
    if (key3 === "daily" || key3 === "weekly") {
      const heading2 = key3 === "daily" ? d.noteHeading : d.weeklyTaskHeading;
      const prefix = (key3 === "daily" ? d.dailyHeadingSeparator : d.weeklyHeadingSeparator) ? "---\n" : "";
      const level2 = key3 === "daily" ? d.dailyHeadingLevel : d.weeklyHeadingLevel;
      const entry = key3 === "weekly" ? "- [ ] Review plans" : (newEntryType(d) === "event" ? "- " : "- [ ] ") + formatClock(540, d.clockFormat) + " - " + formatClock(570, d.clockFormat) + " Review plans";
      host.createEl("pre", { text: prefix + "#".repeat(level2) + " " + heading2 + "\n" + entry });
      return;
    }
    if (key3 === "calendar" || key3 === "week") {
      const showDays = (label, count) => {
        host.createSpan({ text: label });
        const row = host.createDiv({ cls: "tasktime-example-days" });
        for (const date of visibleWeekDays(sampleDay, { ...d, weekDaysShown: count })) {
          const cell = row.createSpan({ text: parseKey(date).toLocaleDateString(void 0, { weekday: "short" }) });
          cell.toggleClass("is-weekend", d.shadeWeekends && isWeekend(date, d.weekendDays));
        }
      };
      if (key3 === "calendar") showDays(formatClock(845, d.clockFormat), 7);
      else {
        showDays("Desktop", d.weekDaysShown);
        showDays("Mobile", d.mobileWeekDaysShown);
      }
      return;
    }
    if (key3 === "grid") {
      for (const theme of ["light", "dark"]) {
        const sample = host.createDiv({ cls: "tasktime-example-grid-" + theme });
        sample.setCssProps({
          "--tasktime-grid-light": String(d.gridLightVisibility / 100),
          "--tasktime-grid-dark": String(d.gridDarkVisibility / 100)
        });
        sample.createSpan({ text: theme === "light" ? "Light" : "Dark" });
        const lines = sample.createDiv({ cls: "tasktime-example-lines" });
        for (let m = 0; m < 180; m += d.gridInterval) {
          const cls = m % 60 === 0 ? " is-major" : m % 30 === 0 ? " is-half-hour" : "";
          const line = lines.createDiv({ cls: "tasktime-tl-grid-line" + cls });
          line.setCssProps({ "--tt-grid-offset": m / 180 * 100 + "%" });
          if (m % 60 === 0) line.createSpan({ text: String(9 + m / 60).padStart(2, "0") });
        }
      }
      return;
    }
    const rules = d.activityColorsEnabled ? visibleCategories(d).filter((rule) => rule.tag !== (draft == null ? void 0 : draft.tag)) : [];
    if (draft) rules.unshift(draft);
    const plan = ["Plan", "Call", "Walk"].map((name, i) => ({
      id: String(i),
      name: name + (rules[i] ? " " + rules[i].tag : i === 0 && !(key3 === "activity" && this.view === "lists") ? " #work" : ""),
      start: [545, 580, 620][i],
      duration: i === 2 ? 15 : 30,
      plainBullet: i === 1,
      done: i === 2
    }));
    const shared = key3 === "activity" && this.view === "all";
    const view = key3 === "activity" && this.view !== "all" ? this.view : "blocks";
    if (key3 === "activity") {
      host.toggleClass("tasktime-example-blocks", view !== "clock");
      host.toggleClass("tasktime-example-clock", view === "clock");
    }
    if (view === "lists" || view === "focus") {
      const options = { ...activityDisplay(d, view), activityColors: rules };
      for (const item of plan) {
        const line = host.createDiv({ cls: "tt-display-line" });
        if (view === "lists" && item.done && options.softenCompletedBlocks) line.addClass("tt-soft");
        if (view === "lists") {
          if (!item.plainBullet) line.createEl("input", { type: "checkbox" }).checked = !!item.done;
          else if (options.showBlockEventDiamond) line.createSpan({ cls: "tasktime-event-marker" });
          const title = line.createSpan({ cls: "tasktime-item-name" });
          const name = displayTaskName(item.name, void 0, item.plainBullet, void 0, options.showBlockTags);
          renderActivityLabel(title, name, rules);
          decorateTitle(title, item, options);
        } else calendarTitle(line.createSpan(), item, options, void 0, true);
      }
      return;
    }
    if (key3 === "clock" || view === "clock") {
      drawDial(host, {
        ...readOnly,
        ...activityDisplay(d, "clock"),
        activityColors: rules,
        half: 0,
        onHalf: noop,
        nowMin: 565,
        clockFormat: d.clockFormat,
        ringHours: d.ringHours,
        clockTickInterval: d.clockTickInterval,
        clockLabelInterval: d.clockLabelInterval,
        plan: view === "clock" ? plan.map((a, index) => ({ ...a, start: 420 + index * 90, duration: 75 })) : [
          { id: "1", name: "Planning", start: 480, duration: 120 },
          { id: "2", name: "Review", start: 630, duration: 60, plainBullet: true }
        ]
      });
      host.createSpan({ text: formatClock(565, d.clockFormat) + " \xB7 " + d.ringHours + "-hour ring" });
      return;
    }
    const narrow = key3 === "blocks" && this.blockPeriod === "narrow";
    const week = key3 === "blocks" && this.blockPeriod !== "day";
    host.toggleClass("is-narrow-week", narrow);
    const days = week ? ["2026-01-05", "2026-01-06", "2026-01-07", "2026-01-08", "2026-01-09", "2026-01-10", "2026-01-11"].slice(0, narrow ? 7 : 3) : [sampleDay];
    const plans = { [sampleDay]: plan };
    if (week) {
      plan.forEach((item, i) => {
        plans[days[i]] = [{ ...item, start: [555, 585, 550][i], duration: [60, 75, 10][i] }];
      });
      if (narrow) {
        plans[days[3]] = [{ id: "review", name: "Design review", start: 570, duration: 60 }];
        plans[days[4]] = [{ id: "lunch", name: "Lunch", start: 555, duration: 60, plainBullet: true }];
      }
    }
    drawWeek(host, {
      ...readOnly,
      onOpenDay: noop,
      days,
      plans,
      todayKey: week ? days[1] : sampleDay,
      renderAllDay: narrow ? (cell, day) => {
        const index = days.indexOf(day);
        const count = [1, 0, 2, 0, 1, 0, 0][index];
        cell.createEl("button", { cls: "tasktime-all-day-toggle" + (count ? "" : " is-empty-count"), text: String(count) });
      } : void 0,
      showDayHeaders: week,
      clockFormat: d.clockFormat,
      nowMin: 585,
      layout: view === "horizontal" ? "horizontal" : "vertical",
      blockSize: view === "blocks" ? week ? 30 : 10 : void 0,
      zoom: week ? 1 : 0.65,
      hours: { startHour: 9, endHour: 11, hideOutsideHours: true },
      blockShape: d.blockShape,
      blockSpacing: d.blockSpacing,
      blockDensity: d.blockDensity,
      ...shared ? displaySettings(d) : activityDisplay(d, view),
      connectBlocks: d.connectBlocks,
      showBlockProgress: d.showBlockProgress,
      activityColors: rules,
      showActivityLegend: d[legendKey(host.ownerDocument)]
    });
  }
};

// src/domain/category-organizer.ts
function dropZone(fraction, outdent) {
  return outdent ? "outside" : fraction < 0.25 ? "before" : fraction > 0.75 ? "after" : "inside";
}
function below(node, ancestor) {
  for (let p = node.parent; p; p = p.parent) if (p === ancestor) return true;
  return false;
}
function level(node) {
  let depth = 1;
  for (let p = node.parent; p; p = p.parent) depth++;
  return depth;
}
function destination(list2, source, target, zone, expanded, depth = 2) {
  if (!list2.includes(source) || !list2.includes(target) || source.removed || target.removed || below(target, source) || target === source && zone !== "outside") return;
  const group = list2.filter((item) => item === source || below(item, source));
  const rest = list2.filter((item) => !group.includes(item));
  const after = (node) => rest.indexOf(node) + 1 + rest.filter((item) => below(item, node)).length;
  let parent = target.parent;
  let at = rest.indexOf(target);
  if (zone === "outside") {
    if (!parent) return;
    while (parent.parent) parent = parent.parent;
    at = after(parent);
    parent = void 0;
  } else if (zone === "inside") {
    parent = target;
    at = after(target);
  } else if (zone === "after") {
    if (expanded && rest.some((item) => item.parent === target)) {
      parent = target;
      at++;
    } else at = after(target);
  }
  if (parent && (parent.removed || parent.tag.split("/").length !== level(parent) + 1)) return;
  const height = Math.max(...group.map(level)) - level(source) + 1;
  if (parent !== source.parent && height + (parent ? level(parent) : 0) > categoryDepth(depth)) return;
  if (rest.some((x) => !x.removed && x.parent === parent && x.segment.trim().toLowerCase() === source.segment.trim().toLowerCase())) return;
  rest.splice(at, 0, ...group);
  return { parent, order: rest, group };
}
function stageCategories(rules, originals) {
  const live = new Set(rules.map((rule) => rule.tag.toLowerCase()));
  const seen = /* @__PURE__ */ new Set();
  return rules.map((rule, index) => {
    var _a, _b;
    const old = originals[index];
    const pendingTags = (old ? [old.tag, ...(_a = old.pendingTags) != null ? _a : []] : []).filter((tag) => {
      const key3 = tag.toLowerCase();
      if (tag === rule.tag) return false;
      if (live.has(key3) && key3 !== rule.tag.toLowerCase() || seen.has(key3)) {
        throw new Error("Tag " + tag + " is still in use. Finish moving it before reusing it.");
      }
      seen.add(key3);
      return true;
    });
    const id = (_b = old == null ? void 0 : old.id) != null ? _b : crypto.randomUUID();
    const staged = { ...rule, id };
    if (pendingTags.length) staged.pendingTags = pendingTags;
    else delete staged.pendingTags;
    return staged;
  });
}
function remapShortcuts(tags, rules) {
  var _a;
  const paths = /* @__PURE__ */ new Map();
  for (const rule of rules) {
    for (const tag of [rule.tag, ...(_a = rule.pendingTags) != null ? _a : []]) paths.set(tag.toLowerCase(), rule.tag);
  }
  return [...new Set(tags.map((tag) => paths.get(tag.toLowerCase())).filter((tag) => !!tag))];
}
function updatedHiddenCategories(hidden, order, rules, originals) {
  const next = remapShortcuts(hidden, rules);
  let slots = hidden.length || order.length ? 0 : 8 - originals.filter(Boolean).length;
  rules.forEach((rule, i) => {
    if (!originals[i] && slots-- <= 0) next.push(rule.tag);
  });
  return next;
}
function remapFilter(key3, before, after) {
  if (!key3) return key3;
  const path = key3.replace("/*", "");
  const previous = before.find((rule) => rule.tag === path);
  if (!previous) return key3;
  const next = after.find((rule) => {
    var _a;
    return previous.id ? rule.id === previous.id : rule.tag === path || ((_a = rule.pendingTags) == null ? void 0 : _a.includes(path));
  });
  if (!next) return void 0;
  const group = key3.endsWith("/*") && after.some((rule) => rule.tag.toLowerCase().startsWith(next.tag.toLowerCase() + "/"));
  return next.tag + (group ? "/*" : "");
}

// src/ui/category-order.ts
var import_obsidian22 = require("obsidian");
function orderHandle(host, row, peers, move, tree) {
  const handle = host.createEl("button", { type: "button", cls: "tasktime-order-grip" });
  (0, import_obsidian22.setIcon)(handle, "grip-vertical");
  handle.title = "Drag to reorder or use the arrow keys";
  handle.addEventListener("touchstart", (event) => event.stopPropagation(), { passive: true });
  handle.addEventListener("touchmove", (event) => {
    if (event.cancelable) event.preventDefault();
    event.stopPropagation();
  }, { passive: false });
  const step = (offset) => {
    move(offset);
    handle.focus({ preventScroll: true });
  };
  handle.onkeydown = (e) => {
    if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
    e.preventDefault();
    e.stopPropagation();
    step(e.key === "ArrowUp" ? -1 : 1);
  };
  let dragged = false;
  handle.onclick = (e) => {
    if (dragged && e.detail) return;
    const rows2 = peers();
    const at = rows2.indexOf(row);
    const menu = new import_obsidian22.Menu();
    for (const offset of [-1, 1]) menu.addItem((item) => item.setTitle(offset < 0 ? "Move up" : "Move down").setDisabled(!rows2[at + offset]).onClick(() => step(offset)));
    tree == null ? void 0 : tree.menu(menu);
    const rect = handle.getBoundingClientRect();
    menu.showAtPosition({ x: rect.left, y: rect.bottom });
  };
  handle.onpointerdown = (e) => {
    if (!e.isPrimary || e.button !== 0) return;
    if (e.pointerType === "touch") e.stopPropagation();
    dragged = false;
    handle.setPointerCapture(e.pointerId);
    let target;
    let offset = 0;
    let commit;
    const hint = tree ? row.ownerDocument.body.createDiv({ cls: "tasktime-drop-hint" }) : void 0;
    if (hint) hint.hidden = true;
    const reset = () => {
      target == null ? void 0 : target.removeClass("is-drop-before", "is-drop-after", "is-drop-inside", "is-drop-invalid", "is-drop-first");
      commit = void 0;
      if (hint) hint.hidden = true;
      target = void 0;
      offset = 0;
    };
    const win = row.ownerDocument.defaultView;
    let scroller = null;
    if (win) {
      scroller = row.parentElement;
      while (scroller && (scroller.scrollHeight <= scroller.clientHeight || !/auto|scroll/.test(win.getComputedStyle(scroller).overflowY))) scroller = scroller.parentElement;
    }
    let frame = 0;
    let point = e;
    const locate = (event) => {
      var _a;
      reset();
      const hit = row.ownerDocument.elementFromPoint(event.clientX, event.clientY);
      if (!hit || !((_a = row.parentElement) == null ? void 0 : _a.contains(hit))) return;
      if (tree && hint) {
        const drop = tree.locate(hit, event);
        if (!drop) return;
        target = drop.target;
        target.addClass(drop.marker);
        commit = drop.commit;
        hint.setText(drop.hint);
        hint.hidden = false;
        hint.style.left = Math.max(4, event.clientX - hint.offsetWidth - 12) + "px";
        hint.style.top = Math.max(4, event.clientY - hint.offsetHeight - 12) + "px";
        return;
      }
      const rows2 = peers();
      const at = rows2.indexOf(row);
      const index = rows2.findIndex((el) => el.contains(hit));
      if (index < 0 || index === at) return;
      target = rows2[index];
      offset = index - at;
      target.addClass(offset < 0 ? "is-drop-before" : "is-drop-after");
    };
    const scroll = () => {
      var _a;
      frame = 0;
      if (!scroller || !win || !handle.isConnected) return;
      const rect = scroller.getBoundingClientRect();
      const y = point.clientY;
      const list2 = (_a = row.parentElement) == null ? void 0 : _a.getBoundingClientRect();
      if (!list2 || y < rect.top || y > rect.bottom) return;
      const ownScroll = scroller === row.parentElement;
      const up = ownScroll ? 6 : Math.max(0, rect.top - list2.top);
      const down = ownScroll ? 6 : Math.max(0, list2.bottom - rect.bottom);
      const delta = y < rect.top + 40 ? -Math.min(6, up) : y > rect.bottom - 40 ? Math.min(6, down) : 0;
      if (!delta || point.clientX < rect.left || point.clientX > rect.right) return;
      const before = scroller.scrollTop;
      scroller.scrollTop += delta;
      if (scroller.scrollTop === before) return;
      locate(point);
      frame = win.requestAnimationFrame(scroll);
    };
    handle.onpointermove = (event) => {
      if (event.pointerId !== e.pointerId || !dragged && Math.hypot(event.clientY - e.clientY, event.clientX - e.clientX) < 4) return;
      if (event.pointerType === "touch") event.stopPropagation();
      dragged = true;
      point = event;
      row.addClass("is-reordering");
      locate(event);
      if (scroller && win && !frame) frame = win.requestAnimationFrame(scroll);
    };
    const finish = (event) => {
      if (event.pointerId !== e.pointerId) return;
      if (frame) win == null ? void 0 : win.cancelAnimationFrame(frame);
      const delta = offset, apply = commit;
      hint == null ? void 0 : hint.remove();
      row.ownerDocument.removeEventListener("keydown", escape, true);
      reset();
      row.removeClass("is-reordering");
      handle.onpointermove = handle.onpointerup = handle.onpointercancel = handle.onlostpointercapture = null;
      if (event.type === "pointerup") {
        if (apply) {
          apply();
          handle.focus({ preventScroll: true });
        } else if (delta) step(delta);
      }
    };
    const escape = (key3) => {
      if (key3.key !== "Escape") return;
      key3.preventDefault();
      key3.stopPropagation();
      dragged = true;
      finish(e);
    };
    row.ownerDocument.addEventListener("keydown", escape, true);
    handle.onpointerup = handle.onpointercancel = handle.onlostpointercapture = finish;
  };
  return handle;
}

// src/ui/category-settings.ts
var import_obsidian25 = require("obsidian");

// src/ui/category-icon-picker.ts
var import_obsidian23 = require("obsidian");
function iconLabel(id) {
  if (id && categoryIcons.includes(id)) return id.replace(/^tasktime-(.)/, (_, first) => first.toUpperCase());
  return id ? id.replace(/^lucide-/, "").replace(/[-_]+/g, " ") : "No icon";
}
function chooseCategoryIcon(app, selected2, color, choose) {
  var _a;
  const common = ["briefcase", "users", "heart", "coffee", "house", "dumbbell", "book-open", "calendar", "star", "music", "plane"];
  const ids = (0, import_obsidian23.getIconIds)();
  const byName = new Map(ids.map((id) => [id.replace(/^lucide-/, ""), id]));
  const favorites = common.map((name) => byName.get(name)).filter((id) => !!id);
  const items = [.../* @__PURE__ */ new Set(["", ...selected2 ? [(_a = byName.get(selected2)) != null ? _a : selected2] : [], ...categoryIcons, ...favorites, ...ids])];
  class IconPicker extends import_obsidian23.FuzzySuggestModal {
    getItems() {
      return items;
    }
    getItemText(id) {
      return iconLabel(id);
    }
    renderSuggestion(match, el) {
      el.addClass("tasktime-icon-option");
      (0, import_obsidian23.setIcon)(el.createSpan({ attr: { "aria-hidden": "true" } }), match.item || "circle-slash");
      super.renderSuggestion(match, el.createSpan());
      el.title = iconLabel(match.item);
      if (match.item.replace(/^lucide-/, "") === (selected2 != null ? selected2 : "").replace(/^lucide-/, "")) {
        el.addClass("is-current-icon");
        (0, import_obsidian23.setIcon)(el.createSpan({ attr: { "aria-label": "Current icon" } }), "check");
      }
    }
    onChooseItem(id) {
      choose(id || void 0);
    }
  }
  const modal = new IconPicker(app);
  modal.resultContainerEl.addClass("tasktime-icon-grid");
  modal.resultContainerEl.style.setProperty("--tt-tint", color);
  modal.setPlaceholder("Search category icons");
  modal.open();
}

// src/ui/category-color-picker.ts
var import_obsidian24 = require("obsidian");
var presets2 = [
  ["Red", "#d74b4b"],
  ["Orange", "#e7833c"],
  ["Gold", "#d2a426"],
  ["Green", "#26976c"],
  ["Teal", "#13999b"],
  ["Sky", "#39a5d9"],
  ["Blue", "#4789e6"],
  ["Indigo", "#5962ce"],
  ["Purple", "#9968da"],
  ["Pink", "#d65390"],
  ["Brown", "#9c735b"],
  ["Slate", "#758399"]
];
function categoryColorPicker(fields3, row, initial, change) {
  const trigger = fields3.createEl("button", {
    cls: "tasktime-color-toggle",
    type: "button",
    attr: { title: "Choose category color", "aria-expanded": "false" }
  });
  trigger.createSpan({ cls: "tasktime-color-dot" });
  (0, import_obsidian24.setIcon)(trigger.createSpan(), "chevron-down");
  const panel = row.createDiv({ cls: "tasktime-color-panel" });
  panel.hidden = true;
  const choices = panel.createDiv({ cls: "tasktime-color-presets" });
  choices.createSpan({ text: "Preset colors" });
  const group = choices.createDiv({ cls: "tasktime-swatches", attr: { role: "group", "aria-label": "Common colors" } });
  const swatches = presets2.map(([name, color]) => {
    const button = group.createEl("button", {
      type: "button",
      cls: "tasktime-color-choice",
      attr: { title: name, "aria-label": name }
    });
    button.setCssProps({ "--tt-tint": color });
    const dot = button.createSpan({ cls: "tasktime-color-dot" });
    (0, import_obsidian24.setIcon)(dot, "check");
    button.onclick = () => {
      select(color);
      close();
    };
    return { button, color, name };
  });
  const details = panel.createDiv({ cls: "tasktime-color-details" });
  const badge = details.createSpan({ cls: "tasktime-color-sample" });
  const label = details.createEl("label", { cls: "tasktime-custom-color" });
  label.createSpan({ text: "Custom color" });
  const custom = label.createEl("input", { type: "color", value: initial });
  const code = label.createSpan();
  let value = initial.toLowerCase();
  function sync(color) {
    var _a;
    value = color;
    badge.setCssProps({ "--tt-tint": color });
    const selected2 = swatches.find((item) => item.color === color);
    for (const item of swatches) item.button.setAttribute("aria-pressed", String(item === selected2));
    trigger.setCssProps({ "--tt-tint": color });
    trigger.setAttribute("aria-label", "Choose category color \xB7 " + ((_a = selected2 == null ? void 0 : selected2.name) != null ? _a : color));
    custom.value = color;
    code.setText(color);
  }
  function select(color) {
    if (color === value) return;
    sync(color);
    change(color);
  }
  function collapse() {
    panel.hidden = true;
    trigger.setAttribute("aria-expanded", "false");
  }
  function close() {
    collapse();
    trigger.focus({ preventScroll: true });
  }
  trigger.onclick = () => {
    var _a, _b;
    if (!panel.hidden) return close();
    (_b = (_a = row.parentElement) == null ? void 0 : _a.querySelector('.tasktime-color-toggle[aria-expanded="true"]')) == null ? void 0 : _b.click();
    panel.hidden = false;
    trigger.focus({ preventScroll: true });
    trigger.setAttribute("aria-expanded", "true");
  };
  row.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !panel.hidden) {
      event.preventDefault();
      event.stopPropagation();
      close();
    }
  });
  custom.oninput = custom.onchange = () => select(custom.value);
  sync(value);
  return { badge, collapse, sync };
}

// src/ui/category-settings.ts
function isChanged(draft) {
  const original2 = draft.original;
  if (!original2) return !draft.removed && !!(draft.name.trim() || draft.tag.trim());
  return draft.removed || draft.name.trim() !== categoryLabel(original2) || normalizeActivityTag(draft.tag) !== original2.tag || draft.color !== original2.color || draft.icon !== original2.icon || !!draft.inheritIcon !== !!original2.inheritIcon || !!draft.inheritColor !== !!original2.inheritColor;
}
function categoryRow(plugin, list2, draft, root, updateStatus, discard, preview) {
  const row = list2.createDiv({ cls: "tasktime-color-rule" });
  const head = row.createDiv({ cls: "tasktime-rule-head" });
  const toggle = head == null ? void 0 : head.createEl("button", { type: "button", cls: "tasktime-rule-toggle" });
  const symbol = toggle == null ? void 0 : toggle.createSpan();
  const caption = toggle == null ? void 0 : toggle.createSpan();
  const count = toggle == null ? void 0 : toggle.createSpan();
  const fullTag = toggle == null ? void 0 : toggle.createSpan({ cls: "tasktime-rule-path" });
  const edit = head.createEl("button", { type: "button", cls: "tasktime-rule-edit" });
  (0, import_obsidian25.setIcon)(edit, "pencil");
  const fields3 = row.createDiv({ cls: "tasktime-category-fields" });
  const picker = categoryColorPicker(fields3, row, draft.color, (color) => {
    draft.inheritColor = false;
    draft.color = color;
    render();
  });
  const icon = fields3.createEl("button", { cls: "tasktime-icon-toggle", type: "button", attr: { "aria-haspopup": "dialog" } });
  icon.onclick = () => {
    picker.collapse();
    chooseCategoryIcon(plugin.app, draft.icon, draft.color, (value) => {
      draft.inheritIcon = false;
      draft.icon = value;
      render();
    });
  };
  const field2 = (label, value, placeholder) => {
    const host = fields3.createEl("label", { cls: "tasktime-category-field" });
    host.createSpan({ text: label });
    return host.createEl("input", { type: "text", value, placeholder, attr: { "aria-label": label } });
  };
  const name = field2("Category name", draft.name, "Deep work");
  const tag = field2("Category tag", draft.segment, "deep-work");
  const path = tag.parentElement;
  path.addClass("tasktime-tag-path");
  const prefix = path.createEl("small");
  path.insertBefore(prefix, tag);
  const actions = fields3.createDiv({ cls: "tasktime-category-actions" });
  const order = head.createDiv({ cls: "tasktime-category-order" });
  const remove = actions.createEl("button", { cls: "clickable-icon tasktime-remove-category", type: "button" });
  const summary = fields3.createSpan({ cls: "tasktime-category-removed" });
  const tools = row.createDiv({ cls: "tasktime-tree-tools" });
  const fold = head.createEl("button", { cls: "tasktime-category-fold", type: "button" });
  head.prepend(fold);
  const inherit = (key3, label) => {
    const button = tools.createEl("button", { type: "button", text: label });
    button.onclick = () => {
      draft[key3] = !draft[key3];
      render();
    };
    return button;
  };
  const useColor = inherit("inheritColor", "Use parent color");
  const useIcon = inherit("inheritIcon", "Use parent icon");
  function render(changed = true) {
    var _a, _b, _c, _d, _e, _f;
    const parent = draft.parent;
    const segment = draft.segment.trim();
    const original2 = (_a = draft.original) == null ? void 0 : _a.tag;
    const keep = original2 && !draft.edited && (root() === plugin.data.categoryRootTag || !parent && original2.split("/").length > 3) && (!parent || parent.tag === ((_b = parent.original) == null ? void 0 : _b.tag));
    const orphan = !draft.edited && !parent && (original2 == null ? void 0 : original2.split("/").length) === 3 ? original2.split("/")[1] : "";
    const prefixPath = (_c = parent == null ? void 0 : parent.tag) != null ? _c : orphan ? root() + "/" + orphan : root();
    draft.tag = keep ? original2 : segment ? prefixPath + "/" + segment : "";
    const parentSegment = (_d = parent == null ? void 0 : parent.tag.split("/").slice(1).join("/")) != null ? _d : orphan;
    prefix.setText(parentSegment ? parentSegment + "/" : "");
    prefix.title = parentSegment;
    prefix.hidden = !parentSegment;
    tag.title = draft.tag;
    fullTag == null ? void 0 : fullTag.setText(draft.tag);
    const invalid = !keep && (!!segment && !/^[\p{L}\p{N}_-]+$/u.test(segment));
    tag.setAttribute("aria-invalid", String(invalid));
    if (invalid) tag.title = "Enter a single tag segment without # or /.";
    if (parent && draft.inheritColor) {
      draft.color = parent.color;
      picker.sync(parent.color);
    }
    if (parent && draft.inheritIcon) draft.icon = parent.icon;
    useColor.hidden = useIcon.hidden = !parent;
    useColor.setAttribute("aria-pressed", String(!!draft.inheritColor));
    useIcon.setAttribute("aria-pressed", String(!!draft.inheritIcon));
    const normalized = normalizeActivityTag(draft.tag);
    tools.hidden = draft.removed || !parent;
    const current = { name: draft.name.trim(), tag: validActivityTag(normalized) ? normalized : "#activity", color: draft.color, icon: draft.icon };
    const label = categoryLabel(current);
    if (symbol && caption) {
      caption.setText(label);
      symbol.style.setProperty("--tt-tint", draft.color);
      (0, import_obsidian25.setIcon)(symbol, draft.icon || "circle");
    }
    icon.setAttribute("aria-label", "Choose icon for " + label + " \xB7 " + iconLabel(draft.icon));
    icon.title = (_e = icon.getAttribute("aria-label")) != null ? _e : "";
    icon.style.setProperty("--tt-tint", draft.color);
    (0, import_obsidian25.setIcon)(icon, draft.icon || "image-plus");
    (_f = order.querySelector("button")) == null ? void 0 : _f.setAttribute("aria-label", "Move " + label);
    const action = !draft.original ? "Discard new category" : draft.removed ? "Undo removal" : "Remove category";
    row.toggleClass("is-pending-removal", draft.removed);
    remove.setAttribute("aria-label", action + " \xB7 " + label);
    remove.title = action;
    (0, import_obsidian25.setIcon)(remove, draft.removed ? "undo-2" : "trash-2");
    summary.setText(label + " \xB7 Removed on save");
    picker.badge.setText(label);
    row.toggleClass("is-edited", isChanged(draft));
    if (changed) {
      updateStatus();
      preview(draft.removed ? void 0 : current);
    }
  }
  let suggest = !draft.original && !draft.tag;
  name.oninput = () => {
    var _a;
    draft.name = name.value;
    if (suggest) {
      tag.value = draft.segment = (_a = suggestActivityTag(draft.name).split("/")[1]) != null ? _a : "";
    }
    render();
  };
  tag.oninput = () => {
    suggest = false;
    draft.segment = tag.value;
    draft.edited = true;
    render();
  };
  remove.onclick = () => {
    picker.collapse();
    if (!draft.original) return discard(draft);
    draft.removed = !draft.removed;
    render();
  };
  render(false);
  function disclose(open, children) {
    if (!toggle || !count) return;
    row.toggleClass("is-open", open || draft.removed);
    edit.disabled = draft.removed;
    edit.setAttribute("aria-expanded", String(open || draft.removed));
    edit.setAttribute("aria-label", (open ? "Close editor for " : "Edit ") + caption.textContent);
    toggle.disabled = draft.removed;
    count.setText(children ? String(children) : "");
    if (!open) picker.collapse();
  }
  return { row, name, tag, order, fold, render, disclose, toggle, edit };
}
function categorySettings(plugin, row, save, refreshSettings, preview) {
  const d = plugin.data;
  let depth = d.categoryDepth;
  let root = d.categoryRootTag;
  let refresh = () => {
  };
  row("Maximum category depth", "Levels below the root tag. Save all to apply. Deeper categories stay in notes and count toward their nearest visible parent.", (setting) => {
    setting.addDropdown((dd) => {
      for (let i = 1; i <= MAX_CATEGORY_DEPTH; i++) dd.addOption(String(i), i === 1 ? "1 level" : i + " levels");
      dd.setValue(String(depth)).onChange((value) => {
        depth = categoryDepth(Number(value));
        refresh();
      });
    });
  });
  row("Category root tag", "Applies to all categories. Save all previews changes to TaskTime entries in Daily Notes, Weekly Notes and repeat templates. Other text stays unchanged.", (setting) => {
    setting.addText((text) => {
      text.setPlaceholder("#task").setValue(root);
      const update = () => {
        root = categoryRoot(text.getValue());
        text.inputEl.setAttribute("aria-invalid", String(!root));
        refresh();
      };
      text.inputEl.oninput = update;
      text.inputEl.onchange = () => {
        update();
        if (root) text.setValue(root);
      };
    });
  });
  const initial = d.activityColors.map((original2) => ({
    ...original2,
    original: original2,
    segment: original2.tag.split("/").pop().replace(/^#/, ""),
    name: categoryLabel(original2),
    tag: original2.tag,
    color: original2.color,
    icon: original2.icon,
    removed: false
  }));
  const drafts = categoryTree(initial).map(({ rule, children }) => {
    for (const child of children) child.parent = rule;
    return rule;
  });
  const order = [...drafts];
  const pending = d.activityColors.some((rule) => {
    var _a;
    return (_a = rule.pendingTags) == null ? void 0 : _a.length;
  });
  let review = () => {
  };
  if (pending) row("Previous category tags", "Review the one-time update before organizing categories. Only enabled note sources are included. Sync your vault first.", (setting) => {
    setting.addButton((button) => button.setButtonText("Review note updates").onClick(() => review()));
  });
  row("Category list", "Select a parent, then choose Add category. Select it again to clear. Use the pencil to edit or drag the grip to reorder or nest.", (setting) => {
    var _a;
    setting.settingEl.addClass("tasktime-category-editor");
    const list2 = setting.controlEl.createDiv({ cls: "tasktime-category-rows" });
    const status = setting.controlEl.createSpan({ cls: "tasktime-category-status", attr: { role: "status" } });
    const controls = /* @__PURE__ */ new Map();
    const reordered = () => drafts.some((draft, index) => draft.original && draft !== order[index]);
    const phone = mobileUI(list2.ownerDocument) || ((_a = setting.settingEl.classList) == null ? void 0 : _a.contains("tasktime-mobile-setting"));
    if (phone) list2.addClass("tasktime-mobile-rules");
    const collapsed = new Set(drafts);
    const editing = /* @__PURE__ */ new Set();
    let selected2;
    const undoMoves = [];
    const undo = setting.controlEl.createEl("button", { type: "button", text: "Undo move" });
    undo.hidden = true;
    undo.onclick = () => {
      var _a2;
      (_a2 = undoMoves.pop()) == null ? void 0 : _a2();
      undo.hidden = !undoMoves.length;
    };
    const siblings = (draft) => drafts.filter((item) => !item.removed && item.parent === draft.parent);
    const children = (draft) => drafts.filter((item) => item.parent === draft);
    const updateStatus = () => {
      var _a2;
      if (selected2 && (level(selected2) >= depth || selected2.removed)) selected2 = void 0;
      const groups = /* @__PURE__ */ new Map();
      for (const item of drafts) {
        if (!item.parent) continue;
        if (!groups.has(item.parent)) groups.set(item.parent, []);
        groups.get(item.parent).push(item);
      }
      if (phone) list2.toggleClass("tasktime-nested-rules", groups.size > 0);
      for (const item of drafts) {
        const buttons = controls.get(item);
        const nested = (_a2 = groups.get(item)) != null ? _a2 : [];
        const closed = collapsed.has(item) && !item.removed;
        buttons.fold.toggleClass("is-placeholder", !nested.length);
        buttons.fold.disabled = !nested.length;
        if (nested.length) (0, import_obsidian25.setIcon)(buttons.fold, closed ? "chevron-right" : "chevron-down");
        buttons.fold.setAttribute("aria-label", "Subcategories of " + item.name);
        buttons.fold.title = nested.length + " subcategories";
        buttons.fold.setAttribute("aria-expanded", String(!closed));
        buttons.row.toggleClass("is-subcategory", !!item.parent);
        buttons.row.style.setProperty("--tt-level", String(level(item) - 1));
        buttons.row.hidden = !!item.parent && (controls.get(item.parent).row.hidden || !item.parent.removed && collapsed.has(item.parent));
        if (buttons.row.hidden && selected2 === item) selected2 = void 0;
        buttons.row.toggleClass("is-above-limit", level(item) > depth);
        buttons.toggle.title = level(item) > depth ? "Hidden at the current category depth" : level(item) === depth ? "Maximum depth reached" : "Select to add a subcategory";
        buttons.row.toggleClass("is-selected-parent", item === selected2);
        if (level(item) >= depth) buttons.toggle.removeAttribute("aria-pressed");
        else buttons.toggle.setAttribute("aria-pressed", String(item === selected2));
        buttons.render(false);
        buttons.disclose(editing.has(item), nested.filter((child) => !child.removed).length);
      }
      const count = drafts.filter(isChanged).length + Number(reordered()) + Number(root !== d.categoryRootTag) + Number(depth !== d.categoryDepth);
      const changes = count ? count + (count === 1 ? " unsaved change" : " unsaved changes") : "";
      status.setText([changes, selected2 && "Adding under " + (selected2.name.trim() || selected2.segment || "new category")].filter(Boolean).join(" \xB7 "));
    };
    function arrange(items) {
      drafts.splice(0, drafts.length, ...items);
      for (const item of items) list2.appendChild(controls.get(item).row);
      updateStatus();
    }
    function moveDraft(draft, target, zone, expanded = false) {
      const dest = destination(drafts, draft, target, zone, expanded, depth);
      if (!dest || dest.parent === draft.parent && dest.order.every((x, i) => x === drafts[i])) return;
      const before = [...drafts], parent = draft.parent, edited = draft.edited;
      const style = { inheritIcon: draft.inheritIcon, inheritColor: draft.inheritColor, icon: draft.icon, color: draft.color };
      undoMoves.push(() => {
        var _a2, _b;
        draft.parent = parent;
        draft.edited = edited || draft.segment !== ((_b = (_a2 = draft.original) == null ? void 0 : _a2.tag.split("/").pop()) == null ? void 0 : _b.replace(/^#/, ""));
        if (style.color === draft.color) draft.inheritColor = style.inheritColor;
        if (style.icon === draft.icon) draft.inheritIcon = style.inheritIcon;
        if (!parent) draft.inheritColor = draft.inheritIcon = false;
        if (parent) collapsed.delete(parent);
        arrange(before);
      });
      undo.hidden = false;
      if (parent !== dest.parent) {
        draft.parent = dest.parent;
        draft.edited = true;
        draft.inheritColor = draft.inheritIcon = false;
      }
      for (let p = dest.parent; p; p = p.parent) collapsed.delete(p);
      arrange(dest.order);
    }
    function discard(draft) {
      if (children(draft).length) {
        collapsed.delete(draft);
        updateStatus();
        new import_obsidian25.Notice("Move or remove the subcategories before removing their parent.");
        return;
      }
      undoMoves.length = 0;
      undo.hidden = true;
      if (selected2 === draft) selected2 = void 0;
      editing.delete(draft);
      collapsed.delete(draft);
      drafts.splice(drafts.indexOf(draft), 1);
      controls.get(draft).row.remove();
      controls.delete(draft);
      updateStatus();
      preview();
    }
    function addRow(draft) {
      const buttons = categoryRow(plugin, list2, draft, () => root, updateStatus, discard, preview);
      controls.set(draft, buttons);
      const expand = () => {
        if (collapsed.has(draft)) collapsed.delete(draft);
        else collapsed.add(draft);
        updateStatus();
      };
      buttons.fold.onclick = expand;
      if (!draft.original) editing.add(draft);
      buttons.edit.onclick = () => {
        if (editing.has(draft)) editing.delete(draft);
        else editing.add(draft);
        updateStatus();
      };
      buttons.toggle.onclick = () => {
        if (level(draft) >= depth) return buttons.edit.click();
        selected2 = selected2 === draft ? void 0 : draft;
        updateStatus();
      };
      const move = (target, zone, expanded = false) => moveDraft(draft, target, zone, expanded);
      orderHandle(buttons.order, buttons.row, () => siblings(draft).map((peer) => controls.get(peer).row), (direction) => {
        const peers = siblings(draft);
        const target = peers[peers.indexOf(draft) + direction];
        if (target) move(target, direction < 0 ? "before" : "after");
      }, {
        menu(menu) {
          if (draft.parent) menu.addItem((item) => item.setTitle("Move to top level").setIcon("outdent").setDisabled(!destination(drafts, draft, draft, "outside", false, depth)).onClick(() => move(draft, "outside")));
          for (const parent of drafts) {
            if (parent === draft.parent || !destination(drafts, draft, parent, "inside", false, depth)) continue;
            const path = drafts.filter((item) => item === parent || below(parent, item)).map((item) => item.name).join(" \u203A ");
            menu.addItem((item) => item.setTitle("Move under " + path).onClick(() => move(parent, "inside")));
          }
        },
        locate(hit, event) {
          const target = drafts.find((x) => controls.get(x).row.contains(hit));
          if (!target) return;
          const el = controls.get(target).row, rect = el.getBoundingClientRect();
          const zone = dropZone((event.clientY - rect.top) / rect.height, !!target.parent && event.clientX < rect.left + 42);
          if (target === draft && zone !== "outside") return;
          const expanded = !collapsed.has(target);
          const dest = destination(drafts, draft, target, zone, expanded, depth);
          if (!dest) return { target: el, marker: "is-drop-invalid", hint: "Cannot move here \xB7 Check depth or duplicate tags" };
          const first = zone === "after" && dest.parent === target;
          const marker = first ? "first" : zone === "outside" ? "after" : zone;
          let row2 = el;
          if (zone === "outside") {
            let top = target;
            while (top.parent) top = top.parent;
            for (const item of drafts) {
              const candidate = controls.get(item).row;
              if (!candidate.hidden && (item === top || below(item, top))) row2 = candidate;
            }
          }
          const hint = zone === "outside" ? "Move to top level" : first ? "First under " + target.name : (zone === "inside" ? "Nest under " : zone === "before" ? "Before " : "After ") + target.name;
          const label = event.pointerType === "touch" && draft.name ? draft.name + " \xB7 " + hint : hint;
          return { target: row2, marker: "is-drop-" + marker, hint: label, commit: () => move(target, zone, expanded) };
        }
      });
      return buttons.name;
    }
    refresh = updateStatus;
    drafts.forEach(addRow);
    updateStatus();
    const add = setting.controlEl.createEl("button", { type: "button", text: "Add category" });
    add.onclick = () => {
      var _a2, _b;
      const parent = selected2;
      if (parent && (!validActivityTag(parent.tag) || parent.tag.split("/").length !== level(parent) + 1 || level(parent) >= depth)) {
        new import_obsidian25.Notice("Enter a valid parent tag before adding a subcategory.");
        (_a2 = controls.get(parent)) == null ? void 0 : _a2.tag.focus();
        return;
      }
      if (parent) collapsed.delete(parent);
      undoMoves.length = 0;
      undo.hidden = true;
      const draft = {
        segment: "",
        name: "",
        tag: "",
        color: (_b = parent == null ? void 0 : parent.color) != null ? _b : "#4789e6",
        removed: false,
        ...parent && { parent, icon: parent.icon, inheritColor: true, inheritIcon: true }
      };
      const index = parent ? drafts.indexOf(parent) + drafts.filter((item) => below(item, parent)).length + 1 : drafts.length;
      const next = drafts[index];
      drafts.splice(index, 0, draft);
      const field2 = addRow(draft);
      if (next) list2.insertBefore(controls.get(draft).row, controls.get(next).row);
      updateStatus();
      field2.focus();
    };
    let busy = false;
    setting.addButton((button) => {
      const submit = async (migration) => {
        if (busy) return;
        if (migration && (reordered() || drafts.some(isChanged) || root !== d.categoryRootTag)) {
          new import_obsidian25.Notice("Use Save all to review your edits and previous tags together.");
          return;
        }
        if (!root) {
          new import_obsidian25.Notice("Enter a single root tag such as #task.");
          return;
        }
        const targetDepth = depth;
        const targetRoot = root;
        const rootChanged = targetRoot !== d.categoryRootTag;
        updateStatus();
        for (const item of drafts) {
          if (item.removed || !item.name.trim() && !item.tag && !item.original) continue;
          const control = controls.get(item);
          if (control.tag.getAttribute("aria-invalid") === "true" || !item.tag || item.parent && !item.parent.removed && !item.parent.segment.trim()) {
            for (let p = item.parent; p; p = p.parent) collapsed.delete(p);
            editing.add(item);
            updateStatus();
            control.tag.focus();
            new import_obsidian25.Notice("Enter one tag segment without # or /. Select a parent before choosing Add category.");
            return;
          }
        }
        const active3 = drafts.filter((item) => !item.removed && (item.original || item.tag || item.name.trim()));
        if (active3.some((item) => {
          var _a2;
          return (_a2 = item.parent) == null ? void 0 : _a2.removed;
        })) {
          new import_obsidian25.Notice("Move or remove the subcategories before removing their parent.");
          return;
        }
        if (drafts.some((item) => {
          var _a2, _b;
          return item.removed && ((_b = (_a2 = item.original) == null ? void 0 : _a2.pendingTags) == null ? void 0 : _b.length);
        })) {
          new import_obsidian25.Notice("Restore the category and finish updating its previous tags before removal.");
          return;
        }
        const batch = categoryBatch(active3, depth, (item) => {
          var _a2, _b;
          for (let node = item; node; node = node.parent) {
            if (!node.original || node.original.tag.split("/").length !== level(node) + 1) return false;
            if (node.parent && node.original.tag.slice(0, node.original.tag.lastIndexOf("/")).toLowerCase() !== ((_a2 = node.parent.original) == null ? void 0 : _a2.tag.toLowerCase())) return false;
          }
          return item.segment === ((_b = item.original) == null ? void 0 : _b.tag.split("/").pop());
        });
        if (!batch.rules) {
          new import_obsidian25.Notice(batch.error);
          return;
        }
        busy = true;
        button.setDisabled(true);
        setting.controlEl.inert = true;
        try {
          if (!migration && targetDepth !== d.categoryDepth && !rootChanged && !reordered() && !drafts.some(isChanged)) {
            const previous = d.categoryDepth;
            d.categoryDepth = targetDepth;
            try {
              await save();
            } catch (error) {
              d.categoryDepth = previous;
              throw error;
            }
            return;
          }
          const rules = stageCategories(batch.rules, active3.map((item) => item.original));
          const changes = rules.flatMap((rule) => {
            var _a2;
            return ((_a2 = rule.pendingTags) != null ? _a2 : []).map((tag) => tag + " \u2192 " + rule.tag);
          });
          const old = {
            categoryDepth: d.categoryDepth,
            categoryRootTag: d.categoryRootTag,
            activityColors: d.activityColors,
            quickCategoryOrder: d.quickCategoryOrder,
            hiddenQuickCategories: d.hiddenQuickCategories
          };
          const plan = changes.length || rootChanged ? await plugin.planCategoryUpdates(rules) : void 0;
          if (plan) {
            const approved = await confirmAction(
              plugin.app,
              rootChanged ? "Change root to " + targetRoot + "?" : pending ? "Update previous category tags?" : "Update category tags?",
              "Update TaskTime titles in " + plan.writes.length + " files across configured Daily Notes, enabled Weekly Notes and repeat templates. Other notes are excluded. " + changes.join(", "),
              "Update notes",
              plan.writes.map((write) => write.path)
            );
            if (!approved) return;
          }
          if (!setting.settingEl.isConnected || old.activityColors !== d.activityColors || targetRoot !== root || targetDepth !== depth) throw new Error("Settings changed. Reopen Categories.");
          d.categoryDepth = targetDepth;
          d.categoryRootTag = targetRoot;
          d.quickCategoryOrder = remapShortcuts(d.quickCategoryOrder, rules);
          d.hiddenQuickCategories = updatedHiddenCategories(d.hiddenQuickCategories, old.quickCategoryOrder, rules, active3.map((item) => item.original));
          d.activityColors = rules;
          let checkpoint = false;
          try {
            if (plan == null ? void 0 : plan.writes.length) {
              await plugin.persist();
              checkpoint = true;
              await plugin.applyCategoryUpdates(plan, rules);
            }
            d.activityColors = rules.map((rule) => {
              const clean = { ...rule };
              delete clean.pendingTags;
              return clean;
            });
            await save();
          } catch (error) {
            if (checkpoint) {
              d.activityColors = rules;
              refreshSettings();
            } else Object.assign(d, old);
            throw error;
          }
          if (d.showNotifications) new import_obsidian25.Notice((plan == null ? void 0 : plan.writes.length) ? "Updated category tags in " + plan.writes.length + " notes." : "Categories saved.");
        } catch (error) {
          new import_obsidian25.Notice("Category update stopped. " + (error instanceof Error ? error.message : String(error)) + " Check the settings and use Save all to retry.", 1e4);
        } finally {
          busy = false;
          setting.controlEl.inert = false;
          button.setDisabled(false);
        }
      };
      review = () => {
        void submit(true);
      };
      button.setButtonText("Save all").setCta().onClick(() => submit(false));
      if (phone) {
        const bar = setting.controlEl.createDiv({ cls: "tasktime-category-bar" });
        bar.append(status, undo, add, button.buttonEl);
      }
    });
  });
}

// src/ui/block-settings.ts
function blockSettings(plugin, row, preview) {
  const d = plugin.data;
  row("Enable Minimal Blocks", "Show Minimal Blocks in the Day and Week layout menus. Turning this off restores the previous layout in any pane using Minimal Blocks.", (setting) => {
    setting.addToggle((toggle) => toggle.setValue(d.enableMinimalBlocks).onChange(async (value) => {
      d.enableMinimalBlocks = value;
      await plugin.persist();
    }));
  });
  row("Block density", "Adjust row height in the Day and Week Blocks layouts.", (setting) => {
    setting.addDropdown((dd) => dd.addOption("compact", "Compact").addOption("standard", "Standard").addOption("roomy", "Roomy").setValue(d.blockDensity).onChange(async (value) => {
      d.blockDensity = value === "compact" || value === "roomy" ? value : "standard";
      preview();
      await plugin.persist();
    }));
  });
  row("Block spacing", "Set the gap between tiles.", (setting) => {
    setting.addDropdown((dd) => dd.addOption("2", "Small").addOption("4", "Medium").addOption("6", "Large").setValue(String(d.blockSpacing)).onChange(async (value) => {
      d.blockSpacing = value === "2" ? 2 : value === "6" ? 6 : 4;
      preview();
      await plugin.persist();
    }));
  });
  row("Connect consecutive blocks", "Join matching rectangles across a Day row or down a Week column. Each entry stays editable separately.", (setting) => {
    setting.addToggle((toggle) => toggle.setValue(d.connectBlocks).onChange(async (value) => {
      d.connectBlocks = value;
      preview();
      await plugin.persist();
    }));
  });
  row("Show block progress", "Fill tiles as time passes. The current tile keeps its outline either way.", (setting) => {
    setting.addToggle((toggle) => toggle.setValue(d.showBlockProgress).onChange(async (value) => {
      d.showBlockProgress = value;
      preview();
      await plugin.persist();
    }));
  });
}
function activitySettings(plugin, group, row, refresh, preview, mount) {
  const d = plugin.data;
  group("Activity colors");
  const save = async () => {
    preview();
    await plugin.persist();
    refresh();
  };
  row("Enable activity colors", "Color tasks and events across all planner views by tags in their titles. The first matching rule wins.", (setting) => {
    setting.addToggle((toggle) => toggle.setValue(d.activityColorsEnabled).onChange(async (value) => {
      d.activityColorsEnabled = value;
      await save();
    }));
  });
  row("Show Paint in Blocks", "Show the Paint button in Day and Week Blocks to schedule the same activity in several time slots.", (setting) => {
    setting.addToggle((toggle) => toggle.setValue(d.showPaintButton).onChange(async (value) => {
      d.showPaintButton = value;
      await plugin.persist();
    }));
  });
  if (!d.activityColorsEnabled && !d.activityColors.some((rule) => {
    var _a;
    return (_a = rule.pendingTags) == null ? void 0 : _a.length;
  })) return;
  row("Quick Add initial focus", "Choose where to start typing when Quick Add opens.", (setting) => {
    setting.addDropdown((dropdown) => dropdown.addOption("name", "Name").addOption("search", "Category search").setValue(d.quickAddFocus).onChange(async (value) => {
      d.quickAddFocus = value === "search" ? "search" : "name";
      await plugin.persist();
    }));
  });
  row("Hide category tags in notes", "Hide configured category tags on tasks and events in Reading view and Live Preview. Edit a line or use Source mode to see the tags. Markdown stays unchanged.", (setting) => {
    setting.addToggle((toggle) => toggle.setValue(d.hideCategoryTagsInNotes).onChange(async (value) => {
      d.hideCategoryTagsInNotes = value;
      await plugin.persist();
    }));
  });
  row("Category preview", "Try a color below to see it on a sample activity before saving.", mount);
  row("Show activity legend", "Show time by category on the Clock, timelines and Blocks. Select a tag to highlight matching activities.", (setting) => {
    var _a;
    const key3 = legendKey((_a = setting.settingEl) == null ? void 0 : _a.ownerDocument);
    setting.addToggle((toggle) => toggle.setValue(d[key3]).onChange(async (value) => {
      d[key3] = value;
      preview();
      await plugin.persist();
    }));
  });
  categorySettings(plugin, row, save, refresh, preview);
}
function activityDisplaySettings(plugin, row, view, rebuild, preview) {
  const data = plugin.data;
  if (view === "all") return displayControls(plugin, data, row, preview, view);
  const custom = data.activityDisplayOverrides[view];
  row("Use shared appearance", custom ? "Turn on to reset this layout to the shared appearance and discard its custom settings." : "Turn off to customize this layout using a copy of the shared settings.", (setting) => {
    setting.addToggle((toggle) => toggle.setValue(!custom).onChange(async (shared) => {
      if (shared) delete data.activityDisplayOverrides[view];
      else data.activityDisplayOverrides[view] = { ...activityDisplay(data, view) };
      rebuild();
      await plugin.persist();
    }));
  });
  if (custom) displayControls(plugin, custom, row, preview, view);
}
function displayControls(plugin, d, row, preview, view) {
  const readable = view === "lists" || view === "focus";
  if (view !== "clock") row("Show category tags", "Include tags and category names in titles. Colors, tooltips and Markdown stay unchanged.", (setting) => {
    setting.addToggle((toggle) => toggle.setValue(d.showBlockTags).onChange(async (value) => {
      d.showBlockTags = value;
      preview();
      await plugin.persist();
    }));
  });
  if (readable) {
    row("Show category icons", "Keep the activity name visible alongside its category icon.", (setting) => {
      setting.addToggle((toggle) => toggle.setValue(d.blockLabelMode === "both" || d.blockLabelMode === "icon").onChange(async (value) => {
        d.blockLabelMode = value ? "both" : "text";
        preview();
        await plugin.persist();
      }));
    });
  } else if (view === "clock") {
    row("Clock labels", "Short arcs prioritize status symbols. Initials appear when an icon is unavailable.", (setting) => {
      setting.addDropdown((dd) => dd.addOption("both", "Category icons").addOption("text", "Initials").addOption("none", "None").setValue(d.blockLabelMode === "icon" ? "both" : d.blockLabelMode).onChange(async (value) => {
        d.blockLabelMode = normalizeBlockLabelMode(value);
        preview();
        await plugin.persist();
      }));
    });
  } else row("Activity labels", view === "all" ? "Task lists and Focus keep readable names. Minimal Blocks use icons unless labels are off." : "Choose how to show category icons and activity names.", (setting) => {
    setting.addDropdown((dd) => dd.addOption("icon", "Icon only").addOption("text", "Text only").addOption("both", "Icon and text").addOption("none", "None").setValue(d.blockLabelMode).onChange(async (value) => {
      d.blockLabelMode = normalizeBlockLabelMode(value);
      preview();
      await plugin.persist();
    }));
  });
  if (view !== "lists") row("Task status indicator", "Mark completed tasks only, show both states, or hide task symbols. A filled dot means complete.", (setting) => {
    setting.addDropdown((dd) => dd.addOption("completed", "Completed only").addOption("checkbox", "Checkbox").addOption("dot", "Status dot").addOption("none", "None").setValue(d.blockTaskStatus).onChange(async (value) => {
      d.blockTaskStatus = normalizeBlockTaskStatus(value);
      preview();
      await plugin.persist();
    }));
  });
  row("Show event diamond", "Mark events with a diamond, independently of task status.", (setting) => {
    setting.addToggle((toggle) => toggle.setValue(d.showBlockEventDiamond).onChange(async (value) => {
      d.showBlockEventDiamond = value;
      preview();
      await plugin.persist();
    }));
  });
  row("Soften completed activities", "Reduce the emphasis on completed tasks. Unfinished tasks keep their color even after their time has passed.", (setting) => {
    setting.addToggle((toggle) => toggle.setValue(d.softenCompletedBlocks).onChange(async (value) => {
      d.softenCompletedBlocks = value;
      preview();
      await plugin.persist();
    }));
  });
  if (view !== "clock") row("Strike through completed titles", "Draw a line through completed task names.", (setting) => {
    setting.addToggle((toggle) => toggle.setValue(d.strikeCompletedTitles).onChange(async (value) => {
      d.strikeCompletedTitles = value;
      preview();
      await plugin.persist();
    }));
  });
}

// src/ui/repeat-settings.ts
var import_obsidian26 = require("obsidian");

// src/application/repeat-storage.ts
async function createRepeatNote(vault, input, confirm) {
  const path = repeatNotePath(input);
  if (!path) throw new Error("Choose a Markdown path inside this vault, such as Planning/TaskTime Repeats.md.");
  const check = () => {
    if (vault.getAbstractFileByPath(path)) throw new Error("That path already exists. Choose the existing note or use a different name.");
  };
  check();
  if (!await confirm(path)) return null;
  check();
  const parts = path.split("/");
  for (let i = 1; i < parts.length; i++) {
    const folder = parts.slice(0, i).join("/");
    if (!vault.getFolderByPath(folder)) await vault.createFolder(folder);
  }
  return vault.create(path, REPEAT_NOTE_TEMPLATE);
}
async function checkRepeatNote(vault, file) {
  const rules = parseRepeatRules(await vault.read(file));
  const issues = [];
  let generated = 0;
  for (const rule of rules) {
    generated += rule.generated.size;
    for (const date of [...rule.generated, ...rule.skipped]) {
      if (!validOccurrence(rule, date)) issues.push("Exception outside the schedule for " + rule.id + " on " + date);
    }
    if (rule.pending) issues.push("Interrupted save for " + rule.id + " on " + rule.pending.date + ". Review recovery.");
  }
  return { rules: rules.length, generated, issues };
}

// src/ui/repeat-settings.ts
function rows(items) {
  return (name, desc, render) => {
    items.push({ name, desc, render });
  };
}
function repeatSettings(plugin, update, mobile = false) {
  const data = plugin.data;
  const main = [];
  const options = [{ type: "group", heading: "Repeats", items: main }];
  const row = rows(main);
  row("Enable repeating tasks and events", "Use templates to create independent copies in Daily Notes.", (setting) => {
    setting.addToggle((toggle) => toggle.setValue(data.repeatsEnabled).onChange(async (enabled) => {
      data.repeatsEnabled = enabled;
      await plugin.persist();
      update();
    }));
  });
  if (!data.repeatsEnabled) return options;
  const { app } = plugin;
  const selected2 = data.repeatNotePath;
  const available = !!selected2 && !!app.vault.getFileByPath(selected2);
  if (available) row("Manage repeats", "Edit templates, skip dates and restore occurrences.", (setting) => {
    setting.addButton((button) => button.setButtonText("Manage").onClick(() => void plugin.manageRepeats()));
  });
  const section = (heading2) => {
    const items = [];
    options.push({ type: "group", heading: heading2, items });
    return rows(items);
  };
  const preference = section(mobile ? "Previews and automation" : "Calendar and Daily Notes");
  const toggleOption = (key3, name, desc) => {
    preference(name, desc, (setting) => {
      setting.addToggle((toggle) => toggle.setValue(data[key3]).onChange(async (value) => {
        data[key3] = value;
        await plugin.persist();
        update();
      }));
    });
  };
  toggleOption("showFutureRepeats", "Show future previews", "Show upcoming occurrences on the calendar. Hidden previews still reserve time.");
  toggleOption("autoGenerateRepeats", "Automatically generate today\u2019s copies", "Create independent entries at startup, when the day changes or when today\u2019s Daily Note appears. Conflicts stay in preview.");
  if (data.autoGenerateRepeats) {
    toggleOption("askForRepeatNote", "Ask to create missing Daily Notes", "When off, automatic copies wait for an existing Daily Note.");
    toggleOption("generateMissedRepeats", "Generate missed occurrences", "Also fill existing Daily Notes from the previous seven days at startup and on day changes.");
  }
  toggleOption(
    "generateFutureRepeats",
    "Generate repeats in new future Daily Notes",
    "Copy matching tasks and events when you create a future Daily Note. Works even with previews hidden. Existing notes stay unchanged."
  );
  const setup = available || mobile ? section("Rules note") : row;
  const current = () => data.repeatsEnabled && selected2 === data.repeatNotePath;
  const run = async (action) => {
    try {
      if (current()) await action();
    } catch (error) {
      new import_obsidian26.Notice("TaskTime: " + (error instanceof Error ? error.message : String(error)), 9e3);
    }
  };
  const select = async (file) => {
    if (!current()) return;
    if (repeatNotePath(file.path) !== file.path || !app.vault.getFileByPath(file.path)) throw new Error("Choose an available Markdown note.");
    data.repeatNotePath = file.path;
    await plugin.persist();
    update();
  };
  const resolve = () => {
    const file = app.vault.getFileByPath(selected2);
    if (!file) throw new Error("Rules note missing. Choose another note or create a new one.");
    return file;
  };
  const description = available ? selected2 : selected2 ? "Missing note \xB7 " + selected2 + ". Restore it from trash or a backup to recover previous rules." : "Choose an existing note or create one below.";
  setup("Repeat rules note", description, (setting) => {
    if (available) setting.addButton((button) => button.setButtonText("Open").onClick(() => run(async () => {
      await app.workspace.getLeaf(false).openFile(resolve());
    })));
    setting.addButton((button) => button.setButtonText(available ? "Change" : "Choose note").onClick(() => {
      class NotePicker extends import_obsidian26.FuzzySuggestModal {
        getItems() {
          return app.vault.getMarkdownFiles();
        }
        getItemText(file) {
          return file.path;
        }
        onChooseItem(file) {
          void run(() => select(file));
        }
      }
      const picker = new NotePicker(app);
      picker.setPlaceholder("Find a repeat rules note by name or folder");
      picker.open();
    }));
  });
  if (!available) {
    const initial = selected2 || DEFAULT_REPEAT_NOTE;
    const split = initial.lastIndexOf("/");
    let folder = split < 0 ? "" : initial.slice(0, split);
    let name = initial.slice(split + 1).replace(/\.md$/i, "");
    let preview;
    const destination2 = () => {
      const base = name.trim();
      if (!base || base.includes("/")) return "";
      const prefix = folder.trim().replace(/\/$/, "");
      const filename = /\.md$/i.test(base) ? base : base + ".md";
      return repeatNotePath(prefix ? prefix + "/" + filename : filename);
    };
    const describe2 = () => destination2() || "Enter a valid folder and note name.";
    const refreshPreview = () => preview == null ? void 0 : preview.setDesc(describe2());
    setup("Choose folder", "Search vault folders or type a new folder. Leave blank for the vault root.", (setting) => {
      setting.addText((text) => {
        const change = (value) => {
          folder = value;
          refreshPreview();
        };
        text.setPlaceholder("Vault root").setValue(folder).onChange(change);
        class FolderSuggest extends import_obsidian26.AbstractInputSuggest {
          getSuggestions(query) {
            const search = query.trim().toLowerCase();
            return app.vault.getAllFolders(false).map((item) => item.path).filter((path) => path.toLowerCase().includes(search)).sort((a, b) => a.localeCompare(b));
          }
          renderSuggestion(path, el) {
            el.setText(path);
          }
        }
        new FolderSuggest(app, text.inputEl).onSelect((path) => {
          text.setValue(path);
          change(path);
        });
      });
    });
    setup("Repeat note name", "The .md extension is optional.", (setting) => {
      setting.addText((text) => text.setPlaceholder("Note name").setValue(name).onChange((value) => {
        name = value;
        refreshPreview();
      }));
    });
    setup("Create repeat rules note", describe2(), (setting) => {
      preview = setting;
      setting.setDesc(describe2());
      setting.addButton((button) => button.setButtonText("Create").onClick(() => run(async () => {
        const path = destination2();
        if (!path) throw new Error(describe2());
        const file = await createRepeatNote(app.vault, path, async (target) => await confirmAction(app, "Create repeat rules note?", "Create \u201C" + target + "\u201D and any missing folders? This starts a fresh rules note.", "Create and select") && current());
        if (file) await select(file);
      })));
    });
  }
  if (available) {
    setup("Repeat heading", "Leave blank to append at the end. Use {title} for the task or event name.", (setting) => {
      setting.addText((text) => text.setPlaceholder("Repeating entries").setValue(data.repeatHeading).onChange(async (value) => {
        const hadHeading = Boolean(data.repeatHeading);
        data.repeatHeading = normalizeRepeatHeading(value);
        await plugin.persist();
        if (hadHeading !== Boolean(data.repeatHeading)) update();
      }));
    });
    if (data.repeatHeading) setup("Repeat heading level", "Only used when creating a heading.", (setting) => {
      setting.addDropdown((dd) => {
        for (const n of HEADING_LEVELS) dd.addOption(String(n), "H" + n + " (" + "#".repeat(n) + ")");
        dd.setValue(String(data.repeatHeadingLevel)).onChange(async (value) => {
          data.repeatHeadingLevel = normalizeHeadingLevel(Number(value));
          await plugin.persist();
        });
      });
    });
    setup("Add divider before repeat rules", "Separate new templates with --- even without a heading.", (setting) => {
      setting.addToggle((toggle) => toggle.setValue(data.repeatHeadingSeparator).onChange(async (value) => {
        data.repeatHeadingSeparator = value;
        await plugin.persist();
      }));
    });
    const tool = section(mobile ? "Checks and recovery" : "Maintenance");
    tool("Check repeat rules", "Check templates, generated dates and skips without changing notes.", (setting) => {
      setting.addButton((button) => button.setButtonText("Check").onClick(() => run(async () => {
        const result = await checkRepeatNote(app.vault, resolve());
        if (!current()) return;
        const message = result.issues.length ? result.issues.length + (result.issues.length === 1 ? " issue. " : " issues. ") + result.issues.slice(0, 3).join(" \xB7 ") : result.rules ? "Valid rules: " + result.rules + ". Generated dates: " + result.generated + "." : "No rules found. Add a tasktime-repeat block to this note.";
        setting.setDesc(message);
        new import_obsidian26.Notice(message, 9e3);
      })));
    });
    tool("Review recovery", "Review an interrupted copy before repairing the rules note.", (setting) => {
      setting.addButton((button) => button.setButtonText("Review").onClick(() => run(async () => {
        const message = await plugin.recoverRepeat();
        setting.setDesc(message);
        new import_obsidian26.Notice(message);
      })));
    });
  }
  return options;
}

// src/ui/settings.ts
var import_obsidian27 = require("obsidian");
var TaskTimeSettingTab = class extends import_obsidian27.PluginSettingTab {
  constructor(app, plugin) {
    super(app, plugin);
    this.plugin = plugin;
    // Obsidian may reuse preview rows when it rebuilds conditional settings.
    this.previews = new AppearancePreviews(() => this.plugin.data);
  }
  hide() {
    this.previews.clear();
    super.hide();
  }
  getSettingDefinitions() {
    var _a;
    const d = this.plugin.data;
    const mobile = import_obsidian27.Platform.isMobile || mobileUI((_a = this.containerEl) == null ? void 0 : _a.ownerDocument);
    const previews = this.previews;
    const general = [];
    const views = [];
    const planning = [];
    const advanced = [];
    const editable = /* @__PURE__ */ new Map();
    let sections;
    let current;
    const page = (category, name, displayValue, desc) => {
      sections = [];
      category.push({ type: "page", name, desc, displayValue, items: sections });
      if (name !== "Troubleshooting") editable.set(name, sections);
      return sections;
    };
    const group = (heading2) => {
      current = { type: "group", heading: heading2, items: [] };
      sections.push(current);
    };
    const row = (name, desc, render) => {
      current.items.push({ name, desc, render: (setting) => {
        setting.settingEl.addClass("tasktime-setting");
        render(setting);
      } });
    };
    const rangeRow = (mode, name) => {
      row(name, "When day hours are disabled, all 24 hours count.", (setting) => {
        setting.addDropdown((dd) => dd.addOption("calendar", "Follow calendar visibility").addOption("day-hours", "Always use day hours").addOption("full-day", "Always use 24 hours").setValue(mode === "cycle" ? d.cycleRange : d.timeBlockCalculationRanges[mode]).onChange(async (value) => {
          const range3 = normalizeBlockRange(value);
          if (mode === "cycle") d.cycleRange = range3;
          else d.timeBlockCalculationRanges[mode] = range3;
          await this.plugin.persist();
        }));
      });
    };
    const weekdays = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
    const bounds = configuredHours(d);
    const enabled = (on) => on ? "On" : "Off";
    const reload = async () => {
      this.plugin.resetNoteCache();
      await this.plugin.persist();
    };
    const rebuild = async () => {
      await reload();
      this.update();
    };
    const journal = (weekly) => row(weekly ? "Weekly journal" : "Daily journal", "Choose the journal that supplies tasks.", (setting) => {
      setting.setDesc("Loading journals\u2026");
      void (weekly ? weeklyJournals(this.app) : dailyJournals(this.app)).then((names) => {
        if (!setting.settingEl.isConnected) return;
        setting.setDesc(names.length ? weekly ? "Its week start must match TaskTime." : "Only this daily journal supplies daily tasks." : "Create a journal in Journals, then reopen these settings.");
        setting.addDropdown((dd) => {
          const selected2 = weekly ? d.weeklyJournalName : d.journalName;
          dd.addOption("", weekly ? "Choose a weekly journal" : "Choose a daily journal");
          if (selected2 && !names.includes(selected2)) dd.addOption(selected2, `${selected2} (unavailable)`);
          for (const name of names) dd.addOption(name, name);
          dd.setValue(selected2).onChange(async (value) => {
            if (weekly) d.weeklyJournalName = value;
            else d.journalName = value;
            await reload();
          });
        });
      }).catch((error) => {
        if (setting.settingEl.isConnected) setting.setDesc(error instanceof Error ? error.message : String(error));
      });
    });
    const headingOptions = (kind) => {
      const label = kind === "daily" ? "Daily" : "Weekly";
      const level2 = `${kind}HeadingLevel`;
      const separator = `${kind}HeadingSeparator`;
      row(`${label} heading level`, "Used when creating a section. Existing headings keep their level.", (setting) => {
        setting.addDropdown((dd) => {
          for (const n of HEADING_LEVELS) dd.addOption(String(n), `H${n} (${"#".repeat(n)})`);
          dd.setValue(String(d[level2])).onChange(async (value) => {
            d[level2] = normalizeHeadingLevel(Number(value));
            previews.paint(kind);
            await this.plugin.persist();
          });
        });
      });
      row(`Add separator before ${kind} heading`, "Insert --- between existing note content and a new task section.", (setting) => {
        setting.addToggle((toggle) => toggle.setValue(d[separator]).onChange(async (value) => {
          d[separator] = value;
          previews.paint(kind);
          await this.plugin.persist();
        }));
      });
    };
    page(general, "Notes and storage", () => d.timedTaskFormat, "Daily and weekly Markdown sections and entry format. Choose note providers in Integrations.");
    group("Getting started");
    row("Plan your first day", "See an example using your heading, time format and task type. Opening the guide leaves your notes unchanged.", (setting) => {
      setting.addButton((button) => button.setButtonText("Open guide").onClick(() => this.plugin.openGuide()));
    });
    group("Schedule section");
    row("Daily schedule heading", "New timed entries are written here. Renaming this setting leaves existing headings unchanged. All-day checkboxes can appear anywhere in the note.", (setting) => {
      setting.addText((text) => text.setPlaceholder(DEFAULT_NOTE_HEADING).setValue(d.noteHeading).onChange(async (value) => {
        d.noteHeading = value.replace(/^#+\s*/, "").trim() || DEFAULT_NOTE_HEADING;
        previews.paint("daily");
        await reload();
      }));
    });
    headingOptions("daily");
    row("Daily Markdown preview", "Example of a new section below existing text.", (setting) => previews.mount("daily", setting));
    group("Tasks and events");
    row("Timed task format", "Mixed shows checkbox tasks and events together. A diamond marks each event. Events have no completion status. Switching leaves notes unchanged.", (setting) => {
      setting.addDropdown((dd) => dd.addOption("mixed", "Mixed (tasks and events)").addOption("checkbox", "Checkbox (- [ ])").addOption("bullet", "Plain bullet (-)").setValue(d.timedTaskFormat).onChange(async (value) => {
        d.timedTaskFormat = value === "checkbox" || value === "bullet" ? value : "mixed";
        previews.paint("daily");
        await rebuild();
      }));
    });
    if (d.timedTaskFormat === "mixed") {
      row("Default entry type", "Choose how new entries start. You can change the type in the dialog. Events always have a time.", (setting) => {
        setting.addDropdown((dd) => dd.addOption("task", "Task").addOption("event", "Event").setValue(d.defaultEntryType).onChange(async (value) => {
          d.defaultEntryType = value === "event" ? "event" : "task";
          previews.paint("daily");
          await this.plugin.persist();
        }));
      });
    }
    group("Weekly Tasks");
    row("Enable Weekly Tasks", "Read a weekly note's task list in Week view and move tasks between weekly and daily notes.", (setting) => {
      setting.addToggle((toggle) => toggle.setValue(d.weeklyTasksEnabled).onChange(async (value) => {
        d.weeklyTasksEnabled = value;
        await rebuild();
      }));
    });
    if (d.weeklyTasksEnabled) {
      row("Weekly tasks heading", "Read tasks and nested details under this heading. Date metadata stays unchanged.", (setting) => {
        setting.addText((text) => text.setValue(d.weeklyTaskHeading).onChange(async (value) => {
          d.weeklyTaskHeading = value.replace(/^#+\s*/, "").trim() || "Tasks";
          previews.paint("weekly");
          await reload();
        }));
      });
      headingOptions("weekly");
      row("Weekly Markdown preview", "Example of a new weekly section.", (setting) => previews.mount("weekly", setting));
    }
    page(general, "Calendar preferences", () => weekdays[d.weekStartsOn] + (mobile ? "" : " start"), "Week start, weekends and time format");
    group("Dates and times");
    row("Calendar preview", "Week order and weekend shading.", (setting) => previews.mount("calendar", setting));
    row("Week starts on", "First day of the planning week.", (setting) => {
      setting.addDropdown((dd) => {
        for (const [index, name] of weekdays.entries()) {
          dd.addOption(String(index), name);
        }
        dd.setValue(String(d.weekStartsOn)).onChange((value) => {
          d.weekStartsOn = Number(value);
          if (mobile) this.update();
          previews.paint("calendar");
          void this.plugin.persist().catch((error) => new import_obsidian27.Notice(error instanceof Error ? error.message : String(error)));
        });
      });
    });
    row("Weekend days", "Select days to shade or exclude in Week and Cycle. Workweek hides these days. Leave at least one working day.", (setting) => {
      setting.controlEl.addClass("tasktime-weekend-picker");
      for (let offset = 0; offset < 7; offset++) {
        const day = (d.weekStartsOn + offset) % 7;
        const name = weekdays[day];
        setting.addButton((button) => {
          button.setButtonText(name.slice(0, 3));
          button.buttonEl.setAttribute("aria-label", name);
          button.buttonEl.setAttribute("aria-pressed", String(d.weekendDays.includes(day)));
          button.onClick(() => {
            const selected2 = d.weekendDays.includes(day);
            if (!selected2 && d.weekendDays.length === 6) {
              new import_obsidian27.Notice("Leave at least one working day.");
              return;
            }
            d.weekendDays = selected2 ? d.weekendDays.filter((value) => value !== day) : [...d.weekendDays, day];
            previews.paint("calendar");
            button.buttonEl.setAttribute("aria-pressed", String(!selected2));
            void this.plugin.persist().catch((error) => new import_obsidian27.Notice(error instanceof Error ? error.message : String(error)));
          });
        });
      }
    });
    row("Shade weekends", "Shade selected weekend days in Week calendars, Week task lists and Cycle calendars. Block counts follow their own settings.", (setting) => {
      setting.addToggle((toggle) => toggle.setValue(d.shadeWeekends).onChange(async (value) => {
        d.shadeWeekends = value;
        previews.paint("calendar");
        await this.plugin.persist();
      }));
    });
    row("Clock format", "Changes calendar labels and the time format written when saving entries. Existing lines are unchanged until edited.", (setting) => {
      setting.addDropdown((dd) => dd.addOption("24h", "24-hour").addOption("12h", "12-hour").setValue(d.clockFormat).onChange(async (value) => {
        d.clockFormat = value === "12h" ? "12h" : "24h";
        previews.paint("calendar");
        await this.plugin.persist();
      }));
    });
    page(general, "Appearance", () => d.gridInterval + " min", "Tooltips, notifications, view controls and grid");
    group("Activity display");
    const scope = previews.view;
    row("Configure appearance", scope === "all" ? "Shared defaults for all layouts. Custom layouts keep their own settings." : "Preview and configure " + displayViews[scope] + ".", (setting) => {
      setting.settingEl.addClass("tasktime-block-preview-row");
      const label = (key3) => key3 === "all" ? "All views" : displayViews[key3] + (d.activityDisplayOverrides[key3] ? " \xB7 Custom" : "");
      const button = setting.controlEl.createEl("button", {
        cls: "tasktime-appearance-picker",
        text: label(scope),
        attr: {
          type: "button",
          "aria-label": "Configure appearance \xB7 " + label(scope),
          "aria-haspopup": "menu",
          "aria-expanded": "false",
          "data-scope": scope
        }
      });
      const populate = (menu) => {
        const keys = ["all", ...Object.keys(displayViews)];
        for (const key3 of keys) menu.addItem((item) => item.setTitle(label(key3)).setChecked(key3 === scope).onClick(oncePerOpening(() => {
          if (key3 === previews.view) return;
          previews.view = key3;
          this.update();
        })));
      };
      button.onclick = mobile ? mobileMenuTrigger(button, this.containerEl, populate) : () => showPlannerMenu(button, populate);
      previews.mount("activity", setting);
    });
    activityDisplaySettings(this.plugin, row, scope, () => this.update(), () => {
      previews.paint("activity");
      previews.paint("blocks");
      previews.paint("clock");
    });
    group("Feedback");
    row("Show planner tooltips", "Show task and event details on hover or keyboard focus, plus hints on planner controls. Drag previews stay visible.", (setting) => {
      setting.addToggle((toggle) => toggle.setValue(d.showPlannerTooltips).onChange(async (value) => {
        d.showPlannerTooltips = value;
        await this.plugin.persist();
      }));
    });
    row("Show notifications", "Show confirmations for schedule changes, completion and settings saves. Turning this off also hides Undo popups. Toolbar Undo, errors and confirmation dialogs remain available.", (setting) => {
      setting.addToggle((toggle) => toggle.setValue(d.showNotifications).onChange(async (value) => {
        d.showNotifications = value;
        await this.plugin.persist();
      }));
    });
    group("Activity notifications");
    for (const [key3, label] of [["notifyAtStart", "Notify at start"], ["notifyAtEnd", "Notify at end"]]) {
      row(label, "Only while Obsidian is running. Excludes completed and all-day tasks.", (setting) => {
        setting.addToggle((toggle) => toggle.setValue(d[key3]).onChange(async (value) => {
          d[key3] = value;
          await this.plugin.persist();
        }));
      });
    }
    row("Notify for", "Choose which timed entries trigger start or end notices.", (setting) => {
      setting.addDropdown((dd) => dd.addOption("both", "Tasks and events").addOption("tasks", "Tasks").addOption("events", "Events").setValue(d.notificationType).onChange(async (value) => {
        d.notificationType = value === "tasks" || value === "events" ? value : "both";
        await this.plugin.persist();
      }));
    });
    group("Focus mode");
    row("Open Focus mode in full screen", "Fill the Obsidian window when you open Focus mode. Turn off to use the compact dialog.", (setting) => {
      setting.addToggle((toggle) => toggle.setValue(d.focusFullScreen).onChange(async (value) => {
        d.focusFullScreen = value;
        await this.plugin.persist();
      }));
    });
    if (!mobile) group("Desktop workspace");
    if (!mobile) row("Task panel position", "Automatic places tasks on the right at 900 px or wider. Left and Right move below the calendar under 700 px. Mobile always uses the bottom.", (setting) => {
      setting.addDropdown((dd) => dd.addOption("auto", "Automatic").addOption("right", "Right").addOption("left", "Left").addOption("bottom", "Bottom").setValue(d.desktopTaskPanel).onChange(async (value) => {
        d.desktopTaskPanel = value === "left" || value === "right" || value === "bottom" ? value : "auto";
        await this.plugin.persist();
      }));
    });
    if (!mobile) row("Desktop view options", "Automatic groups view controls in the eye menu below 960 px and shows individual buttons in wider panes. Mobile always uses the dropdown.", (setting) => {
      setting.addDropdown((dd) => dd.addOption("auto", "Automatic").addOption("buttons", "Individual buttons").addOption("menu", "Dropdown menu").setValue(d.desktopViewOptions).onChange(async (value) => {
        d.desktopViewOptions = value === "buttons" || value === "menu" ? value : "auto";
        await this.plugin.persist();
      }));
    });
    group("Calendar grid");
    row("Grid preview", "Three hours in light and dark themes.", (setting) => previews.mount("grid", setting));
    row("Grid line interval", "Time divisions in Day and Week calendars. Does not change task times or drag snapping.", (setting) => {
      setting.addDropdown((dd) => {
        for (const value of [10, 15, 30, 60]) dd.addOption(String(value), `${value} minutes`);
        dd.setValue(String(d.gridInterval)).onChange(async (value) => {
          d.gridInterval = Number(value);
          previews.paint("grid");
          await this.plugin.persist();
        });
      });
    });
    for (const [name, key3] of [["Light mode line visibility", "gridLightVisibility"], ["Dark mode line visibility", "gridDarkVisibility"]]) {
      row(name, "Set to 0 to hide lines or 100 for maximum contrast. Hour lines remain stronger than minor divisions.", (setting) => {
        setting.addSlider((slider) => {
          const output = mobile ? setting.controlEl.createEl("output", { text: d[key3] + "%" }) : void 0;
          slider.setLimits(0, 100, 1).setValue(d[key3]).onChange(async (value) => {
            d[key3] = value;
            output == null ? void 0 : output.setText(value + "%");
            previews.paint("grid");
            await this.plugin.persist();
          });
        });
      });
    }
    page(views, "Day", () => d.ringHours + (mobile ? " hr" : "-hour ring"), "Clock and timeline");
    group("Now and Next");
    for (const layout of ["circle", "vertical", "blocks"]) {
      const name = layout === "circle" ? "Clock" : layout === "vertical" ? "Vertical" : "Blocks";
      row("Now and Next in " + name, layout === "blocks" ? "Show today\u2019s activities outside Minimal Blocks." : "Show the current and next activities today.", (setting) => {
        setting.addToggle((toggle) => toggle.setValue(d.nowNext[layout]).onChange(async (value) => {
          d.nowNext[layout] = value;
          await this.plugin.persist();
        }));
      });
    }
    row("Now and Next position", "Applies to all Day layouts.", (setting) => {
      setting.addDropdown((dd) => dd.addOption("above", "Above calendar").addOption("below", "Below calendar").setValue(d.nowNextPosition).onChange(async (value) => {
        d.nowNextPosition = value === "below" ? "below" : "above";
        await this.plugin.persist();
      }));
    });
    row("Show Activity Timer button in Now", "Show the timer shortcut for eligible activities and free time when Activity timer is enabled.", (setting) => {
      setting.addToggle((toggle) => toggle.setValue(d.showNowActivityTimer).onChange(async (value) => {
        d.showNowActivityTimer = value;
        await this.plugin.persist();
      }));
    });
    row("Enable Focus Timer button on Now", "Select the Now label to open Focus. Turn this off to make Now plain text.", (setting) => {
      setting.addToggle((toggle) => toggle.setValue(d.showNowFocusButton).onChange(async (value) => {
        d.showNowFocusButton = value;
        await this.plugin.persist();
      }));
    });
    group("Clock and timeline");
    row("Clock preview", "Sample morning schedule at 09:25.", (setting) => previews.mount("clock", setting));
    row("Show horizontal timeline in Day", "Show the collapsible timeline beneath the Clock view.", (setting) => {
      setting.addToggle((toggle) => toggle.setValue(d.showDayTimeline).onChange(async (value) => {
        d.showDayTimeline = value;
        await this.plugin.persist();
      }));
    });
    row("Clock ring", "Show separate AM/PM halves or the entire day on one ring.", (setting) => {
      setting.addDropdown((dd) => dd.addOption("12", mobile ? "12 hours" : "12 hours (AM/PM)").addOption("24", mobile ? "24 hours" : "24 hours (full day)").setValue(String(d.ringHours)).onChange(async (value) => {
        d.ringHours = value === "24" ? 24 : 12;
        previews.paint("clock");
        await this.plugin.persist();
      }));
    });
    row("Clock ticks", "Set the interval between tick marks independently of the timeline grid.", (setting) => {
      setting.addDropdown((dd) => {
        for (const minutes of BLOCK_DURATIONS) dd.addOption(String(minutes), minutes === 60 ? "Hours only" : minutes + " minutes");
        dd.setValue(String(d.clockTickInterval)).onChange(async (value) => {
          d.clockTickInterval = normalizeBlockDuration(Number(value));
          previews.paint("clock");
          await this.plugin.persist();
        });
      });
    });
    row("Clock numbers", "Choose how many hour labels to show on the ring.", (setting) => {
      setting.addDropdown((dd) => dd.addOption("1", "Every hour").addOption("3", "Every 3 hours").addOption("0", "None").setValue(String(d.clockLabelInterval)).onChange(async (value) => {
        d.clockLabelInterval = value === "0" ? 0 : value === "3" ? 3 : 1;
        previews.paint("clock");
        await this.plugin.persist();
      }));
    });
    page(views, "Week", () => mobile ? d.mobileWeekDaysShown === "workweek" ? "Workweek" : d.mobileWeekDaysShown + (d.mobileWeekDaysShown === 1 ? " day" : " days") : "Desktop " + d.weekDaysShown + " \xB7 Mobile " + d.mobileWeekDaysShown, "Days shown on desktop and mobile, horizontal layout");
    group("Week layout");
    row("Week preview", "Visible days on desktop and mobile.", (setting) => previews.mount("week", setting));
    const weekDays2 = (key3, label) => {
      row(label, "Show consecutive days from your week start, or choose Workweek to hide your selected weekend days.", (setting) => {
        setting.addDropdown((dd) => {
          for (const count of WEEK_DAY_COUNTS) {
            dd.addOption(String(count), count === 1 ? "1 day" : `${count} days`);
            if (count === 7) dd.addOption("workweek", "Workweek");
          }
          dd.setValue(String(d[key3])).onChange(async (value) => {
            d[key3] = normalizeWeekDaysShown(value === "workweek" ? value : Number(value), key3 === "mobileWeekDaysShown" ? 3 : 7);
            previews.paint("week");
            await this.plugin.persist();
          });
        });
      });
    };
    if (!mobile) weekDays2("weekDaysShown", "Days shown on desktop");
    weekDays2("mobileWeekDaysShown", "Days shown on mobile");
    row("Enable horizontal Week view", "Turning it off switches an active horizontal layout to Vertical.", (setting) => {
      setting.addToggle((toggle) => toggle.setValue(d.enableWeekHorizontal).onChange(async (value) => {
        d.enableWeekHorizontal = value;
        if (!value && d.weekLayout === "horizontal") d.weekLayout = "vertical";
        await this.plugin.persist();
      }));
    });
    if (mobile) {
      group("Desktop");
      weekDays2("weekDaysShown", "Days shown on desktop");
    }
    const weekLabel2 = (weeks) => weeks === 1 ? "1 week" : weeks + " weeks";
    page(
      views,
      "Cycle",
      () => d.cycleEnabled ? d.cyclePeriod === "weeks" ? weekLabel2(d.cycleWeeks) : calendarPeriodLabels[d.cyclePeriod] : "Off",
      "Long-term planning, available time and time insights"
    );
    group("Planning period");
    row("Enable Cycle view", "Add Cycle beside Week for calendar months and longer periods. Browsing a cycle reads existing notes without creating new ones.", (setting) => {
      setting.addToggle((toggle) => toggle.setValue(d.cycleEnabled).onChange(async (value) => {
        d.cycleEnabled = value;
        if (value && !d.cycleAnchor) d.cycleAnchor = weekStart(dateKey(/* @__PURE__ */ new Date()), d.weekStartsOn);
        await this.plugin.persist();
        this.update();
      }));
    });
    if (d.cycleEnabled) {
      const agenda = () => row("Continuous cycle agenda", "In Tasks, scroll beyond the selected day or week through the end of the cycle.", (setting) => {
        setting.addToggle((toggle) => toggle.setValue(d.continuousCycleAgenda).onChange(async (value) => {
          d.continuousCycleAgenda = value;
          await this.plugin.persist();
        }));
      });
      if (!mobile) agenda();
      row("Planning period", "Choose a number of weeks or a calendar month, quarter or year.", (setting) => {
        setting.addDropdown((dd) => {
          dd.addOption("weeks", "Custom weeks");
          for (const period of CALENDAR_PERIODS) dd.addOption(period, calendarPeriodLabels[period]);
          dd.setValue(d.cyclePeriod).onChange(async (value) => {
            d.cyclePeriod = normalizeCyclePeriod(value);
            await this.plugin.persist();
            this.update();
          });
        });
      });
      if (d.cyclePeriod === "weeks") {
        row("Cycle length", "Choose how many full weeks each cycle spans. Changing the length keeps your start date and notes intact.", (setting) => {
          setting.addDropdown((dd) => {
            for (let weeks = 1; weeks <= MAX_CYCLE_WEEKS; weeks++) dd.addOption(String(weeks), weekLabel2(weeks));
            dd.setValue(String(d.cycleWeeks)).onChange(async (value) => {
              d.cycleWeeks = normalizeCycleWeeks(Number(value));
              await this.plugin.persist();
            });
          });
        });
        row("Cycle start date", "Choose a date in the first week. The cycle begins on your configured week start.", (setting) => {
          setting.addText((input) => {
            input.inputEl.type = "date";
            input.setValue(d.cycleAnchor).onChange(async (value) => {
              if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || dateKey(parseKey(value)) !== value) return;
              d.cycleAnchor = value;
              await this.plugin.persist();
            });
          });
        });
      }
      if (mobile) {
        group("Display");
        agenda();
      }
      row("Show activity dots", "Show dots below dates in Calendar and Grid. Task status markers stay visible either way.", (setting) => {
        setting.addToggle((toggle) => toggle.setValue(d.showCycleActivityDots).onChange(async (value) => {
          d.showCycleActivityDots = value;
          await this.plugin.persist();
        }));
      });
      row("Hide week numbers in Cycle", "Remove the week column from Calendar and Grid. You can still choose a week in Tasks.", (setting) => {
        setting.addToggle((toggle) => toggle.setValue(d.hideCycleWeekNumbers).onChange(async (value) => {
          d.hideCycleWeekNumbers = value;
          await this.plugin.persist();
          this.update();
        }));
      });
      if (!d.hideCycleWeekNumbers) row("Calendar week numbers", "Replace week positions in the cycle with calendar week numbers.", (setting) => {
        setting.addToggle((toggle) => toggle.setValue(d.showCycleWeekNumbers).onChange(async (value) => {
          d.showCycleWeekNumbers = value;
          await this.plugin.persist();
        }));
      });
      group("Capacity");
      row("Exclude weekends from Cycle totals", "Weekend dates remain visible. Uses the weekend days in Calendar preferences.", (setting) => {
        setting.addToggle((toggle) => toggle.setValue(d.excludeCycleWeekends).onChange(async (value) => {
          d.excludeCycleWeekends = value;
          await this.plugin.persist();
        }));
      });
      if (mobile && (!d.timeBlocksEnabled || !d.showCycleBlocks)) rangeRow("cycle", "Cycle calculation range");
      if (mobile) group("Insights");
      row("Enable time insights", "Compare matching days or full cycles with an earlier period. Enable activity colors for category breakdowns.", (setting) => {
        setting.addToggle((toggle) => toggle.setValue(d.timeInsightsEnabled).onChange(async (value) => {
          d.timeInsightsEnabled = value;
          await this.plugin.persist();
        }));
      });
      if (!mobile && (!d.timeBlocksEnabled || !d.showCycleBlocks)) rangeRow("cycle", "Cycle calculation range");
    }
    page(views, "Blocks", () => d.blockShape, "Tile shape, spacing, density, labels and progress");
    group("Tile appearance");
    row("Block preview", "Try Narrow week to see all-day counts and compact labels. Small blocks show a category icon or title initials.", (setting) => {
      setting.settingEl.addClass("tasktime-block-preview-row");
      setting.addDropdown((dd) => dd.addOption("day", "Day").addOption("week", "Week").addOption("narrow", "Narrow week").setValue(previews.blockPeriod).onChange((value) => {
        previews.blockPeriod = value === "week" || value === "narrow" ? value : "day";
        previews.paint("blocks");
      }));
      previews.mount("blocks", setting);
    });
    row("Block shape", "Choose the shape of tiles in the Day and Week Blocks layouts.", (setting) => {
      setting.addDropdown((dd) => dd.addOption("rectangle", "Rectangle").addOption("square", "Square").addOption("circle", "Circle").setValue(d.blockShape).onChange(async (value) => {
        d.blockShape = value === "circle" || value === "square" ? value : "rectangle";
        previews.paint("blocks");
        await this.plugin.persist();
      }));
    });
    blockSettings(this.plugin, row, () => previews.paint("blocks"));
    page(
      planning,
      "Day hours",
      () => d.dayHoursEnabled ? toTime(configuredHours(d).from) + "\u2013" + toTime(configuredHours(d).to) : "All hours",
      "Visible hours and shading"
    );
    group("Time range");
    row("Enable day hours", "Use a custom time range in Day and Week. Turn off to show all hours without shading and hide the timer.", (setting) => {
      setting.addToggle((toggle) => toggle.setValue(d.dayHoursEnabled).onChange(async (value) => {
        d.dayHoursEnabled = value;
        await this.plugin.persist();
        this.update();
      }));
    });
    if (d.dayHoursEnabled) {
      row("Hide hours outside day hours", "Show only the configured hours. Otherwise hours outside the range are shaded grey. Hidden tasks remain in notes and task lists.", (setting) => {
        setting.addToggle((toggle) => toggle.setValue(d.hideOutsideHours).onChange(async (value) => {
          d.hideOutsideHours = value;
          await this.plugin.persist();
        }));
      });
      const draft = { start: toTime(bounds.from), end: toTime(bounds.to % 1440) };
      row("Day hours preview", "Selected range across a 24-hour day. Save to apply both times.", (setting) => previews.mount("hours", setting));
      for (const key3 of ["start", "end"]) {
        const label = key3 === "start" ? "Start time" : "End time";
        row(label, key3 === "start" ? "Pick a time or type the exact minute." : "Midnight (00:00) ends the day at 24:00.", (setting) => {
          setting.addText((field2) => {
            field2.inputEl.type = "time";
            field2.inputEl.setAttribute("aria-label", label);
            const syncStep = (value) => {
              field2.inputEl.step = toMinutes(value) % 5 ? "60" : "300";
            };
            syncStep(draft[key3]);
            field2.setValue(draft[key3]).onChange((value) => {
              draft[key3] = value;
              syncStep(value);
              previews.paintHours(draft);
            });
          });
        });
      }
      row("Save day hours", "Apply the start and end times together.", (setting) => {
        setting.addButton((button) => button.setButtonText("Save day hours").onClick(async () => {
          if (![draft.start, draft.end].every((value) => /^([01]\d|2[0-3]):[0-5]\d$/.test(value))) {
            new import_obsidian27.Notice("Enter a valid start and end time.");
            return;
          }
          const from = toMinutes(draft.start);
          const to = draft.end === "00:00" ? 1440 : toMinutes(draft.end);
          const times = { startHour: Math.floor(from / 60), startMinute: from % 60, endHour: Math.floor(to / 60), endMinute: to % 60 };
          if (!validHours(times)) {
            new import_obsidian27.Notice("End time must be later than start time.");
            return;
          }
          Object.assign(d, times);
          await this.plugin.persist();
          if (d.showNotifications) new import_obsidian27.Notice("Day hours saved.");
        }));
      });
    }
    page(planning, "Time blocks", () => enabled(d.timeBlocksEnabled), "Durations, progress, counting rules and day slices");
    group("Progress summary");
    row("Enable time blocks", "Show progress and availability in Day, Week and enabled Cycle views.", (setting) => {
      setting.addToggle((toggle) => toggle.setValue(d.timeBlocksEnabled).onChange(async (value) => {
        d.timeBlocksEnabled = value;
        await this.plugin.persist();
        this.update();
      }));
    });
    if (d.timeBlocksEnabled) {
      if (!mobile) group("Block duration and calculation range");
      for (const [mode, label, desc] of [
        ["day", "Day", "Sets the Day strip, day slices and Blocks layout. With Off, the layout uses 10 minutes."],
        ["week", "Week", "Sets the Week strip and Blocks layout. With Off, the layout uses 60 minutes."]
      ]) {
        if (mobile) group(label);
        row(`${label} blocks`, desc, (setting) => {
          setting.addDropdown((dd) => {
            dd.addOption("0", "Off");
            for (const duration2 of BLOCK_DURATIONS) dd.addOption(String(duration2), `${duration2} minutes`);
            dd.setValue(String(d.blockDurations[mode])).onChange(async (value) => {
              const previous = d.blockDurations[mode];
              d.blockDurations[mode] = value === "0" ? 0 : normalizeBlockDuration(Number(value));
              await this.plugin.persist();
              if (Boolean(previous) !== Boolean(d.blockDurations[mode])) this.update();
            });
          });
        });
        if (d.dayHoursEnabled && d.blockDurations[mode]) rangeRow(mode, label + " block calculation range");
      }
      const cycleBlocks = () => {
        if (!d.cycleEnabled) return;
        if (mobile) group("Cycle");
        row("Cycle blocks", "Choose the duration of each Cycle block. Off shows calendar progress instead.", (setting) => {
          setting.addDropdown((dd) => {
            dd.addOption("0", "Off");
            for (const size of BLOCK_DURATIONS) dd.addOption(String(size), size + " minutes");
            dd.setValue(d.showCycleBlocks ? String(d.cycleBlockDuration) : "0").onChange(async (value) => {
              const previous = d.showCycleBlocks;
              d.showCycleBlocks = value !== "0";
              if (d.showCycleBlocks) d.cycleBlockDuration = normalizeBlockDuration(Number(value));
              await this.plugin.persist();
              if (previous !== d.showCycleBlocks) this.update();
            });
          });
        });
        if (d.dayHoursEnabled && d.showCycleBlocks) rangeRow("cycle", "Cycle block calculation range");
      };
      if (!mobile) cycleBlocks();
      if (!mobile && d.blockDurations.week) group("Counting rules");
      if (d.blockDurations.week) row("Week block calculation scope", "Count displayed dates, all seven days or only working days in the week containing the first displayed date.", (setting) => {
        setting.addDropdown((dd) => dd.addOption("displayed", "Displayed days").addOption("full-week", "Full calendar week").addOption("workweek", "Exclude weekends").setValue(d.weekBlockScope).onChange(async (value) => {
          d.weekBlockScope = value === "full-week" || value === "workweek" ? value : "displayed";
          await this.plugin.persist();
        }));
      });
      if (mobile) cycleBlocks();
      if (d.blockDurations.day) group("Day slices");
      if (d.blockDurations.day) row("Enable day slices", "Group blocks into named parts of the day in all Day layouts.", (setting) => {
        setting.addToggle((toggle) => toggle.setValue(d.daySlicesEnabled).onChange(async (value) => {
          d.daySlicesEnabled = value;
          await this.plugin.persist();
          this.update();
        }));
      });
      if (d.blockDurations.day && d.daySlicesEnabled) {
        row("Day slices", "Enter one start time and name per line, starting at 00:00. Each block belongs to the slice where it starts.", (setting) => {
          let draft = d.daySliceSchedule;
          setting.addTextArea((field2) => {
            field2.inputEl.rows = 7;
            field2.inputEl.setAttribute("aria-label", "Day slices");
            field2.setValue(draft).onChange((value) => {
              draft = value;
            });
          });
          setting.addButton((button) => button.setButtonText("Save slices").onClick(async () => {
            if (!parseSlices(draft)) {
              new import_obsidian27.Notice("Start at 00:00 and use increasing times with names, one per line, such as 07:00 Morning.");
              return;
            }
            d.daySliceSchedule = draft.trim();
            await this.plugin.persist();
            if (d.showNotifications) new import_obsidian27.Notice("Day slices saved.");
          }));
        });
      }
    }
    page(planning, timerLabels.feature, () => enabled(d.activityTimerEnabled), "Recording, timer limits and cross-device sync");
    group("Recording");
    row("Enable activity timer", "Record time for a new or scheduled activity and save it to the Daily Note. Turning this off leaves an existing timer available until saved or discarded.", (setting) => {
      setting.addToggle((toggle) => toggle.setValue(d.activityTimerEnabled).onChange(async (value) => {
        d.activityTimerEnabled = value;
        await this.plugin.persist();
      }));
    });
    if (mobile) group("Synchronization");
    row("Sync activity timer across devices", "Enable on each device and include ActivityTimer.json in the TaskTime plugin folder in your vault sync. Tap Done on any synced device to stop and save there.", (setting) => {
      setting.addToggle((toggle) => toggle.setValue(d.activityTimerSync).onChange(async (value) => {
        d.activityTimerSync = value;
        await this.plugin.persist();
      }));
    });
    if (mobile) group("Display");
    row("Open activity timer in full screen", "Show the running timer across the Obsidian window. Turn off for a compact dialog.", (setting) => {
      setting.addToggle((toggle) => toggle.setValue(d.activityTimerFullScreen).onChange(async (value) => {
        d.activityTimerFullScreen = value;
        await this.plugin.persist();
      }));
    });
    row("Keep screen on while timing", "Request an awake screen while a timer runs and Obsidian is visible. May increase battery use.", (setting) => {
      setting.addToggle((toggle) => toggle.setValue(d.activityTimerAwake).onChange(async (value) => {
        d.activityTimerAwake = value;
        await this.plugin.persist();
      }));
    });
    group("Timer limits");
    row(timerLabels.stopNext, "Finish and save at the next timed task or event when the range is valid. You can override this for each timer.", (setting) => {
      setting.addToggle((toggle) => toggle.setValue(d.activityTimerStopNext).onChange(async (value) => {
        d.activityTimerStopNext = value;
        await this.plugin.persist();
      }));
    });
    row(timerLabels.maximum, "Stop for review at this limit or midnight, whichever comes first. Defaults to 180 minutes. Applies to new timers.", (setting) => {
      setting.addText((field2) => {
        const input = field2.inputEl;
        input.type = "number";
        input.min = "10";
        input.max = "1440";
        field2.setValue(String(d.activityTimerMinutes));
        input.onchange = () => {
          const minutes = Number(input.value);
          if (!Number.isInteger(minutes) || minutes < 10 || minutes > 1440) {
            new import_obsidian27.Notice("Enter 10 to 1440 whole minutes.");
            field2.setValue(String(d.activityTimerMinutes));
            return;
          }
          d.activityTimerMinutes = minutes;
          void this.plugin.persist();
        };
      });
    });
    page(
      planning,
      "Categories",
      () => d.activityColorsEnabled ? String(d.activityColors.length) : "Off",
      "Activity colors, tags, legend, Paint and Quick add"
    );
    activitySettings(
      this.plugin,
      group,
      row,
      () => this.update(),
      (draft) => previews.paint("categories", draft),
      (setting) => previews.mount("categories", setting)
    );
    page(planning, "Priorities", () => enabled(d.prioritiesEnabled), "Priority tags and Tasks emojis");
    group("Priorities");
    row("Enable priorities", "Use configured tags or Tasks emojis (\u{1F53A} \u23EB \u{1F53C} \u{1F53D} \u23EC) on checkbox tasks. Disabling keeps both in your notes.", (setting) => {
      setting.addToggle((toggle) => toggle.setValue(d.prioritiesEnabled).onChange(async (value) => {
        d.prioritiesEnabled = value;
        await this.plugin.persist();
        this.update();
      }));
    });
    if (d.prioritiesEnabled) row("Priority format", "Choose which markers to offer in task dialogs. Existing tags and emojis are still recognized.", (setting) => {
      setting.addDropdown((dd) => dd.addOption("both", "Tags and Tasks emojis").addOption("tags", "Tags only").addOption("emoji", "Tasks emojis only").setValue(d.priorityFormat).onChange(async (value) => {
        d.priorityFormat = value === "tags" || value === "emoji" ? value : "both";
        await this.plugin.persist();
        this.update();
      }));
    });
    if (mobile && d.prioritiesEnabled && d.priorityFormat !== "emoji") group("Unique tags \xB7 leave blank to hide");
    if (d.prioritiesEnabled && d.priorityFormat !== "emoji") for (const priority of ["high", "medium", "low"]) {
      row(`${priority[0].toUpperCase()}${priority.slice(1)} priority`, "Choose a unique tag, or leave empty to hide this tag option.", (setting) => {
        setting.addText((text) => text.setValue(d.priorityTags[priority]).onChange(async (value) => {
          const tag = value.trim();
          const invalid = tag && !/^#[\p{L}\p{N}_/-]+$/u.test(tag);
          const duplicate = tag && Object.entries(d.priorityTags).some(([key3, other]) => key3 !== priority && other === tag);
          setting.setDesc(invalid ? "Enter a tag starting with # and no spaces. Changes have not been saved." : duplicate ? "Another priority already uses this tag. Changes have not been saved." : mobile ? "" : "Choose a unique tag, or leave empty to hide this tag option.");
          if (invalid || duplicate) return;
          d.priorityTags[priority] = tag;
          await this.plugin.persist();
        }));
      });
    }
    page(planning, "Repeating activities", () => {
      if (!d.repeatsEnabled) return "Off";
      if (!d.repeatNotePath) return "Choose note";
      if (!this.plugin.app.vault.getFileByPath(d.repeatNotePath)) return "Missing note";
      return d.autoGenerateRepeats || d.generateFutureRepeats ? "Automatic" : "Manual";
    }, "Templates, automatic copies and recovery").push(...repeatSettings(this.plugin, () => this.update(), mobile));
    page(
      advanced,
      "Integrations",
      () => d.noteSource === "journals" ? "Journals" : "Daily Notes",
      "Daily Notes, Periodic Notes, Calendar and Journals"
    );
    group("Daily and weekly notes");
    row("Note source", "One source for daily and weekly notes. Daily Notes uses Periodic Notes or Calendar for weekly notes. Switching reloads the schedule without moving notes.", (setting) => {
      setting.addDropdown((dd) => dd.addOption("daily", "Daily Notes / Periodic Notes").addOption("journals", "Journals").setValue(d.noteSource).onChange(async (value) => {
        d.noteSource = value === "journals" ? "journals" : "daily";
        await rebuild();
      }));
    });
    if (d.noteSource === "journals") {
      journal(false);
      if (d.weeklyTasksEnabled) journal(true);
    }
    page(advanced, "Troubleshooting", () => "", "Check note sources and refresh the planner");
    group("Planner data");
    row("Active sources", "Daily \xB7 " + (d.noteSource === "journals" ? d.journalName || "Choose a journal in Integrations" : "Daily Notes / Periodic Notes") + (mobile ? "\nWeekly \xB7 " : "  \xB7  Weekly \xB7 ") + (!d.weeklyTasksEnabled ? "Off" : d.noteSource === "journals" ? d.weeklyJournalName || "Choose a journal in Integrations" : "Periodic Notes / Calendar"), () => {
    });
    row("Sync now", "Reread loaded Daily Notes and Weekly Notes without editing Markdown.", (setting) => {
      setting.addButton((button) => button.setButtonText("Sync").onClick(async () => {
        try {
          await this.plugin.syncAll();
          new import_obsidian27.Notice("Planner refreshed.");
        } catch (error) {
          new import_obsidian27.Notice("Refresh failed. " + String(error));
        }
      }));
    });
    for (const [name, items] of editable) items.push(resetGroup(this.plugin, name, () => this.update()));
    if (mobile) compactSettings([...general, ...views, ...planning, ...advanced]);
    const cls = mobile ? "tasktime-mobile-index" : void 0;
    return [
      { type: "group", heading: "General", items: general, cls },
      { type: "group", heading: "Views", items: views, cls },
      { type: "group", heading: "Planning", items: planning, cls },
      { type: "group", heading: "Advanced", items: advanced, cls }
    ];
  }
};

// src/domain/cycle.ts
var monthLabel = new Intl.DateTimeFormat(void 0, { month: "short" });
var ordinal = (day) => Date.parse(day + "T00:00:00Z") / 864e5;
function cyclePeriod(date, data) {
  const first = data.weekStartsOn;
  let start, length, label;
  if (data.cyclePeriod === "year") {
    label = date.slice(0, 4);
    start = label + "-01-01";
    length = ordinal(label + "-12-31") - ordinal(start) + 1;
  } else if (data.cyclePeriod === "month" || data.cyclePeriod === "quarter") {
    const value = parseKey(date);
    const span = data.cyclePeriod === "month" ? 1 : 3;
    const index = Math.floor(value.getMonth() / span);
    start = dateKey(new Date(value.getFullYear(), index * span, 1));
    length = ordinal(dateKey(new Date(value.getFullYear(), (index + 1) * span, 1))) - ordinal(start);
    label = span === 1 ? monthLabel.format(value) : "Q" + (index + 1);
  } else {
    const anchor = weekStart(data.cycleAnchor || "1970-01-05", first);
    length = data.cycleWeeks * 7;
    const index = Math.floor((ordinal(date) - ordinal(anchor)) / length);
    start = addDays(anchor, index * length);
    label = data.cycleWeeks + "w";
  }
  const days = Array.from({ length }, (_, i) => addDays(start, i));
  const offset = ordinal(start) - ordinal(weekStart(start, first));
  return { days, start, end: days[length - 1], label, offset, weeks: Math.ceil((length + offset) / 7) };
}
function shiftCycle(date, data, step) {
  const period = cyclePeriod(date, data);
  return step < 0 ? cyclePeriod(addDays(period.start, -1), data).start : addDays(period.end, 1);
}
function cycleStats(days, data, today, now, getPlan, onBooked) {
  var _a, _b, _c, _d;
  const rules = data.activityColorsEnabled ? visibleCategories(data) : [];
  const hours4 = timeBlockHours(data, "cycle");
  const { from, to } = visibleHours(hours4);
  const duration2 = data.cycleBlockDuration;
  const included = [];
  const allocation = /* @__PURE__ */ new Map();
  const plans = /* @__PURE__ */ new Map();
  const rows2 = /* @__PURE__ */ new Map();
  let scheduled = 0, futureFree = 0, reserved = 0;
  for (const day of days) {
    const plan = getPlan(day);
    const countDay = !data.excludeCycleWeekends || !isWeekend(day, data.weekendDays);
    const { scheduledMinutes: booked, scheduledBlocks } = periodSchedule([plan], duration2, hours4);
    const remainingStart = day < today ? to : day === today ? Math.max(from, Math.min(now, to)) : from;
    let free = to - remainingStart;
    let until = from;
    const totals = /* @__PURE__ */ new Map();
    for (const task of [...plan].sort((a, b) => a.start - b.start)) {
      if (task.allDay) continue;
      const start = Math.max(until, task.start), end = Math.min(to, task.start + task.duration);
      if (start >= end) continue;
      until = end;
      free -= Math.max(0, end - Math.max(start, remainingStart));
      const rule = data.activityColorsEnabled ? activityColor(task.name, rules) : void 0;
      const key3 = (_a = rule == null ? void 0 : rule.tag) != null ? _a : "";
      totals.set(key3, ((_b = totals.get(key3)) != null ? _b : 0) + end - start);
      if (countDay) {
        onBooked == null ? void 0 : onBooked(day, task, key3, end - start);
        const bucket = (_c = allocation.get(key3)) != null ? _c : { tag: key3, name: rule ? categoryLabel(rule) : "Uncategorized", color: rule == null ? void 0 : rule.color, minutes: 0 };
        bucket.minutes += end - start;
        allocation.set(key3, bucket);
      }
    }
    const dominant = (_d = [...totals].sort((a, b) => b[1] - a[1])[0]) == null ? void 0 : _d[0];
    const category = dominant && data.activityColors.find((rule) => rule.tag === dominant);
    rows2.set(day, {
      booked,
      free,
      included: countDay,
      count: plan.length,
      categories: totals,
      color: category ? category.color : void 0,
      category: category ? categoryLabel(category) : dominant === "" ? "Uncategorized" : void 0,
      categoryMinutes: dominant === void 0 ? void 0 : totals.get(dominant)
    });
    if (!countDay) continue;
    included.push(day);
    plans.set(day, plan);
    scheduled += booked;
    reserved += scheduledBlocks;
    futureFree += free;
  }
  const blocks = periodBlocks(included, today, now, duration2, (day) => {
    var _a2;
    return (_a2 = plans.get(day)) != null ? _a2 : [];
  }, hours4);
  const sorted = [...allocation.values()].sort((a, b) => b.minutes - a.minutes);
  const groups = categoryGroups(sorted, rules);
  return {
    rules,
    groups,
    filters: flattenGroups(groups),
    rows: rows2,
    scheduled,
    futureFree,
    capacity: blocks.minutes,
    unplanned: blocks.minutes - scheduled,
    blocks,
    reserved,
    from,
    to,
    allocation: sorted
  };
}
function weekAllocation(stats, days) {
  var _a;
  const minutes = /* @__PURE__ */ new Map();
  for (const day of days) {
    const row = stats.rows.get(day);
    if (!(row == null ? void 0 : row.included)) continue;
    for (const [tag, value] of row.categories) minutes.set(tag, ((_a = minutes.get(tag)) != null ? _a : 0) + value);
  }
  return stats.allocation.filter((item) => minutes.has(item.tag)).map((item) => ({ ...item, minutes: minutes.get(item.tag) }));
}
function scheduledChange(scheduled, prior) {
  if (prior === void 0) return void 0;
  if (!prior) return scheduled ? "new" : void 0;
  return Math.round((scheduled - prior) * 1e3 / prior) / 10;
}
function weekBreakdown(stats, days, previous) {
  function totals(dates2) {
    let scheduled2 = 0, available2 = 0;
    for (const date of dates2) {
      const row = stats.rows.get(date);
      if (!(row == null ? void 0 : row.included)) continue;
      scheduled2 += row.booked;
      available2 += row.free;
    }
    return { scheduled: scheduled2, available: available2 };
  }
  const { scheduled, available } = totals(days);
  const prior = days.length === 7 && previous.length === 7 ? totals(previous).scheduled : void 0;
  const change = scheduledChange(scheduled, prior);
  return { scheduled, available, change, items: weekAllocation(stats, days) };
}

// src/domain/time-insights.ts
function rangeError({ start, end }, maxDate) {
  if (![start, end].every((day) => /^\d{4}-\d{2}-\d{2}$/.test(day) && dateKey(parseKey(day)) === day))
    return "Enter a valid start and end date.";
  if (start > end) return "End date must be on or after the start date.";
  if (end > maxDate) return "Choose dates before the selected cycle.";
  return "";
}
function insightPeriods(date, data, today, choice, custom, range3) {
  const cycle2 = cyclePeriod(date, data);
  const active3 = !!today && cycle2.start <= today && today <= cycle2.end;
  const mode = choice === "progress" && today && cycle2.start > today ? "full" : choice != null ? choice : active3 ? "progress" : "full";
  const prior = shiftCycle(date, data, -1);
  const maxDate = addDays(cycle2.start, -1);
  const customDate = custom && custom <= maxDate ? custom : prior;
  const yearStart = String(Number(cycle2.start.slice(0, 4)) - 1) + cycle2.start.slice(4);
  let previous = mode === "year" && data.cyclePeriod === "weeks" ? cycle2.days.map((day) => addDays(day, -364)) : cyclePeriod(mode === "year" ? yearStart : mode === "custom" ? customDate : prior, data).days;
  if (mode === "range" && range3 && !rangeError(range3, maxDate)) {
    previous = [];
    for (let day = range3.start; day <= range3.end; day = addDays(day, 1)) previous.push(day);
  }
  let current = cycle2.days;
  if (mode === "progress") {
    const counted = (day) => !data.excludeCycleWeekends || !isWeekend(day, data.weekendDays);
    const elapsed2 = current.filter((day) => (!today || day <= today) && counted(day));
    const baseline = previous.filter(counted);
    const count = Math.min(elapsed2.length, baseline.length);
    current = elapsed2.slice(0, count);
    previous = baseline.slice(0, count);
  }
  return { mode, active: active3, current, previous, cycle: cycle2, maxDate, customDate };
}
function insightSummary(days, data, today, now, read, allDay) {
  var _a, _b;
  const entries = /* @__PURE__ */ new Map();
  let done = 0, tasks = 0;
  const plans = new Map(days.map((day) => [day, read(day)]));
  const stats = cycleStats(days, data, today, now, (day) => {
    var _a2;
    return (_a2 = plans.get(day)) != null ? _a2 : [];
  }, (day, activity, tag, minutes) => {
    var _a2;
    const group = (_a2 = entries.get(tag)) != null ? _a2 : [];
    group.push({ day, activity, minutes });
    entries.set(tag, group);
  });
  for (const day of days) {
    if (!((_a = stats.rows.get(day)) == null ? void 0 : _a.included)) continue;
    for (const task of [...(_b = plans.get(day)) != null ? _b : [], ...allDay(day)]) {
      if (task.plainBullet || !task.allDay && (task.start >= stats.to || task.start + task.duration <= stats.from)) continue;
      tasks++;
      if (task.done) done++;
    }
  }
  const counted = [...stats.rows.values()].filter((row) => row.included).length;
  return { ...stats, days, entries, done, tasks, counted, duration: data.cycleBlockDuration };
}
function compareCategories(current, previous) {
  const categories = new Map([...previous.allocation, ...current.allocation].map((item) => [item.tag, item]));
  const amounts = (summary) => new Map(summary.allocation.map((item) => [item.tag, item.minutes]));
  const a = amounts(current), b = amounts(previous);
  return [...categories.values()].map((item) => {
    var _a, _b;
    return { ...item, minutes: (_a = a.get(item.tag)) != null ? _a : 0, previous: (_b = b.get(item.tag)) != null ? _b : 0 };
  }).sort((x, y) => y.minutes - x.minutes || y.previous - x.previous);
}
function trendPeriods(periods, data) {
  const windows = [periods.current];
  let start = periods.cycle.start;
  for (let i = 1; i < 6; i++) {
    const prior = cyclePeriod(addDays(start, -1), data);
    start = prior.start;
    windows.unshift(periods.mode === "progress" ? prior.days.filter((day) => !data.excludeCycleWeekends || !isWeekend(day, data.weekendDays)).slice(0, periods.current.length) : prior.days);
  }
  return windows;
}
function trendMinutes(stats, tag) {
  var _a, _b;
  if (tag === void 0) return stats.scheduled;
  if (tag === "") return (_b = (_a = stats.allocation.find((item) => item.tag === "")) == null ? void 0 : _a.minutes) != null ? _b : 0;
  return stats.allocation.reduce((total, item) => total + (categoryMatches(tag, item.tag) ? item.minutes : 0), 0);
}

// src/ui/planner/insight-history.ts
var range = new Intl.DateTimeFormat(void 0, { year: "numeric", month: "short", day: "numeric" });
var month = new Intl.DateTimeFormat(void 0, { month: "short" });
var short = new Intl.DateTimeFormat(void 0, { month: "numeric", day: "numeric" });
var hours = (minutes) => formatDuration(minutes).replace("hr", "h");
function observations(current, previous, selected2) {
  var _a, _b, _c;
  const notes = [];
  const name = (_a = selected2 == null ? void 0 : selected2.name) != null ? _a : "Scheduled time";
  const a = (_b = selected2 == null ? void 0 : selected2.minutes) != null ? _b : current.scheduled, b = (_c = selected2 == null ? void 0 : selected2.previous) != null ? _c : previous.scheduled;
  if (current.counted && previous.counted && (a || b)) {
    const daily = current.counted !== previous.counted;
    const diff = daily ? Math.round(a / current.counted) - Math.round(b / previous.counted) : a - b;
    if (diff) notes.push(name + (diff > 0 ? " increased by " : " decreased by ") + hours(Math.abs(diff)) + (daily ? " per counted day." : "."));
    else notes.push(name + " averaged " + hours(Math.round(a / current.counted)) + " per counted day in both periods.");
  }
  if (current.scheduled && previous.scheduled) {
    const categories = selected2 ? [selected2] : categoryGroups(compareCategories(current, previous), current.rules);
    const shift = categories.map((item) => ({
      name: item.name,
      from: Math.round(1e3 * item.previous / previous.scheduled) / 10,
      to: Math.round(1e3 * item.minutes / current.scheduled) / 10
    })).sort((x, y) => Math.abs(y.to - y.from) - Math.abs(x.to - x.from))[0];
    if (shift && shift.from !== shift.to) notes.push(shift.name + " went from " + shift.from + "% to " + shift.to + "% of scheduled time.");
  }
  return notes;
}
var InsightHistory = class {
  constructor() {
    this.open = false;
    this.point = 5;
    this.signature = "";
  }
  reset() {
    this.load = void 0;
    this.point = 5;
  }
  close() {
    this.open = false;
    this.reset();
  }
  includes(changed) {
    if (!this.load || ![...changed].some((day) => {
      var _a;
      return (_a = this.load) == null ? void 0 : _a.days.has(day);
    })) return false;
    this.load.totals = void 0;
    return this.open && this.load.status === "ready";
  }
  draw(panel, context, periods, loaded, current, previous, selected2, unit, amount) {
    var _a, _b;
    const host = panel.createDiv({ cls: "tasktime-history" });
    const toggle = host.createEl("button", { text: "Historical trends", attr: {
      "data-tt-nav": "insight-history",
      "aria-expanded": String(this.open)
    } });
    toggle.createSpan({ text: this.open ? "\u2303" : "\u2304", attr: { "aria-hidden": "true" } });
    toggle.onclick = () => {
      var _a2;
      this.open = !this.open;
      if (!this.open && ((_a2 = this.load) == null ? void 0 : _a2.status) === "loading") this.reset();
      context.render();
    };
    if (!this.open) return;
    const { plugin } = context;
    const data = plugin.data;
    const signature = JSON.stringify([
      periods.mode,
      periods.cycle.start,
      periods.current.length,
      data.cyclePeriod,
      data.cycleWeeks,
      data.weekStartsOn,
      data.excludeCycleWeekends,
      data.weekendDays,
      current.from,
      current.to,
      data.categoryDepth,
      data.activityColors,
      data.activityColorsEnabled,
      data.timedTaskFormat
    ]);
    if (!this.load || this.signature !== signature) {
      this.signature = signature;
      const windows = trendPeriods(periods, data);
      const days = new Set(windows.flat());
      const missing = [...days].filter((day) => !loaded.has(day));
      const load2 = { windows, days, status: missing.length ? "loading" : "ready" };
      this.load = load2;
      if (missing.length) {
        const finish = (status) => {
          if (this.load !== load2) return;
          load2.status = status;
          context.render();
        };
        const active3 = () => this.load === load2;
        const read = async () => {
          for (let i = 0; i < missing.length && active3(); i += 120) {
            await plugin.syncInsightDays(missing.slice(i, i + 120), active3);
          }
        };
        void read().then(() => finish("ready"), () => finish("failed"));
      }
    }
    const load = this.load;
    if (load.status !== "ready") {
      host.createDiv({
        cls: "tasktime-insight-caption",
        attr: { role: "status" },
        text: load.status === "loading" ? "Reading earlier cycles\u2026" : "Could not read earlier cycles."
      });
      if (load.status === "failed") host.createEl("button", { text: "Retry" }).onclick = () => {
        this.reset();
        context.render();
      };
      return;
    }
    (_a = load.totals) != null ? _a : load.totals = load.windows.slice(0, -1).map((days) => {
      const stats = days.length === previous.days.length && days.every((day, i) => day === previous.days[i]) ? previous : cycleStats(days, data, periods.cycle.start, 0, (day) => plugin.getPlan(day));
      return { scheduled: stats.scheduled, capacity: stats.capacity, allocation: stats.allocation };
    });
    const points = [...load.totals, current].map((stats, i) => {
      const days = load.windows[i];
      const minutes = trendMinutes(stats, selected2 == null ? void 0 : selected2.tag);
      const base = selected2 ? stats.scheduled : stats.capacity;
      const value = unit === "percent" ? base ? minutes / base : 0 : minutes;
      const start = parseKey(days[0]);
      const label = data.cyclePeriod === "year" ? days[0].slice(0, 4) : data.cyclePeriod === "quarter" ? "Q" + (1 + Math.floor(start.getMonth() / 3)) + " \u2019" + days[0].slice(2, 4) : data.cyclePeriod === "month" ? month.format(start) : short.format(start);
      const dates2 = range.formatRange(start, parseKey(days[days.length - 1]));
      return { value, label, dates: dates2, text: amount(minutes, base) };
    });
    const title = (_b = selected2 == null ? void 0 : selected2.name) != null ? _b : "Scheduled time";
    host.createDiv({ cls: "tasktime-insight-caption", text: title + " \xB7 " + (periods.mode === "progress" ? "Up to " + current.counted + " counted days per cycle" : "6 full cycles") });
    const chart = host.createDiv({ cls: "tasktime-trend", attr: { role: "group", "aria-label": title } });
    if (selected2 == null ? void 0 : selected2.color) chart.style.setProperty("--tt-tint", selected2.color);
    const max = Math.max(...points.map((point2) => point2.value));
    points.forEach((point2, index) => {
      const text = point2.dates + " \xB7 " + point2.text;
      const bar = chart.createEl("button", { attr: {
        title: text,
        "aria-label": text,
        "aria-pressed": String(this.point === index),
        "data-tt-nav": "insight-point-" + index
      } });
      bar.createSpan({ cls: "tasktime-trend-bar" }).style.setProperty("--tt-share", (max ? 100 * point2.value / max : 0) + "%");
      bar.createSpan({ text: point2.label });
      bar.onclick = () => {
        this.point = index;
        context.render();
      };
    });
    const point = points[this.point];
    host.createDiv({ cls: "tasktime-trend-value", text: point.dates + " \xB7 " + point.text });
    const notes = observations(current, previous, selected2);
    const peak = points.find((item) => item.value === max);
    if (max && peak && points.filter((item) => item.value === max).length === 1) {
      host.createDiv({ cls: "tasktime-insight-caption", text: "Highest " + (unit === "percent" ? "share" : "total") + " across six cycles \xB7 " + peak.text + " (" + peak.dates + ")" });
    }
    if (!max) host.createDiv({ cls: "tasktime-insight-caption", text: "No scheduled time in these cycles." });
    if (notes.length) {
      host.createDiv({ cls: "tasktime-insight-caption", text: "Compared with " + range.formatRange(parseKey(previous.days[0]), parseKey(previous.days[previous.days.length - 1])) });
      const list2 = host.createEl("ul", { cls: "tasktime-observations" });
      for (const text of notes) list2.createEl("li", { text });
    }
  }
};

// src/ui/planner/time-insights.ts
var range2 = new Intl.DateTimeFormat(void 0, { day: "numeric", month: "short", year: "numeric" });
var short2 = new Intl.DateTimeFormat(void 0, { day: "numeric", month: "short" });
var dates = (days) => range2.formatRange(parseKey(days[0]), parseKey(days[days.length - 1]));
var pct = (minutes, total) => total ? Math.round(1e3 * minutes / total) / 10 : 0;
var duration = (minutes) => formatDuration(minutes).replace("hr", "h");
var sign = (amount) => amount > 0 ? "+" : amount < 0 ? "\u2212" : "";
var TimeInsights = class {
  constructor() {
    this.open = false;
    this.unit = "hours";
    this.sortChange = false;
    this.history = new InsightHistory();
    this.details = false;
    this.groups = /* @__PURE__ */ new Set();
  }
  remapCategories(resolve) {
    var _a;
    this.highlight = resolve(this.highlight);
    this.expanded = resolve(this.expanded);
    this.groups = new Set([...this.groups].map(resolve).filter((key3) => !!(key3 == null ? void 0 : key3.endsWith("/*"))));
    let path = (_a = this.expanded) == null ? void 0 : _a.replace("/*", "");
    while (path && path.split("/").length > 2) {
      path = path.slice(0, path.lastIndexOf("/"));
      this.groups.add(path + "/*");
    }
  }
  close(keepContext = false) {
    this.open = false;
    this.history.close();
    this.request = void 0;
    if (!keepContext) {
      this.comparisonKey = void 0;
      this.comparison = void 0;
      this.draftRange = void 0;
      this.highlight = void 0;
      this.expanded = void 0;
    }
  }
  includes(changed) {
    return this.history.includes(changed) || this.request && [...changed].some((day) => {
      var _a;
      return (_a = this.request) == null ? void 0 : _a.days.has(day);
    });
  }
  draw(root, context, today, now) {
    var _a, _b, _c, _d;
    const { date, plugin } = context;
    const data = plugin.data;
    const periods = insightPeriods(date, data, today, this.comparison, this.custom, this.appliedRange);
    const { cycle: cycle2, mode } = periods;
    const days = /* @__PURE__ */ new Set([...cycle2.days, ...periods.previous]);
    const key3 = [...days, data.noteSource, data.journalName, data.noteHeading, data.repeatNotePath, data.repeatsEnabled].join("|");
    const panel = root.createDiv({ cls: "tasktime-insights", attr: { role: "region", "aria-label": "Time insights" } });
    const head = panel.createDiv({ cls: "tasktime-insight-heading" });
    head.createEl("h3", { text: "Time insights" });
    const close = () => {
      var _a2;
      return (_a2 = context.insights) == null ? void 0 : _a2.toggle();
    };
    iconButton(head, "x", "Close time insights", close).setAttribute("data-tt-nav", "insight-close");
    panel.onkeydown = (event) => {
      var _a2, _b2;
      if (event.key === "Escape" && !event.defaultPrevented && !((_b2 = (_a2 = event.target) == null ? void 0 : _a2.matches) == null ? void 0 : _b2.call(_a2, "select, input"))) {
        event.stopPropagation();
        close();
      }
    };
    const tools = panel.createDiv({ cls: "tasktime-insight-heading tasktime-insight-tools" });
    const compare = tools.createEl("select", { attr: { "aria-label": "Compare periods", "data-tt-nav": "insight-compare" } });
    if (cycle2.start <= today) compare.createEl("option", { text: "Same progress", value: "progress" });
    compare.createEl("option", { text: "Full period", value: "full" });
    compare.createEl("option", { text: "Previous year", value: "year" });
    compare.createEl("option", { text: "Choose cycle", value: "custom" });
    compare.createEl("option", { text: "Custom range", value: "range" });
    compare.value = mode;
    compare.onchange = () => {
      this.comparison = compare.value;
      this.draftRange = void 0;
      context.render();
    };
    if (mode === "custom") {
      const picker = tools.createEl("input", { type: "date", value: periods.customDate, attr: {
        "aria-label": "Choose a date in an earlier cycle",
        max: periods.maxDate,
        "data-tt-nav": "insight-date"
      } });
      picker.onchange = () => {
        if (!picker.value || !picker.reportValidity()) return;
        this.custom = picker.value;
        context.render();
      };
    }
    if (mode === "range") {
      const draft = (_a = this.draftRange) != null ? _a : {
        start: periods.previous[0],
        end: periods.previous[periods.previous.length - 1]
      };
      const fields3 = panel.createDiv({ cls: "tasktime-insight-dates" });
      const field2 = (key4, text) => {
        const label = fields3.createEl("label");
        label.createSpan({ text });
        const input = label.createEl("input", { type: "date", value: draft[key4], attr: {
          max: periods.maxDate,
          "data-tt-nav": "insight-" + key4,
          "aria-label": "Comparison " + text.toLowerCase()
        } });
        input.oninput = () => {
          draft[key4] = input.value;
          this.draftRange = draft;
          error.textContent = "";
        };
        return input;
      };
      const start = field2("start", "Start date"), end = field2("end", "End date");
      const apply = fields3.createEl("button", { text: "Apply", attr: { "data-tt-nav": "insight-apply" } });
      const error = fields3.createDiv({ cls: "tasktime-insight-error", attr: { role: "alert" } });
      apply.onclick = () => {
        const next = { start: start.value, end: end.value };
        const message = rangeError(next, periods.maxDate);
        if (message) {
          error.textContent = message;
          return;
        }
        this.appliedRange = next;
        this.draftRange = void 0;
        context.render();
      };
      fields3.onkeydown = (event) => {
        if (event.key === "Enter" && event.target !== apply) {
          event.preventDefault();
          apply.click();
        }
      };
    }
    if (!periods.current.length) {
      this.history.reset();
      this.request = void 0;
      panel.createDiv({ cls: "tasktime-hint", text: "No matching counted days yet. Choose Full period to compare schedules." });
      return;
    }
    panel.createDiv({ cls: "tasktime-insight-range", text: dates(periods.current) });
    panel.createDiv({ cls: "tasktime-insight-caption", text: "Compared with " + dates(periods.previous) });
    if (((_b = this.request) == null ? void 0 : _b.key) !== key3) {
      this.history.reset();
      if (this.comparisonKey !== key3) {
        this.highlight = void 0;
        this.expanded = void 0;
        this.comparisonKey = key3;
      }
      const request = { key: key3, days, status: "loading" };
      this.request = request;
      const finish = (status) => {
        if (this.request !== request) return;
        request.status = status;
        context.render();
      };
      void plugin.syncInsightDays(days, () => this.request === request).then(() => finish("ready"), () => finish("failed"));
    }
    if (this.request.status !== "ready") {
      const failed = this.request.status === "failed";
      panel.createDiv({
        cls: "tasktime-hint",
        attr: { role: "status" },
        text: failed ? "Could not read all notes for this comparison." : "Reading scheduled activities\u2026"
      });
      if (failed) panel.createEl("button", { text: "Retry" }).onclick = () => {
        this.request = void 0;
        context.render();
      };
      return;
    }
    const summarize = (days2) => insightSummary(days2, data, today, now, (day) => plugin.getPlan(day), (day) => plugin.getAllDay(day));
    const current = summarize(periods.current), previous = summarize(periods.previous);
    const remaining = mode === "progress" ? cycleStats(
      cycle2.days.filter((day) => day > periods.current[periods.current.length - 1]),
      data,
      today,
      now,
      (day) => plugin.getPlan(day)
    ) : void 0;
    const available = current.futureFree + ((_c = remaining == null ? void 0 : remaining.futureFree) != null ? _c : 0);
    const capacityMinutes = current.capacity + ((_d = remaining == null ? void 0 : remaining.capacity) != null ? _d : 0);
    const clock = mobileUI(root.ownerDocument) ? compactHours : duration;
    const block = current.duration;
    if (!block && this.unit === "blocks") this.unit = "hours";
    const unit = this.unit;
    const amount = (minutes, base) => unit === "percent" ? base ? pct(minutes, base) + "%" : "\u2014" : unit === "blocks" && block ? formatBlocks(minutes / block) + " blk" : clock(minutes);
    const delta = (a, b, base, prior) => {
      if (unit === "percent" && (!base || !prior)) return "\u2014";
      const diff = unit === "percent" ? Math.round((pct(a, base) - pct(b, prior)) * 10) / 10 : a - b;
      return sign(diff) + (unit === "percent" ? Math.abs(diff) + " pp" : amount(Math.abs(diff), base));
    };
    const select = tools.createEl("select", { attr: { "aria-label": "Insights units", "data-tt-nav": "insight-unit" } });
    select.createEl("option", { text: "Hours", value: "hours" });
    if (block) select.createEl("option", { text: block + "m blocks", value: "blocks" });
    select.createEl("option", { text: "Percent", value: "percent" });
    select.value = unit;
    select.onchange = () => {
      this.unit = select.value === "percent" || select.value === "blocks" ? select.value : "hours";
      context.render();
    };
    const cards = panel.createDiv({ cls: "tasktime-insight-cards" });
    const card = (label, value, hint) => {
      const box = cards.createDiv();
      box.createSpan({ text: label });
      box.createEl("strong", { text: value });
      box.createSpan({ text: hint });
    };
    const completion = (summary) => summary.tasks ? pct(summary.done, summary.tasks) + "%" : "\u2014";
    const average = (summary) => summary.counted ? duration(Math.round(summary.scheduled / summary.counted)) : "\u2014";
    card(
      "Scheduled",
      amount(current.scheduled, current.capacity),
      delta(current.scheduled, previous.scheduled, current.capacity, previous.capacity) + " vs prior"
    );
    card("Available", amount(available, capacityMinutes), cycle2.end < today ? "Cycle ended" : "Through " + short2.format(parseKey(cycle2.end)));
    const change = Math.round((pct(current.done, current.tasks) - pct(previous.done, previous.tasks)) * 10) / 10;
    card("Completion", completion(current), current.tasks && previous.tasks ? sign(change) + Math.abs(change) + " pp" : current.tasks ? current.done + "/" + current.tasks + " done" : "No tasks");
    const capacity = panel.createEl("button", { cls: "tasktime-insight-capacity", attr: {
      "aria-expanded": String(this.details),
      "data-tt-nav": "insight-capacity"
    } });
    const utilization = pct(current.scheduled, current.capacity);
    capacity.createSpan({ text: current.capacity ? utilization + "% scheduled" : "No counted hours" });
    capacity.createSpan({ cls: "tasktime-insight-meter" }).style.setProperty("--tt-share", utilization + "%");
    capacity.createSpan({ text: duration(current.capacity) + " capacity" });
    capacity.createSpan({ text: this.details ? "\u2303" : "\u2304", attr: { "aria-hidden": "true" } });
    capacity.onclick = () => {
      this.details = !this.details;
      context.render();
    };
    const comparisonRow = (host, name, a, b) => {
      const row = host.createDiv({ cls: "tasktime-insight-pair" });
      for (const text of [name, a, b]) row.createSpan({ text });
    };
    if (mode === "range") {
      const comparison = panel.createDiv({ cls: "tasktime-insight-daily" });
      comparisonRow(comparison, "Comparison", "Selected", "Previous");
      comparisonRow(comparison, "Counted days", String(current.counted), String(previous.counted));
      comparisonRow(comparison, "Avg per counted day", average(current), average(previous));
      if (!previous.counted) comparison.createDiv({
        cls: "tasktime-insight-caption",
        text: "No days in the comparison range count under your Cycle settings."
      });
    } else comparisonRow(panel, "Avg per counted day", average(current), "vs " + average(previous));
    if (this.details) {
      const detail = panel.createDiv({ cls: "tasktime-insight-details" });
      comparisonRow(detail, "Metric", "Selected", "Previous");
      if (mode !== "range") comparisonRow(detail, "Counted days", String(current.counted), String(previous.counted));
      comparisonRow(detail, "Capacity", duration(current.capacity), duration(previous.capacity));
      comparisonRow(detail, "Elapsed", duration(current.blocks.elapsed), duration(previous.blocks.elapsed));
      comparisonRow(detail, "Scheduled", amount(current.scheduled, current.capacity), amount(previous.scheduled, previous.capacity));
      comparisonRow(detail, "Unplanned", amount(current.unplanned, current.capacity), amount(previous.unplanned, previous.capacity));
      comparisonRow(detail, "Tasks done", current.done + "/" + current.tasks, previous.done + "/" + previous.tasks);
      comparisonRow(detail, "Completion", completion(current), completion(previous));
      detail.createDiv({ cls: "tasktime-insight-caption", text: toTime(current.from) + "\u2013" + (current.to === 1440 ? "24:00" : toTime(current.to)) + " \xB7 " + (data.excludeCycleWeekends ? "Weekends excluded" : "All days") });
    }
    const heading2 = panel.createDiv({ cls: "tasktime-insight-heading tasktime-insight-distribution" });
    heading2.createEl("h4", { text: "Time distribution" });
    const groups = categoryGroups(compareCategories(current, previous), current.rules);
    const difference = (item) => unit === "percent" ? Math.abs(pct(item.minutes, current.scheduled) - pct(item.previous, previous.scheduled)) : Math.abs(item.minutes - item.previous);
    if (this.sortChange) {
      groups.sort((a, b) => difference(b) - difference(a));
      for (const group of flattenGroups(groups)) group.children.sort((a, b) => difference(b) - difference(a));
    }
    if (groups.length > 1) {
      const sort = heading2.createEl("select", { attr: { "aria-label": "Sort categories", "data-tt-nav": "insight-sort" } });
      sort.createEl("option", { text: "Scheduled time", value: "time" });
      sort.createEl("option", { text: "Largest change", value: "change" });
      sort.value = this.sortChange ? "change" : "time";
      sort.onchange = () => {
        this.sortChange = sort.value === "change";
        context.render();
      };
    }
    const categories = flattenGroups(groups, this.groups);
    const selected2 = categories.find((item) => item.tag === this.highlight);
    const strip = (label, field2, total) => {
      const line = panel.createDiv({ cls: "tasktime-insight-strip" });
      line.createSpan({ text: label });
      const track = line.createDiv({ cls: "tasktime-insight-track", attr: { "aria-hidden": "true" } });
      for (const item of categories) {
        if (item.children.length && this.groups.has(item.tag)) continue;
        if (!item[field2]) continue;
        const part = track.createSpan({ attr: { title: item.name + " \xB7 " + duration(item[field2]) + " \xB7 " + pct(item[field2], total) + "%" } });
        part.style.setProperty("--tt-weight", String(item[field2]));
        if (item.color) part.style.setProperty("--tt-tint", item.color);
        if (selected2 && selected2 !== item && (!selected2.children.length || !categoryMatches(selected2.tag, item.tag))) part.addClass("is-muted");
      }
      line.createSpan({ text: selected2 ? amount(selected2[field2], total) : unit === "blocks" ? amount(total, total) : clock(total) });
    };
    if (categories.length) {
      if (selected2) panel.createDiv({ cls: "tasktime-insight-caption", text: "Highlighting " + selected2.name });
      strip("Selected", "minutes", current.scheduled);
      strip("Previous", "previous", previous.scheduled);
    }
    this.history.draw(panel, context, periods, this.request.days, current, previous, selected2, unit, amount);
    if (!data.activityColorsEnabled || !data.activityColors.length) panel.createDiv({
      cls: "tasktime-insight-caption",
      text: "Enable activity colors in Categories to group entries by tag."
    });
    if (!categories.length) panel.createDiv({ cls: "tasktime-hint", text: "No scheduled time in either period." });
    else {
      const labels = panel.createDiv({ cls: "tasktime-insight-row tasktime-insight-caption" });
      for (const text of ["Category", "Selected", "Previous", "Change"]) labels.createSpan({ text });
    }
    for (const [index, item] of categories.entries()) {
      const parent = categories.find((group) => group.children.includes(item));
      const grouped = item.children.length > 0;
      const expanded = grouped ? this.groups.has(item.tag) : this.expanded === item.tag;
      const button = panel.createEl("button", { cls: "tasktime-insight-row", attr: {
        "aria-expanded": String(expanded),
        "data-tt-nav": "insight-row-" + index
      } });
      if (parent) {
        button.addClass("is-subcategory");
        button.style.setProperty("--tt-level", String(parent.tag.split("/").length - 2));
      }
      button.title = item.name + " \xB7 " + duration(item.minutes) + " vs " + duration(item.previous);
      button.createSpan({ text: (grouped ? expanded ? "\u25BE " : "\u25B8 " : "") + item.name });
      button.createSpan({ text: amount(item.minutes, current.scheduled) });
      button.createSpan({ text: amount(item.previous, previous.scheduled) });
      button.createSpan({ text: delta(item.minutes, item.previous, current.scheduled, previous.scheduled) });
      if (item.color) button.style.setProperty("--tt-tint", item.color);
      if (selected2 === item) button.addClass("is-highlighted");
      button.onclick = () => {
        this.highlight = expanded ? void 0 : item.tag;
        if (grouped && expanded && categoryMatches(item.tag, this.expanded)) this.expanded = void 0;
        if (!grouped) this.expanded = expanded ? void 0 : item.tag;
        else if (expanded) this.groups.delete(item.tag);
        else this.groups.add(item.tag);
        context.render();
      };
      if (grouped || !expanded) continue;
      const list2 = panel.createDiv({ cls: "tasktime-insight-list" });
      if (parent) list2.createEl("strong", { text: "Share of " + parent.name + " \xB7 " + (parent.minutes ? pct(item.minutes, parent.minutes) + "%" : "\u2014") + " \xB7 Previous " + (parent.previous ? pct(item.previous, parent.previous) + "%" : "\u2014") });
      const show = (summary, label) => {
        const entries = summary.entries.get(item.tag);
        if (!(entries == null ? void 0 : entries.length)) return;
        list2.createEl("strong", { text: label });
        for (const { day, activity, minutes } of entries) {
          const row = list2.createDiv();
          row.createSpan({ text: short2.format(parseKey(day)) + " \xB7 " + toTime(activity.start) });
          row.createSpan({ text: displayTaskName(activity.name, context.priorityTags, activity.plainBullet, current.rules) });
          row.createSpan({ text: duration(minutes) });
        }
      };
      show(current, "Selected");
      show(previous, "Previous");
    }
    panel.createDiv({ cls: "tasktime-insight-caption", text: unit === "percent" ? "Scheduled and unplanned use capacity. Category shares use scheduled time. Change is in percentage points." : unit === "blocks" ? "Blocks use scheduled minutes divided by block length, including fractional blocks." : "Select a category to see its scheduled activities in both periods." });
  }
};

// src/ui/planner/mobile-navigation.ts
var import_obsidian28 = require("obsidian");
function bindDateSwipe(nav, move) {
  let start;
  let suppress = false;
  nav.addEventListener("pointerdown", (event) => {
    suppress = false;
    start = event.pointerType === "touch" && event.isPrimary ? event : void 0;
  });
  nav.addEventListener("pointermove", (event) => {
    if (!start || start.pointerId !== event.pointerId || Math.abs(event.clientX - start.clientX) < 10) return;
    suppress = true;
    try {
      nav.setPointerCapture(event.pointerId);
    } catch (e) {
    }
  });
  nav.addEventListener("pointercancel", () => {
    start = void 0;
  });
  nav.addEventListener("pointerup", (event) => {
    if (!start || start.pointerId !== event.pointerId) return;
    const step = periodSwipe(event.clientX - start.clientX, event.clientY - start.clientY, event.timeStamp - start.timeStamp);
    start = void 0;
    if (step) {
      event.preventDefault();
      move(step);
    }
  });
  nav.addEventListener("click", (event) => {
    if (suppress && event.detail) {
      event.preventDefault();
      event.stopImmediatePropagation();
    }
    suppress = false;
  }, true);
}
function mobileScreen(app, root, onChange) {
  let active3;
  function toggle() {
    if (active3) {
      active3.close();
      return;
    }
    const parent = root.parentElement;
    if (!parent) return;
    const sibling = root.nextSibling;
    const sheet = new import_obsidian28.Modal(app);
    sheet.onOpen = () => {
      sheet.modalEl.addClass("tasktime-fullscreen");
      sheet.modalEl.setAttribute("aria-label", "TaskTime");
      sheet.contentEl.appendChild(root);
      onChange();
    };
    sheet.onClose = () => {
      parent.insertBefore(root, (sibling == null ? void 0 : sibling.parentNode) === parent ? sibling : null);
      active3 = void 0;
      onChange();
    };
    active3 = sheet;
    sheet.open();
  }
  return { toggle, get active() {
    return !!active3;
  }, close: () => active3 == null ? void 0 : active3.close() };
}

// src/ui/planner/week-display.ts
var import_obsidian29 = require("obsidian");
function deviceDayCount(data) {
  return import_obsidian29.Platform.isMobile ? data.mobileWeekDaysShown : data.weekDaysShown;
}
function weekStep(data) {
  const count = deviceDayCount(data);
  return count === "workweek" ? 7 : count;
}
function displayedWeekDays(date, data, pageStart) {
  const count = deviceDayCount(data);
  if (pageStart && count !== "workweek" && count < 7) {
    return Array.from({ length: count }, (_, index) => addDays(pageStart, index));
  }
  return visibleWeekDays(date, { weekStartsOn: data.weekStartsOn, weekDaysShown: count, weekendDays: data.weekendDays });
}

// src/ui/planner/block-map.ts
var shortDate = new Intl.DateTimeFormat(void 0, { weekday: "short", day: "numeric" });
function drawBlockMap(root, plans, rows2, today, minute2, duration2, from, to, format) {
  const span = to - from;
  const clock = (time) => time === 1440 && format === "24h" ? "24:00" : formatClock(time, format);
  const head = root.createDiv({ cls: "tasktime-map-header" });
  head.createSpan({ text: clock(from) });
  head.createSpan({ cls: "tasktime-map-booked", text: "Booked" });
  head.createSpan({ cls: "tasktime-map-free", text: "Free" });
  head.createSpan({ text: clock(to) });
  const list2 = root.createDiv({ cls: "tasktime-map-days", attr: { role: "group", "aria-label": "Blocks by date" } });
  const balances = new Map(rows2.map((row) => [row.day, row]));
  let current;
  for (const [day, plan] of plans) {
    const row = balances.get(day);
    const availability = row ? formatBlocks(row.available) + " free of " + formatBlocks(row.remaining) + " left" : "Elapsed";
    const line = list2.createDiv({ cls: "tasktime-map-day", attr: {
      title: day + " \xB7 " + availability,
      role: "img",
      "aria-label": day + " \xB7 " + availability
    } });
    if (day === today) {
      current = line;
      line.addClass("is-today");
    }
    if (plans.size > 1) line.createSpan({ cls: "tasktime-map-date", text: shortDate.format(parseKey(day)) });
    const track = line.createDiv({ cls: "tasktime-map-track" });
    track.style.setProperty("--tt-slot", 100 * duration2 / span + "%");
    const slots = bookedSlots(plan, duration2, from, to);
    for (let i = 0; i < slots.length; ) {
      if (!slots[i]) {
        i++;
        continue;
      }
      const start = i * duration2;
      while (slots[i]) i++;
      const run = track.createSpan({ cls: "tasktime-map-run" });
      run.style.setProperty("--tt-start", 100 * start / span + "%");
      run.style.setProperty("--tt-end", 100 * Math.min(span, i * duration2) / span + "%");
    }
    const passed = day < today ? span : day > today ? 0 : Math.min(span, Math.max(0, minute2 - from));
    if (passed) track.style.setProperty("--tt-passed", 100 * passed / span + "%");
    if (day === today && minute2 >= from && minute2 < to) track.addClass("has-now");
    if (plans.size > 1) line.createSpan({ cls: "tasktime-map-balance", text: row ? formatBlocks(row.available) : "\u2013" });
  }
  if (plans.size > 1) {
    list2.setAttribute("tabindex", "0");
    if (current) list2.scrollTop = current.offsetTop - list2.clientHeight / 2;
  }
}

// src/ui/planner/time-strip.ts
function stripTime(minutes) {
  return minutes === 0 ? "0h" : formatDuration(minutes).replace("hr", "h");
}
function blockPosition(blocks) {
  return blocks.current === null ? blocks.completedSlots + "/" + blocks.slots + " blocks" : "Block " + blocks.current + "/" + blocks.slots;
}
function drawTimeBreakdown(root, blocks, scheduled, available) {
  const remaining = blocks.minutes - blocks.elapsed;
  const totals = root.createDiv({ cls: "tasktime-block-totals" });
  for (const [key3, label, minutes] of [
    ["capacity", "Capacity", blocks.minutes],
    ["elapsed", "Elapsed", blocks.elapsed],
    ["remaining", "Remaining", remaining],
    ["scheduled", "Scheduled", scheduled],
    ["ahead", "Scheduled ahead", remaining - available],
    ["available", "Available", available]
  ]) {
    const item = totals.createDiv({ cls: "tasktime-block-" + key3 });
    item.createSpan({ text: label });
    item.createEl("strong", { text: stripTime(minutes) });
  }
}

// src/ui/planner/block-summary.ts
function drawBlockSummary(root, mode, date, today, nowMin, data, getPlan, displayedDays, expanded, onToggle) {
  const duration2 = viewBlockDuration(data, mode);
  if (!duration2) return;
  const calendarWeek = mode === "week" && data.weekBlockScope !== "displayed";
  const excludeWeekends = mode === "week" && data.weekBlockScope === "workweek";
  const period = calendarWeek ? weekDays(displayedDays[0], data.weekStartsOn) : displayedDays;
  const days = excludeWeekends ? period.filter((day) => !isWeekend(day, data.weekendDays)) : period;
  const hours4 = timeBlockHours(data, mode);
  if (!days.length) return;
  const plans = new Map(days.map((day) => [day, getPlan(day)]));
  const blocks = periodBlocks(days, today, nowMin, duration2, (day) => {
    var _a;
    return (_a = plans.get(day)) != null ? _a : [];
  }, hours4);
  const { rows: rows2, remaining, available, elapsed: elapsed2, minutes, current, slots, total } = blocks;
  const free = availableMinutes(plans, today, nowMin, hours4);
  const percent2 = Math.floor(100 * elapsed2 / minutes);
  const periodLabel = { day: "Day", week: "Week" }[mode];
  const label = excludeWeekends ? periodLabel + " \xB7 Exclude weekends" : calendarWeek ? "Full calendar week" : periodLabel;
  const ordinal2 = blockPosition(blocks);
  const capacity = current === null || slots === total ? "" : ` \xB7 ${formatBlocks(total)} blocks of capacity`;
  const scope = mode === "week" && !calendarWeek ? "Displayed days" : label;
  const schedule = periodSchedule(plans.values(), duration2, hours4);
  const panel = root.createEl("details", { cls: "tasktime-block-panel" });
  const { from, to } = visibleHours(hours4);
  const left = stripTime(free) + " available";
  panel.open = expanded;
  const group = panel.createEl("summary", { cls: "tasktime-block-summary", attr: { "data-tt-nav": "time-strip" } });
  group.onclick = (event) => {
    event.preventDefault();
    onToggle(!panel.open);
  };
  group.createSpan({ cls: "tasktime-block-ordinal", text: ordinal2 });
  group.createEl("progress", { cls: "tasktime-block-progress", attr: {
    max: String(minutes),
    value: String(elapsed2),
    "aria-label": `${label} elapsed`,
    "aria-valuetext": `${percent2}% elapsed`
  } });
  group.createSpan({ cls: "tasktime-block-left", text: left });
  group.setAttribute("aria-description", [scope, ordinal2 + capacity, left, String(percent2) + "% elapsed"].join(" \xB7 "));
  panel.createDiv({ cls: "tasktime-block-percent", text: String(percent2) + "% elapsed" });
  drawTimeBreakdown(panel, blocks, schedule.scheduledMinutes, free);
  const map = panel.createDiv({ cls: "tasktime-block-map" });
  if (expanded) drawBlockMap(map, plans, rows2, today, nowMin, duration2, from, to, data.clockFormat);
  panel.createDiv({ cls: "tasktime-block-count-label", text: "Block counts" });
  const stats = panel.createDiv({ cls: "tasktime-block-stats" });
  const metric = (key3, title, value, short6) => {
    const item = stats.createDiv();
    item.createSpan({ cls: "tasktime-metric-name", text: title });
    item.createSpan({ cls: "tasktime-metric-short", text: short6, attr: { "aria-hidden": "true" } });
    item.createEl("strong", { cls: "tasktime-stat-" + key3, text: value });
  };
  metric("elapsed", "Elapsed", formatBlocks(elapsed2 / duration2), "Past");
  metric("remaining", "Remaining", formatBlocks(remaining), "Left");
  metric("scheduled", "Scheduled", formatBlocks(schedule.scheduledBlocks), "Booked");
  metric("available", "Available", formatBlocks(available), "Free");
  metric("completed", "Tasks done", schedule.completed + "/" + schedule.tasks, "Done");
  if (current !== null) {
    const start = from + Math.floor((nowMin - from) / duration2) * duration2;
    const end = Math.min(to, start + duration2);
    const endText = end === 1440 && data.clockFormat === "24h" ? "24:00" : formatClock(end, data.clockFormat);
    panel.createDiv({ cls: "tasktime-block-window", text: "Current block \xB7 " + formatClock(start, data.clockFormat) + "\u2013" + endText + " \xB7 " + formatDuration(end - nowMin) + " left" });
  }
  const range3 = (hours4 == null ? void 0 : hours4.hideOutsideHours) ? formatClock(configuredHours(hours4).from, data.clockFormat) + "\u2013" + formatClock(configuredHours(hours4).to, data.clockFormat) : "24 hours";
  panel.createEl("small", { cls: "tasktime-block-scope", text: [scope, range3, duration2 + "m blocks", formatBlocks(total) + " total"].join(" \xB7 ") });
  const details = rows2.map((row) => `${row.day} \xB7 ${formatBlocks(row.available)} free of ${formatBlocks(row.remaining)} left`);
  if (hours4 == null ? void 0 : hours4.hideOutsideHours) details.unshift(`Day hours \xB7 ${formatClock(configuredHours(hours4).from, data.clockFormat)}\u2013${formatClock(configuredHours(hours4).to, data.clockFormat)}`);
  plannerTooltip(group, [`${scope} \xB7 ${ordinal2}${capacity} \xB7 ${percent2}% elapsed \xB7 ${duration2}-minute blocks`, ...details].join("\n"));
}
function drawDaySlices(root, data, plan, minute2, expanded, onToggle) {
  const duration2 = viewBlockDuration(data, "day");
  if (!duration2) return;
  const slices = daySlices(data.daySliceSchedule, plan, duration2, minute2, timeBlockHours(data, "day"));
  const active3 = slices.find((slice) => slice.current !== null);
  const panel = root.createEl("details", { cls: "tasktime-slices" });
  panel.open = expanded;
  panel.ontoggle = () => {
    if (panel.isConnected) onToggle(panel.open);
  };
  panel.createEl("summary", { text: active3 ? `${active3.name} \xB7 ${formatBlocks(active3.available)} free of ${formatBlocks(active3.remaining)} left` : "Day slices" });
  const list2 = panel.createDiv({ cls: "tasktime-slice-list" });
  for (const slice of slices) {
    const row = list2.createDiv({ cls: "tasktime-slice" });
    if (slice === active3) row.setAttribute("aria-current", "time");
    row.createSpan({ text: slice.name });
    const past = minute2 !== null && slice.end <= minute2;
    row.createSpan({ text: past ? "Elapsed" : `${formatBlocks(slice.available)} free of ${formatBlocks(slice.remaining)} left` });
    const range3 = slice.total ? `Blocks ${slice.first}\u2013${slice.last}` : "No block starts here";
    row.createEl("small", { text: `${formatClock(slice.start, data.clockFormat)}\u2013${formatClock(slice.end, data.clockFormat)} \xB7 ${range3}` });
  }
}

// src/ui/timer-options.ts
var import_obsidian30 = require("obsidian");
function timerOptions(root, plugin, initial, editStart = false) {
  var _a;
  let minute2 = initial.start;
  if (editStart) {
    const start = new import_obsidian30.Setting(root).setName("Start time").setClass("tasktime-timer-option");
    start.addText((field2) => {
      var _a2, _b;
      field2.inputEl.type = "time";
      field2.inputEl.setAttribute("aria-label", "Start time");
      field2.setValue(toTime(minute2)).onChange((value) => {
        minute2 = toMinutes(value);
        paint();
      });
      const setStart = (value) => {
        minute2 = value;
        field2.setValue(toTime(value));
        paint();
      };
      const scheduled = (_b = (_a2 = initial.scheduled) == null ? void 0 : _a2.start) != null ? _b : initial.start;
      start.controlEl.addClass("tasktime-start-controls");
      start.addButton((button) => {
        button.setButtonText("Activity start").setTooltip("Restore " + formatClock(scheduled, plugin.data.clockFormat));
        button.buttonEl.onclick = () => setStart(scheduled);
      });
      start.addButton((button) => {
        button.setButtonText("Now");
        button.buttonEl.onclick = () => setStart(timerStart(/* @__PURE__ */ new Date()).start);
      });
    });
  }
  const data = plugin.data;
  let limit = (_a = initial.limit) != null ? _a : Math.ceil((initial.deadline - initial.started) / 6e4);
  let stopNext = !!initial.stopNext;
  const hint = root.createDiv({ cls: "tasktime-timer-hint" });
  const valid = () => Number.isInteger(limit) && limit >= MIN_ACTIVITY && limit <= 1440;
  function paint() {
    var _a2;
    const now = /* @__PURE__ */ new Date();
    const actual = editStart ? timerStart(now, minute2) : initial;
    const r = { ...initial, start: actual.start, started: actual.started, deadline: timerDeadline(actual.started, limit) };
    const plan = (_a2 = plugin.timerSchedule(r.day)) != null ? _a2 : [];
    const error = !valid() ? "Enter 10\u20131440 whole minutes." : editStart ? timerStartError(r, plan, now) : void 0;
    if (error) {
      hint.setText(error);
      return error;
    }
    const next = nextActivity(r, plan);
    const fmt = (minute3) => formatClock(minute3, data.clockFormat);
    const deadline = r.deadline;
    const end = new Date(deadline);
    const cutoff = dateKey(end) === r.day ? fmt(end.getHours() * 60 + end.getMinutes()) : "midnight";
    const summary = next ? "Next \xB7 " + displayTaskName(
      next.task.name,
      effectivePriorityTags(data),
      !!next.task.plainBullet,
      enabledActivityColors(data)
    ) + " at " + fmt(next.task.start) + " \xB7 " + formatDuration(next.task.start - r.start) + " from start" : "No later activities today";
    const planned = stopNext && next && next.at < deadline;
    const elapsed2 = Math.floor((now.getTime() - r.started) / 6e4);
    const progress = editStart && elapsed2 > 0 ? formatDuration(elapsed2) + " elapsed \xB7 " : "";
    hint.setText(progress + summary + "\n" + (planned ? next.task.start - r.start < MIN_ACTIVITY ? "Stops for review \xB7 Under 10 minutes" : "Saves at " + fmt(next.task.start) : "Stops for review at " + cutoff));
  }
  new import_obsidian30.Setting(root).setName(timerLabels.maximum).setClass("tasktime-timer-option").addText((field2) => {
    field2.inputEl.type = "number";
    field2.inputEl.min = "10";
    field2.inputEl.max = "1440";
    field2.inputEl.setAttribute("aria-label", "Maximum duration (min)");
    field2.setValue(String(limit)).onChange((value) => {
      limit = Number(value);
      paint();
    });
  });
  new import_obsidian30.Setting(root).setName(timerLabels.stopNext).setClass("tasktime-timer-option").addToggle((toggle) => {
    toggle.setValue(stopNext).onChange((value) => {
      stopNext = value;
      paint();
    });
  });
  paint();
  return () => {
    const error = paint();
    if (error) {
      new import_obsidian30.Notice(error);
      return;
    }
    return { limit, stopNext, ...editStart ? { minute: minute2 } : {} };
  };
}

// src/ui/planner/category-browser.ts
var import_obsidian31 = require("obsidian");
function choiceKeys(search, list2) {
  const visible = () => Array.from(list2.querySelectorAll("button[title]"));
  search.onkeydown = (e) => {
    var _a, _b;
    if (e.isComposing || e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      (_a = visible()[0]) == null ? void 0 : _a.focus();
    } else if (e.key === "Enter" && search.value.trim()) {
      e.preventDefault();
      const results = visible();
      if (!e.repeat && results.length === 1) results[0].click();
      else (_b = results[0]) == null ? void 0 : _b.focus();
    }
  };
  list2.onkeydown = (e) => {
    var _a, _b;
    if (list2.classList.contains("is-ordering") || e.altKey || e.metaKey || e.ctrlKey) return;
    const buttons = visible();
    const index = buttons.findIndex((button) => button === e.target);
    if (index < 0) return;
    const inTree = list2.classList.contains("is-browsing");
    if (inTree && (e.key === "ArrowLeft" || e.key === "ArrowRight")) {
      e.preventDefault();
      const toggle = buttons[index].previousElementSibling;
      if ((toggle == null ? void 0 : toggle.instanceOf(HTMLElement)) && toggle.getAttribute("aria-expanded") === String(e.key === "ArrowLeft")) {
        toggle.click();
        (_a = visible()[index]) == null ? void 0 : _a.focus();
      }
      return;
    }
    const columns = inTree ? 1 : list2.ownerDocument.defaultView.getComputedStyle(list2).gridTemplateColumns.split(" ").length;
    const targets = /* @__PURE__ */ new Map([
      ["ArrowUp", index - columns],
      ["ArrowDown", index + columns],
      ["ArrowLeft", index - 1],
      ["ArrowRight", index + 1],
      ["Home", 0],
      ["End", buttons.length - 1]
    ]);
    const target = targets.get(e.key);
    if (target === void 0) return;
    e.preventDefault();
    e.stopPropagation();
    if (target < 0 && e.key === "ArrowUp") search.focus();
    else (_b = buttons[target]) == null ? void 0 : _b.focus();
  };
  return visible;
}
function categoryBrowser(root, rules, data, select, startInTree = false) {
  const toolbar = root.createDiv({ cls: "tasktime-quick-toolbar" });
  const tree = categoryTree(rules);
  const parents = new Map(tree.map(({ rule, ancestors }) => [rule, ancestors.map(categoryLabel).join(" / ")]));
  const searchIndex = new Map(tree.map(({ rule }) => [rule, (categoryLabel(rule) + " " + parents.get(rule) + " " + rule.tag).toLowerCase()]));
  const matches = (rule, query) => query.toLowerCase().split(/[\s/›]+/).every((part) => {
    var _a;
    return (_a = searchIndex.get(rule)) == null ? void 0 : _a.includes(part);
  });
  const search = toolbar.createEl("input", {
    type: "search",
    placeholder: "Search all categories",
    attr: { "aria-label": "Search all categories" }
  });
  const nav = root.createDiv({ cls: "tasktime-quick-nav" });
  const caption = nav.createSpan({ attr: { role: "status" } });
  const browse = nav.createEl("button", { type: "button" });
  const list2 = root.createDiv({ cls: "tasktime-category-picker" });
  const empty = root.createDiv({ cls: "tasktime-hint", attr: { role: "status" } });
  let browsing = startInTree;
  const expanded = /* @__PURE__ */ new Set();
  const visible = choiceKeys(search, list2);
  search.oninput = renderChoices;
  function identity(host, rule) {
    host.style.setProperty("--tt-tint", rule.color);
    const badge = host.createSpan({ cls: "tasktime-quick-badge", attr: { "aria-hidden": "true" } });
    addCategoryIcon(badge, rule.icon);
    const label = host.createSpan({ cls: "tasktime-quick-name", text: categoryLabel(rule) });
    const parent = parents.get(rule);
    if (parent && !host.classList.contains("tasktime-quick-leaf")) label.createEl("small", { text: parent });
  }
  function option(host, rule) {
    const { tag } = rule;
    const button = host.createEl("button", { attr: { title: tag } });
    if (host !== list2) button.addClass("tasktime-quick-leaf");
    identity(button, rule);
    const parent = parents.get(rule);
    if (parent) button.setAttribute("aria-label", parent + " / " + categoryLabel(rule));
    button.onclick = () => select(rule);
  }
  const shortcuts = () => quickCategories(rules, data.quickCategoryOrder, data.hiddenQuickCategories);
  browse.onclick = () => {
    if (!search.value.trim()) browsing = !browsing;
    search.value = "";
    renderChoices();
  };
  function renderChoices() {
    const query = search.value.trim();
    const inTree = browsing && !query;
    list2.empty();
    list2.toggleClass("is-browsing", inTree);
    browse.setText(query ? "Clear search" : browsing ? "Favorites" : "All categories (" + rules.length + ")");
    if (inTree) {
      caption.setText("All categories");
      for (const { rule, children, ancestors } of tree) {
        if (ancestors.some((parent) => !expanded.has(parent))) continue;
        const row = list2.createDiv({ cls: "tasktime-quick-branch" });
        row.style.setProperty("--tt-depth", String(ancestors.length));
        if (children.length) {
          const open = expanded.has(rule);
          const toggle = row.createEl("button", { type: "button", attr: {
            "aria-expanded": String(open),
            "aria-label": (open ? "Collapse " : "Expand ") + categoryLabel(rule)
          } });
          (0, import_obsidian31.setIcon)(toggle, open ? "chevron-down" : "chevron-right");
          toggle.onclick = () => {
            var _a;
            const scroll = list2.scrollTop;
            if (open) expanded.delete(rule);
            else expanded.add(rule);
            renderChoices();
            list2.scrollTop = scroll;
            const focus = (_a = visible().find((item) => item.title === rule.tag)) == null ? void 0 : _a.previousElementSibling;
            if (focus == null ? void 0 : focus.instanceOf(HTMLElement)) focus.focus({ preventScroll: true });
          };
        } else row.createSpan();
        option(row, rule);
        if (children.length) row.createSpan({ text: String(children.length) });
      }
    } else {
      const choices = query ? tree.map((item) => item.rule).filter((rule) => matches(rule, query)).sort((a, b) => Number(categoryLabel(b).toLowerCase() === query.toLowerCase()) - Number(categoryLabel(a).toLowerCase() === query.toLowerCase())) : shortcuts();
      caption.setText(query ? choices.length + (choices.length === 1 ? " result" : " results") : "Favorites");
      for (const rule of choices) option(list2, rule);
    }
    empty.hidden = !!list2.childElementCount || !rules.length;
    empty.setText(query ? "No matching categories" : "Search or browse all categories. Manage favorites in Quick Add \u2192 Customize.");
    list2.scrollTop = 0;
  }
  return {
    search,
    toolbar,
    nav,
    list: list2,
    empty,
    parents,
    matches,
    identity,
    renderChoices,
    showFavorites: () => {
      browsing = false;
    }
  };
}

// src/ui/planner/category-picker.ts
var import_obsidian32 = require("obsidian");
function pickCategory(plugin, rules, day, start, duration2, openEditor, clearPreview) {
  showPicker(plugin, rules, { day, start, duration: duration2, openEditor, clearPreview });
}
function showPicker(plugin, rules, choice) {
  var _a;
  let timer = "recording" in choice ? choice : void 0;
  const slot = "day" in choice ? choice : void 0;
  const picker = new import_obsidian32.Modal(plugin.app);
  let release;
  let closed = false;
  let suggest;
  const cleanup = () => {
    suggest == null ? void 0 : suggest.destroy();
    closed = true;
    release == null ? void 0 : release();
    if (slot) queueMicrotask(slot.clearPreview);
  };
  picker.onClose = cleanup;
  const handoff = () => {
    if (closed) return;
    cleanup();
    picker.containerEl.removeClass("tasktime-sheet-host");
    picker.modalEl.removeClass("tasktime-quick-modal", "tasktime-sheet");
    picker.contentEl.removeClass("tasktime-quick-sheet", "tasktime-quick-desktop", "is-arranging");
    return picker;
  };
  const root = picker.contentEl;
  const mobile = mobileUI(root.ownerDocument);
  root.addClass("tasktime-dialog");
  if (mobile) root.addClass("tasktime-quick-sheet");
  else {
    picker.modalEl.addClass("tasktime-quick-modal");
    root.addClass("tasktime-quick-desktop");
  }
  const switchable = slot && plugin.data.activityTimerEnabled && !plugin.activityTimer.active && currentFreeSlot(slot, plugin.timerSchedule(slot.day), /* @__PURE__ */ new Date());
  const heading2 = slot ? "Quick Add" : timerLabels.setup;
  picker.setTitle(heading2);
  const clock = (minute2) => formatClock(minute2, plugin.data.clockFormat);
  const modes = switchable && root.createDiv({
    cls: "tasktime-quick-modes",
    attr: { role: "group", "aria-label": "Activity mode" }
  });
  let schedule;
  if (slot) {
    const { day, start, duration: duration2 } = slot;
    schedule = root.createEl("p", { text: [day, clock(start) + "\u2013" + clock(start + duration2), formatDuration(duration2)].join(" \xB7 ") });
  }
  let event = newEntryType(plugin.data) === "event";
  if (plugin.data.timedTaskFormat === "mixed") {
    new import_obsidian32.Setting(root).setClass("tasktime-primary-field").setName("Type").addDropdown((dd) => dd.addOption("task", "Task").addOption("event", "Event").setValue(event ? "event" : "task").onChange((value) => {
      event = value === "event";
    }));
  }
  let title = "";
  let saveButton;
  const nameLabel = timer && !rules.length ? "Name" : "Name (Optional)";
  const nameRow = new import_obsidian32.Setting(root).setClass("tasktime-quick-activity").setName(nameLabel);
  nameRow.settingEl.addClass("tasktime-primary-field");
  nameRow.addText((field2) => {
    field2.inputEl.setAttribute("aria-label", nameLabel);
    const update = (value) => {
      title = value.trim();
      saveButton == null ? void 0 : saveButton.setDisabled(!title);
    };
    field2.setPlaceholder(timer && !rules.length ? "Activity name" : "Use category name").onChange(update);
    suggest = new NoteLinkSuggest(plugin.app, field2.inputEl, update, () => slot ? plugin.notePath(slot.day) : "");
  });
  const fields3 = root.createDiv({ cls: "tasktime-quick-timer-options" });
  fields3.hidden = !timer;
  let options = timer && timerOptions(fields3, plugin, timer.recording);
  function begin(name) {
    if (!timer) return;
    if (!name) {
      new import_obsidian32.Notice(rules.length ? "Enter a name or choose a category." : "Enter an activity name.");
      return;
    }
    const chosen = options == null ? void 0 : options();
    if (!chosen) return;
    timer.start(name, event, chosen.limit, chosen.stopNext, handoff);
  }
  if (slot && modes && schedule) {
    const modeButton = (label, icon, pressed) => {
      const button = modes.createEl("button", { type: "button", attr: { "aria-pressed": String(pressed) } });
      (0, import_obsidian32.setIcon)(button.createSpan(), icon);
      button.createSpan({ text: label });
      return button;
    };
    const plan = modeButton("Schedule", "calendar-clock", true);
    const track = modeButton("Timer", "timer", false);
    const switchMode = (setup) => {
      var _a2;
      if (closed) return;
      const panel = picker.modalEl;
      const before = panel.offsetHeight;
      timer = setup;
      plan.setAttribute("aria-pressed", String(!timer));
      track.setAttribute("aria-pressed", String(!!timer));
      schedule.hidden = !!timer;
      fields3.hidden = !timer;
      fields3.empty();
      options = timer && timerOptions(fields3, plugin, timer.recording);
      submit.setButtonText(timer ? timerLabels.start : "Open editor");
      submit.buttonEl.toggleClass("mod-cta", !!timer);
      if (saveButton) saveButton.buttonEl.hidden = !!timer;
      footerActions.settingEl.toggleClass("tasktime-quick-actions", !timer);
      updateHint();
      const after = panel.offsetHeight;
      if (before !== after && ((_a2 = panel.ownerDocument.defaultView) == null ? void 0 : _a2.matchMedia("(prefers-reduced-motion: no-preference)").matches)) {
        panel.animate([{ height: before + "px" }, { height: after + "px" }], { duration: 150, easing: "ease-out" });
      }
    };
    plan.onclick = () => {
      if (timer) switchMode();
    };
    track.onclick = async () => {
      if (closed || timer || root.inert) return;
      root.inert = actions.inert = true;
      try {
        await plugin.activityTimer.quickAdd(slot, switchMode);
      } catch (e) {
        new import_obsidian32.Notice("Could not prepare the timer. Try again.");
      } finally {
        root.inert = actions.inert = false;
        if (!closed) track.focus({ preventScroll: true });
      }
    };
  }
  const mobileSearch = mobile && rules.length > 0;
  const browser = mobileSearch ? root.createDiv({ cls: "tasktime-mobile-categories" }) : root;
  const { search, toolbar, nav, list: list2, empty, parents, matches, identity, renderChoices, showFavorites } = categoryBrowser(browser, rules, plugin.data, (rule) => {
    const name = title ? withCategory(title, rule.tag, rules) : categoryTitle(rule);
    if (timer) begin(name);
    else scheduleEntry(name);
  });
  const arrange = toolbar.createEl("button", { text: "Customize", type: "button" });
  const timerHelp = root.createDiv({ cls: "tasktime-quick-help", text: timerLabels.categoryStart });
  list2.before(timerHelp);
  function scheduleEntry(name) {
    var _a2;
    if (!slot || closed || timer || root.inert || actions.hidden) return;
    if (!name) {
      (_a2 = nameRow.controlEl.querySelector("input")) == null ? void 0 : _a2.focus();
      new import_obsidian32.Notice("Enter an activity name or choose a category.");
      return;
    }
    picker.close();
    void plugin.addActivity(slot.day, { name, start: slot.start, duration: slot.duration, plainBullet: event });
  }
  const dock = mobile ? root.createDiv({ cls: "tasktime-quick-dock" }) : root;
  const actions = dock.createDiv();
  function updateHint() {
    timerHelp.hidden = !timer || !rules.length;
  }
  const draw = () => {
    updateHint();
    toolbar.hidden = nav.hidden = !rules.length;
    arrange.hidden = false;
    actions.hidden = false;
    list2.removeClass("is-ordering");
    renderChoices();
  };
  arrange.onclick = () => {
    const priorQuery = search.value;
    const onkey = search.onkeydown;
    search.value = "";
    timerHelp.hidden = nav.hidden = actions.hidden = arrange.hidden = empty.hidden = true;
    root.addClass("is-arranging");
    picker.setTitle("Customize Quick Add");
    list2.removeClass("is-browsing");
    list2.addClass("is-ordering");
    list2.empty();
    const rows2 = [];
    const ordered = quickCategories(rules, plugin.data.quickCategoryOrder);
    const initialOrder = ordered.slice();
    let useDefault = false;
    const positions = /* @__PURE__ */ new Map();
    const shown = new Set(quickCategories(rules, [], plugin.data.hiddenQuickCategories));
    const summary = toolbar.createDiv({ cls: "tasktime-quick-summary" });
    const count = summary.createSpan({ attr: { role: "status" } });
    const bulk = summary.createEl("button", { type: "button" });
    const checks = /* @__PURE__ */ new Map();
    const favorites = list2.createDiv({ cls: "tasktime-quick-group", text: "Favorites" });
    const others = list2.createDiv({ cls: "tasktime-quick-group", text: "Other categories" });
    const favoriteRows = () => rows2.filter((row, i) => shown.has(ordered[i]) && !row.hidden);
    const update = () => {
      const query = search.value.trim();
      count.setText(shown.size + " of " + ordered.length + " favorites");
      let rank = 0;
      const groups = [[], []];
      for (const [i, rule] of ordered.entries()) {
        const position = positions.get(rule);
        const row = rows2[i];
        const favorite = shown.has(rule);
        row.hidden = !matches(rule, query);
        groups[favorite ? 0 : 1].push(row);
        position.hidden = !favorite || !!query;
        row.querySelector("button").hidden = position.hidden;
        if (position.hidden) continue;
        if (position.length !== shown.size) {
          position.empty();
          for (let i2 = 1; i2 <= shown.size; i2++) position.createEl("option", { text: String(i2) });
        }
        position.value = String(++rank);
      }
      favorites.hidden = groups[0].every((row) => row.hidden);
      others.hidden = groups[1].every((row) => row.hidden);
      empty.hidden = !favorites.hidden || !others.hidden;
      empty.setText("No matching categories");
      list2.append(favorites, ...groups[0], others, ...groups[1]);
      bulk.setText(shown.size ? "Remove all" : "Add all");
      bulk.hidden = !!query;
    };
    search.oninput = () => {
      update();
      list2.scrollTop = 0;
    };
    search.onkeydown = null;
    bulk.onclick = () => {
      const show = !shown.size;
      for (const [rule, check] of checks) {
        if (show) shown.add(rule);
        else shown.delete(rule);
        check.checked = show;
      }
      update();
    };
    for (const rule of ordered) {
      const row = list2.createDiv({ cls: "tasktime-quick-row" });
      rows2.push(row);
      const parent = parents.get(rule);
      const label = (parent ? parent + " / " : "") + categoryLabel(rule);
      const move = (offset) => {
        const peers = favoriteRows();
        const from = rows2.indexOf(row), to = rows2.indexOf(peers[peers.indexOf(row) + offset]);
        if (to < 0) return;
        ordered.splice(to, 0, ...ordered.splice(from, 1));
        rows2.splice(to, 0, ...rows2.splice(from, 1));
        useDefault = false;
        update();
        row.scrollIntoView({ block: "nearest" });
      };
      const grip = orderHandle(row, row, favoriteRows, move);
      grip.setAttribute("aria-label", "Reorder " + label);
      const position = row.createEl("select", { cls: "tasktime-quick-position", attr: { "aria-label": "Position of " + label } });
      positions.set(rule, position);
      position.onchange = () => {
        move(position.selectedIndex - favoriteRows().indexOf(row));
        position.focus({ preventScroll: true });
      };
      const choice2 = row.createEl("label");
      const check = choice2.createEl("input", { type: "checkbox", attr: { "aria-label": "Favorite " + label } });
      identity(choice2, rule);
      (0, import_obsidian32.setIcon)(choice2.createSpan({ cls: "tasktime-quick-star", attr: { "aria-hidden": "true" } }), "star");
      check.checked = shown.has(rule);
      checks.set(rule, check);
      check.onchange = () => {
        if (check.checked) shown.add(rule);
        else shown.delete(rule);
        update();
        check.focus({ preventScroll: true });
      };
    }
    update();
    list2.scrollTop = root.scrollTop = 0;
    const footer = dock.createDiv({ cls: "tasktime-quick-toolbar tasktime-quick-footer" });
    const close = (saved = false) => {
      search.oninput = renderChoices;
      search.onkeydown = onkey;
      search.value = saved ? "" : priorQuery;
      if (saved) showFavorites();
      summary.remove();
      footer.remove();
      root.removeClass("is-arranging");
      picker.setTitle(heading2);
      draw();
      arrange.focus();
    };
    const save = async (tags) => {
      const previous = plugin.data.quickCategoryOrder;
      const previousHidden = plugin.data.hiddenQuickCategories;
      const available = new Set(rules.flatMap((rule) => {
        var _a2;
        return [rule.tag, ...(_a2 = rule.pendingTags) != null ? _a2 : []];
      }).map((tag) => tag.toLowerCase()));
      const unavailable = (tag) => !available.has(tag.toLowerCase());
      const hidden = previousHidden.filter(unavailable);
      const next = [...tags];
      if (tags.length && tags !== previous) {
        for (const [i, tag] of previous.entries()) if (unavailable(tag)) next.splice(i, 0, tag);
      }
      plugin.data.quickCategoryOrder = next;
      plugin.data.hiddenQuickCategories = [...hidden, ...ordered.filter((rule) => !shown.has(rule)).map((rule) => rule.tag)];
      footer.querySelectorAll("button").forEach((button) => button.disabled = true);
      try {
        await plugin.persist();
        close(true);
      } catch (e) {
        plugin.data.quickCategoryOrder = previous;
        plugin.data.hiddenQuickCategories = previousHidden;
        footer.querySelectorAll("button").forEach((button) => button.disabled = false);
        new import_obsidian32.Notice("Could not save Quick Add shortcuts. Please try again.");
      }
    };
    footer.createEl("button", { text: "Use category order" }).onclick = () => {
      const byRule = new Map(ordered.map((rule, index) => [rule, rows2[index]]));
      ordered.splice(0, ordered.length, ...quickCategories(rules, []));
      rows2.splice(0, rows2.length, ...ordered.map((rule) => byRule.get(rule)));
      useDefault = true;
      update();
      list2.scrollTop = root.scrollTop = 0;
    };
    footer.createEl("button", { text: "Cancel" }).onclick = () => close();
    footer.createEl("button", { text: "Save changes", cls: "mod-cta" }).onclick = () => {
      const moved = ordered.some((rule, i) => rule !== initialOrder[i]);
      void save(useDefault ? [] : moved ? ordered.map((rule) => rule.tag) : plugin.data.quickCategoryOrder);
    };
  };
  draw();
  let submit;
  const footerActions = new import_obsidian32.Setting(actions).addButton((button) => button.setButtonText("Cancel").onClick(() => picker.close())).addButton((button) => {
    submit = button;
    if (timer) button.setCta();
    button.setButtonText(timer ? timerLabels.start : "Open editor").onClick(() => {
      if (timer) {
        begin(title);
        return;
      }
      picker.close();
      slot == null ? void 0 : slot.openEditor(event, title);
    });
  });
  if (slot) {
    footerActions.settingEl.addClass("tasktime-quick-actions");
    footerActions.addButton((button) => {
      saveButton = button;
      button.setButtonText("Save").setCta().setDisabled(!title).onClick(() => scheduleEntry(title));
      if (!mobile) button.buttonEl.dataset.shortcut = import_obsidian32.Platform.isMacOS ? "\u2318 Enter" : "Ctrl + Enter";
      button.buttonEl.setAttribute("aria-keyshortcuts", "Meta+Enter Control+Enter");
      button.buttonEl.title = "Save without adding a category";
    });
    picker.modalEl.addEventListener("keydown", (e) => {
      if (closed || timer || actions.hidden || root.inert || e.isComposing || e.defaultPrevented || e.key !== "Enter" || !(e.metaKey || e.ctrlKey) || e.shiftKey || e.altKey) return;
      e.preventDefault();
      e.stopPropagation();
      if (!e.repeat) scheduleEntry(title);
    });
  }
  const initial = rules.length && plugin.data.quickAddFocus === "search" ? search : nameRow.controlEl.querySelector("input");
  if (mobile) release = presentTaskSheet(picker, dock, mobileSearch);
  if (mobileSearch && initial) {
    const host = picker.containerEl;
    host.addClass("tasktime-mobile-quick");
    const revealSearch = pinSearch(root, browser, search);
    const name = nameRow.controlEl.querySelector("input");
    const revealName = () => {
      if (closed || root.ownerDocument.activeElement !== name) return;
      const field2 = name.getBoundingClientRect(), form = root.getBoundingClientRect();
      if (field2.top < form.top || field2.bottom > form.bottom) {
        root.scrollTop += nameRow.settingEl.getBoundingClientRect().top - form.top - 8;
      }
    };
    name.addEventListener("focus", revealName);
    const viewport = (_a = root.ownerDocument.defaultView) == null ? void 0 : _a.visualViewport;
    viewport == null ? void 0 : viewport.addEventListener("resize", revealName);
    viewport == null ? void 0 : viewport.addEventListener("scroll", revealName);
    initial.autofocus = true;
    const win = root.ownerDocument.defaultView;
    const finish = release;
    let frame = 0;
    let interacted = false;
    const stop = () => {
      interacted = true;
    };
    for (const type of ["pointerdown", "keydown", "input"]) host.addEventListener(type, stop, true);
    const settle = () => {
      if (closed || interacted || !root.isConnected || root.inert) return;
      const active3 = root.ownerDocument.activeElement;
      if (active3 !== initial && (active3 === root.ownerDocument.body || host.contains(active3))) {
        initial.focus({ preventScroll: true });
      }
      if (root.ownerDocument.activeElement === search) revealSearch();
      else revealName();
    };
    picker.open();
    initial.focus({ preventScroll: true });
    frame = win.requestAnimationFrame(settle);
    const timerId = win.setTimeout(settle, 300);
    release = () => {
      viewport == null ? void 0 : viewport.removeEventListener("resize", revealName);
      viewport == null ? void 0 : viewport.removeEventListener("scroll", revealName);
      name.removeEventListener("focus", revealName);
      win.cancelAnimationFrame(frame);
      win.clearTimeout(timerId);
      for (const type of ["pointerdown", "keydown", "input"]) host.removeEventListener(type, stop, true);
      host.removeClass("tasktime-mobile-quick");
      finish == null ? void 0 : finish();
    };
    return;
  }
  picker.open();
  initial == null ? void 0 : initial.focus({ preventScroll: true });
}

// src/ui/planner/paint-palette.ts
var import_obsidian33 = require("obsidian");
function paintPicker(plugin, rules, entries, select, reuse) {
  const modal = new import_obsidian33.Modal(plugin.app);
  const root = modal.contentEl;
  const mobile = mobileUI(root.ownerDocument);
  modal.setTitle("Paint activities");
  modal.modalEl.addClass("tasktime-paint-modal");
  root.addClass("tasktime-dialog", mobile ? "tasktime-quick-sheet" : "tasktime-quick-desktop");
  const tabs = root.createDiv({ cls: "tasktime-quick-modes" });
  tabs.hidden = !rules.length;
  const categories = tabs.createEl("button", { type: "button", text: "Categories" });
  const activities = tabs.createEl("button", { type: "button", text: "Activities" });
  const categoryPane = root.createDiv();
  const browser = categoryBrowser(categoryPane, rules, plugin.data, (rule) => {
    modal.close();
    select(rule);
  }, true);
  browser.renderChoices();
  const activityPane = root.createDiv();
  const search = activityPane.createEl("input", {
    type: "search",
    placeholder: "Search activities",
    attr: { "aria-label": "Search activities" }
  });
  const list2 = activityPane.createDiv({ cls: "tasktime-category-picker tasktime-paint-results" });
  const empty = activityPane.createDiv({ cls: "tasktime-hint", attr: { role: "status" } });
  choiceKeys(search, list2);
  const choices = paintChoices(plugin.data, entries).map((choice) => {
    const rule = activityColor(choice.name, rules);
    const label = categoryParts(choice.name, rules).name || rule && categoryLabel(rule) || choice.name;
    const path = rule && [browser.parents.get(rule), categoryLabel(rule)].filter(Boolean).join(" / ");
    const details = [path, choice.event ? "Event" : "Task"].filter(Boolean).join(" \xB7 ");
    return { choice, label, details, rule, keywords: (choice.name + " " + details).toLowerCase() };
  });
  function filter() {
    const words = search.value.toLowerCase().trim().split(/\s+/);
    list2.empty();
    for (const { choice, label, details, rule, keywords } of choices) {
      if (!words.every((word) => keywords.includes(word))) continue;
      const button = list2.createEl("button", { type: "button", attr: { title: choice.name } });
      if (rule) button.style.setProperty("--tt-tint", rule.color);
      const badge = button.createSpan({ cls: "tasktime-quick-badge" });
      if (!rule || !addCategoryIcon(badge, rule.icon)) (0, import_obsidian33.setIcon)(badge, choice.event ? "calendar" : "square-check");
      button.createSpan({ cls: "tasktime-quick-name", text: label }).createEl("small", { text: details });
      button.onclick = () => {
        modal.close();
        reuse(choice);
      };
    }
    list2.scrollTop = 0;
    empty.hidden = !!list2.childElementCount;
    empty.setText(choices.length ? "No matching activities" : "No timed activities in this view.");
  }
  search.oninput = filter;
  const show = (reuse2) => {
    categories.setAttribute("aria-pressed", String(!reuse2));
    activities.setAttribute("aria-pressed", String(reuse2));
    categoryPane.hidden = reuse2;
    activityPane.hidden = !reuse2;
    if (reuse2) filter();
    return reuse2 ? search : browser.search;
  };
  categories.onclick = () => show(false).focus();
  activities.onclick = () => show(true).focus();
  const initial = show(!rules.length);
  if (mobile) {
    const actions = root.createDiv();
    actions.createEl("button", { text: "Cancel" }).onclick = () => modal.close();
    modal.containerEl.addClass("tasktime-mobile-quick");
    modal.onClose = presentTaskSheet(modal, actions, true);
  }
  modal.open();
  initial.focus({ preventScroll: true });
}
function paintPalette(root, context, entries) {
  var _a, _b;
  const { brush, plugin } = context;
  const data = plugin.data;
  if (!data.showPaintButton) {
    brush.open = false;
    return;
  }
  const label = "Paint activities";
  const panel = root.createDiv({ cls: "tasktime-paint", attr: { role: "group", "aria-label": label } });
  const row = panel.createDiv({ cls: "tasktime-paint-row" });
  if (!brush.open) {
    const open = row.createEl("button", { cls: "tasktime-paint-open", text: "Paint", attr: { "aria-label": label } });
    open.onclick = () => {
      if (context.busy) return;
      brush.open = true;
      context.render();
    };
    return;
  }
  const rules = (_a = enabledActivityColors(data)) != null ? _a : [];
  if (!rules.some((rule) => rule.tag === brush.tag)) brush.tag = void 0;
  const input = row.createEl("input", { cls: "tasktime-paint-name", attr: {
    type: "text",
    placeholder: "Name (Optional)",
    "aria-label": "Activity to paint"
  } });
  input.value = brush.name;
  if (data.timedTaskFormat !== "mixed") brush.event = data.timedTaskFormat === "bullet";
  const type = row.createEl("select", { attr: { "aria-label": "Paint as" } });
  type.createEl("option", { text: "Task", value: "task" });
  type.createEl("option", { text: "Event", value: "event" });
  type.hidden = data.timedTaskFormat !== "mixed";
  const trigger = row.createEl("button", {
    type: "button",
    cls: "tasktime-paint-search",
    attr: { "aria-haspopup": "dialog" }
  });
  function choose(rule) {
    brush.tag = rule.tag;
    brush.name = input.value = withCategory(brush.name, "", rules);
    update();
  }
  trigger.onclick = () => paintPicker(plugin, rules, entries, choose, (choice) => {
    brush.tag = void 0;
    brush.name = input.value = choice.name;
    brush.event = choice.event;
    update();
  });
  const clear = iconButton(row, "eraser", "Clear brush", () => {
    brush.tag = void 0;
    brush.name = input.value = "";
    update();
  });
  clear.addClass("tasktime-paint-clear");
  const close = iconButton(row, "x", "Stop painting", () => {
    if (context.busy) return;
    brush.open = false;
    context.render();
  });
  close.addClass("tasktime-paint-close");
  const list2 = panel.createDiv({ cls: "tasktime-paint-choices" });
  const hint = panel.createDiv({ cls: "tasktime-paint-hint", attr: { role: "status" } });
  const favorites = quickCategories(rules, data.quickCategoryOrder, data.hiddenQuickCategories);
  const chips = /* @__PURE__ */ new Map();
  for (const item of rules.length ? favorites : ["Work", "Meeting", "Break"]) {
    const rule = typeof item === "string" ? void 0 : item;
    const name = typeof item === "string" ? item : categoryLabel(item);
    const button = list2.createEl("button", { type: "button", attr: { title: (_b = rule == null ? void 0 : rule.tag) != null ? _b : name } });
    if (rule) {
      button.style.setProperty("--tt-tint", rule.color);
      if (!addCategoryIcon(button, rule.icon)) button.createSpan({ cls: "tasktime-category-dot" });
    }
    button.createSpan({ text: name, cls: "tasktime-paint-label" });
    button.onclick = () => {
      if (rule) {
        if (button.getAttribute("aria-pressed") === "true") {
          brush.tag = void 0;
          brush.name = input.value = withCategory(brush.name, "", rules);
        } else return choose(rule);
      } else brush.name = input.value = name;
      update();
    };
    chips.set(button, item);
  }
  function update(initial = false) {
    var _a2, _b2;
    if (!initial && !panel.isConnected && context.contentEl.isConnected) {
      context.render();
      return;
    }
    type.value = brush.event ? "event" : "task";
    const name = paintName(brush, rules);
    const active3 = activityColor(name, rules);
    for (const [button, item] of chips) {
      button.setAttribute("aria-pressed", String(typeof item === "string" ? name === item : item === active3));
    }
    clear.hidden = !name;
    const caption = active3 ? categoryLabel(active3) : rules.length ? "Category" : "Activities";
    trigger.empty();
    (0, import_obsidian33.setIcon)(trigger.createSpan(), "search");
    trigger.createSpan({ cls: "tasktime-paint-label", text: caption });
    trigger.title = (_a2 = active3 == null ? void 0 : active3.tag) != null ? _a2 : "Search " + (rules.length ? "categories or activities" : "activities");
    trigger.setAttribute("aria-label", active3 ? "Change paint category \xB7 " + active3.tag : trigger.title);
    trigger.toggleClass("is-active", !!active3);
    root.style.setProperty("--tt-brush", (_b2 = active3 == null ? void 0 : active3.color) != null ? _b2 : "var(--interactive-accent)");
    hint.textContent = name ? "Tap or drag free time to save " + name : "Pick an activity or type a title";
  }
  input.oninput = () => {
    brush.name = input.value;
    if (activityColor(brush.name, rules)) brush.tag = void 0;
    update();
  };
  type.onchange = () => {
    brush.event = type.value === "event";
    update();
  };
  update(true);
}
async function saveStroke(brush, plugin, day, start, duration2) {
  var _a;
  const name = paintName(brush, (_a = enabledActivityColors(plugin.data)) != null ? _a : []);
  if (!brush.open || brush.saving || !name) return;
  brush.saving = true;
  try {
    return await plugin.addActivity(day, { name, start, duration: duration2, plainBullet: brush.event });
  } finally {
    brush.saving = false;
  }
}

// src/ui/planner/calendar-bindings.ts
var PlannerCalendarBindings = class {
  constructor(context) {
    this.context = context;
  }
  createEntry(day, start, duration2) {
    const { plugin } = this.context;
    const rules = enabledActivityColors(plugin.data);
    if (!(rules == null ? void 0 : rules.length)) return this.context.focusCapture(day, start, duration2);
    pickCategory(
      plugin,
      rules,
      day,
      start,
      duration2,
      (event, title) => this.context.focusCapture(day, start, duration2, event, title),
      this.context.previewCapture(day, start, duration2)
    );
  }
  renderWeek(root, nowMin, today, singleDay = false) {
    var _a, _b, _c, _d, _e;
    const days = singleDay ? [this.context.date] : this.context.displayedDays;
    const plans = {};
    for (const day of days) plans[day] = this.context.plugin.getPlan(day);
    const { brush, plugin, minimalBlocks } = this.context;
    const blocks = minimalBlocks || (singleDay ? plugin.data.dayLayout : plugin.data.weekLayout) === "blocks";
    const hideAllDay = minimalBlocks || this.context.hideAllDay || singleDay && this.context.showTasks;
    const isHorizontal = !minimalBlocks && !singleDay && plugin.data.enableWeekHorizontal && plugin.data.weekLayout === "horizontal";
    const display = activityDisplay(plugin.data, blocks ? "blocks" : isHorizontal ? "horizontal" : "vertical");
    if (blocks && !minimalBlocks) paintPalette(root, this.context, Object.values(plans).flat());
    const create = (day, start, duration2) => this.createEntry(day, start, duration2);
    const clipboard = blocks && (minimalBlocks || !brush.open) ? (_a = plugin.blockClipboard) == null ? void 0 : _a.actions(singleDay) : void 0;
    drawWeek(root, {
      clipboard,
      weeklyTarget: !minimalBlocks && !singleDay && plugin.data.weeklyTasksEnabled && !plugin.data.hideWeeklyNoteTasks ? weeklyKey(weekStart(days[0], plugin.data.weekStartsOn)) : void 0,
      paint: blocks && !minimalBlocks && brush.open ? {
        save: (day, start, duration2) => {
          if (brush.name.trim() || brush.tag) void saveStroke(brush, plugin, day, start, duration2);
          else create(day, start, duration2);
        }
      } : void 0,
      quickAdd: !blocks && !!((_b = enabledActivityColors(plugin.data)) == null ? void 0 : _b.length),
      showDayHeaders: !singleDay,
      weekendDays: this.context.plugin.data.weekendDays,
      shadeWeekends: !singleDay && this.context.plugin.data.shadeWeekends,
      gridInterval: this.context.plugin.data.gridInterval,
      zoom: this.context.zoom,
      selection: this.context.captureSpan ? { date: this.context.date, ...this.context.captureSpan } : void 0,
      layout: isHorizontal ? "horizontal" : "vertical",
      blockShape: this.context.plugin.data.blockShape,
      blockDensity: this.context.plugin.data.blockDensity,
      blockSpacing: this.context.plugin.data.blockSpacing,
      ...display,
      minimalBlocks,
      blockLabelMode: minimalBlocks && display.blockLabelMode !== "none" ? "icon" : display.blockLabelMode,
      connectBlocks: !minimalBlocks && plugin.data.connectBlocks,
      showBlockProgress: this.context.plugin.data.showBlockProgress,
      showActivityLegend: !minimalBlocks && plugin.data[legendKey(this.context.contentEl.ownerDocument)],
      blockHighlight: minimalBlocks ? void 0 : this.context.blockHighlight,
      blockSize: !blocks ? void 0 : singleDay ? plugin.data.blockDurations.day || 10 : plugin.data.blockDurations.week || 60,
      onLink: (day, target, newLeaf) => void this.context.plugin.openTaskLink(target, newLeaf, day),
      days,
      plans,
      activityColors: enabledActivityColors(plugin.data),
      priorityTags: this.context.priorityTags,
      hours: activeDayHours(this.context.plugin.data),
      clockFormat: this.context.plugin.data.clockFormat,
      todayKey: today,
      nowMin,
      hideAllDay,
      childDisclosure: (day, id) => this.context.childDisclosure(day, id),
      expandedAllDay: this.context.expandedAllDay,
      renderAllDay: hideAllDay ? void 0 : this.context.drawAllDay,
      onToAllDay: (from, id, to) => this.context.plugin.moveTimedToAllDay(from, id, to),
      onAllDayDrop: (from, id, day, span) => this.context.plugin.moveAllDay(from, id, day, span.start, span.duration),
      onMenu: (point, day, task) => plugin.showTaskMenu(point, day, task, clipboard && (() => clipboard.copy(day, task))),
      onChildDone: (day, id, line, done) => this.context.plugin.markChildDone(day, id, line, done),
      onOpen: (date, a) => this.context.plugin.openActivityModal(date, a),
      onNew: create,
      onCopy: (from, id, to, start) => void this.context.plugin.copyActivity(from, id, to, start),
      onMove: (from, id, to, start, duration2) => void this.context.plugin.moveActivityToDay(from, id, to, start, duration2),
      weekTasks: singleDay ? void 0 : {
        number: weekNumber(days[0], plugin.data.weekStartsOn).week,
        selected: this.context.groupedWeekTasks,
        open: () => this.context.openWeekTasks()
      },
      taskDay: !singleDay && this.context.showTasks && !this.context.groupedWeekTasks ? days.includes(this.context.date) ? this.context.date : days[0] : void 0,
      onOpenDay: (date) => this.context.openWeekTasks(date),
      onBusy: (busy) => {
        this.context.busy = busy;
        if (!busy && this.context.dirty) this.context.render();
      }
    });
    const horizontal = !singleDay && root.querySelector(".tasktime-week-horizontal");
    if (horizontal) {
      if (mobileUI(root.ownerDocument) && this.context.horizontalWeekScroll === null) {
        const { from, to } = visibleHours(activeDayHours(plugin.data));
        const track = horizontal.querySelector(".tasktime-tl-track");
        const width = (_c = track == null ? void 0 : track.getBoundingClientRect().width) != null ? _c : 0;
        const visible = horizontal.clientWidth - weekFixedWidth(hideAllDay, horizontal.classList.contains("is-compact-all-day"));
        const minute2 = days.includes(today) ? nowMin : 9 * 60;
        horizontal.scrollLeft = Math.max(0, (minute2 - from) * width / (to - from) - visible / 2);
      } else horizontal.scrollLeft = (_d = this.context.horizontalWeekScroll) != null ? _d : 0;
      horizontal.scrollTop = this.context.horizontalWeekTop;
    }
    const body = root.querySelector(".tasktime-week-body");
    if (body) {
      const hourPx = Number(body.getAttribute("data-hour-px")) || WEEK_HOUR_PX * this.context.zoom;
      const minutesFromStart = nowMin - visibleHours(activeDayHours(this.context.plugin.data)).from;
      if (this.context.focusNow) this.context.weekScroll = Math.max(0, minutesFromStart / 60 * hourPx - (body.clientHeight || 176) / 2);
      this.context.focusNow = false;
      const lead = body.classList.contains("tasktime-block-grid") ? Math.min(2 * hourPx, body.clientHeight / 2) : 2 * hourPx;
      body.scrollTop = (_e = this.context.weekScroll) != null ? _e : Math.max(0, minutesFromStart / 60 * hourPx - lead);
    }
  }
  renderDial(root, plan, half, nowMin, available) {
    var _a;
    drawDial(root, {
      onLink: (target, newLeaf) => void this.context.plugin.openTaskLink(target, newLeaf, this.context.date),
      available,
      ...activityDisplay(this.context.plugin.data, "clock"),
      date: this.context.date,
      onMenu: (point, task) => this.context.plugin.showTaskMenu(point, this.context.date, task),
      onToAllDay: (id, to) => this.context.plugin.moveTimedToAllDay(this.context.date, id, to),
      onAllDayDrop: (from, id, span) => this.context.plugin.moveAllDay(from, id, this.context.date, span.start, span.duration),
      zoom: this.context.zoom,
      selection: this.context.captureSpan,
      plan,
      trackActivity: this.context.clockActivities,
      activityColors: enabledActivityColors(this.context.plugin.data),
      priorityTags: this.context.priorityTags,
      hours: activeDayHours(this.context.plugin.data),
      clockFormat: this.context.plugin.data.clockFormat,
      half,
      pastDay: this.context.date < dateKey(/* @__PURE__ */ new Date()),
      ringHours: this.context.plugin.data.ringHours,
      clockTickInterval: this.context.plugin.data.clockTickInterval,
      clockLabelInterval: this.context.plugin.data.clockLabelInterval,
      nowMin,
      onOpen: (a) => this.context.plugin.openActivityModal(this.context.date, a),
      quickAdd: !!((_a = enabledActivityColors(this.context.plugin.data)) == null ? void 0 : _a.length),
      onNew: (start, duration2) => this.createEntry(this.context.date, start, duration2),
      onCopy: (id, start) => void this.context.plugin.copyActivity(this.context.date, id, this.context.date, start),
      onMove: (id, start, duration2) => void this.context.plugin.moveActivity(this.context.date, id, start, duration2),
      onHalf: (half2) => {
        this.context.half = half2;
        this.context.contentEl.querySelectorAll(".tasktime-half button").forEach((b, i) => b.setAttribute("aria-pressed", String(i === half2)));
      },
      onBusy: (busy) => {
        this.context.busy = busy;
        if (!busy && this.context.dirty) this.context.render();
      }
    });
    const viewport = root.querySelector(".tasktime-dial-viewport");
    if (viewport) {
      viewport.scrollLeft = this.context.dialScroll.left;
      viewport.scrollTop = this.context.dialScroll.top;
    }
  }
  drawTimeline(root, plan, nowMin) {
    var _a, _b, _c;
    const scroll = drawTimeline(root, {
      date: this.context.date,
      ...activityDisplay(this.context.plugin.data, "horizontal"),
      gridInterval: this.context.plugin.data.gridInterval,
      onMenu: (point, task) => this.context.plugin.showTaskMenu(point, this.context.date, task),
      onToAllDay: (id, to) => this.context.plugin.moveTimedToAllDay(this.context.date, id, to),
      onAllDayDrop: (from, id, span) => this.context.plugin.moveAllDay(from, id, this.context.date, span.start, span.duration),
      zoom: this.context.zoom,
      selection: this.context.captureSpan,
      onLink: (target, newLeaf) => void this.context.plugin.openTaskLink(target, newLeaf, this.context.date),
      pastDay: this.context.date < dateKey(/* @__PURE__ */ new Date()),
      plan,
      trackActivity: this.context.clockActivities,
      activityColors: enabledActivityColors(this.context.plugin.data),
      priorityTags: this.context.priorityTags,
      hours: activeDayHours(this.context.plugin.data),
      clockFormat: this.context.plugin.data.clockFormat,
      nowMin,
      onOpen: (a) => this.context.plugin.openActivityModal(this.context.date, a),
      quickAdd: !!((_a = enabledActivityColors(this.context.plugin.data)) == null ? void 0 : _a.length),
      onNew: (start, duration2) => this.createEntry(this.context.date, start, duration2),
      onCopy: (id, start) => void this.context.plugin.copyActivity(this.context.date, id, this.context.date, start),
      onMove: (id, start, duration2) => void this.context.plugin.moveActivity(this.context.date, id, start, duration2),
      onBusy: (busy) => {
        this.context.busy = busy;
        if (!busy && this.context.dirty) this.context.render();
      }
    });
    if (typeof ResizeObserver !== "undefined") {
      let width = scroll.clientWidth;
      this.context.dayTimelineObserver = new ResizeObserver(() => {
        const nextWidth = scroll.clientWidth;
        if (nextWidth <= 0 || nextWidth === width || !scroll.isConnected) return;
        width = nextWidth;
        this.context.render();
      });
      this.context.dayTimelineObserver.observe(scroll);
    }
    if (!this.context.centerTimeline) scroll.scrollLeft = (_b = this.context.tlScroll) != null ? _b : 0;
    this.context.positionTimeline();
    if (this.context.centerTimeline) (_c = this.context.contentEl.ownerDocument.defaultView) == null ? void 0 : _c.requestAnimationFrame(() => this.context.positionTimeline());
  }
};

// src/ui/planner/desktop-panel.ts
function panelSide(root, position) {
  if (mobileUI(root.ownerDocument) || position === "bottom") return;
  if (root.clientWidth < (position === "auto" ? 900 : 700)) return;
  return position === "left" ? "left" : "right";
}
function resizeSidePanel(context, split, divider, side) {
  var _a, _b, _c;
  const app = context.plugin.app;
  const key3 = "tasktime:panel-width:" + context.mode;
  const sign2 = side === "left" ? 1 : -1;
  const min = 240;
  const max = Math.max(min, Math.min(560, Math.floor(split.clientWidth * 0.46)));
  let width = 320;
  split.addClass("tasktime-side-panel");
  split.setAttribute("data-side", side);
  divider.setAttribute("aria-orientation", "vertical");
  divider.setAttribute("aria-valuemin", String(min));
  divider.setAttribute("aria-valuemax", String(max));
  function apply(value) {
    width = Math.min(max, Math.max(min, Math.round(value)));
    split.style.setProperty("--tt-panel-width", width + "px");
    divider.setAttribute("aria-valuenow", String(width));
    divider.setAttribute("aria-valuetext", width + " pixels");
  }
  const saved = (_c = (_a = app == null ? void 0 : app.loadLocalStorage) == null ? void 0 : _a.call(app, key3)) != null ? _c : context.mode === "cycle" ? (_b = app == null ? void 0 : app.loadLocalStorage) == null ? void 0 : _b.call(app, "tasktime:panel-width:month") : void 0;
  apply(typeof saved === "number" && Number.isFinite(saved) ? saved : width);
  function commit(focus) {
    var _a2, _b2;
    (_a2 = app == null ? void 0 : app.saveLocalStorage) == null ? void 0 : _a2.call(app, key3, width);
    context.render();
    if (focus) (_b2 = context.contentEl.querySelector(".tasktime-divider")) == null ? void 0 : _b2.focus({ preventScroll: true });
  }
  divider.ondblclick = () => {
    apply(320);
    commit(true);
  };
  divider.onkeydown = (event) => {
    if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
    event.preventDefault();
    apply(event.key === "Home" ? min : event.key === "End" ? max : width + sign2 * (event.key === "ArrowLeft" ? -16 : 16));
    commit(true);
  };
  divider.onpointerdown = (event) => {
    if (event.button !== 0 || context.busy) return;
    event.preventDefault();
    divider.setPointerCapture(event.pointerId);
    const initial = width;
    context.busy = true;
    divider.onpointermove = (move) => {
      if (move.pointerId === event.pointerId) apply(initial + sign2 * (move.clientX - event.clientX));
    };
    const finish = (end) => {
      if (end.pointerId !== event.pointerId) return;
      divider.onpointermove = divider.onpointerup = divider.onpointercancel = divider.onlostpointercapture = null;
      context.busy = false;
      if (end.type !== "pointerup") apply(initial);
      if (width !== initial) commit(false);
      else if (context.dirty) context.render();
    };
    divider.onpointerup = divider.onpointercancel = divider.onlostpointercapture = finish;
  };
}

// src/ui/planner/pane-resize.ts
function resizePlannerPanes(context, split, upper, divider, lower, weekly) {
  var _a;
  const cycle2 = context.mode === "cycle";
  const ratio = () => cycle2 ? context.cycleRatio : weekly ? context.weekRatio : context.clockRatio;
  const setRatio = (value) => {
    if (cycle2) context.cycleRatio = value;
    else if (weekly) context.weekRatio = value;
    else context.clockRatio = value;
  };
  const storage = context.mode === "cycle" ? context.plugin.app : void 0;
  const mobileCycle = context.mode === "cycle" && mobileUI(context.contentEl.ownerDocument);
  const key3 = mobileCycle ? "tasktime:panel-height:cycle-mobile" : "tasktime:panel-height:cycle";
  const defaultRatio = cycle2 && !mobileCycle ? 70 : 60;
  const saved = (_a = storage == null ? void 0 : storage.loadLocalStorage) == null ? void 0 : _a.call(storage, key3);
  if (typeof saved === "number" && saved >= 20 && saved <= 80) setRatio(saved);
  const commit = () => {
    var _a2;
    (_a2 = storage == null ? void 0 : storage.saveLocalStorage) == null ? void 0 : _a2.call(storage, key3, ratio());
    context.render();
  };
  const applySize = () => {
    upper.style.flex = `${ratio()} 1 0px`;
    lower.style.flex = `${100 - ratio()} 1 0px`;
    divider.setAttribute("aria-valuenow", String(Math.round(ratio())));
  };
  applySize();
  divider.ondblclick = () => {
    setRatio(defaultRatio);
    commit();
  };
  divider.onkeydown = (event) => {
    var _a2;
    if (!["ArrowUp", "ArrowDown", "Home", "End"].includes(event.key)) return;
    event.preventDefault();
    setRatio(event.key === "Home" ? 20 : event.key === "End" ? 80 : Math.max(20, Math.min(80, ratio() + (event.key === "ArrowUp" ? -5 : 5))));
    commit();
    (_a2 = context.contentEl.querySelector(".tasktime-divider")) == null ? void 0 : _a2.focus();
  };
  divider.onpointerdown = (event) => {
    if (event.button !== 0) return;
    event.preventDefault();
    divider.setPointerCapture(event.pointerId);
    context.busy = true;
    divider.onpointermove = (move) => {
      const rect = split.getBoundingClientRect();
      setRatio(Math.max(20, Math.min(80, (move.clientY - rect.top) / rect.height * 100)));
      applySize();
    };
    const finish = () => {
      divider.onpointermove = null;
      divider.onpointerup = null;
      divider.onpointercancel = null;
      divider.onlostpointercapture = null;
      context.busy = false;
      commit();
    };
    divider.onpointerup = finish;
    divider.onpointercancel = finish;
    divider.onlostpointercapture = finish;
  };
}

// src/domain/task-details.ts
function completionCounts(tasks) {
  const checkboxes = tasks.filter((task) => !task.plainBullet);
  return { done: checkboxes.filter((task) => task.done).length, total: checkboxes.length };
}

// src/ui/planner/task-lists.ts
var import_obsidian34 = require("obsidian");
var PlannerTaskLists = class {
  constructor(context) {
    this.context = context;
  }
  get display() {
    return activityDisplay(this.context.plugin.data, "lists");
  }
  get colors() {
    return enabledActivityColors(this.context.plugin.data);
  }
  eventMarker(row) {
    row.addClass("is-event");
    if (this.display.showBlockEventDiamond) row.createSpan({ cls: "tasktime-event-marker", attr: { role: "img", "aria-label": "Event", title: "Event" } });
  }
  drawPills(root, plan, nowMin, create) {
    var _a, _b, _c;
    const { plugin, date } = this.context;
    const schedule = (_a = plugin.timerSchedule) == null ? void 0 : _a.call(plugin, date);
    const { current } = currentSlot(plan, nowMin);
    const next = plan.find((task) => task.start > nowMin && !task.done);
    if (!current) return;
    const slot = { day: date, start: current.start, duration: current.duration };
    if (current.empty && !currentFreeSlot(slot, schedule, /* @__PURE__ */ new Date())) return;
    const end = current.start + current.duration;
    const remaining = (current.empty ? (schedule != null ? schedule : []).reduce((until, item) => !item.allDay && item.start > nowMin ? Math.min(until, item.start) : until, end) : end) - nowMin;
    const gap = !next && schedule ? nextFreeSpan(schedule, current.empty ? nowMin : end) : void 0;
    const nowOnly = current.empty && !next && (!gap || gap.start === nowMin);
    const addGap = (card2) => {
      if (!gap) return;
      const start2 = formatClock(gap.start, plugin.data.clockFormat);
      const duration3 = formatDuration(gap.duration);
      const add = card2.createEl("button", {
        cls: "tasktime-next-add",
        text: "+ Add",
        attr: { type: "button", "aria-label": `Add activity at ${start2} \xB7 ${duration3} free` }
      });
      add.onclick = () => create(gap.start, Math.min(30, gap.duration));
    };
    const key3 = "tasktime:now-next:collapsed";
    const collapsed = ((_c = (_b = plugin.app) == null ? void 0 : _b.loadLocalStorage) == null ? void 0 : _c.call(_b, key3)) === true;
    const box = root.createDiv({ cls: "tasktime-pills", attr: { "data-position": plugin.data.nowNextPosition } });
    const openFocus = () => plugin.openFocus(current.empty ? void 0 : current.id);
    const row = (label, entry, time) => {
      const card2 = box.createDiv({ cls: "tasktime-card" });
      if (!entry.empty) tintActivity(card2, entry.name, this.colors);
      markRepeat(card2, entry);
      if (!entry.empty) bindTaskContext(card2, (point) => this.context.plugin.showTaskMenu(point, this.context.date, entry));
      if (label === "Now" && plugin.data.showNowFocusButton) {
        const focus = card2.createEl("button", {
          cls: "tasktime-card-label tasktime-focus-open",
          text: label,
          attr: { "aria-label": "Open focus mode", title: "Open focus mode" }
        });
        focus.onclick = openFocus;
      } else card2.createSpan({ cls: "tasktime-card-label", text: label });
      const title = card2.createSpan({ cls: "tasktime-pill-name" });
      if (entry.plainBullet) card2.addClass("is-event");
      calendarTitle(
        title,
        entry,
        { ...this.display, priorityTags: this.context.priorityTags, activityColors: this.colors },
        (target, newLeaf) => void this.context.plugin.openTaskLink(target, newLeaf, this.context.date),
        true
      );
      if (!entry.empty || remaining >= MIN_ACTIVITY) {
        const open = () => entry.empty ? create(nowMin, Math.min(remaining, 30)) : plugin.openActivityModal(date, entry);
        title.setAttribute("role", "button");
        bindEntryKeys(title, open);
        title.onclick = (event) => {
          if (!event.defaultPrevented && !event.target.closest("a,button")) open();
        };
      }
      card2.createSpan({ cls: "tasktime-left", text: time });
      if (label === "Now") {
        const timer = plugin.activityTimer;
        if (plugin.data.showNowActivityTimer && timer && (timer.active || plugin.data.activityTimerEnabled && (entry.empty || currentTimerTask(date, entry, /* @__PURE__ */ new Date())))) {
          iconButton(card2, timer.active ? "timer" : "circle-play", timer.menuLabel, () => {
            if (timer.active) timer.open();
            else if (entry.empty) timer.open(void 0, slot);
            else timer.open(entry);
          }).addClass("tasktime-now-timer");
        }
        if (nowOnly) return addGap(card2);
        const toggle = iconButton(
          card2,
          collapsed ? "chevron-down" : "chevron-up",
          (collapsed ? "Expand" : "Collapse") + " Now and Next",
          () => {
            var _a2;
            plugin.app.saveLocalStorage(key3, !collapsed);
            this.context.render();
            (_a2 = this.context.contentEl.querySelector(".tasktime-now-toggle")) == null ? void 0 : _a2.focus({ preventScroll: true });
          }
        );
        toggle.addClass("tasktime-now-toggle");
        toggle.setAttribute("aria-expanded", String(!collapsed));
      }
    };
    row("Now", current, `${formatDuration(remaining)} left`);
    if (collapsed || nowOnly) return;
    box.addClass("tasktime-with-next");
    if (next) {
      row("Next", next, formatClock(next.start, plugin.data.clockFormat));
      return;
    }
    const card = box.createDiv({ cls: "tasktime-card tasktime-next-free" });
    card.createSpan({ cls: "tasktime-card-label", text: "Next" });
    if (!gap) {
      card.createSpan({ cls: "tasktime-left", text: schedule ? "No 10-minute gap left today" : "Schedule unavailable" });
      return;
    }
    const start = formatClock(gap.start, plugin.data.clockFormat);
    const duration2 = formatDuration(gap.duration);
    addGap(card);
    card.createSpan({ cls: "tasktime-left", text: `${start} \xB7 ${duration2} free` });
  }
  drawAllDay(root, day, variant) {
    if (this.context.hideAllDay) return;
    const host = root.createDiv({ cls: "tasktime-all-day" });
    const items = this.context.plugin.getAllDay(day);
    const collapsed = variant ? this.context.expandedAllDay !== day : this.context.collapsedAllDay.has(day) || this.context.mode === "day" && !items.length && !this.context.expandedEmptyDays.has(day);
    if (variant === "drawer") {
      host.createDiv({ cls: "tasktime-all-day-label", text: weekdayName(day) + " \xB7 " + day });
    } else {
      const count = variant === "count";
      const toggle = host.createEl("button", {
        cls: "tasktime-all-day-label tasktime-all-day-toggle",
        text: count ? String(items.length) : `${collapsed ? "\u25B8" : "\u25BE"} All-day \xB7 ${items.length}`,
        attr: { "aria-expanded": String(!collapsed), "aria-label": `${collapsed ? "Expand" : "Collapse"} all-day tasks for ${day} (${items.length})` }
      });
      if (count) {
        toggle.setAttribute("data-day", day);
        if (!items.length) toggle.addClass("is-empty-count");
      }
      toggle.onclick = () => {
        var _a, _b;
        if (count) this.context.expandedAllDay = collapsed ? day : void 0;
        else if (collapsed) {
          this.context.collapsedAllDay.delete(day);
          if (!items.length && this.context.mode === "day") this.context.expandedEmptyDays.add(day);
        } else {
          this.context.collapsedAllDay.add(day);
          this.context.expandedEmptyDays.delete(day);
        }
        this.context.render();
        if (this.context.mode === "day") (_a = this.context.contentEl.querySelector(".tasktime-all-day-toggle")) == null ? void 0 : _a.focus({ preventScroll: true });
        if (count) (_b = this.context.contentEl.querySelector(`.tasktime-all-day-toggle[data-day="${day}"]`)) == null ? void 0 : _b.focus({ preventScroll: true });
      };
    }
    bindAllDayTarget(host, () => ({ date: day, convertToAllDay: true }), (task, target) => {
      if (this.context.mode === "cycle" && !task.date.startsWith("weekly:")) return task.preserveTime ? this.context.plugin.moveTimedToAllDay(task.date, task.id, target.date, true) : this.context.plugin.moveTaskToDate(task.date, task.id, target.date);
      return task.preserveTime ? this.context.plugin.moveTimedToAllDay(task.date, task.id, target.date) : this.context.plugin.moveAllDay(task.date, task.id, target.date);
    });
    if (variant === "count" || collapsed) return;
    if (!items.length) host.createDiv({ cls: "tasktime-all-day-empty", text: "Drop here to make all-day" });
    for (const task of items) {
      const row = host.createDiv({ cls: "tasktime-all-day-task" });
      tintActivity(row, task.name, this.colors);
      markRepeat(row, task);
      {
        const handle = row.createEl("button", { cls: "clickable-icon tasktime-all-day-grip", attr: { "aria-label": `Drag ${task.name} to a day or time`, title: "Drag to another day or onto a time slot" } });
        (0, import_obsidian34.setIcon)(handle, "grip-vertical");
        bindAllDaySource(handle, { date: day, id: task.id, name: task.name }, (busy) => {
          this.context.busy = busy;
          if (!busy && this.context.dirty) this.context.render();
        });
      }
      const check = row.createEl("input", { attr: { type: "checkbox", "aria-label": task.name } });
      check.checked = !!task.done;
      check.onchange = async () => {
        check.disabled = true;
        if (!await this.context.plugin.markBlockDone(day, task.id, check.checked)) check.checked = !!task.done;
        check.disabled = false;
      };
      const title = row.createSpan({ cls: task.done && this.display.softenCompletedBlocks ? "tasktime-all-day-title is-done" : "tasktime-all-day-title" });
      renderActivityLabel(title, displayTaskName(task.name, this.context.priorityTags, task.plainBullet, void 0, this.display.showBlockTags), this.colors, (target, newLeaf) => void this.context.plugin.openTaskLink(target, newLeaf, day));
      decorateTitle(title, task, { ...this.display, activityColors: this.colors });
      const priority = !task.plainBullet && priorityFromTitle(task.name, this.context.priorityTags);
      if (priority) title.createSpan({ cls: "tasktime-priority", text: priority });
      if (task.repeat) title.title = task.repeat.description;
      {
        const actions = row.createDiv({ cls: "tasktime-all-day-actions" });
        const schedule = () => this.context.plugin.scheduleAllDay(day, task);
        if (mobileUI(row.ownerDocument)) {
          iconButton(actions, "clock", `Schedule ${task.name}`, schedule).addClass("tasktime-all-day-schedule");
        } else {
          actions.createEl("button", { cls: "tasktime-all-day-schedule", text: "Schedule" }).onclick = schedule;
        }
        this.taskActions(row, actions, day, task);
      }
      drawChildItems(
        row,
        task.children,
        (line, done) => this.context.plugin.markChildDone(day, task.id, line, done),
        (target, newLeaf) => void this.context.plugin.openTaskLink(target, newLeaf, day),
        this.context.childDisclosure(day, task.id)
      );
    }
  }
  drawWeeklyNoteTasks(root, grouped = false) {
    const start = weekStart(this.context.displayedDays[0], this.context.plugin.data.weekStartsOn);
    const tasks = this.context.plugin.getWeeklyTasks(start);
    const shelf = root.createDiv({ cls: "tasktime-weekly-note-tasks" });
    bindAllDayTarget(
      shelf,
      () => ({ date: weeklyKey(start), label: "Weekly Tasks", convertToAllDay: true }),
      (task) => task.date === weeklyKey(start) ? Promise.resolve(true) : this.context.plugin.transferWeekly(start, false, task.id, task.date)
    );
    const header = shelf.createDiv({ cls: "tasktime-task-list-header" });
    if (grouped) {
      header.createEl("h4", { text: `Weekly Tasks \xB7 ${tasks.length}` });
    } else {
      const toggle = header.createEl("button", {
        text: `${this.context.weeklyTasksCollapsed ? "\u25B8" : "\u25BE"} Weekly Tasks \xB7 ${tasks.length}`,
        attr: { "aria-expanded": String(!this.context.weeklyTasksCollapsed) }
      });
      toggle.onclick = () => {
        this.context.weeklyTasksCollapsed = !this.context.weeklyTasksCollapsed;
        this.context.render();
      };
    }
    const actions = header.createDiv({ cls: "tasktime-weekly-note-actions" });
    iconButton(actions, "plus", "Add task to weekly note", () => this.context.plugin.openWeeklyTaskDialog(start));
    if (this.context.weeklyTasksCollapsed) return;
    const body = shelf.createDiv({ cls: "tasktime-weekly-note-body" });
    const error = this.context.plugin.getWeeklyError(start);
    body.createDiv({ cls: "tasktime-hint", text: error != null ? error : tasks.length ? this.context.mode === "cycle" ? "Drag to a date to plan an all-day task." : "Drag to a day or time slot. Drop daily tasks here to return them to the week." : "No weekly tasks yet. Add a task or drop a daily task here." });
    for (const task of tasks) {
      const row = body.createDiv({ cls: "tasktime-weekly-note-task", attr: { tabindex: "0", "aria-label": `Edit ${task.name}` } });
      tintActivity(row, task.name, this.colors);
      bindTaskContext(row, (point) => this.context.plugin.showWeeklyTaskMenu(point, start, task, this.context.displayedDays));
      row.onclick = () => this.context.plugin.openWeeklyTaskDialog(start, task);
      row.onkeydown = (event) => {
        if (event.target === row && (event.key === "Enter" || event.key === " ")) {
          event.preventDefault();
          this.context.plugin.openWeeklyTaskDialog(start, task);
        }
      };
      const handle = row.createEl("button", { cls: "clickable-icon tasktime-all-day-grip", attr: { "aria-label": `Plan ${task.name} on a day` } });
      (0, import_obsidian34.setIcon)(handle, "grip-vertical");
      handle.onclick = (event) => event.stopPropagation();
      bindAllDaySource(handle, { date: weeklyKey(start), id: task.id, name: task.name }, (busy) => {
        this.context.busy = busy;
        if (!busy && this.context.dirty) this.context.render();
      });
      if (task.plainBullet) this.eventMarker(row);
      else {
        const check = row.createEl("input", { attr: { type: "checkbox", "aria-label": task.name } });
        check.checked = !!task.done;
        check.onclick = (event) => event.stopPropagation();
        check.onchange = () => void this.context.plugin.markWeeklyDone(start, task.id, check.checked);
      }
      const title = row.createSpan({ cls: task.done && this.display.softenCompletedBlocks ? "tasktime-weekly-title is-done" : "tasktime-weekly-title" });
      const tags = this.context.priorityTags;
      renderActivityLabel(title, displayTaskName(task.name, tags, task.plainBullet, void 0, this.display.showBlockTags), this.colors, (target, newLeaf) => void this.context.plugin.openTaskLink(target, newLeaf, weeklyKey(start)));
      decorateTitle(title, task, { ...this.display, activityColors: this.colors });
      const priority = !task.plainBullet && tags && priorityFromTitle(task.name, tags);
      if (priority) title.createSpan({ cls: "tasktime-priority", text: priority });
      const plan = row.createEl("button", { attr: { "aria-label": `Choose a day for ${task.name}` } });
      if (mobileUI(row.ownerDocument)) {
        plan.classList.add("clickable-icon", "tasktime-plan-day");
        (0, import_obsidian34.setIcon)(plan, "calendar-plus");
      } else plan.textContent = "Plan\u2026";
      plan.onclick = (event) => {
        event == null ? void 0 : event.stopPropagation();
        const r = plan.getBoundingClientRect();
        this.context.plugin.showWeeklyTaskMenu({ x: r.left, y: r.bottom }, start, task, this.context.displayedDays);
      };
      drawChildItems(
        row,
        task.children,
        (line, done) => this.context.plugin.markWeeklyDone(start, task.id, done, line),
        (target, newLeaf) => void this.context.plugin.openTaskLink(target, newLeaf, weeklyKey(start)),
        this.context.childDisclosure(`weekly:${start}`, task.id)
      );
    }
  }
  drawSelectedDay(root, day, nowMin, today) {
    const { plugin } = this.context;
    const group = root.createDiv({ cls: "tasktime-week-task-day tasktime-selected-day" });
    const header = group.createDiv({ cls: "tasktime-task-list-header" });
    const plan = plugin.getPlan(day);
    const title = header.createDiv({ cls: "tasktime-selected-title" });
    title.createEl("h4", { text: moment(parseKey(day)).format("ddd, D MMM") });
    const { done, total } = completionCounts(this.context.hideAllDay ? plan : [...plan, ...plugin.getAllDay(day)]);
    if (total) title.createSpan({ cls: "tasktime-task-count", text: `${done}/${total} done` });
    const actions = header.createDiv({ cls: "tasktime-selected-actions" });
    iconButton(actions, "file-text", "Open Daily Note for " + day, () => void plugin.openDailyNote(day));
    iconButton(actions, "calendar", "Open day " + day, () => {
      this.context.minimalBlocks = false;
      this.context.mode = "day";
      this.context.selectDate(day);
    });
    iconButton(actions, "plus", "Add task for " + day, () => plugin.openTaskFromList(day)).addClass("tasktime-task-list-add");
    this.closePaneButton(actions, day);
    this.bindDayListTarget(group, day);
    this.drawAllDay(group, day);
    this.drawList(group, plan, day === today ? nowMin : null, day);
  }
  closePaneButton(parent, day) {
    iconButton(parent, "x", day ? "Close day tasks" : "Close week tasks", () => this.context.closeWeekTasks(day));
  }
  drawWeekList(root, nowMin, today, panelHeader) {
    const section = root.createDiv({ cls: "tasktime-week-task-list" });
    const { displayedDays, collapsedListDays, plugin } = this.context;
    const header = panelHeader != null ? panelHeader : section.createDiv({ cls: "tasktime-week-list-heading" });
    if (!panelHeader) header.createEl("h3", { text: `Week ${weekNumber(displayedDays[0], plugin.data.weekStartsOn).week} tasks` });
    const rows2 = [];
    const weekly = plugin.data.weeklyTasksEnabled && !plugin.data.hideWeeklyNoteTasks;
    if (weekly && !panelHeader) this.drawWeeklyNoteTasks(section, true);
    const allFolded = () => (!weekly || this.context.weeklyTasksCollapsed) && displayedDays.every((day) => collapsedListDays.has(day));
    const toggleAll = displayedDays.length > 1 || weekly ? iconButton(header, "chevrons-down-up", "Collapse all days", () => {
      const expand = allFolded();
      for (const day of displayedDays) {
        if (expand) collapsedListDays.delete(day);
        else collapsedListDays.add(day);
      }
      if (weekly && this.context.weeklyTasksCollapsed === expand) {
        this.context.weeklyTasksCollapsed = !expand;
        this.context.render();
      } else update();
    }, false) : void 0;
    if (!panelHeader && this.context.groupedWeekTasks) this.closePaneButton(header);
    function update() {
      if (toggleAll) {
        const expand = allFolded();
        const label = (expand ? "Expand" : "Collapse") + (weekly ? " all tasks" : " all days");
        toggleAll.setAttribute("aria-label", label);
        toggleAll.title = label;
        (0, import_obsidian34.setIcon)(toggleAll, expand ? "chevrons-up-down" : "chevrons-down-up");
      }
      for (const { day, button, body } of rows2) {
        body.hidden = collapsedListDays.has(day);
        button.setAttribute("aria-expanded", String(!body.hidden));
      }
    }
    for (const day of displayedDays) {
      const group = section.createDiv({ cls: "tasktime-week-task-day" });
      if (plugin.data.shadeWeekends && isWeekend(day, plugin.data.weekendDays)) group.addClass("tasktime-weekend");
      const heading2 = this.drawTaskListHeader(group, day, moment(parseKey(day)).format("ddd, D MMM"), true);
      const button = heading2.querySelector(".tasktime-list-day-toggle");
      if (day === today) button.setAttribute("aria-current", "date");
      const body = group.createDiv({ cls: "tasktime-list-day-body" });
      rows2.push({ day, button, body });
      button.onclick = () => {
        if (!collapsedListDays.delete(day)) collapsedListDays.add(day);
        update();
      };
      this.bindDayListTarget(group, day);
      this.drawAllDay(body, day);
      const plan = plugin.getPlan(day);
      if (plan.length) this.drawList(body, plan, day === today ? nowMin : null, day);
      else body.createDiv({ cls: "tasktime-hint", text: "No schedule \xB7 Use + or drop a task here" });
    }
    update();
  }
  bindDayListTarget(group, day) {
    bindAllDayTarget(group, () => ({ date: day, preserveTime: true }), (task) => task.date.startsWith("weekly:") ? this.context.plugin.moveAllDay(task.date, task.id, day) : this.context.plugin.moveTaskToDate(task.date, task.id, day));
  }
  taskActions(row, controls, date, task) {
    bindEntryKeys(row, () => this.context.plugin.openActivityModal(date, task));
    bindTaskContext(row, (point) => this.context.plugin.showTaskMenu(point, date, task));
    const more = controls.createEl("button", { cls: "clickable-icon tasktime-task-more", attr: { "aria-label": `Actions for ${task.name}`, title: "Task actions" } });
    (0, import_obsidian34.setIcon)(more, "ellipsis");
    more.onclick = (event) => {
      event.stopPropagation();
      const rect = more.getBoundingClientRect();
      this.context.plugin.showTaskMenu({ x: rect.left, y: rect.bottom }, date, task);
    };
  }
  drawTaskListHeader(root, date, title, collapsible = false) {
    const header = root.createDiv({ cls: "tasktime-task-list-header" });
    const heading2 = header.createEl("h4");
    if (collapsible) {
      const button = heading2.createEl("button", { cls: "tasktime-list-day-toggle", attr: { type: "button" } });
      (0, import_obsidian34.setIcon)(button.createSpan({ attr: { "aria-hidden": "true" } }), "chevron-down");
      button.createSpan({ text: title });
    } else heading2.textContent = title;
    const tasks = [...this.context.plugin.getPlan(date), ...this.context.hideAllDay ? [] : this.context.plugin.getAllDay(date)];
    const { done, total } = completionCounts(tasks);
    if (total || !tasks.length) header.createSpan({ cls: "tasktime-task-count", text: `${done}/${total} done` });
    if (this.context.mode === "cycle" && title !== "Tasks") iconButton(header, "calendar", `Open day ${date}`, () => {
      this.context.mode = "day";
      this.context.selectDate(date);
    });
    if (this.context.mode === "day" && mobileUI(root.ownerDocument)) {
      iconButton(header, "file-text", "Open daily note", () => void this.context.plugin.openDailyNote(date));
    }
    iconButton(header, "plus", `Add task for ${date}`, () => this.context.plugin.openTaskFromList(date)).addClass("tasktime-task-list-add");
    if (this.context.mode === "day") {
      const close = () => {
        var _a;
        if (this.context.busy) return;
        this.context.showTasks = false;
        this.context.render();
        void this.context.plugin.persist();
        (_a = this.context.contentEl.querySelector(".tasktime-day-tasks")) == null ? void 0 : _a.focus({ preventScroll: true });
      };
      const button = iconButton(header, "x", "Close task panel", close);
      button.addClass("tasktime-day-close");
      button.setAttribute("data-tt-nav", "day-close");
      root.onkeydown = (event) => {
        if (event.key !== "Escape" || event.defaultPrevented || this.context.busy || event.target.closest('textarea,input:not([type="checkbox"]),[contenteditable="true"]') || root.ownerDocument.querySelector(".menu, .modal-container")) return;
        event.stopPropagation();
        close();
      };
    }
    return heading2;
  }
  drawList(root, plan, nowMin, date = this.context.date) {
    var _a;
    const side = root.closest(".tasktime-side-panel");
    if (this.context.mode === "day") {
      this.drawTaskListHeader(root, date, "Tasks");
      this.drawAllDay(root, date);
    }
    if (this.context.mode === "day" || side && plan.length) {
      const section = root.createEl("details", { cls: "tasktime-panel-schedule" });
      section.createEl("summary", { text: "Scheduled \xB7 " + plan.length });
      const folded = this.context.collapsedSchedules;
      section.open = !folded.has(date);
      section.ontoggle = () => {
        if (section.open) folded.delete(date);
        else folded.add(date);
      };
      root = section;
    }
    if (!plan.length) {
      if (this.context.mode === "cycle") {
        root.createEl("p", { cls: "tasktime-hint", text: "No timed activities. Use + to schedule one." });
      } else {
        root.createEl("p", { cls: "tasktime-hint", text: "No timed tasks. Use Add task or choose a time in the calendar." });
      }
      return;
    }
    const fmt = this.context.plugin.data.clockFormat;
    const mobile = mobileUI(root.ownerDocument);
    const list2 = root.createEl("ul", { cls: "tasktime-list", attr: { tabindex: "0", "aria-label": "Scheduled tasks" } });
    for (const a of plan) {
      const active3 = nowMin !== null && nowMin >= a.start && nowMin < a.start + a.duration;
      const li = list2.createEl("li", { cls: active3 ? "tasktime-item is-active" : "tasktime-item" });
      li.setAttribute("data-tt-slot", date + "/" + a.start);
      const tint = tintActivity(li, a.name, this.colors);
      markRepeat(li, a);
      if (a.done && this.display.softenCompletedBlocks) li.addClass("is-done");
      if (date < dateKey(/* @__PURE__ */ new Date()) || nowMin !== null && a.start + a.duration <= nowMin) li.addClass("is-past");
      if (a.plainBullet) this.eventMarker(li);
      else {
        const check = li.createEl("input", {
          cls: "tasktime-completion",
          attr: { type: "checkbox", "aria-label": `${a.done ? "Mark unfinished" : "Mark done"}: ${a.name}` }
        });
        check.checked = !!a.done;
        check.onclick = (event) => event.stopPropagation();
        check.onchange = async () => {
          check.disabled = true;
          if (!await this.context.plugin.markBlockDone(date, a.id, check.checked)) check.checked = !!a.done;
          check.disabled = false;
        };
        const dot = li.createSpan({ cls: "tasktime-dot" });
        dot.style.background = (_a = tint != null ? tint : slotColor(a)) != null ? _a : "var(--text-faint)";
      }
      const label = li.createSpan({ cls: "tasktime-item-label" });
      if (a.repeat) label.createSpan({ cls: "tasktime-repeat-label", text: a.repeat.conflict ? "\u21BB \u26A0" : "\u21BB", attr: { title: a.repeat.description } });
      {
        const reschedule = side && (this.context.mode === "day" || this.context.mode === "week") ? {
          duration: a.duration,
          move: (to, start) => this.context.plugin.moveActivityToDay(date, a.id, to, start, a.duration)
        } : void 0;
        const handle = (mobile ? li : label).createEl("button", { cls: "clickable-icon tasktime-month-task-grip", attr: { "aria-label": reschedule ? `Drag ${a.name} to a day or time` : `Drag ${a.name} to another day` } });
        (0, import_obsidian34.setIcon)(handle, "grip-vertical");
        handle.onclick = (event) => event.stopPropagation();
        bindAllDaySource(handle, { date, id: a.id, name: a.name, preserveTime: true, reschedule }, (busy) => {
          this.context.busy = busy;
          if (!busy && this.context.dirty) this.context.render();
        });
      }
      const title = label.createSpan({ cls: "tasktime-item-name" });
      renderActivityLabel(title, displayTaskName(a.name, this.context.priorityTags, a.plainBullet, void 0, this.display.showBlockTags), this.colors, (target, newLeaf) => void this.context.plugin.openTaskLink(target, newLeaf, date));
      decorateTitle(title, a, { ...this.display, activityColors: this.colors });
      const priority = !a.plainBullet && priorityFromTitle(a.name, this.context.priorityTags);
      if (priority) label.createSpan({ cls: "tasktime-priority", text: priority, attr: { "aria-label": `${priority} priority` } });
      const time = li.createSpan({
        cls: "tasktime-item-time",
        text: `${formatClock(a.start, fmt)}\u2013${formatClock(a.start + a.duration, fmt)}`
      });
      time.createSpan({ cls: "tasktime-item-duration", text: " \xB7 " + formatDuration(a.duration) });
      drawChildItems(
        li,
        a.children,
        (line, done) => this.context.plugin.markChildDone(date, a.id, line, done),
        (target, newLeaf) => void this.context.plugin.openTaskLink(target, newLeaf, date),
        this.context.childDisclosure(date, a.id)
      );
      this.taskActions(li, li, date, a);
      li.onclick = () => this.context.plugin.openActivityModal(date, a);
    }
  }
};

// src/ui/planner/cycle-nav.ts
var import_obsidian35 = require("obsidian");
var presets3 = [2, 4, 6, 8, 12, 13, 26, 52];
var weekLabel = (weeks) => weeks === 1 ? "1 week" : weeks + " weeks";
function changePeriod(context, period, anchor) {
  const data = context.plugin.data;
  data.cyclePeriod = typeof period === "number" ? "weeks" : period;
  if (typeof period === "number") data.cycleWeeks = period;
  if (anchor) data.cycleAnchor = anchor;
  context.selectDate(anchor != null ? anchor : context.date);
  void context.plugin.persist();
}
var CycleOptions = class extends import_obsidian35.Modal {
  constructor(context, editStart) {
    super(context.plugin.app);
    this.context = context;
    this.editStart = editStart;
  }
  onOpen() {
    const data = this.context.plugin.data;
    const root = this.contentEl;
    this.setTitle(this.editStart ? "Set cycle start date" : "Custom cycle");
    let weeks = data.cycleWeeks;
    let anchor = data.cycleAnchor || this.context.date;
    if (this.editStart) {
      new import_obsidian35.Setting(root).setName("First week").setDesc("Choose any date in the first week. This switches to " + weekLabel(weeks) + ".").addText((input) => {
        input.inputEl.type = "date";
        input.setValue(anchor).onChange((value) => {
          anchor = value;
        });
      });
    } else {
      new import_obsidian35.Setting(root).setName("Cycle length").addDropdown((dd) => {
        for (let i = 1; i <= MAX_CYCLE_WEEKS; i++) dd.addOption(String(i), weekLabel(i));
        dd.setValue(String(weeks)).onChange((value) => {
          weeks = Number(value);
        });
      });
    }
    const error = root.createDiv({ cls: "tasktime-editor-error", attr: { role: "alert" } });
    new import_obsidian35.Setting(root).addButton((b) => b.setButtonText("Cancel").onClick(() => this.close())).addButton((b) => b.setButtonText("Apply").setCta().onClick(() => {
      if (this.editStart && (!/^\d{4}-\d{2}-\d{2}$/.test(anchor) || dateKey(parseKey(anchor)) !== anchor)) {
        error.textContent = "Choose a valid date.";
        return;
      }
      this.close();
      changePeriod(this.context, weeks, this.editStart ? anchor : void 0);
    }));
  }
};
function renderCyclePeriodMenu(context, tools) {
  const data = context.plugin.data;
  const weeksMode = data.cyclePeriod === "weeks";
  const mobile = mobileUI(tools.ownerDocument);
  const name = weeksMode ? weekLabel(data.cycleWeeks) : { month: "Month", quarter: "Quarter", year: "Year", weeks: "" }[data.cyclePeriod];
  const trigger = tools.createEl("button", { cls: "tasktime-cycle-period", attr: {
    "aria-label": "Planning period \xB7 " + (data.cyclePeriod === "weeks" ? weekLabel(data.cycleWeeks) : calendarPeriodLabels[data.cyclePeriod]),
    "aria-haspopup": "menu",
    "aria-expanded": "false",
    "data-tt-nav": "period"
  } });
  trigger.createSpan({ cls: "tasktime-period-name", text: name });
  trigger.createSpan({ cls: "tasktime-period-short", text: weeksMode ? data.cycleWeeks + "w" : name === "Quarter" ? "Qtr" : name });
  const populate = (menu) => {
    for (const weeks of presets3) menu.addItem((item) => item.setTitle(weekLabel(weeks)).setChecked(weeksMode && weeks === data.cycleWeeks).onClick(oncePerOpening(() => changePeriod(context, weeks))));
    menu.addSeparator();
    for (const period of CALENDAR_PERIODS) {
      menu.addItem((item) => item.setTitle(calendarPeriodLabels[period]).setChecked(data.cyclePeriod === period).onClick(oncePerOpening(() => changePeriod(context, period))));
    }
    menu.addItem((item) => item.setTitle("Custom\u2026").setChecked(weeksMode && !presets3.includes(data.cycleWeeks)).onClick(oncePerOpening(() => new CycleOptions(context, false).open())));
    menu.addItem((item) => item.setTitle("Set cycle start date\u2026").setIcon("calendar-days").onClick(oncePerOpening(() => new CycleOptions(context, true).open())));
  };
  trigger.onclick = mobile ? mobileMenuTrigger(trigger, context.contentEl, populate) : () => showPlannerMenu(trigger, populate);
}

// src/ui/planner/period-nav.ts
var import_obsidian36 = require("obsidian");

// src/ui/calendar/month.ts
function monthDays(date, firstWeekday) {
  const first = `${date.slice(0, 7)}-01`;
  const start = weekStart(first, firstWeekday);
  return Array.from({ length: 42 }, (_, i) => addDays(start, i));
}
function shiftMonth(date, offset) {
  const value = parseKey(date), day = value.getDate();
  value.setDate(1);
  value.setMonth(value.getMonth() + offset);
  const last = new Date(value.getFullYear(), value.getMonth() + 1, 0).getDate();
  value.setDate(Math.min(day, last));
  return dateKey(value);
}

// src/ui/planner/period-nav.ts
var weekdayFormat = new Intl.DateTimeFormat(void 0, { weekday: "short" });
var dateFormat = new Intl.DateTimeFormat(void 0, { day: "numeric", month: "short", year: "numeric" });
var shortDate2 = new Intl.DateTimeFormat(void 0, { day: "numeric", month: "short" });
var numericDate = new Intl.DateTimeFormat(void 0, { month: "numeric", day: "numeric" });
var monthFormat = new Intl.DateTimeFormat(void 0, { month: "long", year: "numeric" });
var shortMonth = new Intl.DateTimeFormat(void 0, { month: "short", year: "numeric" });
function updatePeriodNav(root, date, mode, period, kind) {
  const value = parseKey(date);
  const picker = root.querySelector(".tasktime-date-picker");
  const label = root.querySelector(".tasktime-date-label");
  if (!picker || !label) return;
  picker.value = date;
  const selected2 = dateFormat.format(value);
  let captions = [selected2, date];
  const range3 = period && (mode === "week" || kind === "weeks");
  let detail = "";
  if (range3) {
    const start = parseKey(period.start), end = parseKey(period.end);
    detail = dateFormat.formatRange(start, end);
    const compact = shortDate2.format(start) + " \u2013 " + shortDate2.format(end);
    captions = mode === "week" ? [compact] : [detail, compact];
    captions.push(
      shortDate2.formatRange(start, end).replace(/\s*–\s*/u, "\u2013"),
      numericDate.format(start) + "\u2013" + numericDate.format(end)
    );
  } else if (period && kind === "month") {
    captions = [monthFormat.format(value), shortMonth.format(value), date.slice(0, 7)];
  } else if ((period == null ? void 0 : period.label) && kind === "quarter") {
    captions = [period.label + " \xB7 " + date.slice(0, 4)];
  } else if (period && kind === "year") {
    captions = [date.slice(0, 4)];
  } else if (mode === "day") {
    const weekday4 = weekdayFormat.format(value) + " ";
    captions = [weekday4 + selected2, weekday4 + shortDate2.format(value)];
  }
  if (period) detail = (detail || captions[0]) + " \xB7 Selected " + selected2;
  else detail = captions[0];
  picker.setAttribute("aria-label", "Jump to date \xB7 " + detail);
  picker.title = detail;
  const symbol = root.querySelector(".tasktime-date-symbol");
  if (symbol) symbol.hidden = false;
  for (const caption of captions) {
    label.textContent = caption;
    if (!label.clientWidth || label.scrollWidth <= label.clientWidth) break;
    if (symbol && range3 && (mode === "week" || caption !== captions[0])) {
      symbol.hidden = true;
      if (label.scrollWidth <= label.clientWidth) break;
    }
  }
}
function movePeriod(context, step) {
  const { mode, date } = context;
  if (mode === "cycle") {
    const data = context.plugin.data;
    return context.selectDate(data.cyclePeriod === "month" ? shiftMonth(date, step) : shiftCycle(date, data, step));
  }
  const count = mode === "week" ? weekStep(context.plugin.data) : 1;
  const anchor = mode === "week" && count < 7 ? context.displayedDays[0] : date;
  context.selectDate(addDays(anchor, step * count));
}
function renderPeriodNav(context, tools, date, isToday, minimal = false) {
  const nav = tools.createDiv({ cls: "tasktime-date-nav", attr: { role: "group", "aria-label": "Date navigation" } });
  const { mode } = context;
  const cycle2 = mode === "cycle" ? cyclePeriod(date, context.plugin.data) : void 0;
  const count = mode === "week" ? weekStep(context.plugin.data) : 1;
  const shortWeek = mode === "week" && count < 7;
  const anchor = shortWeek ? context.displayedDays[0] : date;
  const period = cycle2 && context.plugin.data.cyclePeriod === "month" ? "month" : shortWeek ? count === 1 ? "day" : `${count} days` : mode;
  const move = (step) => movePeriod(context, step);
  if (mobileUI(nav.ownerDocument)) bindDateSwipe(nav, move);
  const previous = iconButton(nav, "chevron-left", `Previous ${period}`, () => move(-1));
  previous.addClass("tasktime-previous-period");
  previous.setAttribute("data-tt-nav", "previous");
  const label = isToday && mode === "day" ? "Return to the current time" : "Return to today";
  const center = nav.createEl("button", { cls: "tasktime-today", attr: { "aria-label": label } });
  center.setAttribute("data-tt-nav", "today");
  center.textContent = "Today";
  const today = dateKey(/* @__PURE__ */ new Date());
  const current = cycle2 ? cycle2.days.includes(today) : mode === "week" ? context.displayedDays.includes(today) : isToday;
  if (current) center.setAttribute("aria-current", "date");
  center.onclick = () => {
    if (mode === "day" && (minimal || context.plugin.data.dayLayout !== "circle")) {
      context.focusNow = true;
      context.weekScroll = null;
    }
    if (cycle2) context.selectDate(dateKey(/* @__PURE__ */ new Date()), "day");
    else context.selectDate(dateKey(/* @__PURE__ */ new Date()));
  };
  plannerTooltip(center, label);
  const next = iconButton(nav, "chevron-right", `Next ${period}`, () => move(1));
  next.addClass("tasktime-next-period");
  next.setAttribute("data-tt-nav", "next");
  nav.onkeydown = (event) => {
    if (event.target !== center && event.target !== next && event.target !== previous || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    if (!["ArrowLeft", "ArrowRight", "Home"].includes(event.key)) return;
    event.preventDefault();
    event.stopPropagation();
    if (event.key === "Home") center.click();
    else move(event.key === "ArrowLeft" ? -1 : 1);
  };
  if (!minimal) nav.createSpan({ cls: "tasktime-action-separator", attr: { "aria-hidden": "true" } });
  const jump = nav.createDiv({ cls: "tasktime-jump" });
  (0, import_obsidian36.setIcon)(jump.createSpan({ cls: "tasktime-date-symbol", attr: { "aria-hidden": "true" } }), "calendar-days");
  jump.createSpan({ cls: "tasktime-date-label", attr: { "aria-hidden": "true" } });
  const picker = jump.createEl("input", { cls: "tasktime-date-picker", attr: { type: "date", "aria-label": "Jump to date" } });
  picker.onchange = () => {
    if (/^\d{4}-\d{2}-\d{2}$/.test(picker.value) && dateKey(parseKey(picker.value)) === picker.value) {
      if (cycle2) context.selectDate(picker.value, "day");
      else context.selectDate(picker.value);
    }
  };
  if (cycle2) {
    nav.addClass("tasktime-cycle-nav");
    renderCyclePeriodMenu(context, tools);
  }
  const days = mode === "week" ? context.displayedDays : [];
  const week = days.length > 1 ? { start: days[0], end: days[days.length - 1] } : void 0;
  return () => updatePeriodNav(nav, anchor, mode, cycle2 != null ? cycle2 : week, cycle2 ? context.plugin.data.cyclePeriod : void 0);
}

// src/ui/planner/visibility.ts
function hasSchedule(context) {
  return context.mode === "day" || context.mode === "week" && context.plugin.data.weekLayout !== "list";
}
function visibilityOptions(context, parent) {
  var _a, _b, _c, _d;
  const hasTimeline = hasSchedule(context);
  const { mode, plugin } = context;
  const data = plugin.data;
  const tools = [], view = [], planning = [];
  const options = [tools, view, planning];
  let section = view;
  function add(title, icon, checked, change, tooltip) {
    const toggle = () => {
      change();
      if (parent) context.render();
      void plugin.persist();
    };
    section.push({ title, icon, checked, toggle });
    const label = title === "Weekly tasks" ? "Weekly Tasks" : title.toLowerCase();
    if (!parent || mode === "day" && title === "Task panel") return;
    const button = iconButton(parent, icon, tooltip != null ? tooltip : `${checked ? "Hide" : "Show"} ${label}`, toggle);
    button.addClass("tasktime-visibility-shortcut");
    if (!tooltip) button.setAttribute("aria-expanded", String(checked));
    return button;
  }
  if (data.activityTimerEnabled || ((_a = plugin.activityTimer) == null ? void 0 : _a.active)) {
    const title = () => {
      var _a2, _b2;
      return (_b2 = (_a2 = plugin.activityTimer) == null ? void 0 : _a2.menuLabel) != null ? _b2 : timerLabels.feature;
    };
    const icon = "circle-play";
    const toggle = () => plugin.activityTimer.open();
    tools.push({ get title() {
      return title();
    }, icon, toggle });
    if (parent) iconButton(parent, icon, title(), toggle).addClass("tasktime-visibility-shortcut");
  }
  const focus = () => plugin.openFocus();
  tools.push({ title: "Focus", icon: "focus", toggle: focus });
  if (parent) iconButton(parent, "focus", "Open focus mode", focus).addClass("tasktime-visibility-shortcut");
  if (context.minimalBlocks) return options;
  if (mode === "cycle" && data.cycleEnabled && data.timeInsightsEnabled && context.insights) {
    const insights = context.insights;
    const toggle = () => insights.toggle();
    view.push({ title: "Time insights", icon: "chart-column", checked: insights.open, toggle });
    if (parent) {
      const button = iconButton(parent, "chart-column", "Time insights", toggle);
      button.addClass("tasktime-visibility-shortcut");
      button.setAttribute("aria-pressed", String(insights.open));
      button.setAttribute("data-tt-nav", "insights");
    }
    if (insights.open) return options;
  }
  if (mode === "cycle") {
    add("Details panel", "panel-right", !data.hideCyclePanel, () => {
      data.hideCyclePanel = !data.hideCyclePanel;
    });
    if (!data.hideCyclePanel && data.cyclePanelMode === "tasks" && data.weeklyTasksEnabled) add("Weekly tasks", "calendar-check", !data.hideWeeklyNoteTasks, () => {
      data.hideWeeklyNoteTasks = !data.hideWeeklyNoteTasks;
    });
    section = planning;
    if (data.dayHoursEnabled && data.cycleRange === "calendar") {
      const hours4 = add("Day hours only", "timer", data.hideOutsideHours, () => {
        data.hideOutsideHours = !data.hideOutsideHours;
      }, data.hideOutsideHours ? "Count all 24 hours per day" : "Count configured day hours only");
      hours4 == null ? void 0 : hours4.addClass("tasktime-hours-toggle");
      hours4 == null ? void 0 : hours4.setAttribute("aria-label", "Count day hours only");
      hours4 == null ? void 0 : hours4.setAttribute("aria-pressed", String(data.hideOutsideHours));
    }
    add(
      "Weekends",
      "calendar-days",
      !data.excludeCycleWeekends,
      () => {
        data.excludeCycleWeekends = !data.excludeCycleWeekends;
      },
      data.excludeCycleWeekends ? "Include weekends in Cycle totals" : "Exclude weekends from Cycle totals"
    );
    if (data.timeBlocksEnabled) {
      (_b = add("Cycle blocks", "blocks", data.showCycleBlocks, () => {
        data.showCycleBlocks = !data.showCycleBlocks;
      })) == null ? void 0 : _b.addClass("tasktime-blocks-toggle");
    }
    return options;
  }
  if (mode === "week" && data.weeklyTasksEnabled) {
    add("Weekly tasks", "calendar-check", !data.hideWeeklyNoteTasks, () => {
      data.hideWeeklyNoteTasks = !data.hideWeeklyNoteTasks;
    });
  }
  add("All-day tasks", "sun", !context.hideAllDay, () => {
    context.hideAllDay = !context.hideAllDay;
  });
  if (hasTimeline && (mode !== "week" || parent)) {
    add("Task panel", "list-checks", context.showTasks, () => {
      context.showTasks = !context.showTasks;
    });
  }
  if (mode === "day") {
    const layout = data.dayLayout;
    add("Now and Next", "list-start", data.nowNext[layout], () => {
      data.nowNext[layout] = !data.nowNext[layout];
    });
  }
  if (!parent && data.activityColorsEnabled && data.activityColors.length) {
    add("Categories", "tags", data.showMobileActivityLegend, () => {
      data.showMobileActivityLegend = !data.showMobileActivityLegend;
    });
  }
  if (hasTimeline) {
    const blocks = (mode === "day" ? data.dayLayout : data.weekLayout) === "blocks";
    if (blocks) (_c = add("Paint tool", "paintbrush", data.showPaintButton, () => {
      data.showPaintButton = !data.showPaintButton;
    })) == null ? void 0 : _c.addClass("tasktime-quick-toggle");
  }
  section = planning;
  if (data.dayHoursEnabled && hasTimeline) {
    const title = "Day hours only";
    const tooltip = data.hideOutsideHours ? "Show hours outside day hours" : "Hide hours outside day hours";
    const hours4 = add(title, "timer", data.hideOutsideHours, () => {
      data.hideOutsideHours = !data.hideOutsideHours;
      context.centerTimeline = true;
    }, tooltip);
    hours4 == null ? void 0 : hours4.addClass("tasktime-hours-toggle");
    hours4 == null ? void 0 : hours4.setAttribute("aria-label", title);
    hours4 == null ? void 0 : hours4.setAttribute("aria-pressed", String(data.hideOutsideHours));
  }
  if (data.timeBlocksEnabled && data.blockDurations[mode]) {
    (_d = add("Time blocks", "blocks", !data.hideTimeBlocks[mode], () => {
      data.hideTimeBlocks[mode] = !data.hideTimeBlocks[mode];
    })) == null ? void 0 : _d.addClass("tasktime-blocks-toggle");
  }
  return options;
}
function paneMenuVersion(context, pinned) {
  const week = context.mode === "week";
  return JSON.stringify([
    "tasktime",
    pinned,
    context.mode,
    context.date,
    context.mode === "day" && context.plugin.data.dayLayout,
    context.minimalBlocks,
    context.plugin.canUndoSchedule,
    week && context.displayedDays,
    week && context.plugin.data.weekStartsOn,
    visibilityOptions(context).map((group) => group.map((option) => [option.title, option.checked]))
  ]);
}
function populateViewOptions(menu, context, mobile, options = visibilityOptions(context)) {
  const { plugin } = context;
  const actions = [], workspace = [];
  if (mobile) {
    const week = context.mode === "week";
    const days = week ? context.displayedDays : [context.date];
    const selected2 = days.includes(context.date) ? context.date : days[0];
    actions.push({ title: "Add task", icon: "plus", toggle: () => plugin.openTaskFromList(selected2) });
    if (!week) {
      actions.push({ title: "Daily note", icon: "file-text", toggle: () => void plugin.openDailyNote(selected2) });
    } else if (plugin.data.weeklyTasksEnabled) {
      const start = weekStart(days[0], plugin.data.weekStartsOn);
      actions.push({ title: "Weekly note", icon: "file-text", toggle: () => void plugin.openWeeklyNote(start) });
    }
    if (plugin.canUndoSchedule) actions.push({ title: "Undo schedule", icon: "undo-2", toggle: () => void plugin.undoSchedule() });
  }
  const screen = context.screen;
  if (screen) workspace.push({
    title: screen.active ? "Exit full screen" : "Full screen",
    icon: screen.active ? "minimize-2" : "maximize-2",
    toggle: () => screen.toggle()
  });
  if (mobile && context.inSidebar && !(screen == null ? void 0 : screen.active)) {
    workspace.push({ title: "Main pane", icon: "panel-top", toggle: () => void plugin.openInMainPane() });
  }
  let populated = false;
  for (const group of [actions, ...options, workspace]) {
    if (!group.length) continue;
    if (populated) menu.addSeparator();
    populated = true;
    for (const option of group) {
      menu.addItem((item) => {
        item.setTitle(option.title).setIcon(option.icon);
        if (option.checked !== void 0) item.setChecked(option.checked);
        item.onClick(mobile ? oncePerOpening(option.toggle) : option.toggle);
      });
    }
  }
}
function renderVisibilityControls(parent, context, mobile) {
  parent.setAttribute("data-view-options", context.plugin.data.desktopViewOptions);
  const options = mobile ? void 0 : visibilityOptions(context, parent);
  const populate = (menu) => populateViewOptions(menu, context, mobile, options);
  const trigger = iconButton(parent, "eye", "View options", () => showPlannerMenu(trigger, populate), !mobile);
  if (mobile) trigger.onclick = mobileMenuTrigger(trigger, context.contentEl, populate);
  trigger.addClass("tasktime-visibility-menu");
  trigger.setAttribute("aria-haspopup", "menu");
  trigger.setAttribute("aria-expanded", "false");
  if (!mobile) parent.createSpan({ cls: "tasktime-action-separator", attr: { "aria-hidden": "true" } });
}

// src/ui/planner/toolbar.ts
var import_obsidian37 = require("obsidian");
var layouts = {
  calendar: { name: "Calendar", icon: "calendar" },
  grid: { name: "Grid", icon: "layout-grid" },
  minimal: { name: "Minimal Blocks", icon: "minimize-2" },
  blocks: { name: "Blocks", icon: "layout-grid" },
  circle: { name: "Clock", icon: "clock" },
  vertical: { name: "Vertical", icon: "columns-3" },
  horizontal: { name: "Horizontal", icon: "rows-3" },
  list: { name: "Tasks list", icon: "list" }
};
function renderPlannerToolbar(context, root, isToday, useHeader = false) {
  var _a;
  const screen = context.screen;
  const exitScreen = (parent) => {
    if (screen == null ? void 0 : screen.active) iconButton(parent, "minimize-2", "Exit full screen", () => screen.toggle(), false).addClass("tasktime-exit-screen");
  };
  if (context.minimalBlocks) {
    const bar = root.createDiv({ cls: "tasktime-minimal-nav" });
    exitScreen(bar);
    const fitDate2 = renderPeriodNav(context, bar, context.date, isToday, true);
    const exit = iconButton(bar, "maximize-2", "Exit Minimal Blocks", () => {
      context.minimalBlocks = false;
      context.render();
    });
    exit.setAttribute("data-tt-nav", "layout");
    fitDate2();
    return;
  }
  const toolbar = root.createDiv({ cls: "tasktime-toolbar" });
  if (!mobileUI(root.ownerDocument) && context.plugin.data.desktopViewOptions !== "buttons") toolbar.addClass("tasktime-adaptive");
  const days = context.mode === "week" ? context.displayedDays : [context.date];
  const selectedDate = days.includes(context.date) ? context.date : days[0];
  const views = toolbar.createDiv({ cls: "tasktime-nav tasktime-views", attr: { role: "group", "aria-label": "View and layout" } });
  renderViewSwitch(context, views);
  const mobile = mobileUI(root.ownerDocument);
  if (!useHeader && !((_a = context.insights) == null ? void 0 : _a.open)) renderLayout(context, views, mobile);
  const hasTimeline = hasSchedule(context);
  if (!useHeader) {
    const actions = toolbar.createDiv({ cls: "tasktime-nav tasktime-actions", attr: { role: "group", "aria-label": "View options and tasks" } });
    if (!mobile && context.plugin.canUndoSchedule) iconButton(actions, "undo-2", "Undo last schedule change", () => void context.plugin.undoSchedule());
    renderVisibilityControls(actions, context, mobile);
    exitScreen(actions);
    if (!mobile) {
      if (context.mode !== "week") {
        iconButton(actions, "file-text", "Open selected Daily Note", () => void context.plugin.openDailyNote(context.date));
      } else if (context.plugin.data.weeklyTasksEnabled) {
        iconButton(actions, "file-text", "Open weekly note", () => void context.plugin.openWeeklyNote(weekStart(days[0], context.plugin.data.weekStartsOn)));
      } else actions.addClass("tasktime-no-note");
      iconButton(actions, "plus", "Add task", () => context.plugin.openTaskFromList(context.mode === "week" ? selectedDate : context.date)).addClass("tasktime-add");
    }
  }
  const tools = toolbar.createDiv({ cls: "tasktime-nav tasktime-tools-row", attr: { role: "group", "aria-label": context.mode === "cycle" ? "Date and period" : "Date and zoom" } });
  const fitDate = renderPeriodNav(context, tools, selectedDate, isToday);
  if (hasTimeline) renderZoom(context, tools);
  if (context.mode === "day" && !context.minimalBlocks) {
    tools.addClass("tasktime-day-tools");
    const button = iconButton(tools, "list-checks", context.showTasks ? "Hide task panel" : "Show task panel", () => {
      var _a2;
      context.showTasks = !context.showTasks;
      context.render();
      void context.plugin.persist();
      (_a2 = context.contentEl.querySelector(context.showTasks ? ".tasktime-day-close" : ".tasktime-day-tasks")) == null ? void 0 : _a2.focus({ preventScroll: true });
    });
    button.addClass("tasktime-day-tasks");
    button.setAttribute("data-tt-nav", "day-tasks");
    button.setAttribute("aria-expanded", String(context.showTasks));
    button.createSpan({ text: "Tasks" });
  }
  fitDate();
}
function renderZoom(context, tools) {
  const zoomTools = tools.createDiv({ cls: "tasktime-nav tasktime-zoom-controls", attr: { role: "group", "aria-label": "Schedule zoom" } });
  const baseline = context.mode === "day" ? DAY_DEFAULT_ZOOM : 1;
  const less = zoomTools.createEl("button", { text: "\u2212", attr: { "aria-label": "Zoom out" } });
  less.setAttribute("data-tt-nav", "out");
  less.disabled = context.zoom <= MIN_ZOOM;
  less.onclick = () => context.setZoom(context.zoom / 1.25);
  const reset = zoomTools.createEl("button", { text: `${Math.round(context.zoom / baseline * 100)}%`, attr: { "aria-label": "Reset zoom to 100%", title: "Reset zoom \xB7 pinch or Ctrl/Command + scroll to zoom" } });
  reset.setAttribute("data-tt-nav", "reset");
  reset.setAttribute("data-zoomed", String(context.zoom !== baseline));
  const mobile = mobileUI(context.contentEl.ownerDocument);
  if (mobile && context.mode !== "day") {
    reset.onclick = reset.ondblclick = () => context.setZoom(baseline);
  } else {
    reset.setAttribute("aria-label", "Zoom presets");
    reset.setAttribute("title", "Zoom presets \xB7 100% resets zoom");
    reset.setAttribute("aria-haspopup", "menu");
    reset.setAttribute("aria-expanded", "false");
    const populate = (menu) => {
      for (const percent2 of [50, 75, 100, 125, 150, 175, 200, 250, 300, 400, 600, 800]) {
        const scale = percent2 / 100 * baseline;
        if (scale < MIN_ZOOM || scale > MAX_ZOOM) continue;
        menu.addItem((item) => item.setTitle(percent2 === 100 ? "100% (Reset)" : percent2 + "%").setChecked(Math.abs(context.zoom - scale) < 1e-3).onClick(oncePerOpening(() => context.setZoom(scale))));
      }
    };
    reset.onclick = mobile ? mobileMenuTrigger(reset, context.contentEl, populate) : () => showPlannerMenu(reset, populate);
  }
  const moreZoom = zoomTools.createEl("button", { text: "+", attr: { "aria-label": "Zoom in" } });
  moreZoom.setAttribute("data-tt-nav", "in");
  moreZoom.disabled = context.zoom >= MAX_ZOOM;
  moreZoom.onclick = () => context.setZoom(context.zoom * 1.25);
}
function renderViewSwitch(context, views) {
  const tabs = views.createDiv({ cls: "tasktime-mode-switch", attr: { "aria-label": "Planner view", role: "group" } });
  const modes = ["day", "week"];
  if (context.plugin.data.cycleEnabled) modes.push("cycle");
  for (const mode of modes) {
    const button = tabs.createEl("button", { text: mode === "day" ? "Day" : mode === "week" ? "Week" : "Cycle", attr: { "aria-pressed": String(context.mode === mode) } });
    button.setAttribute("data-tt-nav", mode);
    button.onkeydown = (event) => {
      if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
      const index = modes.indexOf(mode);
      const next = event.key === "ArrowRight" ? (index + 1) % modes.length : event.key === "ArrowLeft" ? (index + modes.length - 1) % modes.length : event.key === "Home" ? 0 : event.key === "End" ? modes.length - 1 : -1;
      if (next < 0) return;
      event.preventDefault();
      event.stopPropagation();
      const target = tabs.children[next];
      target.focus({ preventScroll: true });
      target.click();
    };
    button.onclick = () => switchView(context, mode);
  }
}
function switchView(context, mode) {
  if (context.mode === mode) return;
  context.mode = mode;
  context.captureSpan = void 0;
  context.centerTimeline = true;
  context.syncVisible();
  context.render();
}
function renderLayout(context, views, mobile) {
  views.createSpan({ cls: "tasktime-action-separator", attr: { "aria-hidden": "true" } });
  const picker = mobile ? views.createEl("button", { cls: "tasktime-layout-picker", attr: { type: "button", "data-tt-nav": "layout", "aria-haspopup": "menu", "aria-expanded": "false" } }) : views.createDiv({ cls: "tasktime-layout-picker" });
  const symbol = picker.createSpan({ cls: "tasktime-layout-icon", attr: { "aria-hidden": "true" } });
  const label = picker.createSpan({ cls: "tasktime-layout-name", attr: { "aria-hidden": "true" } });
  (0, import_obsidian37.setIcon)(picker.createSpan({ cls: "tasktime-layout-chevron", attr: { "aria-hidden": "true" } }), "chevron-down");
  const display = (key3) => {
    (0, import_obsidian37.setIcon)(symbol, layouts[key3].icon);
    label.textContent = layouts[key3].name;
    const title = "Schedule layout \xB7 " + layouts[key3].name;
    if (mobile) picker.setAttribute("aria-label", title);
    else plannerTooltip(picker, title);
  };
  const { selected: selected2, options, choose, populate } = layoutChoices(context, display);
  display(selected2);
  if (mobile) {
    picker.onclick = mobileMenuTrigger(picker, context.contentEl, populate);
    return;
  }
  const layout = picker.createEl("select", { attr: { "aria-label": "Schedule layout", "data-tt-nav": "layout" } });
  for (const value of options) layout.createEl("option", { value, text: layouts[value].name });
  layout.value = selected2;
  layout.onchange = () => choose(layout.value);
}
function headerLayout(context) {
  var _a;
  if ((_a = context.insights) == null ? void 0 : _a.open) return { icon: "x", name: "Close time insights" };
  return layouts[layoutChoices(context).selected];
}
function populateHeaderLayouts(menu, context) {
  const insights = context.insights;
  if (insights == null ? void 0 : insights.open) {
    menu.addItem((item) => item.setTitle("Close time insights").setIcon("x").onClick(oncePerOpening(() => insights.toggle())));
    return;
  }
  layoutChoices(context).populate(menu);
}
function layoutChoices(context, display) {
  const data = context.plugin.data;
  const day = context.mode === "day";
  const cycle2 = context.mode === "cycle";
  const options = cycle2 ? ["calendar", "grid"] : day ? ["circle", "vertical", "blocks"] : data.enableWeekHorizontal ? ["vertical", "horizontal", "blocks", "list"] : ["vertical", "blocks", "list"];
  if (!cycle2 && data.enableMinimalBlocks) options.push("minimal");
  let selected2 = cycle2 ? data.cycleLayout : context.minimalBlocks ? "minimal" : day ? data.dayLayout : data.weekLayout === "horizontal" && !data.enableWeekHorizontal ? "vertical" : data.weekLayout;
  const choose = (key3) => {
    if (key3 === selected2 || !options.includes(key3)) return;
    if (key3 === "calendar" || key3 === "grid") {
      data.cycleLayout = key3;
      selected2 = key3;
      display == null ? void 0 : display(key3);
      void context.plugin.persist();
      return;
    }
    if (key3 === "minimal") {
      context.minimalBlocks = true;
      context.render();
      return;
    }
    if (context.minimalBlocks) {
      context.minimalBlocks = false;
      if (key3 === (day ? data.dayLayout : data.weekLayout)) {
        context.render();
        return;
      }
    }
    if (day) {
      if (key3 === "horizontal" || key3 === "list" || key3 === data.dayLayout) return;
      data.dayLayout = key3;
    } else {
      if (key3 === "circle" || key3 === data.weekLayout) return;
      data.weekLayout = key3;
    }
    selected2 = key3;
    display == null ? void 0 : display(key3);
    context.weekScroll = null;
    context.centerTimeline = true;
    void context.plugin.persist();
  };
  function populate(menu) {
    for (const key3 of options) {
      menu.addItem((item) => item.setTitle(layouts[key3].name).setIcon(layouts[key3].icon).setChecked(key3 === selected2).onClick(oncePerOpening(() => choose(key3))));
    }
  }
  return { selected: selected2, options, choose, populate };
}

// src/ui/view.ts
var import_obsidian39 = require("obsidian");

// src/ui/planner/cycle-agenda.ts
var heading = new Intl.DateTimeFormat(void 0, { weekday: "short", day: "numeric", month: "short" });
function drawCycleAgenda(panel, upper, context, days, today, now, offset, follow) {
  panel.addClass("is-period-agenda");
  const lists = new PlannerTaskLists(context);
  const groups = days.map((day) => panel.createDiv({
    cls: "tasktime-month-agenda-day tasktime-cycle-agenda-day",
    attr: { "data-agenda-date": day }
  }));
  const rendered = /* @__PURE__ */ new Set();
  function populate(index) {
    const radius = Math.max(7, Math.ceil(panel.clientHeight / 60));
    for (let i = Math.max(0, index - radius); i <= Math.min(days.length - 1, index + radius); i++) {
      if (rendered.has(i)) continue;
      rendered.add(i);
      const group = groups[i], day = days[i];
      lists.bindDayListTarget(group, day);
      lists.drawTaskListHeader(group, day, heading.format(parseKey(day)));
      if (follow && context.plugin.data.hideCycleWeekNumbers) {
        const header = group.querySelector(".tasktime-task-list-header");
        iconButton(header, "calendar-range", "Show selected week", () => context.selectDate(day, "week"));
      }
      lists.drawAllDay(group, day);
      const plan = context.plugin.getPlan(day);
      if (plan.length) lists.drawList(group, plan, day === today ? now : null, day);
    }
  }
  let current = follow ? days.indexOf(context.date) : 0;
  populate(current);
  if (follow) groups[current].addClass("is-agenda-focus");
  const top = () => panel.getBoundingClientRect().top + (panel.clientTop || 0);
  const anchor = groups[current].getBoundingClientRect();
  if (follow) panel.scrollTop = anchor.top - top() + Math.min(offset, anchor.height - 1);
  panel.onscroll = () => {
    var _a, _b;
    if (context.busy || !context.contentEl.contains(panel)) return;
    const edge = top() + 2;
    let index = 0, end = days.length;
    while (index + 1 < end) {
      const mid = Math.floor((index + end) / 2);
      if (groups[mid].getBoundingClientRect().top <= edge) index = mid;
      else end = mid;
    }
    if (current === index) return;
    const before = groups[index].getBoundingClientRect().top;
    populate(index);
    panel.scrollTop += groups[index].getBoundingClientRect().top - before;
    if (!follow) {
      current = index;
      return;
    }
    follow(days[index]);
    for (const i of [current, index]) {
      const active3 = i === index;
      groups[i].classList.toggle("is-agenda-focus", active3);
      const cell = upper.querySelector('[data-cycle-date="' + days[i] + '"]');
      if (!cell) continue;
      cell.setAttribute("aria-pressed", String(active3));
      cell.tabIndex = active3 ? 0 : -1;
      if (active3) {
        const bounds = upper.getBoundingClientRect(), rect = cell.getBoundingClientRect();
        const inset = (_b = (_a = upper.querySelector(".tasktime-cycle-ruler")) == null ? void 0 : _a.offsetHeight) != null ? _b : 36;
        if (rect.top < bounds.top + inset || rect.bottom > bounds.bottom) {
          upper.scrollTop += rect.top - bounds.top - (upper.clientHeight - rect.height) / 2;
        }
      }
    }
    current = index;
  };
}

// src/ui/planner/cycle-panel.ts
var import_obsidian38 = require("obsidian");
var short3 = new Intl.DateTimeFormat(void 0, { day: "numeric", month: "short" });
var long = new Intl.DateTimeFormat(void 0, { weekday: "short", day: "numeric", month: "short", year: "numeric" });
function changeLabel(change) {
  if (change === void 0) return "";
  return change === "new" ? "New" : (change > 0 ? "+" : "") + change + "%";
}
function shareLabel(minutes, total) {
  const percent2 = Math.round(100 * minutes / total);
  return percent2 === 0 ? "<1%" : percent2 === 100 && minutes < total ? ">99%" : percent2 + "%";
}
function drawAllocation(root, stats, days, highlight, scope = days ? "Week" : "Cycle", display, offset = 0) {
  var _a;
  const items = days ? weekAllocation(stats, days).sort((a, b) => b.minutes - a.minutes) : stats.allocation;
  const total = items.reduce((sum, item) => sum + item.minutes, 0);
  if (!total) {
    if (days) root.createDiv({ cls: "tasktime-cycle-caption", text: "No scheduled time in the selected hours." });
    return;
  }
  const groups = days ? categoryGroups(items, stats.rules) : stats.groups;
  const compact = root.classList.contains("tasktime-cycle-overview");
  const section = root.createDiv({ cls: "tasktime-cycle-distribution" });
  section.createEl("h5", { text: compact ? "Categories" : scope + " by category" });
  if (compact) {
    section.addClass("is-compact-distribution");
    const strip = section.createDiv({ cls: "tasktime-allocation-strip", attr: { "aria-hidden": "true" } });
    for (const group of groups) {
      if (!group.minutes) continue;
      const part = strip.createSpan();
      part.style.setProperty("--tt-weight", String(group.minutes));
      if (group.color) part.style.setProperty("--tt-tint", group.color);
    }
  }
  const open = display ? (_a = display.openGroups) != null ? _a : display.openGroups = /* @__PURE__ */ new Set() : /* @__PURE__ */ new Set();
  function renderItem(host, item, parent) {
    var _a2;
    const base = (_a2 = parent == null ? void 0 : parent.minutes) != null ? _a2 : total;
    const row = host.createDiv({ cls: "tasktime-cycle-allocation" });
    if (item.color) row.style.setProperty("--tt-tint", item.color);
    const label = row.createSpan({ cls: "tasktime-tree-label" });
    const name = label.createEl(highlight || parent || item.children.length ? "button" : "span", { cls: "tasktime-cycle-category", text: item.name });
    if (highlight) {
      name.setAttribute("aria-pressed", String(highlight.tag === item.tag));
      name.setAttribute("aria-label", "Filter daily and weekly hours by " + item.name);
      name.setAttribute("data-tt-nav", "week-category-" + stats.filters.findIndex((entry) => entry.tag === item.tag));
      name.onclick = () => highlight.toggle(item.tag);
    }
    if (!compact) {
      const line = row.createDiv({ attr: { "aria-hidden": "true" } });
      line.style.setProperty("--tt-share", 100 * item.minutes / base + "%");
    }
    const duration2 = formatDuration(item.minutes).replace("hr", "h");
    if (compact && !mobileUI(root.ownerDocument)) {
      const label2 = row.createSpan({ cls: "tasktime-cycle-duration" });
      label2.createSpan({ cls: "tasktime-full-time", text: duration2 });
      label2.createSpan({ cls: "tasktime-short-time", text: compactHours(item.minutes) });
    } else row.createSpan({ cls: "tasktime-cycle-duration", text: duration2 });
    row.createSpan({ cls: "tasktime-cycle-share", text: shareLabel(item.minutes, base) });
    if (!parent && !item.children.length) {
      label.addClass("is-leaf");
      return;
    }
    const key3 = scope + item.tag;
    const body = host.createDiv({ cls: "tasktime-tree-body" });
    const combined = compact && !highlight;
    const toggle = combined ? name : label.createEl("button", {
      cls: "tasktime-tree-toggle",
      type: "button",
      attr: { "aria-label": (!item.children.length ? "Statistics for " : "Subcategories of ") + item.name }
    });
    if (!compact) label.prepend(toggle);
    const chevron = combined ? name.createSpan({ attr: { "aria-hidden": "true" } }) : toggle;
    const sync = () => {
      body.hidden = !open.has(key3);
      toggle.setAttribute("aria-expanded", String(!body.hidden));
      if (compact) (0, import_obsidian38.setIcon)(chevron, body.hidden ? "chevron-right" : "chevron-down");
      else toggle.textContent = body.hidden ? "\u25B8" : "\u25BE";
      if (!highlight) name.setAttribute("aria-expanded", String(!body.hidden));
      if (!body.hidden && !body.children.length) populate();
    };
    toggle.onclick = () => {
      if (body.hidden) open.add(key3);
      else open.delete(key3);
      sync();
    };
    sync();
    if (!highlight && !combined) name.onclick = () => toggle.click();
    function populate() {
      if (item.children.length || !parent) {
        body.createDiv({ cls: "tasktime-cycle-caption", text: "Share of " + item.name });
        for (const child of item.children) renderItem(body, child, item);
        return;
      }
      body.createDiv({ cls: "tasktime-cycle-caption", text: shareLabel(item.minutes, base) + " of " + parent.name + " \xB7 " + shareLabel(item.minutes, total) + " of " + scope.toLowerCase() });
      if (days) return;
      const dates2 = [...stats.rows.keys()];
      const weeks = Math.ceil((dates2.length + offset) / 7);
      body.createDiv({ cls: "tasktime-cycle-caption", text: "Average per displayed week \xB7 " + formatDuration(Math.round(item.minutes / weeks)) });
      for (let start = -offset; start < dates2.length; start += 7) {
        const week = dates2.slice(Math.max(0, start), start + 7);
        const minutes = week.reduce((sum, day) => {
          const entry = stats.rows.get(day);
          return sum + (entry.included ? groupMinutes(item, entry.categories) : 0);
        }, 0);
        const detail = body.createDiv({ cls: "tasktime-tree-week" });
        detail.createSpan({ text: short3.format(parseKey(week[0])) + " \u2013 " + short3.format(parseKey(week[week.length - 1])) });
        detail.createEl("progress", { attr: { value: String(minutes), max: String(item.minutes) } });
        detail.createSpan({ text: formatDuration(minutes) });
      }
    }
  }
  for (const group of groups) {
    renderItem(section, group);
  }
}
function clearCycleSelection(context, display) {
  var _a, _b;
  const { plugin, date } = context;
  const changed = plugin.data.cyclePanelMode !== "overview";
  plugin.data.cyclePanelMode = "overview";
  display.scroll = (_a = context.contentEl.querySelector(".tasktime-clock-pane")) == null ? void 0 : _a.scrollTop;
  display.weekClick = void 0;
  context.selectDate(date);
  if (changed) void plugin.persist();
  (_b = context.contentEl.querySelector('[data-cycle-date="' + date + '"]')) == null ? void 0 : _b.focus({ preventScroll: true });
}
function drawCyclePanel(root, context, period, stats, display, today, now) {
  var _a, _b;
  const { plugin, date } = context;
  const data = plugin.data;
  const tasks = data.cyclePanelMode === "tasks";
  const selection = (_a = display.selection) != null ? _a : tasks ? "week" : void 0;
  if (tasks && data.continuousCycleAgenda && selection !== "week") return;
  const overview = tasks ? void 0 : root.createDiv({ cls: "tasktime-cycle-overview" });
  const summary = (_b = overview == null ? void 0 : overview.createDiv({ cls: "tasktime-cycle-summary" })) != null ? _b : root;
  const dates2 = short3.format(parseKey(period.start)) + " \u2013 " + short3.format(parseKey(period.end));
  const header = summary.createDiv({ cls: "tasktime-cycle-panel-head" });
  if (selection === "week") {
    const picker = header.createEl("select", { cls: "tasktime-cycle-week-picker", attr: {
      "aria-label": "Choose week",
      "data-tt-nav": "cycle-week-picker"
    } });
    for (let i = 0; i < period.weeks; i++) {
      const start = period.days[Math.max(0, i * 7 - period.offset)];
      const end = period.days[Math.min(period.days.length, (i + 1) * 7 - period.offset) - 1];
      const number = data.showCycleWeekNumbers ? weekNumber(start, data.weekStartsOn).week : i + 1;
      picker.createEl("option", { value: start, text: "Week " + number + " \xB7 " + short3.format(parseKey(start)) + " \u2013 " + short3.format(parseKey(end)) });
      if (date >= start && date <= end) picker.value = start;
    }
    picker.onchange = () => context.selectDate(picker.value, "week");
  } else header.createEl("h4", { text: selection ? long.format(parseKey(date)) : dates2 });
  if (tasks && data.hideCycleWeekNumbers && selection === "day") {
    iconButton(header, "calendar-range", "Show selected week", () => context.selectDate(date, "week"));
  }
  if (selection) {
    iconButton(header, "arrow-up-right", "Open " + selection, () => {
      context.mode = selection;
      context.selectDate(date);
    }).addClass("tasktime-cycle-open");
  }
  if (display.selection) {
    iconButton(header, "x", "Clear selection", () => clearCycleSelection(context, display));
  }
  if (tasks) {
    const lists = new PlannerTaskLists(context);
    if (selection === "day") {
      lists.drawTaskListHeader(root, date, "Tasks");
      lists.drawAllDay(root, date);
      lists.drawList(root, plugin.getPlan(date), today === date ? now : null);
    } else {
      if (data.weeklyTasksEnabled && !data.hideWeeklyNoteTasks) lists.drawWeeklyNoteTasks(root);
      lists.drawWeekList(root, now, today, header);
    }
    return;
  }
  const days = selection === "week" ? context.displayedDays : selection === "day" ? [date] : period.days;
  const highlight = display.metric === "weekly" && data.cycleLayout === "grid" ? {
    tag: display.category,
    toggle(tag) {
      display.category = display.category === tag ? void 0 : tag;
      context.render();
    }
  } : void 0;
  const rows2 = days.map((day) => stats.rows.get(day)).filter((row) => selection === "day" || row.included);
  if (!selection) {
    if (rows2.length !== days.length) {
      const counted = rows2.length + " of " + days.length + " days counted";
      summary.createDiv({ cls: "tasktime-cycle-caption", text: counted });
    }
  } else if (selection === "day" && !rows2[0].included) summary.createDiv({ cls: "tasktime-cycle-caption", text: "Excluded from cycle totals" });
  const totals = summary.createDiv({ cls: "tasktime-cycle-totals" });
  for (const [label, key3] of [["Scheduled", "booked"], ["Available", "free"]]) {
    const box = totals.createDiv();
    box.createSpan({ text: label });
    box.createEl("strong", { text: formatDuration(rows2.reduce((sum, row) => sum + row[key3], 0)).replace("hr", "h") });
  }
  let done = 0, total = 0;
  for (const day of days) {
    const status = stats.statuses.get(day);
    if (!status) continue;
    done += status.done;
    total += status.total;
  }
  const completion = totals.createDiv({ attr: { "aria-label": done + " completed, " + (total - done) + " remaining daily tasks" } });
  completion.createSpan({ text: "Tasks done" });
  completion.createEl("strong", { text: total ? done + "/" + total : "\u2014" });
  if (selection) {
    const start = period.days.indexOf(days[0]);
    const length = selection === "week" ? 7 : 1;
    if (days.length === length && start >= length) {
      const previous = period.days.slice(start - length, start).map((day) => stats.rows.get(day));
      const booked = (items) => items.reduce((sum, row) => sum + (selection === "day" || row.included ? row.booked : 0), 0);
      const current = booked(rows2), prior = booked(previous);
      const difference = current - prior;
      const delta = selection === "week" && highlight ? changeLabel(scheduledChange(current, prior)) : "";
      const change = difference ? formatDuration(Math.abs(difference)) + (difference > 0 ? " more" : " less") : "No change";
      summary.createDiv({ cls: "tasktime-cycle-caption", text: "Scheduled vs previous " + selection + " \xB7 " + change + (delta ? " (" + delta + ")" : "") });
    }
  }
  if (data.activityColorsEnabled) {
    const source = selection === "day" && !rows2[0].included ? cycleStats(days, { ...data, excludeCycleWeekends: false }, today, now, (day) => plugin.getPlan(day)) : stats;
    drawAllocation(overview != null ? overview : root, source, selection ? days : void 0, highlight, selection === "day" ? "Day" : void 0, display, period.offset);
  }
}

// src/ui/planner/cycle-calendar.ts
var monthLabel2 = new Intl.DateTimeFormat(void 0, { month: "long", year: "numeric" });
var short4 = new Intl.DateTimeFormat(void 0, { month: "short", day: "numeric" });
var weekday2 = new Intl.DateTimeFormat(void 0, { weekday: "short" });
function cycleTaskStatus(plugin, entries, minutes) {
  var _a, _b, _c;
  const { done, total } = completionCounts(entries);
  const { activityColorsEnabled } = plugin.data;
  const activityColors2 = visibleCategories(plugin.data);
  const categories = /* @__PURE__ */ new Map();
  for (const entry of entries) {
    const rule = activityColorsEnabled ? activityColor(entry.name, activityColors2) : void 0;
    const key3 = (_a = rule == null ? void 0 : rule.tag) != null ? _a : "";
    if (!categories.has(key3)) categories.set(key3, {
      color: (_b = rule == null ? void 0 : rule.color) != null ? _b : "var(--text-muted)",
      minutes: (_c = minutes.get(key3)) != null ? _c : 0,
      name: rule ? categoryLabel(rule) : activityColorsEnabled ? "Uncategorized" : ""
    });
  }
  const ranked = [...categories.values()].sort((a, b) => b.minutes - a.minutes);
  return {
    done,
    total,
    marker: total ? done === total ? "all-done" : "has-open" : "",
    label: [
      total ? done + " of " + total + " tasks done" : "No tasks",
      entries.length > total ? entries.length - total + (entries.length - total === 1 ? " event" : " events") : "",
      ...ranked.map((item) => item.name)
    ].filter(Boolean).join(" \xB7 "),
    colors: plugin.data.showCycleActivityDots ? [...new Set(ranked.map((item) => item.color))].slice(0, 3) : []
  };
}
function drawCycleDots(cell, colors) {
  if (!colors.length) return;
  const dots = cell.createSpan({ cls: "tasktime-cycle-dots", attr: { "aria-hidden": "true" } });
  for (const color of colors) dots.createSpan().style.setProperty("--tt-dot", color);
}
function drawCycleCalendar(root, { date, plugin }, period, today, display, rows2, statuses, blockLabels, bindWeek, bindDate) {
  var _a;
  const { data } = plugin;
  const cards = root.createDiv({ cls: "tasktime-cycle-calendar" });
  if (data.hideCycleWeekNumbers) cards.addClass("without-weeks");
  const indices = new Map(period.days.map((day, i) => [day, i]));
  for (const month2 of new Set(period.days.map((day) => day.slice(0, 7)))) {
    const days = monthDays(month2 + "-01", data.weekStartsOn);
    const card = cards.createEl("section", { cls: "tasktime-cycle-card" });
    card.createEl("h4", { text: monthLabel2.format(parseKey(month2 + "-01")) });
    const labels = card.createDiv({ cls: "tasktime-cycle-card-row" });
    labels.createSpan({ text: "Wk" });
    for (const day of days.slice(0, 7)) labels.createSpan({ text: weekday2.format(parseKey(day)) });
    for (let i = 0; i < days.length && days[i].slice(0, 7) <= month2; i += 7) {
      const row = card.createDiv({ cls: "tasktime-cycle-card-row" });
      const week = days.slice(i, i + 7);
      const first = week.find((day) => indices.has(day));
      const last = week[6] > period.end ? period.end : week[6];
      const number = first && (data.showCycleWeekNumbers ? weekNumber(first, data.weekStartsOn).week : 1 + Math.floor((indices.get(first) + period.offset) / 7));
      if (first && number) {
        const selected2 = display.selection === "week" && week.includes(date);
        if (selected2) row.addClass("is-selected-week");
        const label = "Select week " + number + " \xB7 " + short4.format(parseKey(first)) + " \u2013 " + short4.format(parseKey(last));
        const key3 = month2 + "/" + first;
        const button = row.createEl("button", {
          cls: "tasktime-cycle-week",
          text: String(number),
          attr: { "aria-label": label, title: label, "aria-pressed": String(selected2), "data-cycle-week": key3 }
        });
        bindWeek(button, first, selected2, key3);
      } else row.createSpan();
      for (const day of week) {
        if (!day.startsWith(month2)) {
          row.createSpan();
          continue;
        }
        const text = String(Number(day.slice(-2)));
        const index = indices.get(day);
        if (index === void 0) {
          row.createSpan({ cls: "tasktime-cycle-outside", text, attr: { "aria-hidden": "true" } });
          continue;
        }
        const info = rows2.get(day);
        const status = statuses.get(day);
        const label = day + " \xB7 Week " + number + " \xB7 " + status.label + " \xB7 " + formatDuration(info.booked) + " scheduled \xB7 " + formatDuration(info.free) + " available" + ((_a = blockLabels.get(day)) != null ? _a : "") + (info.included ? "" : " \xB7 Excluded from totals");
        const cell = row.createEl("button", { cls: "tasktime-cycle-cell", text, attr: {
          title: label,
          "aria-label": label,
          "data-cycle-date": day,
          tabindex: day === date ? "0" : "-1",
          "aria-pressed": String(display.selection === "day" && date === day)
        } });
        if (day === today) cell.setAttribute("aria-current", "date");
        if (data.shadeWeekends && isWeekend(day, data.weekendDays)) cell.addClass("is-weekend");
        if (status.marker) cell.addClass(status.marker);
        drawCycleDots(cell, status.colors);
        bindDate(cell, day, index);
      }
    }
  }
}

// src/ui/planner/cycle-weekly.ts
var hours2 = (minutes) => formatDuration(minutes).replace("hr", "h");
function drawWeekLegend(root, stats, display, context) {
  if (!stats.groups.length) {
    root.createDiv({ cls: "tasktime-cycle-caption", text: "No scheduled time in this cycle\u2019s counted hours." });
    return;
  }
  const legend = root.createDiv({ cls: "tasktime-week-legend", attr: { role: "group", "aria-label": "Filter daily and weekly hours by category" } });
  const branch = legendBranch(stats.groups, display.category);
  if (display.category !== void 0) {
    const clear = legend.createEl("button", {
      cls: "tasktime-all-categories",
      text: "\u2190 All",
      attr: { "aria-label": "All categories", "data-tt-nav": "week-legend-clear" }
    });
    clear.onclick = () => {
      display.category = void 0;
      context.render();
    };
  }
  const ancestor = stats.filters.find((item) => branch && item.children.includes(branch));
  if (ancestor) {
    const up = legend.createEl("button", { cls: "tasktime-legend-up", text: "\u2190 " + ancestor.name });
    up.onclick = () => {
      display.category = ancestor.tag;
      context.render();
    };
  }
  for (const item of branch ? [branch, ...branch.children] : stats.groups) {
    const index = stats.filters.indexOf(item);
    const button = legend.createEl("button", { cls: "tasktime-cycle-category", text: item.name, attr: {
      "aria-pressed": String(display.category === item.tag),
      "data-tt-nav": "week-legend-" + index
    } });
    if (item.children.length) {
      button.setAttribute("aria-expanded", String(branch === item));
      const count = item.children.filter((child) => child.tag !== item.tag.slice(0, -2)).length;
      if (branch !== item && count) button.createSpan({
        cls: "tasktime-branch-count",
        text: "+" + count,
        attr: { title: "Show subcategories" }
      });
    }
    if (item.color) button.style.setProperty("--tt-tint", item.color);
    button.onclick = () => {
      display.category = display.category === item.tag ? void 0 : item.tag;
      context.render();
    };
  }
  revealFilter(legend);
}
function drawWeekBar(grid, stats, days, previous, range3, tag, selected2, weekButton) {
  const { items, scheduled, available, change } = weekBreakdown(stats, days, previous);
  const delta = changeLabel(change);
  const active3 = stats.filters.find((item) => item.tag === tag);
  const amounts = new Map(items.map((item) => [item.tag, item.minutes]));
  const grouped = stats.groups.map((item) => ({ ...item, minutes: groupMinutes(item, amounts) })).filter((item) => item.minutes);
  const minutes = active3 ? groupMinutes(active3, amounts) : scheduled;
  const share = !scheduled ? "\u2014" : minutes ? shareLabel(minutes, scheduled) : "0%";
  const description = (active3 == null ? void 0 : active3.children.length) ? active3.children.flatMap((child) => {
    const value2 = groupMinutes(child, amounts);
    return value2 ? [child.name + " " + hours2(value2) + " (" + shareLabel(value2, minutes) + " of " + active3.name + ")"] : [];
  }) : grouped.filter((item) => item.tag !== tag).map((item) => item.name + " " + hours2(item.minutes) + " (" + shareLabel(item.minutes, scheduled) + ")");
  const label = [
    range3,
    ...active3 ? [active3.name + " " + hours2(minutes) + " \xB7 " + share] : [],
    hours2(scheduled) + " scheduled",
    hours2(available) + " available",
    change === void 0 ? "No comparable week" : delta + " vs previous week",
    ...description
  ].join(" \xB7 ");
  const button = grid.createEl("button", { cls: "tasktime-week-summary", attr: {
    "aria-label": (selected2 ? "Close" : "Show") + " week details \xB7 " + label,
    title: label,
    "aria-expanded": String(selected2),
    "data-tt-nav": "week-summary-" + days[0]
  } });
  const bar = button.createSpan({ cls: "tasktime-cycle-mix" });
  const value = (weekButton != null ? weekButton : button).createSpan({ cls: "tasktime-week-value" });
  const time = active3 ? minutes : scheduled;
  if (mobileUI(grid.ownerDocument)) value.createSpan({ text: compactHours(time) });
  else {
    const label2 = value.createSpan();
    label2.createSpan({ cls: "tasktime-full-time", text: hours2(time) });
    label2.createSpan({ cls: "tasktime-short-time", text: compactHours(time) });
  }
  if (weekButton) {
    const detail = active3 ? active3.name + " " + hours2(minutes) + " \xB7 " + share : hours2(minutes);
    weekButton.setAttribute("aria-label", weekButton.getAttribute("aria-label") + " \xB7 " + detail);
  }
  if (active3) {
    if (active3.color) button.style.setProperty("--tt-tint", active3.color);
    for (const part of active3.children.length ? active3.children : [active3]) {
      const value2 = groupMinutes(part, amounts);
      if (!value2) continue;
      const fill = bar.createSpan();
      fill.style.setProperty("--tt-weight", String(value2));
      if (part.color) fill.style.setProperty("--tt-tint", part.color);
      fill.title = part.name + " \xB7 " + hours2(value2);
    }
    bar.createSpan({ cls: "is-remainder" }).style.setProperty("--tt-weight", String(scheduled - minutes));
    value.createSpan({ text: share });
  } else {
    for (const item of grouped) {
      const part = bar.createSpan();
      part.style.setProperty("--tt-weight", String(item.minutes));
      if (item.color) part.style.setProperty("--tt-tint", item.color);
    }
  }
  return button;
}

// src/ui/planner/cycle.ts
var short5 = new Intl.DateTimeFormat(void 0, { month: "short", day: "numeric" });
var monthName = new Intl.DateTimeFormat(void 0, { month: "long", year: "numeric" });
var weekday3 = new Intl.DateTimeFormat(void 0, { weekday: "short" });
var hours3 = (minutes) => formatDuration(minutes).replace("hr", "h");
var percent = (value) => Math.round(100 * value) + "%";
function drawCycleTabs(controls, context, display) {
  var _a, _b;
  const { plugin, insights } = context;
  const data = plugin.data;
  const views = (_a = controls.querySelector(".tasktime-cycle-views")) != null ? _a : controls.createDiv({ cls: "tasktime-cycle-views tasktime-mode-switch", attr: { role: "group", "aria-label": "Cycle details" } });
  for (const [key3, label] of [["overview", "Overview"], ["tasks", "Tasks"]]) {
    const active3 = !(insights == null ? void 0 : insights.open) && !data.hideCyclePanel && data.cyclePanelMode === key3;
    const cls = "tasktime-cycle-mode-" + key3;
    const button = (_b = views.querySelector("." + cls)) != null ? _b : views.createEl("button", { cls, text: label, attr: { "data-tt-nav": "cycle-" + key3 } });
    button.setAttribute("aria-pressed", String(active3));
    button.onclick = () => {
      if (active3) {
        if (key3 === "overview" && display.selection) clearCycleSelection(context, display);
        return;
      }
      data.cyclePanelMode = key3;
      data.hideCyclePanel = false;
      display.lastClick = void 0;
      display.weekClick = void 0;
      if (insights == null ? void 0 : insights.open) insights.toggle();
      else context.render();
      void plugin.persist();
    };
  }
  const existing = views.querySelector(".tasktime-cycle-mode-insights");
  controls.classList.toggle("tasktime-with-insights", !!(data.timeInsightsEnabled && insights));
  if (data.timeInsightsEnabled && insights) {
    const button = existing != null ? existing : views.createEl("button", {
      cls: "tasktime-cycle-mode-insights",
      text: "Insights",
      attr: { "aria-label": "Time insights", "data-tt-nav": "cycle-insights" }
    });
    button.setAttribute("aria-pressed", String(insights.open));
    button.onclick = () => {
      if (!insights.open) insights.toggle();
    };
  } else if (existing) views.removeChild(existing);
}
function calculationControls(details, context) {
  const { plugin } = context;
  const data = plugin.data;
  const group = details.createDiv({ cls: "tasktime-cycle-calculations", attr: { role: "group", "aria-label": "Cycle calculations" } });
  if (data.dayHoursEnabled) {
    const range3 = group.createEl("select", { cls: "dropdown", attr: { "aria-label": "Cycle calculation range", "data-tt-nav": "cycle-range" } });
    for (const [value, text] of [["calendar", "Follow calendar"], ["day-hours", "Day hours only"], ["full-day", "All 24 hours"]]) {
      range3.createEl("option", { value, text });
    }
    range3.value = data.cycleRange;
    range3.onchange = () => {
      data.cycleRange = normalizeBlockRange(range3.value);
      void plugin.persist();
    };
  }
  const toggle = (name, key3, enabled, change) => {
    const button = group.createEl("button", { text: name, attr: { "aria-pressed": String(enabled), "data-tt-nav": key3 } });
    button.onclick = () => {
      change();
      void plugin.persist();
    };
  };
  toggle("Weekends", "cycle-weekends", !data.excludeCycleWeekends, () => {
    data.excludeCycleWeekends = !data.excludeCycleWeekends;
  });
  if (data.timeBlocksEnabled) toggle("Cycle blocks", "cycle-blocks", data.showCycleBlocks, () => {
    data.showCycleBlocks = !data.showCycleBlocks;
  });
}
function drawCycle(root, header, context, period, today, now, display) {
  var _a, _b, _c, _d, _e, _f, _g, _h, _i, _j, _k;
  const { plugin, date } = context;
  const data = plugin.data;
  const plans = new Map(period.days.map((day) => [day, plugin.getPlan(day)]));
  const totals = cycleStats(period.days, data, today, now, (day) => plans.get(day));
  const statuses = new Map(period.days.map((day) => [day, cycleTaskStatus(
    plugin,
    [...plans.get(day), ...plugin.getAllDay(day)],
    totals.rows.get(day).categories
  )]));
  const stats = { ...totals, statuses };
  const colors = data.activityColorsEnabled && data.activityColors.length > 0;
  if (!colors && (display.metric === "categories" || display.metric === "weekly")) display.metric = "workload";
  const calendar = data.cycleLayout === "calendar";
  const monthly = data.cyclePeriod === "month";
  const summary = (_a = header.querySelector(".tasktime-cycle-stats")) != null ? _a : header.createEl("details", { cls: "tasktime-block-panel tasktime-cycle-stats" });
  const controls = (_b = header.querySelector(".tasktime-cycle-head")) != null ? _b : header.createDiv({ cls: "tasktime-cycle-head" });
  drawCycleTabs(controls, context, display);
  const picker = controls.querySelector(".tasktime-cycle-metric");
  if (calendar && picker) controls.removeChild(picker);
  if (!calendar) {
    const metric = picker != null ? picker : controls.createEl("select", { cls: "tasktime-cycle-metric dropdown", attr: {
      "aria-label": "Cycle visualization",
      "data-tt-nav": "cycle-metric"
    } });
    const choices = colors ? "time-and-categories" : "time";
    if (metric.getAttribute("data-choices") !== choices) {
      metric.setAttribute("data-choices", choices);
      metric.empty();
      const time = colors ? metric.createEl("optgroup", { attr: { label: "Time" } }) : metric;
      time.createEl("option", { value: "workload", text: "Workload" });
      time.createEl("option", { value: "availability", text: "Availability" });
      if (colors) {
        const comparison = metric.createEl("optgroup", { attr: { label: "Compare categories" } });
        comparison.createEl("option", { value: "weekly", text: "Weekly distribution" });
        comparison.createEl("option", { value: "categories", text: "Dominant category" });
      }
    }
    if (metric.value !== display.metric) metric.value = display.metric;
    metric.title = display.metric === "categories" ? "Each date shows the category with the most scheduled time." : "";
    metric.onchange = () => {
      const value = metric.value;
      display.category = void 0;
      display.metric = value === "workload" || value === "availability" || value === "weekly" ? value : "categories";
      context.render();
    };
  }
  const hide = controls.querySelector(".tasktime-cycle-hide");
  if (data.hideCyclePanel) {
    if (hide) controls.removeChild(hide);
  } else if (!hide) {
    const button = iconButton(controls, mobileUI(root.ownerDocument) ? "panel-bottom-close" : "panel-right-close", "Hide details panel", () => {
      display.lastClick = void 0;
      display.weekClick = void 0;
      data.hideCyclePanel = true;
      void plugin.persist();
    });
    button.addClass("tasktime-cycle-hide");
  }
  const range3 = new Intl.DateTimeFormat(void 0, { month: "short", day: "numeric", year: "numeric" });
  const dates2 = range3.formatRange(parseKey(period.start), parseKey(period.end));
  const current = period.days.indexOf(today);
  const blocks = data.timeBlocksEnabled && data.showCycleBlocks ? stats.blocks : void 0;
  const elapsed2 = blocks ? blocks.elapsed / Math.max(1, blocks.minutes) : current < 0 ? today < period.start ? 0 : 1 : (current + now / 1440) / period.days.length;
  const ordinal2 = blocks ? blockPosition(blocks) : current < 0 ? elapsed2 ? "Finished" : "Upcoming" : "Week " + (1 + Math.floor((period.offset + current) / 7)) + "/" + period.weeks;
  const left = stripTime(stats.futureFree) + " available";
  if (summary.open !== display.expanded) summary.open = display.expanded;
  const title = (_c = summary.querySelector(".tasktime-block-summary")) != null ? _c : summary.createEl("summary", { cls: "tasktime-block-summary", attr: { "data-tt-nav": "time-strip" } });
  title.onclick = (event) => {
    event.preventDefault();
    display.expanded = summary.open = !summary.open;
  };
  title.setAttribute("aria-description", dates2 + " \xB7 " + percent(elapsed2) + " elapsed");
  const count = (_d = title.querySelector(".tasktime-block-ordinal")) != null ? _d : title.createSpan({ cls: "tasktime-block-ordinal" });
  const progress = (_e = title.querySelector(".tasktime-block-progress")) != null ? _e : title.createEl("progress", { cls: "tasktime-block-progress", attr: { max: "1", "aria-hidden": "true" } });
  const remaining = (_f = title.querySelector(".tasktime-block-left")) != null ? _f : title.createSpan({ cls: "tasktime-block-left" });
  if (count.textContent !== ordinal2) count.textContent = ordinal2;
  if (progress.getAttribute("value") !== String(elapsed2)) progress.setAttribute("value", String(elapsed2));
  if (remaining.textContent !== left) remaining.textContent = left;
  const details = (_g = summary.querySelector(".tasktime-cycle-breakdown")) != null ? _g : summary.createDiv({ cls: "tasktime-cycle-breakdown" });
  details.empty();
  details.createEl("strong", { text: dates2 + " \xB7 " + percent(elapsed2) + " elapsed" });
  drawTimeBreakdown(details, stats.blocks, stats.scheduled, stats.futureFree);
  if (blocks) {
    details.createDiv({ cls: "tasktime-cycle-blocks", text: data.cycleBlockDuration + "m blocks \xB7 " + formatBlocks(blocks.total) + " total \xB7 " + formatBlocks(stats.reserved) + " reserved \xB7 " + formatBlocks(blocks.available) + " available" });
  }
  details.createDiv({ cls: "tasktime-block-scope", text: toTime(stats.from) + "\u2013" + (stats.to === 1440 ? "24:00" : toTime(stats.to)) + (data.excludeCycleWeekends ? " \xB7 Weekends excluded" : " \xB7 All days") });
  calculationControls(details, context);
  if (colors && data.cyclePanelMode === "overview" && (data.hideCyclePanel || display.selection)) drawAllocation(details, stats, void 0, void 0, "Cycle", display, period.offset);
  function bindWeek(jump, first, selected2, key3) {
    jump.onclick = (event) => {
      var _a2, _b2;
      if ((event == null ? void 0 : event.detail) && ((_a2 = display.weekClick) == null ? void 0 : _a2.first) === first && event.timeStamp - display.weekClick.time < 400) {
        display.weekClick = void 0;
        context.mode = "week";
        context.selectDate(first);
        return;
      }
      display.weekClick = (event == null ? void 0 : event.detail) ? { first, time: event.timeStamp } : void 0;
      display.scroll = root.scrollTop;
      display.lastClick = void 0;
      if (selected2 && !data.hideCyclePanel) clearCycleSelection(context, display);
      else context.selectDate(selected2 ? date : first, "week");
      const target = jump.getAttribute("data-tt-nav");
      (_b2 = context.contentEl.querySelector(target ? '[data-tt-nav="' + target + '"]' : '[data-cycle-week="' + key3 + '"]')) == null ? void 0 : _b2.focus({ preventScroll: true });
    };
  }
  function bindDate(cell, day, index) {
    cell.onkeydown = (event) => {
      var _a2;
      if (event.altKey || event.metaKey || event.ctrlKey || event.shiftKey) return;
      const step = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : event.key === "ArrowDown" ? 7 : event.key === "ArrowUp" ? -7 : 0;
      if (!step) return;
      event.preventDefault();
      event.stopPropagation();
      const target = addDays(day, step);
      if (monthly || !period.days[index + step]) context.selectDate(target, "day");
      (_a2 = context.contentEl.querySelector('[data-cycle-date="' + target + '"]')) == null ? void 0 : _a2.focus();
    };
    cell.onclick = (event) => {
      var _a2;
      display.weekClick = void 0;
      if (day === context.date && display.selection === "day" && (event == null ? void 0 : event.detail) && display.lastClick && event.timeStamp - display.lastClick < 400) {
        context.mode = "day";
        display.lastClick = void 0;
      } else {
        display.lastClick = (event == null ? void 0 : event.detail) ? event.timeStamp : void 0;
        display.scroll = root.scrollTop;
      }
      if (context.mode === "cycle" && !data.hideCyclePanel && display.selection === "day" && day === context.date) {
        clearCycleSelection(context, display);
      } else context.selectDate(day, "day");
      (_a2 = context.contentEl.querySelector('[data-cycle-date="' + day + '"]')) == null ? void 0 : _a2.focus({ preventScroll: true });
    };
    bindAllDayTarget(
      cell,
      () => ({ date: day, preserveTime: true }),
      (task) => plugin.moveTaskToDate(task.date, task.id, day)
    );
  }
  const blockLabels = new Map(blocks == null ? void 0 : blocks.rows.map((row) => [row.day, " \xB7 " + formatBlocks(row.available) + " free of " + formatBlocks(row.remaining) + " remaining " + row.duration + "-minute blocks"]));
  const legend = (calendar ? root : details).createDiv({ cls: "tasktime-cycle-calendar-key" });
  legend.createSpan({ cls: "is-today", text: "Today" });
  legend.createSpan({ cls: "has-open", text: "Open tasks" });
  legend.createSpan({ cls: "all-done", text: "All done" });
  if (calendar) {
    drawCycleCalendar(root, context, period, today, display, stats.rows, statuses, blockLabels, bindWeek, bindDate);
    return stats;
  }
  const weekly = display.metric === "weekly";
  const phone = mobileUI(root.ownerDocument);
  if (weekly && display.category !== void 0 && !stats.filters.some((item) => item.tag === display.category)) {
    const path = display.category.replace("/*", "");
    const rule = stats.rules.find((item) => item.tag === path);
    if (rule || !path) {
      const empty = { tag: path, name: rule ? categoryLabel(rule) : "Uncategorized", color: rule == null ? void 0 : rule.color, minutes: 0 };
      stats.groups = categoryGroups([...stats.allocation, empty], stats.rules);
      stats.filters = flattenGroups(stats.groups);
    }
  }
  const filter = weekly ? stats.filters.find((item) => item.tag === display.category) : void 0;
  if (!filter) display.category = void 0;
  const measure = (_h = filter == null ? void 0 : filter.name) != null ? _h : display.metric === "availability" ? "Available" : "Scheduled";
  const grid = root.createDiv({ cls: "tasktime-cycle-grid" });
  if (filter) grid.addClass("is-category-filtered");
  if (data.hideCycleWeekNumbers) grid.addClass("without-weeks");
  if (weekly) grid.addClass("is-weekly-breakdown");
  const density = period.weeks <= 4 ? "large" : period.weeks <= 8 ? "medium" : period.weeks <= 13 ? "compact" : "dense";
  grid.setAttribute("data-density", density);
  const ruler = weekly ? grid.createDiv({ cls: "tasktime-cycle-ruler" }) : grid;
  if (weekly) drawWeekLegend(ruler, stats, display, context);
  const labels = ruler.createDiv({ cls: "tasktime-cycle-weekdays" });
  labels.createSpan({ text: "Wk" });
  const firstFull = period.offset ? 7 - period.offset : 0;
  for (let i = 0; i < 7; i++) labels.createSpan({ text: weekday3.format(parseKey(period.days[firstFull + i])) });
  if (!weekly) labels.createSpan({ text: display.metric === "availability" ? "Free" : "Booked", cls: "tasktime-cycle-sum" });
  let month2 = "";
  let previous = [];
  for (let week = 0; week < period.weeks; week++) {
    const offset = week * 7 - period.offset;
    const days = period.days.slice(Math.max(0, offset), offset + 7);
    const first = days[0];
    const monthDate = days[Math.floor(days.length / 2)];
    if (month2 !== monthDate.slice(0, 7)) {
      month2 = monthDate.slice(0, 7);
      grid.createDiv({ cls: "tasktime-cycle-month", text: monthName.format(parseKey(monthDate)) });
    }
    const number = data.showCycleWeekNumbers ? weekNumber(first, data.weekStartsOn).week : week + 1;
    const row = grid.createDiv({ cls: "tasktime-cycle-row" });
    const selected2 = display.selection === "week" && days.includes(date);
    if (selected2) row.addClass("is-selected-week");
    if (days.includes(today)) row.addClass("is-current-week");
    const range4 = short5.format(parseKey(first)) + " \u2013 " + short5.format(parseKey(days[days.length - 1]));
    const jump = row.createEl("button", {
      cls: "tasktime-cycle-week",
      attr: { title: range4, "aria-label": "Select week " + number + " \xB7 " + range4, "aria-pressed": String(selected2), "data-cycle-week": first }
    });
    jump.createSpan({ text: String(number).padStart(2, "0") });
    bindWeek(jump, first, selected2, first);
    let total = 0;
    for (let col = 0; col < 7; col++) {
      const day = period.days[offset + col];
      if (!day) {
        row.createSpan();
        continue;
      }
      const info = stats.rows.get(day);
      const status = statuses.get(day);
      const amount = filter ? groupMinutes(filter, info.categories) : display.metric === "availability" ? info.free : info.booked;
      if (info.included) total += amount;
      const tip = [
        day,
        measure + " " + hours3(amount),
        status.label,
        display.metric === "availability" ? hours3(info.booked) + " scheduled" : hours3(info.free) + " available",
        display.metric === "categories" && info.category && info.categoryMinutes ? info.category + " " + hours3(info.categoryMinutes) : "",
        !info.included ? "Excluded from totals" : ""
      ].filter(Boolean).join(" \xB7 ") + ((_i = blockLabels.get(day)) != null ? _i : "");
      const cell = row.createEl("button", { cls: "tasktime-cycle-cell", attr: {
        title: tip,
        "aria-label": tip,
        tabindex: day === date ? "0" : "-1",
        "aria-pressed": String(display.selection === "day" && day === date),
        "data-cycle-date": day
      } });
      if (day < today) cell.addClass("is-past-day");
      if (day === today) cell.setAttribute("aria-current", "date");
      if (data.shadeWeekends && isWeekend(day, data.weekendDays)) cell.addClass("is-weekend");
      if (!info.included) cell.addClass("is-excluded");
      const tint = filter ? (_j = filter.color) != null ? _j : "var(--text-muted)" : display.metric === "categories" ? (_k = info.color) != null ? _k : "var(--text-muted)" : display.metric === "availability" ? "var(--color-green)" : "var(--interactive-accent)";
      cell.style.setProperty("--tt-tint", tint);
      cell.style.setProperty("--tt-share", weekly && !filter ? "0%" : percent(amount / (stats.to - stats.from)));
      cell.createSpan({ text: String(Number(day.slice(-2))) });
      if ((phone || filter || period.weeks <= 8) && amount > 0) {
        cell.createSpan({ cls: "tasktime-cycle-amount", text: hours3(amount) });
        cell.createSpan({
          cls: "tasktime-cycle-compact-hours",
          text: compactHours(amount),
          attr: { "aria-hidden": "true" }
        });
      }
      if (status.marker) cell.createSpan({ cls: "tasktime-cycle-count " + status.marker });
      if (!filter) drawCycleDots(cell, status.colors);
      else if (amount && data.showCycleActivityDots) drawCycleDots(cell, [tint]);
      bindDate(cell, day, offset + col);
    }
    if (weekly) {
      const summary2 = drawWeekBar(grid, stats, days, previous, range4, display.category, selected2, data.hideCycleWeekNumbers ? void 0 : jump);
      bindWeek(summary2, first, selected2, first);
      previous = days;
    } else row.createSpan({ cls: "tasktime-cycle-sum", text: hours3(total), attr: { title: range4 + " \xB7 " + measure + " " + hours3(total) } });
  }
  return stats;
}

// src/ui/calendar/timeline-position.ts
function timelineScrollFor(minute2, viewportWidth, trackWidth = 1440) {
  return Math.max(0, Math.min(trackWidth - viewportWidth, minute2 - viewportWidth / 3));
}

// src/ui/view.ts
var VIEW_TYPE = "tasktime-view";
var TaskTimeView = class extends import_obsidian39.ItemView {
  constructor(leaf, plugin) {
    var _a;
    super(leaf);
    this.plugin = plugin;
    this.headerInUse = false;
    this.disposed = false;
    this.weeklyTasksCollapsed = false;
    this.focusNow = false;
    this.showCircleTimeline = true;
    this.collapsedListDays = /* @__PURE__ */ new Set();
    this.collapsedSchedules = /* @__PURE__ */ new Set();
    this.expandedEmptyDays = /* @__PURE__ */ new Set();
    this.tightTimeline = false;
    this.collapsedAllDay = /* @__PURE__ */ new Set();
    this.collapsedChecklists = /* @__PURE__ */ new Set();
    this.groupedWeekTasks = false;
    this.minimalWeekTasks = false;
    this.slicesOpen = false;
    this.blockDetails = { day: false, week: false };
    this.dialScroll = { left: 0, top: 0 };
    this.date = dateKey(/* @__PURE__ */ new Date());
    this.mode = "day";
    this.insights = new TimeInsights();
    this.cycleDisplay = { metric: "workload", expanded: false };
    this.cycleOffsets = { overview: 0, tasks: 0, insights: 0, agenda: 0 };
    this.loadedCycle = "";
    this.half = null;
    // null = follow the current time (today) or AM (other days)
    this.lastMinute = -1;
    this.renderedToday = "";
    this.renderedDate = "";
    this.renderedLayout = "";
    this.minimalBlocks = false;
    this.clockRatio = 60;
    this.weekRatio = 60;
    this.cycleRatio = 70;
    this.mobileCycleRatio = 60;
    this.busy = false;
    // true while a timeline or dial drag is in progress
    this.dirty = false;
    this.tlScroll = null;
    this.centerTimeline = true;
    this.brush = { open: false, name: "", event: false };
    this.blockHighlight = {
      changed: () => this.filterTaskRows()
    };
    this.weekScroll = null;
    this.horizontalWeekScroll = null;
    this.horizontalWeekTop = 0;
    this.mobileZoom = mobileUI((_a = this.contentEl) == null ? void 0 : _a.ownerDocument);
    this.dayZoom = loadZoom(plugin.app, "day", this.mobileZoom);
    this.weekZoom = loadZoom(plugin.app, "week", this.mobileZoom);
  }
  get zoom() {
    return this.mode === "day" ? this.dayZoom : this.weekZoom;
  }
  set zoom(value) {
    if (this.mode === "day") this.dayZoom = value;
    else if (this.mode === "week") this.weekZoom = value;
  }
  get hideAllDay() {
    if (this.mode === "day") return this.plugin.data.hideDayAllDay;
    return this.mode === "week" && this.plugin.data.hideWeekAllDay;
  }
  set hideAllDay(value) {
    if (this.mode === "day") this.plugin.data.hideDayAllDay = value;
    else if (this.mode === "week") this.plugin.data.hideWeekAllDay = value;
  }
  childDisclosure(day, id) {
    const key3 = `${day}:${id}`;
    return { collapsed: this.collapsedChecklists.has(key3), onChange: (collapsed) => {
      if (collapsed) this.collapsedChecklists.add(key3);
      else this.collapsedChecklists.delete(key3);
    } };
  }
  get priorityTags() {
    return effectivePriorityTags(this.plugin.data);
  }
  get showTasks() {
    if (this.mode === "day") return this.plugin.data.showDayTasks;
    return this.minimalBlocks ? this.minimalWeekTasks : this.plugin.data.showWeekTasks;
  }
  set showTasks(value) {
    if (this.mode === "day") this.plugin.data.showDayTasks = value;
    else if (this.minimalBlocks) this.minimalWeekTasks = value;
    else this.plugin.data.showWeekTasks = value;
  }
  get displayedDays() {
    if (this.mode === "cycle") {
      const period = cyclePeriod(this.date, this.plugin.data);
      return weekDays(this.date, this.plugin.data.weekStartsOn).filter((day) => day >= period.start && day <= period.end);
    }
    return displayedWeekDays(this.date, this.plugin.data, this.weekPageStart);
  }
  filterTaskRows() {
    var _a;
    if (this.mode === "cycle" || this.minimalBlocks) return;
    for (const row of Array.from(this.contentEl.querySelectorAll(".tasktime-item, .tasktime-weekly-note-task, .tasktime-all-day-task"))) {
      row.classList.toggle("is-category-hidden", !categoryMatches(this.blockHighlight.tag, (_a = row.getAttribute("data-tt-category")) != null ? _a : void 0));
    }
  }
  get renderContext() {
    const view = this;
    return {
      screen: view.screen,
      insights: {
        get open() {
          return view.insights.open;
        },
        toggle() {
          if (view.insights.open) {
            view.insights.close(true);
            view.syncVisible();
          } else if (view.mode === "cycle" && view.plugin.data.cycleEnabled && view.plugin.data.timeInsightsEnabled) {
            view.insights.open = true;
            view.brush.open = false;
          }
          view.render();
        }
      },
      get inSidebar() {
        return view.inSidebar;
      },
      get minimalBlocks() {
        return view.minimalBlocks;
      },
      set minimalBlocks(value) {
        view.minimalBlocks = value;
      },
      get plugin() {
        return view.plugin;
      },
      get displayedDays() {
        return view.displayedDays;
      },
      get priorityTags() {
        return view.priorityTags;
      },
      get mode() {
        return view.mode;
      },
      set mode(value) {
        view.mode = value;
      },
      get date() {
        return view.date;
      },
      set date(value) {
        view.date = value;
      },
      get zoom() {
        return view.zoom;
      },
      set zoom(value) {
        view.zoom = value;
      },
      get groupedWeekTasks() {
        return view.groupedWeekTasks;
      },
      openWeekTasks: (day) => view.openWeekTasks(day),
      closeWeekTasks: (day) => view.closeWeekTasks(day),
      get showTasks() {
        return view.showTasks;
      },
      set showTasks(value) {
        view.showTasks = value;
      },
      get hideAllDay() {
        return view.hideAllDay;
      },
      set hideAllDay(value) {
        view.hideAllDay = value;
      },
      get weeklyTasksCollapsed() {
        return view.weeklyTasksCollapsed;
      },
      set weeklyTasksCollapsed(value) {
        view.weeklyTasksCollapsed = value;
      },
      get expandedAllDay() {
        return view.expandedAllDay;
      },
      set expandedAllDay(value) {
        view.expandedAllDay = value;
      },
      get collapsedListDays() {
        return view.collapsedListDays;
      },
      get collapsedSchedules() {
        return view.collapsedSchedules;
      },
      get expandedEmptyDays() {
        return view.expandedEmptyDays;
      },
      get collapsedAllDay() {
        return view.collapsedAllDay;
      },
      get busy() {
        return view.busy;
      },
      set busy(value) {
        view.busy = value;
      },
      get dirty() {
        return view.dirty;
      },
      set dirty(value) {
        view.dirty = value;
      },
      get captureSpan() {
        return view.captureSpan;
      },
      set captureSpan(value) {
        view.captureSpan = value;
      },
      get centerTimeline() {
        return view.centerTimeline;
      },
      set centerTimeline(value) {
        view.centerTimeline = value;
      },
      brush: view.brush,
      blockHighlight: view.blockHighlight,
      clockActivities: view.clockActivities,
      get weekScroll() {
        return view.weekScroll;
      },
      set weekScroll(value) {
        view.weekScroll = value;
      },
      get horizontalWeekScroll() {
        return view.horizontalWeekScroll;
      },
      set horizontalWeekScroll(value) {
        view.horizontalWeekScroll = value;
      },
      get horizontalWeekTop() {
        return view.horizontalWeekTop;
      },
      set horizontalWeekTop(value) {
        view.horizontalWeekTop = value;
      },
      get tlScroll() {
        return view.tlScroll;
      },
      set tlScroll(value) {
        view.tlScroll = value;
      },
      get dayTimelineObserver() {
        return view.dayTimelineObserver;
      },
      set dayTimelineObserver(value) {
        view.dayTimelineObserver = value;
      },
      get focusNow() {
        return view.focusNow;
      },
      set focusNow(value) {
        view.focusNow = value;
      },
      get half() {
        return view.half;
      },
      set half(value) {
        view.half = value;
      },
      get dialScroll() {
        return view.dialScroll;
      },
      set dialScroll(value) {
        view.dialScroll = value;
      },
      get contentEl() {
        return view.contentEl;
      },
      get clockRatio() {
        return view.clockRatio;
      },
      set clockRatio(value) {
        view.clockRatio = value;
      },
      get weekRatio() {
        return view.weekRatio;
      },
      set weekRatio(value) {
        view.weekRatio = value;
      },
      get cycleRatio() {
        return mobileUI(view.contentEl.ownerDocument) ? view.mobileCycleRatio : view.cycleRatio;
      },
      set cycleRatio(value) {
        if (mobileUI(view.contentEl.ownerDocument)) view.mobileCycleRatio = value;
        else view.cycleRatio = value;
      },
      render: (...args) => view.render(...args),
      syncVisible: (...args) => view.syncVisible(...args),
      selectDate: (...args) => view.selectDate(...args),
      setZoom: (...args) => view.setZoom(...args),
      positionTimeline: (...args) => view.positionTimeline(...args),
      previewCapture: (...args) => view.previewCapture(...args),
      focusCapture: (...args) => view.focusCapture(...args),
      drawAllDay: (...args) => view.drawAllDay(...args),
      childDisclosure: (...args) => view.childDisclosure(...args)
    };
  }
  getViewType() {
    return VIEW_TYPE;
  }
  getDisplayText() {
    return "TaskTime";
  }
  getIcon() {
    return "clock";
  }
  get inSidebar() {
    var _a, _b;
    if ((_a = this.contentEl.ownerDocument.body) == null ? void 0 : _a.classList.contains("is-sidebar-web-view")) return true;
    const root = (_b = this.leaf) == null ? void 0 : _b.getRoot();
    return !!root && (root === this.app.workspace.leftSplit || root === this.app.workspace.rightSplit);
  }
  hasMobileHeader() {
    var _a;
    const action = this.mobileLayoutAction;
    if (!action || ((_a = this.screen) == null ? void 0 : _a.active) || this.leaf.getRoot() !== this.app.workspace.rootSplit) return false;
    const body = this.contentEl.ownerDocument.body;
    if (body.classList.contains("is-sidebar-web-view")) return false;
    return body.classList.contains("has-native-chrome") || action.getClientRects().length > 0;
  }
  onPaneMenu(menu, source) {
    super.onPaneMenu(menu, source);
    if (source !== "more-options" || !this.hasMobileHeader()) return;
    menu.addSeparator();
    if (this.minimalBlocks) {
      menu.addItem((item) => item.setTitle("Exit Minimal Blocks").setIcon("maximize-2").onClick(oncePerOpening(() => {
        this.minimalBlocks = false;
        this.render();
      })));
    }
    populateViewOptions(menu, this.renderContext, true);
  }
  async onOpen() {
    this.disposed = false;
    this.contentEl.addClass("tasktime-view");
    if (mobileUI(this.contentEl.ownerDocument)) {
      const inMain = () => {
        var _a;
        return !((_a = this.screen) == null ? void 0 : _a.active) && this.leaf.getRoot() === this.app.workspace.rootSplit;
      };
      const updateHeader = () => {
        this.contentEl.toggleClass("tasktime-mobile-main", inMain());
        if (!this.disposed && this.headerInUse !== this.hasMobileHeader()) this.render();
      };
      this.screen = mobileScreen(this.app, this.contentEl, () => {
        this.contentEl.toggleClass("tasktime-mobile-main", inMain());
        if (!this.disposed) this.render();
      });
      this.register(() => {
        var _a;
        return (_a = this.screen) == null ? void 0 : _a.close();
      });
      const action = this.addAction(headerLayout(this.renderContext).icon, "Schedule layout", (event) => openLayout(event));
      const openLayout = mobileMenuTrigger(action, this.contentEl, (menu) => populateHeaderLayouts(menu, this.renderContext));
      this.mobileLayoutAction = action;
      this.registerEvent(this.app.workspace.on("layout-change", updateHeader));
      this.contentEl.toggleClass("tasktime-mobile-main", inMain());
      const headerObserver = new ResizeObserver(updateHeader);
      headerObserver.observe(action);
      this.register(() => headerObserver.disconnect());
    } else {
      let action;
      const updateMainPaneAction = () => {
        const visible = this.inSidebar;
        if (visible && !action) {
          action = this.addAction("panel-top", "Open TaskTime in main pane", () => void this.plugin.openInMainPane());
        }
        action == null ? void 0 : action.toggle(visible);
      };
      updateMainPaneAction();
      this.registerEvent(this.app.workspace.on("layout-change", updateMainPaneAction));
    }
    this.register(() => {
      this.disposed = true;
      this.insights.close();
      cancelTaskDrags(this.contentEl);
      cancelAllDayDrag(this.contentEl);
    });
    this.register(() => {
      var _a;
      return (_a = this.dayTimelineObserver) == null ? void 0 : _a.disconnect();
    });
    this.registerDomEvent(this.contentEl, "keydown", (event) => {
      if (this.brush.open && event.key === "Escape" && !event.defaultPrevented && !this.busy) {
        event.preventDefault();
        this.brush.open = false;
        this.render();
      }
    });
    this.register(bindPlannerZoom(this.contentEl, () => this.zoom, (zoom, point) => this.setZoom(zoom, point)));
    this.render();
    this.syncVisible();
    this.registerEvent(this.app.workspace.on("active-leaf-change", (leaf) => {
      if (leaf === this.leaf) {
        this.centerTimeline = true;
        this.positionTimeline();
      }
    }));
    let previousWidth = this.contentEl.clientWidth;
    let previousHeight = this.contentEl.clientHeight;
    const observer = new ResizeObserver(() => {
      const width = this.contentEl.clientWidth;
      if (width > 0 && previousWidth === 0) this.centerTimeline = true;
      const height = this.contentEl.clientHeight;
      const changed = width !== previousWidth || height !== previousHeight;
      previousWidth = width;
      previousHeight = height;
      if (changed) this.render();
      this.positionTimeline();
    });
    observer.observe(this.contentEl);
    this.register(() => observer.disconnect());
    this.registerInterval(window.setInterval(() => {
      const n = /* @__PURE__ */ new Date();
      const minute2 = n.getHours() * 60 + n.getMinutes();
      const today = dateKey(n);
      if (today !== this.renderedToday) this.render();
      else if (minute2 !== this.lastMinute) {
        this.lastMinute = minute2;
        if (this.visibleDates().includes(today)) this.render();
      }
    }, 5e3));
  }
  refresh(changed) {
    if (this.disposed) return;
    if (changed) {
      const visible = this.visibleDates();
      if (this.mode === "cycle") visible.push(weeklyKey(weekStart(this.date, this.plugin.data.weekStartsOn)));
      if (this.mode === "week") visible.push(weeklyKey(weekStart(this.displayedDays[0], this.plugin.data.weekStartsOn)));
      if (!this.insights.includes(changed) && !visible.some((day) => changed.has(day))) return;
    }
    this.render();
  }
  render() {
    if (this.disposed) return;
    if (this.busy) {
      this.dirty = true;
      return;
    }
    this.dirty = false;
    const quiet = this.plugin.data.showPlannerTooltips === false;
    this.contentEl.classList.toggle("tasktime-no-tooltips", quiet);
    const shelves = ".tasktime-weekly-note-body, .tasktime-week-all-day, .tasktime-week-all-day-cell";
    const samePeriod = this.renderedDate === this.date;
    const offsets = samePeriod ? Array.from(this.contentEl.querySelectorAll(shelves), (el) => el.scrollTop) : [];
    const top = this.contentEl.scrollTop;
    this.renderPlanner();
    this.filterTaskRows();
    if (samePeriod) {
      this.contentEl.scrollTop = top;
      if (offsets.some(Boolean)) this.contentEl.querySelectorAll(shelves).forEach((el, i) => {
        var _a;
        el.scrollTop = (_a = offsets[i]) != null ? _a : 0;
      });
    }
    if (quiet) this.suppressHints();
  }
  suppressHints() {
    for (const el of Array.from(this.contentEl.querySelectorAll("[title]"))) {
      const hint = el.getAttribute("title");
      if (hint && !el.hasAttribute("aria-description") && hint !== el.getAttribute("aria-label")) {
        el.setAttribute("aria-description", hint);
      }
      el.removeAttribute("title");
    }
  }
  renderPlanner() {
    var _a, _b, _c, _d, _e, _f, _g, _h, _i, _j, _k, _l, _m, _n, _o, _p, _q, _r, _s, _t, _u, _v, _w;
    const before = this.previousCategories, after = (_a = enabledActivityColors(this.plugin.data)) != null ? _a : this.plugin.data.activityColors;
    if (before && before !== after) {
      this.blockHighlight.tag = remapFilter(this.blockHighlight.tag, before, after);
      this.cycleDisplay.category = remapFilter(this.cycleDisplay.category, before, after);
      this.insights.remapCategories((key3) => remapFilter(key3, before, after));
    }
    this.previousCategories = after;
    const cycleDisabled = this.mode === "cycle" && !this.plugin.data.cycleEnabled;
    if (cycleDisabled) this.mode = "week";
    if (cycleDisabled || this.insights.open && (this.mode !== "cycle" || !this.plugin.data.timeInsightsEnabled)) {
      this.insights.close();
      this.syncVisible();
    }
    if (this.mode !== "cycle") this.loadedCycle = "";
    if (this.mode !== "cycle") {
      this.cycleDisplay.lastClick = void 0;
      this.cycleDisplay.selection = void 0;
      this.cycleDisplay.weekClick = void 0;
    }
    if (!this.plugin.data.enableMinimalBlocks) this.minimalBlocks = false;
    if (!this.minimalBlocks || this.mode !== "week") this.minimalWeekTasks = false;
    if (this.mode !== "week" || !this.showTasks || !this.minimalBlocks && this.plugin.data.weekLayout === "list") {
      this.groupedWeekTasks = false;
    }
    (_b = this.dayTimelineObserver) == null ? void 0 : _b.disconnect();
    this.dayTimelineObserver = void 0;
    const root = this.contentEl;
    const offsets = this.cycleOffsets;
    if (this.mode !== "cycle" || this.renderedDate !== this.date || this.cycleDisplay.resetPanel) {
      offsets.overview = offsets.tasks = offsets.insights = offsets.agenda = 0;
    } else {
      const previous = root.querySelector(".tasktime-cycle-panel");
      if (previous) offsets[previous.getAttribute("data-panel") === "tasks" ? "tasks" : "overview"] = previous.scrollTop;
      const insight = root.querySelector(".tasktime-insights");
      if (insight == null ? void 0 : insight.querySelector(".tasktime-insight-cards")) offsets.insights = insight.scrollTop;
      if (this.insights.open && !insight) this.cycleDisplay.scroll = (_c = root.querySelector(".tasktime-clock-pane")) == null ? void 0 : _c.scrollTop;
    }
    const oldScroll = (_d = root.querySelector(".tasktime-week-horizontal")) != null ? _d : root.querySelector(".tasktime-tl-scroll");
    if (oldScroll && !this.centerTimeline) this.tlScroll = oldScroll.scrollLeft;
    if (this.mode === "week" && oldScroll && (!mobileUI(root.ownerDocument) || oldScroll.classList.contains("tasktime-week-horizontal"))) {
      this.horizontalWeekScroll = oldScroll.scrollLeft;
      this.horizontalWeekTop = oldScroll.scrollTop;
    }
    const legendScroll = this.mode === "cycle" ? (_e = root.querySelector(".tasktime-week-legend")) == null ? void 0 : _e.scrollLeft : void 0;
    const oldWeek = root.querySelector(".tasktime-week-body");
    const layout = this.minimalBlocks ? "blocks" : this.mode === "day" ? this.plugin.data.dayLayout : this.plugin.data.weekLayout;
    const layoutKey = this.mode + "/" + (this.mode === "cycle" ? this.plugin.data.cycleLayout : this.minimalBlocks ? "minimal" : layout);
    if (this.mode === "cycle" && this.renderedLayout !== layoutKey) this.cycleDisplay.reveal = true;
    if (this.renderedLayout !== layoutKey) this.brush.open = false;
    this.renderedLayout = layoutKey;
    if (oldWeek && !this.focusNow) {
      const sameGrid = oldWeek.classList.contains("tasktime-block-grid") === (layout === "blocks") && oldWeek.getAttribute("data-period") === this.mode;
      this.weekScroll = sameGrid ? oldWeek.scrollTop : null;
    }
    const oldAgenda = this.mode === "cycle" && this.plugin.data.continuousCycleAgenda && !this.cycleDisplay.resetPanel ? root.querySelector(".tasktime-cycle-agenda-day.is-agenda-focus") : null;
    const agendaPanel = oldAgenda == null ? void 0 : oldAgenda.parentElement;
    if (oldAgenda && agendaPanel) offsets.agenda = Math.max(0, agendaPanel.getBoundingClientRect().top + agendaPanel.clientTop - oldAgenda.getBoundingClientRect().top);
    const listScroll = this.renderedDate === this.date ? (_g = (_f = root.querySelector(".tasktime-task-pane")) == null ? void 0 : _f.scrollTop) != null ? _g : 0 : 0;
    const upperScroll = this.renderedDate === this.date ? (_i = (_h = root.querySelector(".tasktime-clock-pane")) == null ? void 0 : _h.scrollTop) != null ? _i : 0 : 0;
    this.renderedDate = this.date;
    const oldDial = root.querySelector(".tasktime-dial-viewport");
    if (oldDial) this.dialScroll = { left: oldDial.scrollLeft, top: oldDial.scrollTop };
    this.clockActivities = void 0;
    const active3 = root.ownerDocument.activeElement;
    const mobilePicker = active3 && mobileUI(root.ownerDocument) && (active3.tagName === "SELECT" || active3.tagName === "INPUT");
    const navFocus = active3 && !mobilePicker && root.contains(active3) ? active3.getAttribute("data-tt-nav") : null;
    const focusedDate = this.mode === "cycle" && active3 && root.contains(active3) ? active3.getAttribute("data-cycle-date") : null;
    clearTouchSelection(root);
    const retained = this.mode === "cycle" && !this.insights.open ? root.querySelector(".tasktime-cycle-controls") : null;
    if (retained) {
      for (const child of Array.from(root.children)) if (child !== retained) root.removeChild(child);
    } else root.empty();
    root.style.setProperty("--tasktime-grid-light", String(this.plugin.data.gridLightVisibility / 100));
    root.style.setProperty("--tasktime-grid-dark", String(this.plugin.data.gridDarkVisibility / 100));
    root.classList.toggle("tasktime-day-layout", this.mode === "day");
    const now = /* @__PURE__ */ new Date();
    const nowMin = now.getHours() * 60 + now.getMinutes();
    this.lastMinute = nowMin;
    const today = dateKey(now);
    this.renderedToday = today;
    if (this.mode !== "week" || weekStep(this.plugin.data) === 7) this.weekPageStart = void 0;
    this.drawNav(root, this.date === today);
    if (retained) {
      const toolbar = root.querySelector(".tasktime-toolbar");
      if (toolbar) root.prepend(toolbar);
    }
    (_j = this.plugin.activityTimer) == null ? void 0 : _j.render(root);
    if (this.insights.open) {
      const tabs = root.createDiv({ cls: "tasktime-cycle-head tasktime-insight-tabs" });
      drawCycleTabs(tabs, this.renderContext, this.cycleDisplay);
      this.insights.draw(root, this.renderContext, today, nowMin);
      const pane = root.querySelector(".tasktime-insights");
      if (pane) pane.scrollTop = offsets.insights;
      if (navFocus) (_k = root.querySelector('[data-tt-nav="' + navFocus + '"]')) == null ? void 0 : _k.focus({ preventScroll: true });
      return;
    }
    const mode = this.mode;
    if (mode !== "cycle" && !this.minimalBlocks) drawBlockSummary(
      root,
      mode,
      this.date,
      today,
      nowMin,
      this.plugin.data,
      (day) => this.plugin.getPlan(day),
      mode === "week" ? this.displayedDays : [this.date],
      this.blockDetails[mode],
      (open) => {
        this.blockDetails[mode] = open;
        this.render();
      }
    );
    if (navFocus && mode !== "cycle") (_l = root.querySelector('[data-tt-nav="' + navFocus + '"]')) == null ? void 0 : _l.focus({ preventScroll: true });
    if (mode === "cycle") {
      const period = cyclePeriod(this.date, this.plugin.data);
      this.syncCycle(period);
      const controls = retained != null ? retained : root.createDiv({ cls: "tasktime-cycle-controls" });
      const split2 = root.createDiv({ cls: "tasktime-split tasktime-cycle" });
      const upper2 = split2.createDiv({ cls: "tasktime-clock-pane" });
      const context = this.renderContext;
      const display = this.cycleDisplay;
      const continuous = this.plugin.data.cyclePanelMode === "tasks" && this.plugin.data.continuousCycleAgenda && !this.plugin.data.hideCyclePanel;
      if (!display.selection && (continuous || this.plugin.data.cyclePeriod === "month" && this.plugin.data.cyclePanelMode === "tasks" && !this.plugin.data.hideCyclePanel)) display.selection = "day";
      let lower;
      if (!this.plugin.data.hideCyclePanel) {
        const divider = split2.createDiv({ cls: "tasktime-divider", attr: { role: "separator", tabindex: "0", "aria-label": "Resize cycle and details", "aria-orientation": "horizontal", "aria-valuemin": "20", "aria-valuemax": "80" } });
        lower = split2.createDiv({ cls: "tasktime-task-pane tasktime-cycle-panel" });
        this.resizePanes(split2, upper2, divider, lower, false);
      } else upper2.addClass("tasktime-fill-pane");
      const stats = drawCycle(upper2, controls, context, period, today, nowMin, display);
      if (legendScroll) {
        const legend = upper2.querySelector(".tasktime-week-legend");
        if (legend) legend.scrollLeft = legendScroll;
      }
      if (lower) {
        lower.setAttribute("data-panel", this.plugin.data.cyclePanelMode);
        drawCyclePanel(lower, context, period, stats, display, today, nowMin);
        if (continuous && display.selection === "day") {
          drawCycleAgenda(lower, upper2, context, period.days, today, nowMin, offsets.agenda, (day) => {
            this.date = this.renderedDate = day;
            display.lastClick = void 0;
            updatePeriodNav(root, day, "cycle", period, this.plugin.data.cyclePeriod);
          });
        } else {
          if (continuous) {
            const week = context.displayedDays;
            const later = period.days.slice(period.days.indexOf(week[week.length - 1]) + 1);
            if (later.length) drawCycleAgenda(lower, upper2, context, later, today, nowMin, 0);
          }
          lower.scrollTop = offsets[this.plugin.data.cyclePanelMode];
        }
      }
      if (navFocus && !(retained == null ? void 0 : retained.contains(active3))) (_m = root.querySelector('[data-tt-nav="' + navFocus + '"]')) == null ? void 0 : _m.focus({ preventScroll: true });
      if (focusedDate) (_n = upper2.querySelector('[data-cycle-date="' + focusedDate + '"]')) == null ? void 0 : _n.focus({ preventScroll: true });
      split2.onkeydown = (event) => {
        if (event.key !== "Escape" || this.busy || !display.selection) return;
        if (event.defaultPrevented) {
          const focused = root.ownerDocument.activeElement;
          if (!focused || event.target !== focused || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey || !(focused.classList.contains("tasktime-cycle-week") || focused.classList.contains("tasktime-cycle-cell"))) return;
        }
        event.stopPropagation();
        event.preventDefault();
        clearCycleSelection(context, display);
      };
      upper2.scrollTop = (_o = display.scroll) != null ? _o : upperScroll;
      if (display.scroll === void 0 && (display.resetPanel || this.cycleDisplay.reveal)) {
        const cell = upper2.querySelector('[data-cycle-date="' + this.date + '"]');
        const target = cell == null ? void 0 : cell.getBoundingClientRect();
        const bounds = upper2.getBoundingClientRect();
        const ruler = (_p = upper2.querySelector(".tasktime-cycle-ruler")) != null ? _p : upper2.querySelector(".tasktime-cycle-weekdays");
        const card = cell == null ? void 0 : cell.closest(".tasktime-cycle-card");
        const inset = (_u = ruler == null ? void 0 : ruler.offsetHeight) != null ? _u : (card == null ? void 0 : card.closest(".is-mobile")) ? ((_r = (_q = card.querySelector("h4")) == null ? void 0 : _q.offsetHeight) != null ? _r : 0) + ((_t = (_s = card.querySelector(".tasktime-cycle-card-row")) == null ? void 0 : _s.offsetHeight) != null ? _t : 0) : 0;
        if (target && (target.top < bounds.top + inset || target.bottom > bounds.bottom)) {
          upper2.scrollTop += target.top - bounds.top - inset - Math.max(0, (upper2.clientHeight - inset - target.height) / 2);
        }
      }
      display.scroll = void 0;
      display.resetPanel = display.reveal = false;
      return;
    }
    if (this.minimalBlocks && !this.minimalWeekTasks) {
      const split2 = root.createDiv({ cls: "tasktime-split tasktime-minimal-blocks" });
      const pane = split2.createDiv({ cls: "tasktime-clock-pane tasktime-fill-pane tasktime-calendar-expanded tasktime-vertical-pane" });
      this.renderWeek(pane, nowMin, today, mode === "day");
      return;
    }
    const side = this.showTasks && panelSide(root, this.plugin.data.desktopTaskPanel);
    const data = this.plugin.data;
    const dates2 = this.mode === "week" ? this.displayedDays : [this.date];
    const showLegend = data[legendKey(root.ownerDocument)];
    this.blockHighlight.untimed = data.activityColorsEnabled && showLegend ? [
      ...this.hideAllDay ? [] : dates2.flatMap((day) => this.plugin.getAllDay(day)),
      ...this.mode === "week" && data.weeklyTasksEnabled && !data.hideWeeklyNoteTasks ? this.plugin.getWeeklyTasks(weekStart(dates2[0], data.weekStartsOn)) : []
    ] : [];
    if (this.mode === "week") {
      const weeklyTasks = !this.groupedWeekTasks && !this.minimalBlocks && data.weeklyTasksEnabled && !data.hideWeeklyNoteTasks;
      if (!this.minimalBlocks && data.weekLayout === "list") {
        activityLegend(
          root,
          dates2,
          Object.fromEntries(dates2.map((day) => [day, this.plugin.getPlan(day)])),
          enabledActivityColors(data),
          0,
          1440,
          this.blockHighlight,
          showLegend
        );
        const list3 = root.createDiv({ cls: "tasktime-task-pane tasktime-week-list-only" });
        this.drawWeekList(list3, nowMin, today);
        list3.scrollTop = listScroll;
      } else {
        if (weeklyTasks && !side) this.drawWeeklyNoteTasks(root);
        const split2 = root.createDiv({ cls: "tasktime-split tasktime-week-split" });
        if (this.minimalBlocks) split2.addClass("tasktime-minimal-blocks");
        const upper2 = split2.createDiv({ cls: "tasktime-clock-pane" });
        if (this.showTasks) {
          const divider = split2.createDiv({ cls: "tasktime-divider", attr: { role: "separator", tabindex: "0", "aria-orientation": "horizontal", "aria-label": "Resize weekly schedule and task list", "aria-valuemin": "20", "aria-valuemax": "80" } });
          const lower = split2.createDiv({ cls: "tasktime-task-pane" });
          this.resizePanes(split2, upper2, divider, lower, true);
          if (side && weeklyTasks) this.drawWeeklyNoteTasks(lower);
          const lists = new PlannerTaskLists(this.renderContext);
          if (this.groupedWeekTasks) lists.drawWeekList(lower, nowMin, today);
          else lists.drawSelectedDay(lower, dates2.includes(this.date) ? this.date : dates2[0], nowMin, today);
          lower.scrollTop = listScroll;
        } else {
          upper2.classList.add("tasktime-fill-pane");
          upper2.addClass("tasktime-calendar-expanded");
        }
        upper2.addClass("tasktime-vertical-pane");
        this.renderWeek(upper2, nowMin, today);
        upper2.scrollTop = upperScroll;
      }
      return;
    }
    const isToday = this.date === today;
    const plan = this.plugin.getPlan(this.date);
    if (this.plugin.data.daySlicesEnabled && this.date >= today) {
      drawDaySlices(root, this.plugin.data, plan, isToday ? nowMin : null, this.slicesOpen, (open) => {
        this.slicesOpen = open;
      });
    }
    const split = root.createDiv({ cls: "tasktime-split" });
    const upper = split.createDiv({ cls: "tasktime-clock-pane" });
    if (this.showTasks) {
      const divider = split.createDiv({ cls: "tasktime-divider", attr: { role: "separator", tabindex: "0", "aria-orientation": "horizontal", "aria-label": "Resize clock and task list", "aria-valuemin": "20", "aria-valuemax": "80" } });
      const lower = split.createDiv({ cls: "tasktime-task-pane" });
      this.resizePanes(split, upper, divider, lower, false);
      lower.addClass("tasktime-day-panel");
      this.drawList(lower, plan, isToday ? nowMin : null);
      if (navFocus === "day-close") (_v = lower.querySelector(".tasktime-day-close")) == null ? void 0 : _v.focus({ preventScroll: true });
    } else {
      upper.classList.add("tasktime-fill-pane");
      if (this.plugin.data.dayLayout !== "circle") upper.addClass("tasktime-calendar-expanded");
    }
    upper.addClass("tasktime-day-calendar");
    if (isToday && data.nowNext[data.dayLayout]) this.drawPills(upper, plan, nowMin);
    if (this.plugin.data.dayLayout === "circle") {
      if (!this.showTasks) this.drawAllDay(upper, this.date);
      const { from, to } = visibleHours(activeDayHours(this.plugin.data));
      this.clockActivities = activityLegend(
        upper,
        [this.date],
        { [this.date]: plan },
        enabledActivityColors(this.plugin.data),
        from,
        to,
        this.blockHighlight,
        this.plugin.data[legendKey(root.ownerDocument)]
      );
      const half = to <= 720 ? 0 : from >= 720 ? 1 : (_w = this.half) != null ? _w : isToday && nowMin >= 720 ? 1 : 0;
      const tight = this.showTasks && !side && upper.clientHeight > 0 && upper.clientHeight < 460;
      if (!tight) this.tightTimeline = false;
      const expanded = tight ? this.tightTimeline : this.showCircleTimeline;
      const reserve2 = data.showDayTimeline ? expanded ? 154 : 44 : 0;
      const occupied = Array.from(upper.children).reduce((sum, node) => sum + node.clientHeight + 12, 0);
      this.drawClock(upper, plan, half, isToday ? nowMin : null, Math.max(200, upper.clientHeight - occupied - reserve2 - 34));
      if (this.plugin.data.showDayTimeline) {
        const toggle = upper.createEl("button", {
          cls: "tasktime-timeline-toggle",
          text: `${expanded ? "\u25BE" : "\u25B8"} Timeline`,
          attr: { "aria-expanded": String(expanded) }
        });
        toggle.onclick = () => {
          if (tight) this.tightTimeline = !expanded;
          else this.showCircleTimeline = !expanded;
          this.render();
        };
        if (expanded) this.drawTimeline(upper, plan, isToday ? nowMin : null);
      }
    }
    if (this.plugin.data.dayLayout !== "circle") {
      upper.addClass("tasktime-vertical-pane");
      this.renderWeek(upper, nowMin, today, true);
    }
    const list2 = root.querySelector(".tasktime-task-pane");
    if (list2) list2.scrollTop = listScroll;
    upper.scrollTop = upperScroll;
  }
  resizePanes(split, upper, divider, lower, weekly) {
    const side = panelSide(this.contentEl, this.plugin.data.desktopTaskPanel);
    if (side) resizeSidePanel(this.renderContext, split, divider, side);
    else resizePlannerPanes(this.renderContext, split, upper, divider, lower, weekly);
  }
  closeWeekTasks(day) {
    var _a;
    if (this.busy || this.mode !== "week") return;
    this.showTasks = false;
    this.render();
    if (!this.minimalBlocks) void this.plugin.persist();
    const selector = day ? '[aria-label="Show tasks for ' + day + '"]' : ".tasktime-week-number";
    (_a = this.contentEl.querySelector(selector)) == null ? void 0 : _a.focus({ preventScroll: true });
  }
  openWeekTasks(day) {
    const days = this.displayedDays;
    if (this.mode !== "week" || this.busy || day !== void 0 && !days.includes(day)) return;
    const grouped = day === void 0;
    const selected2 = days.includes(this.date) ? this.date : days[0];
    if (this.showTasks && this.groupedWeekTasks === grouped && (grouped || day === selected2)) {
      this.closeWeekTasks(day);
      return;
    }
    if (weekStep(this.plugin.data) < 7) this.weekPageStart = days[0];
    if (this.groupedWeekTasks !== grouped) {
      const pane = this.contentEl.querySelector(".tasktime-task-pane");
      if (pane) pane.scrollTop = 0;
    }
    this.groupedWeekTasks = grouped;
    if (day !== void 0) this.date = day;
    this.captureSpan = void 0;
    this.half = null;
    const opening = !this.showTasks;
    this.showTasks = true;
    this.render();
    if (opening && !this.minimalBlocks) void this.plugin.persist();
  }
  selectDate(date, selection) {
    if (this.mode === "cycle") {
      this.cycleDisplay.selection = selection;
      this.cycleDisplay.resetPanel = true;
      if (!selection) this.cycleDisplay.lastClick = void 0;
      if (this.insights.open) this.cycleDisplay.scroll = void 0;
      if (selection && !this.insights.open && this.plugin.data.hideCyclePanel) {
        this.plugin.data.hideCyclePanel = false;
        void this.plugin.persist();
      }
    }
    this.captureSpan = void 0;
    this.date = date;
    this.weekPageStart = this.mode === "week" && weekStep(this.plugin.data) < 7 ? date : void 0;
    this.half = null;
    this.tlScroll = null;
    this.centerTimeline = true;
    this.syncVisible();
    this.render();
  }
  /** Sync the days currently on screen, if daily-note sync is enabled. */
  visibleDates() {
    if (this.mode === "cycle") return cyclePeriod(this.date, this.plugin.data).days;
    if (this.mode === "week") {
      const visible = this.displayedDays;
      const week = weekDays(visible[0], this.plugin.data.weekStartsOn);
      return [.../* @__PURE__ */ new Set([...week, ...visible])];
    }
    return [this.date];
  }
  syncCycle(period) {
    const key3 = [this.plugin.data.cyclePeriod, period.start, period.end, this.plugin.data.weekStartsOn, this.plugin.data.weeklyTasksEnabled].join("/");
    if (key3 === this.loadedCycle) return;
    this.loadedCycle = key3;
    this.cycleDisplay.reveal = true;
    void this.plugin.syncDays(this.plugin.data.cyclePeriod === "month" ? this.visibleDates() : period.days);
  }
  syncVisible() {
    if (this.insights.open) {
      this.loadedCycle = "";
      return;
    }
    if (this.mode === "cycle") return this.syncCycle(cyclePeriod(this.date, this.plugin.data));
    if (this.mode === "day") void this.plugin.syncDay(this.date);
    else void this.plugin.syncDays(this.visibleDates());
  }
  drawNav(root, isToday) {
    var _a, _b, _c, _d;
    this.headerInUse = this.hasMobileHeader();
    const context = this.renderContext;
    if (this.mobileLayoutAction) {
      const { icon, name } = headerLayout(context);
      const action = this.mobileLayoutAction;
      if (action.getAttribute("data-tt-layout-icon") !== icon) {
        (0, import_obsidian39.setIcon)(action, icon);
        action.setAttribute("data-tt-layout-icon", icon);
      }
      action.setAttribute("aria-label", this.insights.open ? name : "Schedule layout \xB7 " + name);
    }
    renderPlannerToolbar(context, root, isToday, this.headerInUse);
    if (this.headerInUse && root.ownerDocument.body.classList.contains("has-native-chrome")) {
      const header = this;
      (_d = (_a = header.moreButton) == null ? void 0 : _a.setMenuVersion) == null ? void 0 : _d.call(_a, paneMenuVersion(context, (_c = (_b = this.leaf).getViewState) == null ? void 0 : _c.call(_b).pinned));
    }
  }
  /** Palette navigation preserves the selected date unless Today is requested. */
  showPlanner(target) {
    var _a, _b;
    if (this.busy) return;
    if (target === "month") target = "cycle-month";
    if ((target === "cycle" || target === "cycle-month") && !this.plugin.data.cycleEnabled) return;
    if (target === "week-horizontal" && !this.plugin.data.enableWeekHorizontal) return;
    if (target === "day-timeline" && !this.plugin.data.showDayTimeline) return;
    if (target === "previous" || target === "next") {
      movePeriod(this.renderContext, target === "previous" ? -1 : 1);
      return;
    }
    if (target === "today") {
      this.selectDate(dateKey(/* @__PURE__ */ new Date()));
      return;
    }
    this.insights.close();
    this.minimalBlocks = false;
    const previousDay = this.plugin.data.dayLayout, previousWeek = this.plugin.data.weekLayout;
    if (target.startsWith("day-")) {
      this.mode = "day";
      this.plugin.data.dayLayout = target === "day-blocks" ? "blocks" : target === "day-vertical" ? "vertical" : "circle";
      if (target === "day-timeline") this.tightTimeline = this.showCircleTimeline = true;
    } else if (target.startsWith("week-")) {
      this.mode = "week";
      this.plugin.data.weekLayout = target === "week-blocks" ? "blocks" : target === "week-list" ? "list" : target === "week-horizontal" ? "horizontal" : "vertical";
    } else if (target === "cycle-month") {
      this.mode = "cycle";
      this.plugin.data.cyclePeriod = "month";
      this.cycleDisplay.selection = "day";
      this.cycleDisplay.resetPanel = true;
      this.cycleDisplay.reveal = true;
      void this.plugin.persist();
    } else this.mode = "cycle";
    this.captureSpan = void 0;
    this.weekScroll = null;
    this.tlScroll = null;
    this.horizontalWeekScroll = null;
    this.centerTimeline = true;
    this.syncVisible();
    this.render();
    if (target === "day-timeline") (_b = (_a = this.contentEl.querySelector(".tasktime-tl-scroll")) == null ? void 0 : _a.scrollIntoView) == null ? void 0 : _b.call(_a, { block: "nearest" });
    if (previousDay !== this.plugin.data.dayLayout || previousWeek !== this.plugin.data.weekLayout) void this.plugin.persist();
  }
  /** Explicitly opening the clock returns to today and the current time. */
  showToday() {
    this.insights.close();
    this.minimalBlocks = false;
    this.mode = "day";
    this.centerTimeline = true;
    this.focusCapture(dateKey(/* @__PURE__ */ new Date()));
  }
  setZoom(value, point) {
    var _a, _b, _c;
    if (this.busy || this.mode === "cycle") return;
    const next = clampZoom(value);
    if (Math.abs(next - this.zoom) < 1e-3) return;
    let layout = this.minimalBlocks ? "blocks" : this.mode === "week" ? this.plugin.data.weekLayout : this.plugin.data.dayLayout;
    if (layout === "circle" && point) {
      const timeline = this.contentEl.querySelector(".tasktime-tl-scroll");
      const r = timeline == null ? void 0 : timeline.getBoundingClientRect();
      if (r && point.x >= r.left && point.x <= r.right && point.y >= r.top && point.y <= r.bottom) layout = "horizontal";
    }
    const selector = layout === "circle" ? ".tasktime-dial-viewport" : layout === "vertical" || layout === "blocks" ? ".tasktime-week-body" : this.mode === "week" ? ".tasktime-week-horizontal" : ".tasktime-tl-scroll";
    const hosts = Array.from(this.contentEl.querySelectorAll(selector));
    const host = point ? (_a = hosts.find((el) => {
      const r = el.getBoundingClientRect();
      return point.x >= r.left && point.x <= r.right && point.y >= r.top && point.y <= r.bottom;
    })) != null ? _a : hosts[0] : hosts[0];
    const rect = host == null ? void 0 : host.getBoundingClientRect();
    const x = host ? point && rect ? point.x - rect.left : host.clientWidth / 2 : 0;
    const y = host ? point && rect ? point.y - rect.top : host.clientHeight / 2 : 0;
    const fixed = weekFixedWidth(this.hideAllDay, host == null ? void 0 : host.classList.contains("is-compact-all-day"));
    const timeX = layout === "horizontal" && this.mode === "week" ? Math.max(0, x - fixed) : x;
    const left = zoomScroll(
      (_b = host == null ? void 0 : host.scrollLeft) != null ? _b : 0,
      timeX,
      layout === "horizontal" ? horizontalZoom(this.zoom) : this.zoom,
      layout === "horizontal" ? horizontalZoom(next) : next
    );
    const hours4 = activeDayHours(this.plugin.data);
    const { from, to } = visibleHours(hours4);
    const verticalScale = (zoom) => {
      var _a2;
      return fittedVerticalScale(
        to - from,
        (_a2 = host == null ? void 0 : host.clientHeight) != null ? _a2 : 0,
        zoom,
        !!(hours4 == null ? void 0 : hours4.hideOutsideHours),
        WEEK_HOUR_PX / 60
      );
    };
    const top = zoomScroll(
      (_c = host == null ? void 0 : host.scrollTop) != null ? _c : 0,
      y,
      layout === "vertical" ? verticalScale(this.zoom) : this.zoom,
      layout === "vertical" ? verticalScale(next) : next
    );
    this.zoom = next;
    saveZoom(this.plugin.app, this.mode, next, this.mobileZoom);
    this.centerTimeline = false;
    this.render();
    this.contentEl.querySelectorAll(selector).forEach((el) => {
      if (layout !== "vertical") el.scrollLeft = left;
      if (layout !== "horizontal") el.scrollTop = top;
    });
    if (layout === "horizontal") {
      this.tlScroll = left;
      this.horizontalWeekScroll = left;
    } else if (layout === "vertical" || layout === "blocks") this.weekScroll = top;
    else this.dialScroll = { left, top };
  }
  positionTimeline() {
    var _a, _b;
    if (!this.centerTimeline || this.mode !== "day") return;
    const scroll = this.contentEl.querySelector(".tasktime-tl-scroll");
    if (!scroll || scroll.clientWidth <= 0) return;
    const now = /* @__PURE__ */ new Date();
    const minute2 = this.date === dateKey(now) ? now.getHours() * 60 + now.getMinutes() : 9 * 60;
    const { from, to } = visibleHours(activeDayHours(this.plugin.data));
    const trackWidth = (_b = (_a = scroll.querySelector(".tasktime-tl")) == null ? void 0 : _a.getBoundingClientRect().width) != null ? _b : scroll.scrollWidth;
    scroll.scrollLeft = timelineScrollFor((minute2 - from) * trackWidth / (to - from), scroll.clientWidth, trackWidth);
    this.tlScroll = scroll.scrollLeft;
    this.centerTimeline = false;
  }
  /** Keep a slot preview only while its task dialog is open. */
  previewCapture(date, start, duration2 = 30) {
    const changed = this.date !== date;
    this.date = date;
    this.captureSpan = start === void 0 ? void 0 : { start, duration: duration2 };
    if (changed) {
      this.half = null;
      this.centerTimeline = true;
      this.syncVisible();
    }
    if (start !== void 0) this.half = start >= 720 ? 1 : 0;
    this.render();
    const selection = this.captureSpan;
    return () => {
      if (!selection || this.captureSpan !== selection) return;
      this.captureSpan = void 0;
      this.render();
    };
  }
  focusCapture(date = this.date, start, duration2 = 30, plainBullet, name) {
    const clear = this.previewCapture(date, start, duration2);
    if (start !== void 0) this.plugin.openActivityModal(date, void 0, { start, duration: duration2, plainBullet, name, fromSelection: true }, void 0, clear);
  }
  renderWeek(root, nowMin, today, singleDay = false) {
    return new PlannerCalendarBindings(this.renderContext).renderWeek(root, nowMin, today, singleDay);
  }
  renderDial(root, plan, half, nowMin, available) {
    return new PlannerCalendarBindings(this.renderContext).renderDial(root, plan, half, nowMin, available);
  }
  drawTimeline(root, plan, nowMin) {
    return new PlannerCalendarBindings(this.renderContext).drawTimeline(root, plan, nowMin);
  }
  drawClock(parent, plan, half, nowMin, available) {
    var _a, _b;
    const root = parent.createDiv({ cls: "tasktime-clock-stage" });
    const controls = root.createDiv({ cls: "tasktime-nav tasktime-circle-controls" });
    const time = nowMin === null ? null : formatClock(nowMin, this.plugin.data.clockFormat);
    const now = controls.createEl("button", {
      cls: time ? "tasktime-clock-now tasktime-clock" : "tasktime-clock-now",
      text: time != null ? time : "Now",
      attr: { "aria-label": time ? `${time} \xB7 Jump to now` : "Jump to now" }
    });
    plannerTooltip(now, "Jump to now");
    now.onclick = () => {
      this.tightTimeline = this.showCircleTimeline = true;
      this.selectDate(dateKey(/* @__PURE__ */ new Date()));
    };
    const data = this.plugin.data;
    const { from, to } = visibleHours(activeDayHours(data));
    const group = controls.createDiv({ cls: "tasktime-half", attr: { role: "group", "aria-label": "Clock ring hours" } });
    for (const label of ["AM", "PM", "24h"]) {
      const hours4 = label === "24h" ? 24 : 12;
      const selected2 = hours4 === data.ringHours && (hours4 === 24 || (half === 0 ? "AM" : "PM") === label);
      const button = group.createEl("button", { text: label, attr: { "aria-pressed": String(selected2) } });
      button.disabled = label === "AM" && from >= 720 || label === "PM" && to <= 720;
      button.onclick = () => {
        if (hours4 === 12) this.half = label === "PM" ? 1 : 0;
        const changed = hours4 !== data.ringHours;
        data.ringHours = hours4;
        this.render();
        if (changed) void this.plugin.persist();
      };
    }
    this.renderDial(root, plan, half, nowMin, available);
    const dial = root.querySelector(".tasktime-dial");
    if (!dial) return;
    const corner = clockCornerSpace(controls.clientWidth, dial.offsetWidth, controls.offsetHeight + 2);
    const fits = dial.offsetHeight <= ((_b = (_a = root.querySelector(".tasktime-dial-viewport")) == null ? void 0 : _a.clientHeight) != null ? _b : 0) && corner >= Math.max(now.offsetWidth, group.offsetWidth) + 2;
    controls.classList.toggle("is-inset", fits);
  }
  drawPills(root, plan, nowMin) {
    return new PlannerTaskLists(this.renderContext).drawPills(root, plan, nowMin, (start, duration2) => new PlannerCalendarBindings(this.renderContext).createEntry(this.date, start, duration2));
  }
  drawAllDay(...args) {
    return new PlannerTaskLists(this.renderContext).drawAllDay(...args);
  }
  drawWeeklyNoteTasks(root) {
    return new PlannerTaskLists(this.renderContext).drawWeeklyNoteTasks(root);
  }
  drawWeekList(root, nowMin, today) {
    return new PlannerTaskLists(this.renderContext).drawWeekList(root, nowMin, today);
  }
  bindDayListTarget(group, day) {
    return new PlannerTaskLists(this.renderContext).bindDayListTarget(group, day);
  }
  taskActions(row, controls, date, task) {
    return new PlannerTaskLists(this.renderContext).taskActions(row, controls, date, task);
  }
  drawTaskListHeader(root, date, title) {
    return new PlannerTaskLists(this.renderContext).drawTaskListHeader(root, date, title);
  }
  drawList(root, plan, nowMin, date = this.date) {
    return new PlannerTaskLists(this.renderContext).drawList(root, plan, nowMin, date);
  }
};

// src/application/activity-notifications.ts
var minute = 6e4;
var key = "tasktime:last-notification-minute";
function notificationLabel({ day, task }, now, settings) {
  if (task.allDay || task.done || task.duration <= 0) return;
  if (settings.notificationType === (task.plainBullet ? "tasks" : "events")) return;
  const today = dateKey(now);
  const end = task.start + task.duration;
  const time = now.getHours() * 60 + now.getMinutes();
  const starts = settings.notifyAtStart && day === today && task.start === time;
  const ends = settings.notifyAtEnd && end % 1440 === time && (end >= 1440 ? addDays(day, 1) : day) === today;
  if (!starts && !ends) return;
  const clock = (value) => formatClock(value, settings.clockFormat);
  return (starts ? "Starting" : "Ending") + " \xB7 " + task.name + " \xB7 " + clock(task.start) + " \u2013 " + clock(end);
}
var ActivityNotifications = class {
  constructor(app, settings, read, show) {
    this.app = app;
    this.settings = settings;
    this.read = read;
    this.show = show;
    this.generation = 0;
  }
  stop() {
    this.generation++;
    if (this.timer !== void 0) window.clearTimeout(this.timer);
    this.timer = void 0;
  }
  configure() {
    const { notifyAtStart, notifyAtEnd } = this.settings();
    if (!notifyAtStart && !notifyAtEnd) return this.stop();
    if (this.timer !== void 0) return;
    const target = (Math.floor(Date.now() / minute) + 1) * minute;
    const generation = this.generation;
    this.timer = window.setTimeout(() => {
      this.timer = void 0;
      this.configure();
      void this.check(target, generation).catch((error) => console.warn("TaskTime could not check activity notifications", error));
    }, target - Date.now());
  }
  async check(target, generation) {
    const current = () => generation === this.generation && Date.now() >= target && Date.now() - target < 5e3;
    if (!current() || this.app.loadLocalStorage(key) === target) return;
    const now = new Date(target), today = dateKey(now);
    const entries = await this.read(this.settings().notifyAtEnd ? [today, addDays(today, -1)] : [today]);
    if (!current()) return;
    let notified = false;
    for (const entry of entries) {
      const label = notificationLabel(entry, now, this.settings());
      if (!label) continue;
      if (!notified) this.app.saveLocalStorage(key, target);
      notified = true;
      this.show(entry, label);
    }
  }
};

// src/application/timer-sync.ts
var TIMER_FILE = "ActivityTimer.json";
var LEGACY_FILE = "TaskTime Timer.json";
var closedKey = "tasktime:timer-closed:v1";
var ownerKey = "tasktime:timer-owner:v1";
function parse(text) {
  var _a, _b, _c;
  const data = JSON.parse(text);
  if ((data == null ? void 0 : data.format) !== "tasktime-timer-v1" || typeof data.id !== "string" || !data.id || data.recording !== void 0 && !restoreRecording(data.recording) || data.claim !== void 0 && (!((_a = data.recording) == null ? void 0 : _a.stopped) || typeof ((_b = data.claim) == null ? void 0 : _b.token) !== "string" || !Number.isSafeInteger(data.claim.until)) || data.requestSave !== void 0 && (typeof data.requestSave !== "boolean" || !((_c = data.recording) == null ? void 0 : _c.stopped))) {
    throw new Error("Invalid shared timer. Check " + TIMER_FILE + " before continuing.");
  }
  return data;
}
var TimerSync = class {
  constructor(app, directory = app.vault.configDir + "/plugins/tasktime") {
    this.app = app;
    this.directory = directory;
    this.checkedLegacy = false;
    this.path = directory + "/" + TIMER_FILE;
  }
  get recording() {
    var _a;
    return (_a = this.state) == null ? void 0 : _a.recording;
  }
  get requested() {
    var _a;
    return (_a = this.state) == null ? void 0 : _a.requestSave;
  }
  get local() {
    return this.app.loadLocalStorage(ownerKey);
  }
  get owner() {
    var _a, _b, _c, _d, _e;
    const local = this.local;
    const r = this.recording;
    return !!r && !!local && local.id === ((_a = this.state) == null ? void 0 : _a.id) && local.started === r.started && local.day === r.day && local.name === r.name && local.event === r.event && local.start === r.start && local.source === r.source && ((_b = local.scheduled) == null ? void 0 : _b.start) === ((_c = r.scheduled) == null ? void 0 : _c.start) && ((_d = local.scheduled) == null ? void 0 : _d.duration) === ((_e = r.scheduled) == null ? void 0 : _e.duration);
  }
  async read() {
    const { adapter } = this.app.vault;
    if (await adapter.exists(this.path)) {
      this.checkedLegacy = true;
      return adapter.read(this.path);
    }
    if (!this.checkedLegacy) {
      for (const legacy of [this.directory + "/" + LEGACY_FILE, LEGACY_FILE]) {
        if (!await adapter.exists(legacy)) continue;
        const text = await adapter.read(legacy);
        try {
          parse(text);
        } catch (e) {
          continue;
        }
        if (!await adapter.exists(this.path)) await adapter.rename(legacy, this.path);
        this.checkedLegacy = true;
        return adapter.read(this.path);
      }
      this.checkedLegacy = true;
    }
    return void 0;
  }
  async pull() {
    var _a;
    const text = await this.read();
    if (text === this.text && !(this.recording && ((_a = this.state) == null ? void 0 : _a.id) === this.app.loadLocalStorage(closedKey))) return false;
    if (text === void 0 && this.recording) throw new Error("Shared timer file missing. Check vault sync.");
    const incoming = text === void 0 ? void 0 : parse(text);
    if (incoming && !incoming.recording) this.markClosed(incoming.id);
    this.state = (incoming == null ? void 0 : incoming.recording) && incoming.id === this.app.loadLocalStorage(closedKey) ? { format: "tasktime-timer-v1", id: incoming.id } : incoming;
    this.text = text;
    return true;
  }
  // Commit the receipt locally before trying to clear the shared file.
  // If cloud storage fails after the note write, a retry can only clear it.
  saved() {
    if (this.state) this.markClosed(this.state.id);
  }
  markClosed(id) {
    var _a;
    this.app.saveLocalStorage(closedKey, id);
    if (((_a = this.local) == null ? void 0 : _a.id) === id) this.app.saveLocalStorage(ownerKey, null);
  }
  async check() {
    if (await this.read() !== this.text) throw new Error("Timer changed on another device. Refreshing\u2026");
  }
  async claimSave() {
    var _a;
    const recording = this.recording;
    if (!(recording == null ? void 0 : recording.stopped) || ((_a = this.state) == null ? void 0 : _a.id) === this.app.loadLocalStorage(closedKey)) {
      throw new Error("This timer is no longer available to save.");
    }
    const token = crypto.randomUUID();
    await this.write(recording, false, { token, until: Date.now() + 6e4 });
    this.claimToken = token;
  }
  async releaseSave() {
    var _a, _b;
    if (this.claimToken && ((_b = (_a = this.state) == null ? void 0 : _a.claim) == null ? void 0 : _b.token) === this.claimToken) await this.write(this.recording);
  }
  async write(recording, requestSave = false, claim) {
    var _a;
    const active3 = (_a = this.state) == null ? void 0 : _a.claim;
    if (active3 && active3.token !== this.claimToken && active3.until > Date.now()) {
      throw new Error("Another device is saving this timer. Wait for sync or retry in a minute.");
    }
    const { adapter } = this.app.vault;
    const existing = this.recording;
    const id = existing ? this.state.id : crypto.randomUUID();
    const next = { format: "tasktime-timer-v1", id, recording, claim, requestSave: requestSave || void 0 };
    const text = JSON.stringify(next);
    const stale = "Timer changed on another device. Refreshing\u2026";
    if (!existing && recording) {
      await this.check();
      this.app.saveLocalStorage(ownerKey, { ...recording, id });
    }
    if (await adapter.exists(this.path)) {
      await adapter.process(this.path, (latest) => {
        if (latest !== this.text) throw new Error(stale);
        return text;
      });
    } else {
      if (this.text !== void 0) throw new Error(stale);
      await adapter.write(this.path, text);
    }
    this.text = text;
    this.state = next;
    this.claimToken = void 0;
    if (!recording) this.markClosed(id);
  }
};

// src/ui/timer-stage.ts
var import_obsidian40 = require("obsidian");
function timerStage(root, plugin, r) {
  const data = plugin.data;
  const colors = enabledActivityColors(data);
  const category = activityColor(r.name, colors != null ? colors : []);
  const title = categoryParts(r.name, colors).name || category && categoryLabel(category) || r.name;
  const label = displayTaskName(title, effectivePriorityTags(data), r.event);
  const stage = root.createDiv({ cls: "tasktime-timer-stage" });
  if (category) stage.style.setProperty("--tt-ring-color", category.color);
  const identity = stage.createDiv({ cls: "tasktime-timer-identity" });
  const tag = identity.createDiv({ cls: "tasktime-timer-tag" });
  if (!addCategoryIcon(tag, category == null ? void 0 : category.icon)) {
    (0, import_obsidian40.setIcon)(tag.createSpan(), r.event ? "calendar" : "check-square");
  }
  tag.createSpan({ text: category && categoryLabel(category).toLowerCase() !== label.toLowerCase() ? categoryLabel(category) : r.event ? "Event" : "Task" });
  identity.createEl("h2", { text: label });
  const ring = stage.createDiv({ cls: "tasktime-focus-ring tasktime-timer-ring" });
  ring.createSpan({ cls: "tasktime-timer-caption", text: "Elapsed" });
  const clock = ring.createDiv({ attr: { role: "timer", tabindex: "-1", "aria-label": "Elapsed time" } });
  const left = ring.createSpan({ cls: "tasktime-timer-left" });
  const times = stage.createDiv({ cls: "tasktime-timer-times" });
  const fmt = (minute2) => formatClock(minute2, data.clockFormat);
  const start = times.createDiv();
  start.createSpan({ text: "Started" });
  start.createEl("strong", { text: fmt(r.start) });
  (0, import_obsidian40.setIcon)(times.createSpan(), "arrow-right");
  const end = times.createDiv();
  end.createSpan({ text: "Auto-stop" });
  const stop = end.createEl("strong");
  const upcoming = stage.createDiv({ cls: "tasktime-timer-next" });
  let previous = "";
  const update = (now) => {
    var _a;
    const next = nextActivity(r, (_a = plugin.timerSchedule(r.day)) != null ? _a : []);
    const cutoff = Math.min(r.deadline, r.stopNext && next ? next.at : Infinity);
    const fraction = Math.max(0, Math.min(1, (now - r.started) / (cutoff - r.started)));
    ring.style.setProperty("--tt-elapsed", (fraction * 100).toFixed(3) + "%");
    const mins = Math.max(0, Math.ceil((cutoff - now) / 6e4));
    const key3 = [mins, cutoff, next == null ? void 0 : next.task.start, next == null ? void 0 : next.task.name].join("/");
    if (key3 === previous) return;
    previous = key3;
    left.setText(formatDuration(mins) + " left");
    const date = new Date(cutoff);
    stop.setText(dateKey(date) !== r.day ? "Midnight" : fmt(date.getHours() * 60 + date.getMinutes()));
    upcoming.hidden = !next;
    if (next) upcoming.setText("Next \xB7 " + displayTaskName(
      next.task.name,
      effectivePriorityTags(data),
      !!next.task.plainBullet,
      colors
    ) + " at " + fmt(next.task.start));
  };
  update(Date.now());
  return { clock, update };
}

// src/ui/activity-timer.ts
var import_obsidian41 = require("obsidian");
var key2 = "tasktime:activity-timer:v1";
var ActivityTimer = class {
  constructor(plugin, refresh) {
    this.plugin = plugin;
    this.refresh = refresh;
    this.busy = false;
    this.disposed = false;
    this.finishing = false;
    this.screenState = "off";
    this.clocks = /* @__PURE__ */ new Set();
    this.reading = false;
    this.retry = false;
    this.syncError = "";
  }
  configureSync() {
    var _a;
    if (this.disposed || this.busy || this.reading) return;
    if (!this.plugin.data.activityTimerSync) {
      if (this.shared) {
        this.shared = void 0;
        if (this.poll !== void 0) window.clearInterval(this.poll);
        this.current = void 0;
        this.update();
        this.refresh();
      }
      return;
    }
    if (this.shared || this.current) return;
    this.shared = new TimerSync(this.plugin.app, (_a = this.plugin.manifest) == null ? void 0 : _a.dir);
    this.poll = window.setInterval(() => {
      var _a2;
      if (!((_a2 = this.plugin.app.workspace.containerEl) == null ? void 0 : _a2.ownerDocument.hidden)) void this.receive();
    }, 5e3);
    void this.receive();
  }
  reportSync(error) {
    const message = error instanceof Error ? error.message : String(error);
    if (message !== this.syncError) new import_obsidian41.Notice("Timer sync \xB7 " + message, 9e3);
    this.syncError = message;
  }
  receive() {
    var _a;
    if (!this.shared || this.disposed) return Promise.resolve();
    if (this.busy || this.reading) {
      this.retry = true;
      return (_a = this.pendingRead) != null ? _a : Promise.resolve();
    }
    return this.pendingRead = this.pullTimer(this.shared);
  }
  async pullTimer(shared) {
    this.reading = true;
    this.retry = false;
    try {
      const changed = await shared.pull();
      this.syncError = "";
      if (!changed || this.disposed || !this.plugin.data.activityTimerSync) return;
      const r = shared.recording;
      if ((r == null ? void 0 : r.stopNext) && !r.stopped) await this.plugin.syncDay(r.day);
      if (this.disposed) return;
      this.reading = false;
      this.current = r;
      this.update();
      this.refresh();
      if ((r == null ? void 0 : r.stopped) && shared.requested && shared.owner) {
        if (await this.store(r)) await this.save(r, r.start, recordedMinutes(r), "requested");
      }
    } catch (error) {
      this.reportSync(error);
    } finally {
      this.reading = false;
      this.settled();
    }
  }
  settled() {
    this.configureSync();
    if (this.retry && this.shared && !this.busy && !this.reading) void this.receive();
  }
  restore() {
    var _a, _b;
    try {
      this.current = restoreRecording((_b = (_a = this.plugin.app).loadLocalStorage) == null ? void 0 : _b.call(_a, key2));
    } catch (e) {
      new import_obsidian41.Notice("Unable to read the activity timer on this device.");
      return;
    }
    const r = this.current;
    if (!r) {
      if (this.plugin.data.activityTimerSync) this.plugin.app.workspace.onLayoutReady(() => this.configureSync());
      return;
    }
    if (r.stopped) new import_obsidian41.Notice("Activity timer \xB7 Review your unsaved recording.");
    if (!r.stopNext || r.stopped) {
      this.update();
      return;
    }
    this.busy = true;
    this.plugin.app.workspace.onLayoutReady(() => {
      if (this.disposed || this.current !== r) return;
      void this.plugin.syncDay(r.day).finally(() => {
        if (this.disposed || this.current !== r) return;
        this.busy = false;
        this.update();
        this.refresh();
      });
    });
  }
  syncScreen() {
    var _a;
    if (!this.current || this.current.stopped || !this.plugin.data.activityTimerAwake) {
      (_a = this.wake) == null ? void 0 : _a.dispose();
      this.wake = void 0;
      this.screenState = "off";
      this.paintScreen();
    } else if (!this.wake) {
      this.wake = keepFocusAwake(this.plugin.app.workspace.containerEl.ownerDocument, (state) => {
        this.screenState = state;
        this.paintScreen();
      });
    }
  }
  paintScreen() {
    if (!this.screenButton) return;
    this.screenButton.setText({
      off: "Keep screen on",
      awake: "Screen stays on \xB7 Allow sleep",
      pending: "Requesting screen lock\u2026",
      released: "Screen lock declined \xB7 Retry",
      unsupported: "Screen lock unavailable"
    }[this.screenState]);
    this.screenButton.disabled = this.screenState === "pending" || this.screenState === "unsupported";
    this.screenButton.setAttribute("aria-pressed", String(this.screenState === "awake"));
  }
  dispose() {
    var _a, _b, _c;
    this.disposed = true;
    if (this.poll !== void 0) window.clearInterval(this.poll);
    (_a = this.wake) == null ? void 0 : _a.dispose();
    this.wake = void 0;
    if (this.interval !== void 0) window.clearInterval(this.interval);
    (_b = this.dialog) == null ? void 0 : _b.close();
    this.clocks.clear();
    (_c = this.status) == null ? void 0 : _c.remove();
  }
  get active() {
    return !!this.current;
  }
  get menuLabel() {
    const recording = this.current;
    if (!recording) return timerLabels.feature;
    if (recording.stopped !== void 0) return "Review timer";
    return "Timer \xB7 " + stopwatch(recording, Date.now()).replace(/^00:/, "");
  }
  label(r) {
    const data = this.plugin.data;
    return displayTaskName(r.name, effectivePriorityTags(data), r.event, enabledActivityColors(data));
  }
  async store(next, requestSave = false) {
    if (this.reading) {
      const previous = this.current;
      await this.pendingRead;
      if (this.busy || this.current !== previous) return false;
    }
    if (this.disposed) return false;
    if (this.shared) {
      this.busy = true;
      try {
        await this.shared.write(next, requestSave);
        this.syncError = "";
      } catch (error) {
        this.reportSync(error);
        this.retry = true;
        return false;
      } finally {
        this.busy = false;
        if (this.retry) this.settled();
      }
      if (this.disposed) return false;
    } else if (!this.storeLocal(next)) return false;
    this.current = next;
    this.update();
    this.refresh();
    if (!next) this.configureSync();
    return true;
  }
  storeLocal(next) {
    try {
      this.plugin.app.saveLocalStorage(key2, next != null ? next : null);
    } catch (e) {
      new import_obsidian41.Notice("Activity timer storage is unavailable. Check device storage.");
      if (next && !this.current) return false;
    }
    return true;
  }
  update() {
    var _a, _b, _c;
    this.syncScreen();
    if (this.interval !== void 0) window.clearInterval(this.interval);
    const r = this.current;
    this.clocks.clear();
    if (this.dialog && r && !r.stopped) this.showRecording(r, this.dialog);
    else if (!r || !this.finishing) (_a = this.dialog) == null ? void 0 : _a.close();
    if (!r) {
      (_b = this.status) == null ? void 0 : _b.hide();
      return;
    }
    if (!import_obsidian41.Platform.isMobile) {
      (_c = this.status) != null ? _c : this.status = this.plugin.addStatusBarItem();
      this.status.show();
      this.status.empty();
      const button = this.status.createEl("button", { cls: "tasktime-timer-status", attr: { title: r.name } });
      button.onclick = () => this.open();
      button.createSpan({ text: r.stopped ? timerLabels.review : "\u25C9 " });
      if (!r.stopped) this.clock(button, r);
    }
    if (!r.stopped) {
      this.interval = window.setInterval(() => this.tick(), 1e3);
      this.tick();
    }
  }
  clock(parent, r) {
    const node = parent.createSpan({ cls: "tasktime-stopwatch", text: stopwatch(r, Date.now()) });
    if (!r.stopped) this.clocks.add(node);
  }
  tick() {
    var _a, _b;
    const r = this.current;
    if (this.disposed || this.busy || !r || r.stopped) return;
    const now = Date.now();
    const at = timerSource(this.plugin.data) === r.source && r.stopNext ? scheduledStop(r, (_a = this.plugin.timerSchedule(r.day)) != null ? _a : []) : void 0;
    if (this.reading) return;
    if (at && now >= at) {
      const stopped = { ...r, stopped: at };
      const remote = !!this.shared && !this.shared.owner;
      void this.store(stopped, remote).then((ok) => {
        if (ok && !remote) void this.save(stopped, r.start, recordedMinutes(stopped), "automatic");
      });
      return;
    } else if (now >= r.deadline) {
      void this.store({ ...r, stopped: r.deadline }).then((ok) => {
        if (ok) new import_obsidian41.Notice("Activity timer stopped at its limit or midnight. Review the recording before saving.", 1e4);
      });
      return;
    }
    (_b = this.paintStage) == null ? void 0 : _b.call(this, now);
    const label = stopwatch(r, now);
    for (const node of this.clocks) {
      if (node.isConnected) node.setText(label);
      else this.clocks.delete(node);
    }
  }
  render(root) {
    const r = this.current;
    if (!r) return;
    const bar = root.createDiv({ cls: "tasktime-activity-timer" });
    const details = bar.createEl("button", { attr: { title: r.name, "aria-label": "Activity timer \xB7 " + r.name } });
    details.createSpan({ text: this.label(r) });
    this.clock(details, r);
    details.onclick = () => this.open();
    const action = bar.createEl("button", { text: r.stopped ? "Review" : "Done", cls: "mod-cta" });
    action.onclick = () => {
      if (r.stopped) this.open();
      else void this.finish(r);
    };
  }
  start(name, event, limit, task, stopNext = this.plugin.data.activityTimerStopNext, minute2) {
    var _a;
    if (this.disposed || this.current || this.busy || !this.plugin.data.activityTimerEnabled) return;
    this.configureSync();
    if (!name.trim() || !Number.isInteger(limit) || limit < MIN_ACTIVITY || limit > 1440) return;
    const now = /* @__PURE__ */ new Date();
    const recording = startRecording(this.plugin.data, now, name, event, limit, task, minute2);
    recording.stopNext = stopNext;
    const error = timerStartError(recording, task ? (_a = this.plugin.timerSchedule(recording.day)) != null ? _a : [] : [], now);
    if (error) {
      new import_obsidian41.Notice(error);
      return;
    }
    return this.shared ? this.startShared(recording) : this.store(recording);
  }
  async startShared(recording) {
    if (this.reading) await this.pendingRead;
    if (this.current || this.busy || !this.shared || this.disposed) return false;
    return this.store(recording);
  }
  async quickAdd(slot, ready) {
    if (this.busy || this.current || !this.plugin.data.activityTimerEnabled) return;
    await this.prepare({ slot, ready });
  }
  async fromEditor(task, takeEditor) {
    if (this.busy || this.current || !this.plugin.data.activityTimerEnabled) return;
    await this.prepare({ task, takeEditor });
  }
  async prepare({ task, slot, ready, takeEditor }) {
    var _a, _b, _c;
    this.busy = true;
    const day = dateKey(/* @__PURE__ */ new Date());
    try {
      await this.plugin.syncDay(day);
    } finally {
      this.busy = false;
      this.settled();
    }
    const data = this.plugin.data;
    if (this.disposed || this.current || !data.activityTimerEnabled || day !== dateKey(/* @__PURE__ */ new Date())) return;
    const available = () => {
      const now = /* @__PURE__ */ new Date();
      if (slot && !currentFreeSlot(slot, this.plugin.timerSchedule(day), now)) return false;
      return !task || currentTimerTask(day, task, now) && this.plugin.getPlan(day).some((a) => a.id === task.id);
    };
    if (!available()) {
      new import_obsidian41.Notice("That time is no longer current. Choose the current activity or free time.");
      return;
    }
    const recording = startRecording(data, /* @__PURE__ */ new Date(), (_a = task == null ? void 0 : task.name) != null ? _a : "", !!(task == null ? void 0 : task.plainBullet), data.activityTimerMinutes, task);
    const begin = (name, event, limit, stopNext, handoff, minute2) => {
      var _a2;
      if (dateKey(/* @__PURE__ */ new Date()) !== day || timerSource(this.plugin.data) !== recording.source) {
        new import_obsidian41.Notice("Day or settings changed. Reopen the activity timer.");
        return;
      }
      if (!available()) {
        new import_obsidian41.Notice("That time is no longer current. Choose the current activity or free time.");
        return;
      }
      void ((_a2 = this.start(name, event, limit, task, stopNext, minute2)) == null ? void 0 : _a2.then((started) => {
        if (!started || !this.current || this.disposed) return;
        const existing = handoff();
        if (existing) this.showRecording(this.current, existing);
      }));
    };
    if (!task) {
      const setup = { recording, start: begin };
      if (ready) ready(setup);
      else showPicker(this.plugin, (_b = enabledActivityColors(data)) != null ? _b : [], setup);
      return;
    }
    const modal = takeEditor ? takeEditor() : new import_obsidian41.Modal(this.plugin.app);
    if (!modal) return;
    modal.setTitle(timerLabels.setup);
    const root = modal.contentEl;
    root.addClass("tasktime-dialog", "tasktime-timer-dialog");
    root.createEl("h3", { text: this.label(recording) });
    const options = timerOptions(root, this.plugin, recording, true);
    new import_obsidian41.Setting(root).setClass("tasktime-timer-actions").addButton((button) => button.setButtonText("Cancel").onClick(() => modal.close())).addButton((button) => button.setButtonText(timerLabels.start).setCta().onClick(() => {
      const chosen = options();
      if (!chosen) return;
      begin(
        task.name,
        !!task.plainBullet,
        chosen.limit,
        chosen.stopNext,
        () => root.isConnected ? modal : void 0,
        chosen.minute
      );
    }));
    if (!takeEditor) modal.open();
    else (_c = root.querySelector(".mod-cta")) == null ? void 0 : _c.focus({ preventScroll: true });
  }
  open(task, slot) {
    if (this.busy) return;
    this.tick();
    if (this.busy) return;
    const r = this.current;
    if (!r) {
      const data = this.plugin.data;
      if (data.activityTimerEnabled) void this.prepare({ task, slot });
      return;
    }
    this.showRecording(r, this.dialog);
  }
  showRecording(r, existing) {
    var _a, _b, _c;
    const data = this.plugin.data;
    const modal = this.dialog = existing != null ? existing : new import_obsidian41.Modal(this.plugin.app);
    if (existing) {
      this.paintStage = void 0;
      this.screenButton = void 0;
      modal.contentEl.empty();
      modal.contentEl.scrollTop = 0;
      modal.modalEl.removeClass("tasktime-timer-live", "tasktime-timer-fullscreen");
    }
    modal.onClose = () => {
      if (this.dialog === modal) {
        this.dialog = void 0;
        this.screenButton = void 0;
        this.paintStage = void 0;
      }
    };
    const root = modal.contentEl;
    root.addClass("tasktime-dialog", "tasktime-timer-dialog");
    modal.setTitle(r.stopped ? timerLabels.review : timerLabels.feature);
    let controls;
    if (r.stopped) {
      root.createEl("h3", { text: this.label(r) });
      this.clock(root, r);
      root.createEl("p", { text: r.day + " \xB7 " + formatClock(r.start, data.clockFormat) + (r.stopped === r.deadline ? " \xB7 Automatically stopped" : "") });
    } else {
      modal.modalEl.addClass("tasktime-timer-live");
      modal.modalEl.classList.toggle("tasktime-timer-fullscreen", data.activityTimerFullScreen);
      const stage = timerStage(root, this.plugin, r);
      this.clock(stage.clock, r);
      this.paintStage = stage.update;
      controls = root.createDiv({ cls: "tasktime-timer-controls" });
      const limits = controls.createEl("details");
      limits.createEl("summary", { text: "Timer limits" });
      const options = timerOptions(limits, this.plugin, r);
      limits.createEl("button", { text: "Apply limits" }).onclick = async () => {
        const chosen = options();
        if (!chosen || this.current !== r || this.busy) return;
        this.tick();
        if (this.current !== r) return;
        await this.store({ ...r, limit: chosen.limit, stopNext: chosen.stopNext, deadline: timerDeadline(r.started, chosen.limit) });
      };
      this.screenButton = controls.createEl("button", { cls: "tasktime-timer-awake" });
      this.paintScreen();
      this.screenButton.onclick = () => {
        if (this.wake && this.screenState === "released") {
          this.wake.setEnabled(true);
          return;
        }
        data.activityTimerAwake = !data.activityTimerAwake;
        void this.plugin.persist();
      };
    }
    if (this.shared && !this.shared.owner) {
      root.createEl("p", { text: "Shared timer \xB7 Save to the Daily Note on this device." });
    }
    if (r.scheduled) root.createEl("p", { text: "Updates the scheduled entry at " + formatClock(r.scheduled.start, data.clockFormat) + "." });
    let start = r.start, duration2 = recordedMinutes(r);
    if (r.stopped) {
      const editor = root.createDiv({ cls: "tasktime-editor" }).createDiv({ cls: "tasktime-editor-schedule" });
      renderDurationFields(editor, data.clockFormat, toTime(start), String(duration2), (from, length) => {
        start = toMinutes(from);
        duration2 = Number(length);
      });
    }
    const actions = new import_obsidian41.Setting(root).setClass("tasktime-timer-actions");
    actions.addButton((button) => button.setButtonText("Discard").onClick(async () => {
      if (!this.busy && await confirmAction(this.plugin.app, "Discard recording?", "Your schedule will stay unchanged.", "Discard") && !this.busy && this.current === r) await this.store();
    }));
    const nextStop = scheduledStop(r, (_a = this.plugin.timerSchedule(r.day)) != null ? _a : []);
    if (r.stopped && duration2 < MIN_ACTIVITY && Date.now() < (nextStop != null ? nextStop : r.deadline)) {
      actions.addButton((button) => button.setButtonText("Continue").onClick(async () => {
        if (!this.busy && this.current === r) {
          await this.store({ ...r, stopped: void 0 });
        }
      }));
    }
    actions.addButton((button) => button.setButtonText(r.stopped ? "Save" : "Done").setCta().onClick(() => {
      if (r.stopped) void this.save(r, start, duration2);
      else void this.finish(r);
    }));
    if (controls) root.appendChild(controls);
    if (!existing) modal.open();
    else if (r.stopped) (_b = root.querySelector(".mod-cta")) == null ? void 0 : _b.focus({ preventScroll: true });
    if (!r.stopped) (_c = root.querySelector('[role="timer"]')) == null ? void 0 : _c.focus({ preventScroll: true });
  }
  // Done takes the recording private before saving. Other devices see only
  // the closed session, even if a short range or note conflict needs review.
  async finishShared(shared, stopped) {
    this.busy = true;
    try {
      this.plugin.app.saveLocalStorage(key2, stopped);
      try {
        await shared.write();
      } catch (error) {
        this.plugin.app.saveLocalStorage(key2, null);
        throw error;
      }
      this.shared = void 0;
      if (this.poll !== void 0) window.clearInterval(this.poll);
      this.poll = void 0;
      if (this.disposed) return false;
      this.current = stopped;
      this.update();
      this.refresh();
      return true;
    } catch (error) {
      this.reportSync(error);
      this.retry = true;
      return false;
    } finally {
      this.busy = false;
      this.settled();
    }
  }
  async finish(r) {
    const now = Date.now();
    if (this.reading) await this.pendingRead;
    if (this.busy || r !== this.current || r.stopped || this.disposed) return;
    this.tick();
    if (this.current !== r || this.busy || this.reading) return;
    const stopped = { ...r, stopped: Math.min(r.deadline, Math.max(now, r.started)) };
    this.finishing = true;
    try {
      const ok = this.shared ? await this.finishShared(this.shared, stopped) : await this.store(stopped);
      if (ok) await this.save(stopped, r.start, recordedMinutes(stopped));
    } finally {
      this.finishing = false;
    }
  }
  async save(r, start, duration2, mode = "manual") {
    var _a;
    const automatic = mode !== "manual";
    if (this.reading) await this.pendingRead;
    if (this.busy || this.current !== r || !r.stopped || this.disposed) return;
    this.busy = true;
    const shared = this.shared;
    let committed = false;
    try {
      const plugin = this.plugin;
      await plugin.syncTimerDay(r.day);
      if (this.disposed) return;
      let recording = r;
      if (automatic) {
        const cutoff = scheduledStop(r, (_a = plugin.timerSchedule(r.day)) != null ? _a : []);
        if (mode === "requested" && cutoff && cutoff < r.stopped) {
          recording = { ...r, stopped: cutoff };
          duration2 = recordedMinutes(recording);
        }
        if (cutoff !== recording.stopped) throw new Error("Your schedule changed. Review the recording before saving.");
      }
      timerTarget(recording, plugin.data, plugin.getPlan(r.day), start, duration2);
      if (shared) {
        await shared.claimSave();
        await shared.check();
        if (this.disposed) return;
      }
      const saved = await plugin.saveRecording(recording, start, duration2, automatic);
      if (saved) {
        committed = true;
        shared == null ? void 0 : shared.saved();
        await this.store();
        if (automatic && plugin.data.showNotifications) new import_obsidian41.Notice(noticeText(
          "Recording saved at the next activity \xB7 " + this.label(r),
          (target, newLeaf) => void plugin.openTaskLink(target, newLeaf, r.day)
        ));
      }
    } catch (error) {
      new import_obsidian41.Notice(error instanceof Error ? error.message : String(error), 9e3);
    } finally {
      if (shared && !committed) {
        try {
          await shared.releaseSave();
        } catch (error) {
          this.reportSync(error);
        }
        this.retry = true;
      }
      this.busy = false;
      this.settled();
      if (!this.disposed && this.current === r && (!this.dialog || this.finishing)) {
        if (automatic) new import_obsidian41.Notice("Timer stopped \xB7 Review the recording before saving.", 9e3);
        else this.open();
      }
    }
  }
};

// src/main.ts
var TaskTimePlugin = class extends import_obsidian42.Plugin {
  constructor() {
    super(...arguments);
    this.blockClipboard = new BlockClipboard(
      (day, task, nested) => this.addActivity(day, task, nested),
      () => this.data.weekStartsOn,
      (day, target, newLeaf) => void this.openTaskLink(target, newLeaf, day)
    );
    this.activityTimer = new ActivityTimer(this, () => this.refreshViews());
    this.tasks = new TaskService({
      getApp: () => this.app,
      getData: () => this.data,
      onChange: (changed) => this.refreshViews(changed),
      onCommit: (message, current, completed, slot) => {
        this.scheduleFeedback(message, current, completed);
        if (slot && current) {
          for (const { view } of this.app.workspace.getLeavesOfType(VIEW_TYPE)) {
            if (view instanceof TaskTimeView) confirmSlot(view.contentEl, slot, current);
          }
        }
      }
    });
    this.stopped = false;
    this.generating = false;
    this.lastDay = "";
  }
  async openNotification({ day, task, file }) {
    if (this.stopped) return;
    await this.tasks.syncDay(day);
    if (this.stopped) return;
    const entry = this.getPlan(day).find((item) => item.id === task.id);
    if (entry) return this.openActivityModal(day, entry);
    if (file && this.tasks.notePath(day) === file.path && "line" in task && typeof task.line === "number") {
      const [current] = (await this.tasks.notificationEntries([day])).filter((item) => item.task.id === task.id);
      if (current && !this.stopped) {
        await this.app.workspace.getLeaf(false).openFile(file, { eState: { line: task.line } });
        return;
      }
    }
    if (!this.stopped) new import_obsidian42.Notice("This entry changed or was removed.");
  }
  async generateRepeats(existingOnly = false) {
    const today = dateKey(/* @__PURE__ */ new Date());
    const { repeatNotePath: repeatNotePath2, noteSource, journalName, noteHeading } = this.data;
    const active3 = () => !this.stopped && this.data.repeatsEnabled && this.data.autoGenerateRepeats && !!repeatNotePath2 && this.data.repeatNotePath === repeatNotePath2 && this.data.noteSource === noteSource && this.data.journalName === journalName && this.data.noteHeading === noteHeading && today === dateKey(/* @__PURE__ */ new Date());
    if (this.generating || !active3()) return;
    this.generating = true;
    try {
      const ask = !existingOnly && this.data.askForRepeatNote;
      await this.tasks.generateDay(today, !ask, () => active3() && (!ask || this.data.askForRepeatNote));
      if (!existingOnly && this.data.generateMissedRepeats) {
        for (let n = 1; n <= 7; n++) {
          await this.tasks.generateDay(addDays(today, -n), true, () => active3() && this.data.generateMissedRepeats);
        }
      }
    } catch (error) {
      this.report(error);
    } finally {
      this.generating = false;
    }
  }
  async onload() {
    var _a;
    registerCategoryIcons();
    const saved = await this.loadData();
    this.data = configuration(saved);
    if (this.data.weeklyTasksEnabled && saved && typeof saved === "object" && "weeklyNoteSource" in saved) {
      const source = this.data.noteSource === "journals" ? "journals" : "periodic";
      if (saved.weeklyNoteSource !== source) {
        const provider = source === "journals" ? "Journals" : "Periodic Notes / Calendar";
        new import_obsidian42.Notice(`TaskTime now shares one note source. Weekly Tasks uses ${provider} to match your daily settings. No notes moved. Review Settings \u2192 TaskTime \u2192 Integrations.`, 15e3);
      }
    }
    if (this.data.activityColors.some((rule) => {
      var _a2;
      return (_a2 = rule.pendingTags) == null ? void 0 : _a2.length;
    })) {
      new import_obsidian42.Notice("TaskTime has previous category tags to review. Open Settings \u2192 TaskTime \u2192 Categories \u2192 Review note updates.", 12e3);
    }
    this.noteTags = new NoteCategoryTags(this);
    this.savedSources = this.tasks.sourceSignature;
    const archive = legacyArchive(saved);
    if (archive) {
      let path = "TaskTime legacy recovery.md";
      let index = 1;
      while (await this.app.vault.adapter.exists(path)) {
        if (await this.app.vault.adapter.read(path) === archive) break;
        path = `TaskTime legacy recovery ${++index}.md`;
      }
      if (!await this.app.vault.adapter.exists(path)) await this.app.vault.create(path, archive);
      new import_obsidian42.Notice(`TaskTime: previous task data was preserved in ${path}. The planner now reads Daily Notes only.`, 12e3);
    }
    if (JSON.stringify(saved) !== JSON.stringify(this.data)) await this.saveData(configuration(this.data));
    this.app.workspace.onLayoutReady(() => {
      if (this.stopped) return;
      this.notifications = new ActivityNotifications(
        this.app,
        () => this.data,
        (days) => this.tasks.notificationEntries(days),
        (entry, label) => {
          const notice = new import_obsidian42.Notice(noticeText(label, (target, newLeaf) => void this.openTaskLink(target, newLeaf, entry.day)), 1e4);
          notice.containerEl.addEventListener("click", () => {
            void this.openNotification(entry).catch((error) => this.report(error));
          }, { once: true });
        }
      );
      this.notifications.configure();
      const tick = () => {
        const today = dateKey(/* @__PURE__ */ new Date());
        if (this.lastDay === today || this.generating) return;
        this.lastDay = today;
        void this.generateRepeats();
      };
      tick();
      this.registerInterval(window.setInterval(tick, 6e4));
      const future = new FutureRepeats(this.app, () => this.data, this.tasks, (error) => this.report(error));
      this.futureRepeats = future;
      this.registerEvent(this.app.vault.on("rename", (file) => future.schedule(file)));
      const created = /* @__PURE__ */ new Set();
      this.registerEvent(this.app.vault.on("create", (file) => {
        future.created(file);
        if (!this.data.repeatsEnabled || !this.data.repeatNotePath || !this.data.autoGenerateRepeats || !file.path.endsWith(".md")) return;
        created.add(file.path);
        window.clearTimeout(this.generationTimer);
        this.generationTimer = window.setTimeout(() => {
          const paths = new Set(created);
          created.clear();
          void findDailyNote(dateKey(/* @__PURE__ */ new Date()), this.context()).then((note) => {
            if (note && paths.has(note.path)) return this.generateRepeats(true);
          }).catch((error) => this.report(error));
        }, 1e3);
      }));
      if (this.data.repeatsEnabled && this.data.repeatNotePath) void this.checkPendingRepeats();
      this.app.workspace.detachLeavesOfType("tasktime-planner-view");
      this.app.workspace.detachLeavesOfType("tasktime-logbook-view");
    });
    this.registerView(VIEW_TYPE, (leaf) => new TaskTimeView(leaf, this));
    this.activityTimer.restore();
    const doc = (_a = this.app.workspace.containerEl) == null ? void 0 : _a.ownerDocument;
    if (doc) this.registerDomEvent(doc, "visibilitychange", () => {
      if (!doc.hidden) void this.activityTimer.receive();
    });
    registerPlannerCommands(this, () => this.activateView());
    const settings = new TaskTimeSettingTab(this.app, this);
    this.addSettingTab(settings);
    const modified = /* @__PURE__ */ new Set();
    let rediscover = false;
    const refresh = (file) => {
      if (file) {
        if (!file.path.endsWith(".md")) return;
        modified.add(file.path);
      } else {
        invalidateDailyNotes();
        rediscover = true;
      }
      if (this.refreshTimer !== void 0) window.clearTimeout(this.refreshTimer);
      this.refreshTimer = window.setTimeout(() => {
        this.refreshTimer = void 0;
        const paths = new Set(modified);
        modified.clear();
        const full = rediscover;
        rediscover = false;
        void (full ? this.syncAll() : this.tasks.syncModified(paths)).catch((error) => this.report(error));
      }, 300);
    };
    this.registerEvent(this.app.vault.on("modify", refresh));
    const refreshPath = (file) => {
      refresh();
      const selected2 = this.data.repeatNotePath;
      if (selected2 && (selected2 === file.path || selected2.startsWith(file.path + "/"))) settings.update();
    };
    this.registerEvent(this.app.vault.on("create", refreshPath));
    this.registerEvent(this.app.vault.on("delete", refreshPath));
    this.registerEvent(this.app.vault.on("rename", (file, oldPath) => {
      const selected2 = this.data.repeatNotePath;
      if (selected2 && (selected2 === oldPath || selected2.startsWith(oldPath + "/"))) {
        this.data.repeatNotePath = repeatNotePath(file.path + selected2.slice(oldPath.length));
        void this.saveData(configuration(this.data)).catch((error) => this.report(error));
      }
      refreshPath(file);
    }));
  }
  onunload() {
    var _a, _b, _c, _d;
    unregisterCategoryIcons();
    this.stopped = true;
    (_a = this.notifications) == null ? void 0 : _a.stop();
    this.activityTimer.dispose();
    (_b = this.feedback) == null ? void 0 : _b.hide();
    (_c = this.focusModal) == null ? void 0 : _c.close();
    (_d = this.futureRepeats) == null ? void 0 : _d.stop();
    if (this.generationTimer !== void 0) window.clearTimeout(this.generationTimer);
    if (this.refreshTimer !== void 0) window.clearTimeout(this.refreshTimer);
  }
  notePath(date) {
    return this.tasks.notePath(date);
  }
  timerSchedule(date) {
    return this.tasks.timerSchedule(date);
  }
  getPlan(date) {
    return this.tasks.getPlan(date);
  }
  getAllDay(date) {
    return this.tasks.getAllDay(date);
  }
  getWeeklyTasks(start) {
    return this.tasks.getWeeklyTasks(start);
  }
  getWeeklyError(start) {
    return this.tasks.getWeeklyError(start);
  }
  planCategoryUpdates(rules) {
    return this.tasks.planCategoryUpdates(rules);
  }
  async applyCategoryUpdates(plan, rules) {
    try {
      await this.tasks.applyCategoryUpdates(plan, rules);
    } finally {
      await this.syncAll();
      this.refreshViews();
    }
  }
  resetNoteCache() {
    return this.tasks.resetNoteCache();
  }
  context() {
    return { app: this.app, noteSource: this.data.noteSource, journalName: this.data.journalName };
  }
  openFocus(preferred) {
    if (this.focusModal) return;
    this.focusModal = new FocusModal(this, () => {
      this.focusModal = void 0;
    }, preferred);
    this.focusModal.open();
  }
  refreshViews(changed) {
    var _a;
    const today = dateKey(/* @__PURE__ */ new Date());
    if (!changed || changed.has(today) || changed.has(addDays(today, 1))) (_a = this.focusModal) == null ? void 0 : _a.refresh();
    for (const leaf of this.app.workspace.getLeavesOfType(VIEW_TYPE)) if (leaf.view instanceof TaskTimeView) leaf.view.refresh(changed);
  }
  async persist() {
    var _a, _b, _c;
    (_a = this.notifications) == null ? void 0 : _a.configure();
    this.activityTimer.syncScreen();
    this.activityTimer.configureSync();
    if (!this.data.showNotifications) {
      (_b = this.feedback) == null ? void 0 : _b.hide();
      this.feedback = void 0;
    }
    const sources2 = this.tasks.sourceSignature;
    await this.saveData(configuration(this.data));
    (_c = this.noteTags) == null ? void 0 : _c.refresh();
    if (sources2 !== this.savedSources) {
      await this.syncAll();
      this.savedSources = sources2;
    }
    this.refreshViews();
  }
  async checkPendingRepeats() {
    const path = this.data.repeatNotePath;
    try {
      const file = this.app.vault.getFileByPath(path);
      if (!file) throw new Error("Repeat rules note missing. Check the selected path in settings.");
      const rules = parseRepeatRules(await this.app.vault.read(file));
      if (this.data.repeatsEnabled && this.data.repeatNotePath === path && rules.some((rule) => rule.pending)) {
        new import_obsidian42.Notice("TaskTime: unfinished repeat save. Open Settings \u2192 TaskTime \u2192 Repeating tasks and events \u2192 Review recovery.", 12e3);
      }
    } catch (error) {
      this.report(error);
    }
  }
  recoverRepeat() {
    return this.tasks.recoverRepeat((message) => confirmAction(this.app, "Recover repeat record?", message, "Recover"));
  }
  syncTimerDay(day) {
    return this.tasks.syncTimerDay(day);
  }
  saveRecording(recording, start, duration2, auto) {
    return this.tasks.saveRecording(recording, start, duration2, auto);
  }
  async syncDay(date) {
    return this.tasks.syncDay(date);
  }
  syncInsightDays(dates2, isCurrent) {
    return this.tasks.syncInsightDays(dates2, isCurrent);
  }
  syncDays(dates2) {
    return this.tasks.syncDays(dates2);
  }
  async syncAll() {
    return this.tasks.syncAll();
  }
  report(error) {
    new import_obsidian42.Notice(`TaskTime: ${error instanceof Error ? error.message : String(error)}`, 1e4);
  }
  async addActivity(date, input, nested) {
    return this.tasks.addActivity(date, input, nested);
  }
  async saveActivityEdit(from, to, activity, nested) {
    return this.tasks.saveActivityEdit(from, to, activity, nested);
  }
  async deleteActivity(date, id) {
    return this.tasks.deleteActivity(date, id);
  }
  async markBlockDone(date, id, done = true) {
    return this.tasks.markBlockDone(date, id, done);
  }
  async markChildDone(date, id, line, done) {
    return this.tasks.markChildDone(date, id, line, done);
  }
  async moveTaskToDate(from, id, to) {
    return this.tasks.moveTaskToDate(from, id, to);
  }
  async addWeeklyTask(start, name, nested) {
    return this.tasks.addWeeklyTask(start, name, nested);
  }
  async saveWeeklyTask(start, task, nested) {
    return this.tasks.saveWeeklyTask(start, task, nested);
  }
  async deleteWeeklyTask(start, id) {
    return this.tasks.deleteWeeklyTask(start, id);
  }
  openWeeklyTaskDialog(start, task) {
    new ActivityModal(this.app, this, start, task, { start: 0, duration: 0, allDay: true }, void 0, void 0, true).open();
  }
  async transferWeekly(start, fromWeekly, id, day, time) {
    return this.tasks.transferWeekly(start, fromWeekly, id, day, time);
  }
  async markWeeklyDone(start, id, done, childLine) {
    return this.tasks.markWeeklyDone(start, id, done, childLine);
  }
  showWeeklyTaskMenu(point, start, task, days) {
    const menu = new import_obsidian42.Menu();
    if (task.allDay) menu.addItem((item) => item.setTitle("Duplicate task\u2026").setIcon("copy").onClick(() => {
      const preset = duplicatePreset(task, 0, this.getWeeklyTasks(start));
      new ActivityModal(this.app, this, start, void 0, preset, void 0, void 0, true).open();
    }));
    this.addTypeConversion(menu, start, task, true);
    for (const day of days.filter((date) => weekStart(date, this.data.weekStartsOn) === start)) menu.addItem((item) => item.setTitle(`Move to ${day} (all-day)`).setIcon("calendar").onClick(() => {
      void this.transferWeekly(start, true, task.id, day);
    }));
    menu.showAtPosition(point);
  }
  async openWeeklyNote(start) {
    try {
      const file = await weeklyNote(start, { app: this.app, ...this.data });
      if (file) await this.app.workspace.openLinkText(file.path, "", false);
      else new import_obsidian42.Notice("No weekly note yet. Move a task here to create it.");
    } catch (error) {
      this.report(error);
    }
  }
  async moveAllDay(from, id, to, start, duration2 = 30) {
    return this.tasks.moveAllDay(from, id, to, start, duration2);
  }
  async moveTimedToAllDay(from, id, to, allowAnyDate = false) {
    return this.tasks.moveTimedToAllDay(from, id, to, allowAnyDate);
  }
  scheduleAllDay(date, activity) {
    this.openActivityModal(date, { ...activity, allDay: false, start: 9 * 60, duration: 30 });
  }
  scheduleFeedback(message, current, completed = false) {
    var _a;
    (_a = this.feedback) == null ? void 0 : _a.hide();
    this.feedback = void 0;
    if (!this.data.showNotifications || !message || this.stopped || typeof createFragment !== "function") return;
    const fragment = createFragment();
    const status = fragment.createSpan({ cls: "tasktime-feedback", attr: { role: "status" } });
    if (completed || current) {
      status.createSpan({ cls: "tasktime-feedback-check", text: "\u2713", attr: { "aria-hidden": "true" } });
    }
    status.createSpan({ text: message });
    if (current) {
      const action = status.createEl("button", { text: "Undo", attr: { "aria-label": "Undo " + message.toLowerCase() } });
      action.onclick = (event) => {
        event.stopPropagation();
        if (action.disabled || this.stopped || !current()) return;
        action.disabled = true;
        void this.undoSchedule();
      };
    }
    this.feedback = new import_obsidian42.Notice(fragment, current ? 6500 : 1800);
  }
  get canUndoSchedule() {
    return this.tasks.canUndoSchedule;
  }
  async undoSchedule() {
    var _a;
    (_a = this.feedback) == null ? void 0 : _a.hide();
    this.feedback = void 0;
    const restored = await this.tasks.undoSchedule();
    if (restored) this.scheduleFeedback("Schedule change undone");
    return restored;
  }
  copyActivity(from, id, to, start) {
    return this.tasks.copyActivity(from, id, to, start);
  }
  duplicateActivity(date, task) {
    const start = task.allDay ? 540 : nearestFreeStart(this.getPlan(date), task.start + task.duration, task.duration);
    this.openActivityModal(start === null ? addDays(date, 1) : date, void 0, duplicatePreset(task, start != null ? start : task.start, task.allDay ? this.getAllDay(date) : []));
  }
  async moveActivity(date, id, start, duration2) {
    return this.tasks.moveActivity(date, id, start, duration2);
  }
  async moveActivityToDay(from, id, to, start, duration2) {
    return this.tasks.moveActivityToDay(from, id, to, start, duration2);
  }
  openTaskFromList(date) {
    var _a;
    const timedEvent = this.data.timedTaskFormat === "mixed" && this.data.defaultEntryType === "event";
    this.openActivityModal(date, void 0, {
      start: configuredHours((_a = activeDayHours(this.data)) != null ? _a : DEFAULT_HOURS).from,
      duration: 30,
      allDay: !timedEvent
    });
  }
  openActivityModal(date, activity, preset, onSaved, onClosed) {
    new ActivityModal(this.app, this, date, activity, preset, onSaved, onClosed).open();
  }
  async openTaskLink(target, newLeaf, date) {
    var _a;
    try {
      const source = date ? isWeeklyKey(date) ? await weeklyNote(endpointDate(date), { app: this.app, ...this.data }) : await findDailyNote(date, this.context()) : null;
      await this.app.workspace.openLinkText(target, (_a = source == null ? void 0 : source.path) != null ? _a : "", newLeaf);
    } catch (e) {
      new import_obsidian42.Notice("Could not open this note link.");
    }
  }
  async openDailyNote(date) {
    try {
      const file = await findDailyNote(date, this.context());
      if (!file) {
        new import_obsidian42.Notice("There is no Daily Note for this date yet. Add a task to create it.");
        return;
      }
      await this.app.workspace.openLinkText(file.path, "", false);
    } catch (error) {
      this.report(error);
    }
  }
  addTypeConversion(menu, date, task, weekly = false) {
    if (this.data.timedTaskFormat !== "mixed" || task.allDay) return;
    menu.addItem((item) => item.setTitle(task.plainBullet ? "Convert to task" : "Convert to event").setIcon(task.plainBullet ? "square-check" : "diamond").onClick(() => {
      void this.convertType(date, task, weekly);
    }));
  }
  async convertType(date, task, weekly) {
    if (task.done && !await confirmAction(
      this.app,
      "Convert completed task to event?",
      `\u201C${task.name}\u201D will lose its completed checkbox. Subtasks keep their own checkboxes.`,
      "Convert to event"
    )) return;
    if (this.data.timedTaskFormat !== "mixed") return;
    const updated = { ...task, plainBullet: !task.plainBullet, done: false };
    if (weekly) await this.saveWeeklyTask(date, updated);
    else await this.saveActivityEdit(date, date, updated);
  }
  async createRepeatRule() {
    try {
      const snapshot = await this.tasks.seriesSnapshot();
      new RepeatRuleModal(
        this.app,
        this.data.weekStartsOn,
        snapshot.path,
        (link, pattern, item, nested) => this.tasks.appendRepeatRule(snapshot, link, pattern, item, nested),
        newEntryType(this.data),
        this.data.showNotifications
      ).open();
    } catch (error) {
      this.report(error);
    }
  }
  async manageRepeats() {
    try {
      new SeriesManager(this, await this.tasks.seriesSnapshot()).open();
    } catch (error) {
      this.report(error);
    }
  }
  manageDate(edit, action) {
    return this.tasks.manageDate(edit, action);
  }
  reviseSeries(edit, start, pattern, task, nested) {
    return this.tasks.reviseSeries(edit, start, pattern, task, nested);
  }
  editSeries(edit) {
    new ActivityModal(this.app, this, edit.date, edit.rule.template, void 0, void 0, void 0, false, edit).open();
  }
  async followingEdit(task) {
    var _a, _b;
    try {
      const ref = (_a = task.repeat) == null ? void 0 : _a.occurrence;
      if (!ref) return;
      const snapshot = await this.tasks.seriesSnapshot();
      const owner = snapshot.rules.find((r) => r.id === ref.id);
      if (!owner || ruleVersion(owner, snapshot.path) !== ((_b = task.repeat) == null ? void 0 : _b.version)) throw new Error("Series changed. Refresh the calendar.");
      const rule = activeSegment(snapshot.rules, owner, ref.date);
      if (!rule || rule.stop || rule.pending) throw new Error("Choose a current occurrence in Manage repeats.");
      return { snapshot, rule, date: ref.date };
    } catch (error) {
      this.report(error);
    }
  }
  async editFollowing(task) {
    const edit = await this.followingEdit(task);
    if (edit) this.editSeries(edit);
  }
  async reviewedCopies(day, active3, file) {
    const result = await this.tasks.generateDay(day, !!file, active3, file, async (ready, conflicts) => {
      if (!ready.length) {
        new import_obsidian42.Notice(conflicts.length ? "All remaining repeats have time conflicts." : "No planned repeats to save for " + day + ".");
        return false;
      }
      const excluded = conflicts.length ? ". Excluded due to conflicts \u2014 " + conflicts.map((a) => a.name).join(", ") : "";
      const message = ready.map((a) => a.name).join(", ") + excluded + ". Each entry saves separately. Canceling or a failed save stops the remaining entries.";
      return confirmAction(this.app, "Add repeats for " + day + "?", message, "Add " + ready.length);
    });
    if (result && (this.data.showNotifications || result.saved < result.total)) new import_obsidian42.Notice("Saved " + result.saved + " of " + result.total + " repeats for " + day + ".");
  }
  async addFutureRepeats(file) {
    const { repeatNotePath: repeatNotePath2, noteSource, journalName } = this.data;
    const path = file.path;
    const active3 = () => !this.stopped && this.data.repeatsEnabled && this.data.generateFutureRepeats && !!repeatNotePath2 && path !== repeatNotePath2 && this.data.repeatNotePath === repeatNotePath2 && this.data.noteSource === noteSource && this.data.journalName === journalName && file.path === path && this.app.vault.getFileByPath(path) === file;
    try {
      if (!active3()) return;
      const day = await dateOfNote(file, this.context());
      if (!day || day <= dateKey(/* @__PURE__ */ new Date())) {
        new import_obsidian42.Notice("Open a future Daily Note from your selected daily note source.");
        return;
      }
      await this.reviewedCopies(day, () => active3() && day > dateKey(/* @__PURE__ */ new Date()), file);
    } catch (error) {
      this.report(error);
    }
  }
  async addTodaysRepeats() {
    const today = dateKey(/* @__PURE__ */ new Date());
    try {
      await this.reviewedCopies(today, () => !this.stopped && this.data.repeatsEnabled && today === dateKey(/* @__PURE__ */ new Date()));
    } catch (error) {
      this.report(error);
    }
  }
  startSeries(date, item, pattern, nested) {
    return this.tasks.startSeries(date, item, pattern, nested);
  }
  async skipOccurrence(task) {
    if (!await this.tasks.updateSchedule(task, "skip")) return false;
    if (!this.data.showNotifications) return true;
    const message = createFragment();
    message.createSpan({ text: "Occurrence skipped. " });
    const undo = message.createEl("button", { text: "Undo skip" });
    const notice = new import_obsidian42.Notice(message, 12e3);
    undo.onclick = () => {
      notice.hide();
      void this.tasks.updateSchedule(task, "undo");
    };
    return true;
  }
  async stopSeries(task) {
    const edit = await this.followingEdit(task);
    if (edit && await confirmAction(this.app, "Stop repeating?", "Remove planned occurrences from " + edit.date + " onward? All saved Daily Note entries will stay in place.", "Stop repeating")) await this.manageDate(edit, "stop");
  }
  showTaskMenu(point, date, task, copy) {
    const menu = new import_obsidian42.Menu();
    menu.addItem((item) => item.setTitle(task.plainBullet ? "Edit event\u2026" : "Edit task\u2026").setIcon("pencil").onClick(() => this.openActivityModal(date, task)));
    const now = /* @__PURE__ */ new Date();
    if (this.data.activityTimerEnabled && currentTimerTask(date, task, now) && !this.activityTimer.active) {
      menu.addItem((item) => item.setTitle(timerLabels.setup).setIcon("timer").onClick(() => {
        if (!currentTimerTask(date, task, /* @__PURE__ */ new Date())) return;
        this.activityTimer.open(task);
      }));
    }
    if (currentFocusTask(date, task, now)) {
      menu.addItem((item) => item.setTitle("Open focus mode").setIcon("focus").onClick(() => this.openFocus(task.id)));
    }
    if (copy) menu.addItem((item) => item.setTitle("Copy").setIcon("copy").onClick(copy));
    menu.addItem((item) => item.setTitle(task.plainBullet ? "Duplicate event\u2026" : "Duplicate task\u2026").setIcon("copy").onClick(() => this.duplicateActivity(date, task)));
    if (task.repeat) {
      menu.addItem((item) => item.setTitle("Create copy").setIcon("file-plus").onClick(() => {
        void this.saveActivityEdit(date, date, task);
      }));
      menu.addItem((item) => item.setTitle("Skip this occurrence").setIcon("skip-forward").onClick(() => {
        void this.skipOccurrence(task);
      }));
      menu.addItem((item) => item.setTitle("Edit repeating template\u2026").setIcon("repeat").onClick(() => {
        void this.editFollowing(task);
      }));
      menu.addItem((item) => item.setTitle("Manage repeats\u2026").setIcon("list").onClick(() => {
        void this.manageRepeats();
      }));
    }
    if (task.repeat) menu.addItem((item) => item.setTitle("Stop repeating\u2026").setIcon("circle-stop").onClick(() => {
      void this.stopSeries(task);
    }));
    this.addTypeConversion(menu, date, task);
    if (task.allDay) menu.addItem((item) => item.setTitle("Schedule\u2026").setIcon("clock").onClick(() => this.scheduleAllDay(date, task)));
    else menu.addItem((item) => item.setTitle("Move to all-day").setIcon("calendar").onClick(() => {
      void this.moveTimedToAllDay(date, task.id, date);
    }));
    if (!task.plainBullet) menu.addItem((item) => item.setTitle(task.done ? "Mark unfinished" : "Mark complete").setIcon("check").onClick(() => {
      void this.markBlockDone(date, task.id, !task.done);
    }));
    menu.addItem((item) => item.setTitle("Open Daily Note").setIcon("file-text").onClick(() => {
      void this.openDailyNote(date);
    }));
    if (this.data.weeklyTasksEnabled && !task.repeat) menu.addItem((item) => item.setTitle("Move to weekly note").setIcon("calendar-range").onClick(() => {
      void this.transferWeekly(weekStart(date, this.data.weekStartsOn), false, task.id, date);
    }));
    if (!task.repeat) menu.addSeparator();
    if (!task.repeat) menu.addItem((item) => item.setTitle(task.plainBullet ? "Delete event\u2026" : "Delete task\u2026").setIcon("trash").onClick(() => {
      void this.confirmDeleteTask(date, task);
    }));
    menu.showAtPosition(point);
  }
  async confirmDeleteTask(date, task) {
    if (await confirmAction(this.app, task.plainBullet ? "Delete event?" : "Delete task?", `Delete \u201C${task.name}\u201D and its child items from the daily note?`)) {
      await this.deleteActivity(date, task.id);
    }
  }
  async openPlannerView(target) {
    const current = target === "today" || target === "previous" || target === "next" ? this.app.workspace.getActiveViewOfType(TaskTimeView) : null;
    const view = current != null ? current : await this.revealSidebar();
    view == null ? void 0 : view.showPlanner(target);
  }
  openGuide() {
    new GettingStarted(this).open();
  }
  openToday() {
    void this.activateView();
  }
  async openInMainPane() {
    const workspace = this.app.workspace;
    const existing = workspace.getLeavesOfType(VIEW_TYPE).find((leaf2) => leaf2.getRoot() === workspace.rootSplit);
    const leaf = existing != null ? existing : workspace.getLeaf("tab");
    if (!existing) await leaf.setViewState({ type: VIEW_TYPE, active: true });
    await workspace.revealLeaf(leaf);
  }
  async activateView() {
    const view = await this.revealSidebar();
    view == null ? void 0 : view.showToday();
  }
  async revealSidebar() {
    const workspace = this.app.workspace;
    const existing = workspace.getLeavesOfType(VIEW_TYPE).find((leaf2) => leaf2.getRoot() === workspace.rightSplit || leaf2.getRoot() === workspace.leftSplit);
    const leaf = existing != null ? existing : workspace.getRightLeaf(false);
    if (!leaf) return;
    if (!existing) await leaf.setViewState({ type: VIEW_TYPE, active: false });
    await workspace.revealLeaf(leaf);
    return leaf.view instanceof TaskTimeView ? leaf.view : void 0;
  }
};

// Loaded as a local test plugin by run.mjs. The runner injects the exact temporary vault path.
const { Plugin, Modal, Menu, apiVersion, moment } = require("obsidian");
const fs = require("fs");
const assert = require("node:assert/strict");
const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
async function until(test) {
  for (let i = 0; i < 150; i++) {
    if (await test()) return;
    await wait(80);
  }
  throw Error("Timed out waiting for " + test);
}

const phoneWidths = [320, 360, 375, 390, 430];

function checkDayLayouts(view, t) {
  const root = view.contentEl, doc = root.ownerDocument, body = doc.body;
  const saved = { ...t.data }, css = root.style.cssText, mode = view.mode, date = view.date;
  const mobile = body.classList.contains("is-mobile"), persist = t.persist;
  const plan = t.getPlan, allDay = t.getAllDay, schedule = t.timerSchedule;
  const key = "tasktime:now-next:collapsed", folded = t.app.loadLocalStorage(key);
  const find = selector => root.querySelector(selector);
  try {
    t.app.saveLocalStorage(key, false);
    view.mode = "day";
    view.date = moment().format("YYYY-MM-DD");
    t.persist = async () => view.refresh();
    t.getAllDay = () => [];
    const minute = moment().hours() * 60 + moment().minutes();
    const entries = [{ name: "Current", id: "today", start: minute, duration: 10 }];
    if (minute < 1410) entries.push({ name: "Upcoming", id: "later", start: minute + 15, duration: 10 });
    t.timerSchedule = t.getPlan = () => entries;
    Object.assign(t.data, { nowNext: { circle: true, vertical: true, blocks: true },
      showDayTasks: false, activityTimerEnabled: true, hideDayAllDay: false, showDayTimeline: true,
      desktopTaskPanel: "auto", dayHoursEnabled: false, enableMinimalBlocks: true });
    for (const phone of [false, true]) {
      body.classList.toggle("is-mobile", phone);
      for (const width of phone ? phoneWidths : [320, 492, 760, 893, 960, 1040, 1200]) {
        root.style.minWidth = root.style.maxWidth = width + "px";
        for (const layout of ["circle", "vertical", "blocks"]) {
          const tag = [layout, width, phone].join(" ");
          t.data.dayLayout = layout;
          for (const position of ["above", "below"]) {
            t.data.nowNextPosition = position;
            view.refresh();
            const cards = find(".tasktime-pills");
            const calendar = find(layout === "circle" ? ".tasktime-clock-stage" : ".tasktime-week");
            assert.ok(cards && cards.querySelector(".tasktime-now-timer svg.lucide-circle-play"), tag);
            assert.equal(cards.querySelectorAll(".tasktime-focus-open").length, 1, tag);
            assert.ok(!cards.querySelector(".tasktime-now-focus"), tag);
            assert.ok(cards.scrollWidth <= cards.clientWidth + 1, tag);
            assert.equal(cards.getBoundingClientRect().top < calendar.getBoundingClientRect().top, position === "above", tag);
            assert.equal(root.querySelectorAll(".tasktime-card").length, 2, tag);
            assert.equal(!!find(".tasktime-next-free"), entries.length === 1, tag);
          }
          const last = entries.length > 1 ? entries.pop() : undefined;
          view.refresh();
          assert.ok(find(".tasktime-next-free"), tag);
          assert.equal(!!find(".tasktime-next-add"), minute + 20 <= 1440, tag);
          const free = find(".tasktime-next-free");
          assert.ok(free.scrollWidth <= free.clientWidth + 1, tag);
          const active = entries.pop();
          view.refresh();
          assert.equal(root.querySelectorAll(".tasktime-card").length, 1, tag);
          assert.ok(!find(".tasktime-now-toggle") && !find(".tasktime-next-free"), tag);
          assert.equal(!!find(".tasktime-next-add"), minute + 10 <= 1440, tag);
          const now = find(".tasktime-card");
          assert.ok(now.scrollWidth <= now.clientWidth + 1, tag);
          entries.push(active);
          if (last) entries.push(last);
          assert.ok(find('.tasktime-zoom-controls [aria-haspopup="menu"]'), tag);
          for (const [focus, timer] of [[false, true], [false, false], [true, false], [true, true]]) {
            t.data.showNowFocusButton = focus;
            t.data.showNowActivityTimer = timer;
            view.refresh();
            assert.equal(!!find(".tasktime-focus-open"), focus, tag);
            assert.equal(!!find(".tasktime-now-timer"), timer, tag);
            assert.equal(find(".tasktime-card-label").textContent, "Now", tag);
            assert.equal(find(".tasktime-card-label").tagName, focus ? "BUTTON" : "SPAN", tag);
          }
          find(".tasktime-now-toggle").click();
          assert.equal(find(".tasktime-now-toggle").getAttribute("aria-expanded"), "false", tag);
          assert.equal(root.querySelectorAll(".tasktime-card").length, 1, tag);
          find(".tasktime-now-toggle").click();
          assert.equal(find(".tasktime-all-day-toggle").getAttribute("aria-expanded"), "false", tag);
          find(".tasktime-day-tasks").click();
          assert.equal(find(".tasktime-day-tasks").getAttribute("aria-expanded"), "true", tag);
          assert.equal(root.querySelectorAll(".tasktime-all-day").length, 1, tag);
          assert.ok(find(".tasktime-day-panel .tasktime-all-day"), tag);
          const header = find(".tasktime-day-panel .tasktime-task-list-header");
          assert.ok(header.scrollWidth <= header.clientWidth + 1, tag);
          assert.equal(!!header.querySelector('[aria-label="Open daily note"]'), phone, tag);
          const close = find(".tasktime-day-close");
          assert.equal(doc.activeElement, close, tag);
          close.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }));
          assert.ok(!find(".tasktime-day-panel"), tag);
          assert.equal(doc.activeElement, find(".tasktime-day-tasks"), tag);
          if (layout === "vertical") assert.ok(find(".tasktime-week-now.is-occupied") && find(".tasktime-week-block.is-current"), tag);
          if (layout === "blocks") for (const size of [10, 15, 30, 60]) {
            t.data.blockDurations = { ...saved.blockDurations, day: size };
            view.refresh();
            const labels = root.querySelectorAll(".tasktime-block-minutes span");
            assert.equal(labels.length, 60 / size, tag);
            const tiles = root.querySelectorAll(".tasktime-block-tile");
            labels.forEach((label, i) => {
              const a = label.getBoundingClientRect(), b = tiles[i].getBoundingClientRect();
              assert.ok(Math.abs(a.left + a.width / 2 - b.left - b.width / 2) < 2, tag);
            });
          }
        }
      }
    }
    view.minimalBlocks = true;
    view.refresh();
    assert.ok(!find(".tasktime-pills") && !find(".tasktime-block-minutes"));
    view.minimalBlocks = false;
    view.date = moment().add(1, "day").format("YYYY-MM-DD");
    view.refresh();
    assert.ok(!find(".tasktime-pills"));
  } finally {
    t.persist = persist; t.getPlan = plan; t.getAllDay = allDay; t.timerSchedule = schedule;
    t.app.saveLocalStorage(key, folded ?? null);
    Object.assign(t.data, saved);
    body.classList.toggle("is-mobile", mobile);
    root.style.cssText = css;
    view.minimalBlocks = false; view.mode = mode; view.date = date;
    view.refresh();
  }
}

async function checkMobileSettings(app, t, report) {
  const pages = ["Notes and storage", "Calendar preferences", "Appearance", "Day", "Week", "Cycle", "Blocks",
    "Day hours", "Time blocks", "Activity timer", "Categories", "Priorities", "Repeating activities", "Integrations", "Troubleshooting"];
  const original = { ...t.data };
  const long = "project".repeat(12);
  Object.assign(t.data, { cycleEnabled: true, cyclePeriod: "weeks", weeklyTasksEnabled: true, prioritiesEnabled: true,
    dayHoursEnabled: true, timeBlocksEnabled: true, daySlicesEnabled: true, showCycleBlocks: true, activityTimerEnabled: true,
    activityColorsEnabled: true, autoGenerateRepeats: true, repeatsEnabled: true, repeatNotePath: "Rules.md",
    timedTaskFormat: "mixed", priorityFormat: "both", daySliceSchedule: "00:00 Night\n09:00 Work",
    blockDurations: { day: 30, week: 60 }, noteSource: "journals",
    journalName: "QA", weeklyJournalName: "QAWeek", activityColors: [{ name: long, tag: "#task/" + long, color: "#808080" }] });
  let body, saved;
  try {
    for (const page of ["Index", ...pages, "Missing rules"]) {
      report("Mobile settings · " + page);
      if (page === "Missing rules") t.data.repeatNotePath = long + "/Lost.md";
      await app.setting.open();
      await app.setting.openTabById("tasktime");
      const tab = app.setting.activeTab, doc = tab.containerEl.ownerDocument;
      body = doc.body;
      const flags = ["is-mobile", "is-phone", "theme-dark", "theme-light"];
      saved = flags.map(flag => [flag, body.classList.contains(flag)]);
      body.classList.add("is-mobile", "is-phone");
      tab.update();
      const find = name => [...doc.querySelectorAll(".setting-item-name")].find(el => el.textContent === name && el.isShown())?.closest(".setting-item");
      await until(() => find("Categories")?.querySelector(".setting-item-description")?.textContent === "");
      let rows = pages.map(find);
      assert.ok(rows.every(Boolean), "All settings pages available");
      if (page !== "Index") {
        find(page === "Missing rules" ? "Repeating activities" : page).click();
        const visible = () => [...doc.querySelectorAll(".tasktime-mobile-setting")].filter(el => el.isShown());
        await until(() => visible().length >= 2);
        rows = visible();
        if (page === "Integrations") {
          await until(() => find("Weekly journal")?.querySelector("select"));
          assert.equal(find("Note source").querySelector("select").value, "journals");
          assert.ok(find("Daily journal") && !find("Daily-note source") && !find("Weekly note source"));
        }
        if (page === "Day") assert.ok(find("Show Activity Timer button in Now") && find("Enable Focus Timer button on Now"));
        if (page === "Missing rules") assert.ok(find("Create repeat rules note"));
        if (page === "Repeating activities") assert.ok(find("Review recovery"));
        if (page === "Appearance") assert.ok(!find("Desktop view options") && !find("Task panel position"));
        if (page === "Categories") {
          assert.ok(doc.querySelector(".tasktime-category-bar .mod-cta"));
          find("Category list").querySelector(".tasktime-rule-edit").click();
          assert.ok(doc.querySelector(".tasktime-category-field input").isShown());
        }
      }
      const disclosures = rows.flatMap(row => [...row.querySelectorAll(".tasktime-preview-disclosure")]);
      const examples = { "Notes and storage": 2, "Calendar preferences": 1, Appearance: 1, Day: 1, Week: 1, Blocks: 1, Categories: 1 };
      assert.equal(disclosures.length, examples[page] ?? 0, page);
      for (const details of disclosures) {
        assert.ok(!details.open && !details.querySelector(".tasktime-example").offsetHeight);
        details.querySelector("summary").click();
        await until(() => details.open && details.querySelector(".tasktime-example").offsetHeight > 0);
      }
      for (const dark of [true, false]) {
        body.classList.toggle("theme-dark", dark);
        body.classList.toggle("theme-light", !dark);
        for (const width of phoneWidths) {
          for (const parent of new Set(rows.map(row => row.parentElement))) {
            parent.style.cssText = "box-sizing:border-box;width:" + (width - 32) + "px!important;max-width:none!important;flex:none";
          }
          await wait(30);
          for (const row of rows) {
            const label = page + " · " + width + " · " + row.querySelector(".setting-item-name").textContent;
            assert.ok(row.offsetWidth > 0 && row.offsetWidth <= width - 31, label);
            assert.ok(row.scrollWidth <= row.clientWidth + 1, label + " overflow " + (row.scrollWidth - row.clientWidth));
            for (const control of row.querySelectorAll("button,summary,textarea,select:not(.is-measuring),input:not([type=range],[type=checkbox])")) {
              if (!control.offsetWidth || control.closest("[inert]")) continue;
              assert.ok(control.offsetHeight >= 44 && control.offsetWidth >= 44, label + " small " + control.outerHTML.slice(0, 100));
            }
          }
          if (page === "Calendar preferences") {
            const picker = find("Weekend days").querySelector(".tasktime-weekend-picker");
            assert.equal(picker.querySelectorAll("button[aria-pressed]").length, 7);
            assert.ok(picker.offsetHeight <= 100);
          }
          if (page === "Categories") {
            const list = find("Category list");
            const bar = list.querySelector(".tasktime-category-bar");
            const editor = list.querySelector(".tasktime-category-rows");
            assert.ok(bar.getBoundingClientRect().top >= editor.getBoundingClientRect().bottom, "Actions below editor");
            const [name, tag] = editor.querySelectorAll(".tasktime-category-field input");
            assert.equal(name.getBoundingClientRect().top === tag.getBoundingClientRect().top, editor.clientWidth >= 360);
            assert.ok(bar.scrollWidth <= bar.clientWidth + 1);
          }
          if (page === "Time blocks") {
            const field = doc.querySelector(".tasktime-mobile-setting textarea");
            assert.ok(field.offsetWidth >= field.parentElement.clientWidth - 1);
          }
          if (page === "Day hours") {
            const start = find("Start time"), end = find("End time");
            assert.equal(start.getBoundingClientRect().top === end.getBoundingClientRect().top, width >= 390, "Time inputs at " + width);
          }
        }
      }
      if (page === "Categories") {
        const list = find("Category list");
        const bar = list.querySelector(".tasktime-category-bar");
        const [add, save] = [...bar.querySelectorAll("button")].filter(b => !b.hidden);
        assert.equal(add.textContent, "Add category");
        assert.equal(save.textContent, "Save all");
        add.click();
        const field = list.querySelector(".tasktime-color-rule:last-child .tasktime-category-field input");
        assert.equal(doc.activeElement, field);
        assert.ok(field.getBoundingClientRect().bottom <= bar.getBoundingClientRect().top);
      }
      for (const details of disclosures) {
        details.querySelector("summary").click();
        assert.ok(!details.open);
      }
      for (const [flag, on] of saved) body.classList.toggle(flag, on);
      saved = undefined;
      app.setting.close();
      await wait(60);
    }
  } finally {
    if (saved) for (const [flag, on] of saved) body.classList.toggle(flag, on);
    app.setting.close();
    Object.assign(t.data, original);
  }
}

function checkMobileBlockLegend(t, view, day) {
  const root = view.contentEl, body = root.ownerDocument.body;
  const data = { ...t.data }, getPlan = t.getPlan, width = root.style.maxWidth;
  const native = body.classList.contains("has-native-chrome");
  try {
    Object.assign(t.data, { activityColorsEnabled: true, showMobileActivityLegend: true,
      activityColors: [{ tag: "#work", name: "Work", color: "#987abc" }],
      showDayTasks: false, showWeekTasks: false });
    t.getPlan = date => date === day ? [{ id: "work", name: "Meeting #work", start: 600, duration: 60 }] : [];
    for (const layout of ["day-blocks", "week-blocks"]) {
      view.showPlanner(layout);
      view.selectDate(day);
      view.refresh();
      for (const size of phoneWidths) {
        root.style.maxWidth = size + "px";
        const legend = root.querySelector(".tasktime-activity-legend");
        const grid = root.querySelector(".tasktime-block-grid");
        body.addClass("has-native-chrome");
        const top = legend.getBoundingClientRect().top;
        assert.ok(legend.offsetHeight > 0 && legend.getBoundingClientRect().bottom <= grid.getBoundingClientRect().top, layout);
        grid.scrollTop = grid.scrollHeight;
        assert.equal(legend.getBoundingClientRect().top, top);
        const chip = legend.querySelector("button[aria-pressed]");
        assert.ok(chip.offsetHeight >= 44);
        assert.equal(getComputedStyle(legend).flexWrap, "nowrap");
        chip.click();
        assert.equal(chip.getAttribute("aria-pressed"), "true");
        chip.click();
        body.removeClass("has-native-chrome");
        assert.ok(legend.getBoundingClientRect().bottom <= grid.getBoundingClientRect().top, layout);
      }
    }
  } finally {
    body.classList.toggle("has-native-chrome", native);
    root.style.maxWidth = width;
    Object.assign(t.data, data);
    t.getPlan = getPlan;
    view.refresh();
  }
}

function checkBlockShading(t, view, day) {
  const data = { ...t.data }, getPlan = t.getPlan;
  try {
    Object.assign(t.data, { dayHoursEnabled: true, hideOutsideHours: false, startHour: 6, startMinute: 0,
      endHour: 23, endMinute: 0, blockDurations: { ...data.blockDurations, day: 10, week: 60 } });
    t.getPlan = date => date === day ? [
      { id: "rest", name: "Rest", start: 295, duration: 115, plainBullet: true },
      { id: "late", name: "Review", start: 1395, duration: 20 },
    ] : [];
    for (const layout of ["day-blocks", "week-blocks"]) {
      view.showPlanner(layout);
      view.selectDate(day);
      view.refresh();
      const column = view.contentEl.querySelector(".tasktime-block-event").closest(".tasktime-block-column");
      const tiles = column.querySelectorAll(".tasktime-block-tile");
      const perHour = layout === "day-blocks" ? 6 : 1;
      assert.ok(tiles[0].classList.contains("is-outside"), layout + " empty before start");
      assert.ok(!tiles[12 * perHour].classList.contains("is-outside"), layout + " empty inside hours");
      assert.ok(column.querySelector(".tasktime-block-task.is-partial"), layout + " partial late task");
      assert.ok(tiles[5 * perHour].classList.contains("is-occupied"));
      assert.ok(tiles[6 * perHour].classList.contains("is-occupied"));
      assert.equal(column.querySelector(".is-occupied.is-outside"), null, layout);
      assert.equal(getComputedStyle(tiles[5 * perHour]).backgroundColor, getComputedStyle(tiles[6 * perHour]).backgroundColor, layout);
    }
  } finally {
    Object.assign(t.data, data);
    t.getPlan = getPlan;
    view.refresh();
  }
}

// Exercise real layout geometry and pointer handlers with a read-only schedule.
async function checkTouchEdits(t, view, day, report) {
  const root = view.contentEl, doc = root.ownerDocument;
  const previousWidth = root.style.maxWidth;
  const original = { moveActivity: t.moveActivity, moveActivityToDay: t.moveActivityToDay, getPlan: t.getPlan, getAllDay: t.getAllDay };
  const data = { ...t.data }, moves = [], initialZoom = { dayZoom: view.dayZoom, weekZoom: view.weekZoom };
  const center = el => {
    const r = el.getBoundingClientRect();
    return [r.left + r.width / 2, r.top + r.height / 2];
  };
  const point = (el, type, [x, y]) => el.dispatchEvent(new PointerEvent("pointer" + type,
    { bubbles: true, cancelable: true, pointerType: "touch", pointerId: 42, isPrimary: true, clientX: x, clientY: y }));
  try {
    t.moveActivity = t.moveActivityToDay = (...args) => moves.push(args);
    t.getPlan = date => date === day ? [{ id: "sample", name: "Design", start: 480, duration: 60 }] : [];
    Object.assign(t.data, { enableWeekHorizontal: true, showDayTimeline: true, ringHours: 12,
      blockDurations: { ...data.blockDurations, day: 10, week: 60 }, showWeekTasks: false, showDayTasks: false });
    for (const layout of ["day-blocks","week-blocks","day-vertical","week-vertical","day-timeline","week-horizontal","day-clock"]) {
      report("Touch selection and resize · " + layout);
      view.showPlanner(layout);
      view.selectDate(day);
      view.refresh();
      await wait(280);
      const blocks = layout.endsWith("blocks"), clock = layout === "day-clock", vertical = layout.endsWith("vertical");
      const selector = blocks ? ".tasktime-block-task" : clock ? ".tasktime-seg:not(.is-empty)" : vertical ? ".tasktime-week-block" : ".tasktime-bar";
      let target = root.querySelector(selector);
      assert.ok(target, layout);
      target.scrollIntoView({block:"center", inline:"center", behavior:"instant"});
      await wait(180);
      const source = center(target);
      point(target, "down", source);
      await wait(420);
      assert.ok(doc.querySelector(".tasktime-touch-detail"), layout + " preview");
      assert.equal(doc.querySelectorAll(".tasktime-resize-grip").length, 2, layout + " handles during hold");
      assert.ok(root.querySelector(".tasktime-touch-selected"), layout + " selection outline");
      assert.match(doc.querySelector(".tasktime-touch-status[role=status]").textContent, /Selected/);
      assert.ok(doc.querySelector(".tasktime-resize-grip").getBoundingClientRect().width >= 48);
      point(doc, "move", [-100, -100]);
      assert.ok(doc.querySelector(".is-invalid-preview"), layout + " invalid destination");
      doc.dispatchEvent(new PointerEvent("pointerdown", { pointerType: "touch", pointerId: 43 }));
      assert.equal(doc.querySelector(".tasktime-touch-detail, .is-invalid-preview, .tasktime-touch-footprint"), null, layout + " second finger");
      point(doc, "cancel", source);
      assert.equal(doc.querySelector(".tasktime-resize-grip, .tasktime-touch-detail"), null, layout + " cancelled");
      assert.equal(moves.length, 0);
      const artifacts = ".tasktime-touch-selected, .tasktime-touch-status, .is-invalid-drop, .tasktime-touch-origin, .is-block-invalid, .tasktime-resize-grip";
      assert.equal(doc.querySelector(artifacts), null, layout + " cancellation cleanup");
      target = root.querySelector(selector);
      point(target, "down", center(target));
      await wait(420);
      point(doc, "move", [-100, -100]);
      point(doc, "up", [-100, -100]);
      assert.equal(moves.length, 0, layout + " invalid release");
      assert.equal(doc.querySelector(artifacts), null, layout + " invalid cleanup");
      target = root.querySelector(selector);
      assert.equal(target.getAttribute("data-tt-slot"), day + "/480", layout + " original restored");
      point(target, "down", center(target));
      await wait(420);
      point(doc, "up", center(target));
      const grips = doc.querySelectorAll(".tasktime-resize-grip");
      assert.equal(grips.length, 2, layout + " grips");
      assert.equal(moves.length, 0);
      const grip = grips[1], start = center(grip);
      // Finger lands off-center on the round handle, outside the activity.
      if (!blocks && !clock) start[vertical ? 0 : 1] += 8;
      const dest = start.slice();
      if (clock) {
        const r = target.ownerSVGElement.getBoundingClientRect();
        dest[0] = r.left + r.width * .10;
        dest[1] = r.top + r.height * .27;
      } else if (blocks) {
        const tile = target.closest(".tasktime-block-tile");
        if (layout === "week-blocks") dest[1] += center(tile.nextElementSibling)[1] - center(tile)[1];
        else {
          const next = tile.parentElement.children[54];
          const last = tile.parentElement.children[53];
          dest[0] += center(next)[0] - center(last)[0];
          dest[1] += center(next)[1] - center(last)[1];
        }
      } else dest[vertical ? 1 : 0] += 24;
      point(grip, "down", start);
      point(doc, "move", dest);
      assert.equal(doc.querySelectorAll(".tasktime-resize-grip").length, 0);
      assert.ok(doc.querySelector(".tasktime-touch-detail"), layout + " immediate resize");
      point(doc, "up", dest);
      assert.equal(moves.length, 1, layout + " resize");
      const args = moves.pop();
      assert.equal(args.at(-2), 480, layout + " preserves start");
      assert.ok(args.at(-1) > 60, layout + " extends duration");
      assert.equal(doc.querySelector(".tasktime-touch-detail, .tasktime-touch-footprint"), null);

      // Start on the activity, without lifting to grab the floating handles.
      for (const action of ["Resize start", "Resize end", "Move"]) {
        report(action + " directly · " + layout);
        view.refresh();
        await wait(100);
        const pieces = root.querySelectorAll(selector);
        const first = action === "Resize start", last = action === "Resize end";
        const part = last ? pieces[pieces.length - 1] : pieces[0];
        part.scrollIntoView({block:"center", inline:"center", behavior:"instant"});
        await wait(100);
        const r = part.getBoundingClientRect();
        let contact = center(part), release;
        if (clock) {
          const box = part.ownerSVGElement.getBoundingClientRect();
          const at = minute => {
            const angle = minute * Math.PI / 360;
            return [box.left + box.width * (.5 + .414 * Math.sin(angle)),
              box.top + box.height * (.5 - .414 * Math.cos(angle))];
          };
          const minute = first ? 485 : last ? 535 : 510;
          contact = at(minute);
          release = at(minute + (first ? -30 : 30));
        } else {
          const axis = vertical || layout === "week-blocks" ? 1 : 0;
          if (first) contact[axis] = (axis ? r.top : r.left) + 2;
          if (last) contact[axis] = (axis ? r.bottom : r.right) - 2;
          if (blocks) {
            const cell = part.closest(".tasktime-block-tile");
            release = center(first ? cell.previousElementSibling : cell.nextElementSibling);
          } else {
            release = contact.slice();
            release[axis] += first ? -24 : 24;
          }
        }
        point(part, "down", contact);
        await wait(420);
        assert.ok(doc.querySelector(".tasktime-touch-detail")?.textContent.startsWith(action), layout + " " + action);
        point(doc, "move", release);
        point(doc, "up", release);
        assert.equal(moves.length, 1, layout + " " + action + " commits once");
        const [start, duration] = moves.pop().slice(-2);
        if (first) assert.ok(start < 480 && start + duration === 540, layout + " keeps end");
        else if (last) assert.ok(start === 480 && duration > 60, layout + " keeps start");
        else assert.ok(start > 480 && duration === 60, layout + " keeps duration");
      }

      report("Stationary edge scrolling · " + layout);
      view.zoom = 3;
      view.refresh();
      await wait(230);
      target = root.querySelector(selector);
      target.scrollIntoView({ block: "center", inline: "center", behavior: "instant" });
      await wait(150);
      const pane = target.closest(".tasktime-week-horizontal") ||
        target.closest(".tasktime-week-body, .tasktime-dial-viewport, .tasktime-tl-scroll");
      const horizontal = !blocks && !vertical;
      const axis = horizontal ? "scrollLeft" : "scrollTop";
      const bounds = pane.getBoundingClientRect();
      const finger = center(target);
      const edge = finger.slice();
      edge[horizontal ? 0 : 1] = (horizontal ? bounds.right : bounds.bottom) - 5;
      const before = pane[axis];
      point(target, "down", finger);
      await wait(420);
      point(doc, "move", edge);
      for (let i = 0; i < 30 && pane[axis] <= before; i++) await wait(50);
      assert.ok(pane[axis] > before, layout + " auto-scroll at stationary edge " + JSON.stringify({before, after: pane[axis], edge, bounds}));
      point(doc, "cancel", edge);
      const stopped = pane[axis];
      await wait(80);
      assert.equal(pane[axis], stopped, layout + " stops on cancellation");
      assert.equal(moves.length, 0);
      Object.assign(view, initialZoom);
    }
    Object.assign(t.data, { weekDaysShown: 3, mobileWeekDaysShown: 3, hideWeekAllDay: false, dayHoursEnabled: false });
    report("Vertical checklist hit targets and scrolling");
    const savedOpen = t.openActivityModal;
    const opens = [];
    try {
      t.openActivityModal = (...args) => opens.push(args);
      for (const mobile of [false, true]) {
        doc.body.classList.toggle("is-mobile", mobile);
        for (const layout of ["day-vertical", "week-vertical"]) {
          const children = [{ text: "Share draft", checked: false, line: 1, depth: 0, marker: "-" },
            { text: "Notes", line: 2, depth: 0, marker: "-" }];
          const activity = { id: "parent", name: "Sprint", children, start: 480, duration: 240, plainBullet: layout === "week-vertical" };
          t.getPlan = date => date === day ? [activity, { id: "tiny", name: "Short", start: 800, duration: 10 }] : [];
          view.showPlanner(layout);
          view.selectDate(day);
          view.zoom = 1;
          view.refresh();
          await wait(180);
          const [card, tiny] = root.querySelectorAll(".tasktime-week-block");
          card.scrollIntoView({ block: "center", behavior: "instant" });
          const list = card.querySelector(".tasktime-children");
          const bounds = card.getBoundingClientRect(), items = list.getBoundingClientRect();
          assert.ok(items.height > 0 && items.bottom < bounds.bottom - 35, layout + " list ends at content");
          assert.equal(getComputedStyle(list).cursor, "default");
          assert.equal(getComputedStyle(tiny.querySelector(".tasktime-block-grip")).display, "none");
          if (mobile && bounds.width > 120) assert.ok(card.querySelector(".tasktime-block-grip").offsetWidth >= 40);
          const toggle = list.querySelector("button");
          if (mobile) {
            point(toggle, "down", center(toggle));
            point(toggle, "up", center(toggle));
          }
          toggle.click();
          assert.equal(toggle.getAttribute("aria-expanded"), "false", layout + " collapse, mobile=" + mobile);
          toggle.click();
          const fire = (el, type, x, y) => el.dispatchEvent(new PointerEvent("pointer" + type, {
            bubbles: true, cancelable: true, pointerType: mobile ? "touch" : "mouse",
            pointerId: 42, isPrimary: true, clientX: x, clientY: y }));
          const check = list.querySelector("input");
          fire(check, "down", ...center(check));
          fire(check, "up", ...center(check));
          assert.equal(opens.length, 0);
          const x = bounds.left + bounds.width * .4, y = (items.bottom + bounds.bottom) / 2;
          const blank = doc.elementFromPoint(x, y);
          assert.ok(blank === card, layout + " blank space belongs to parent, hit " + blank?.className);
          fire(blank, "down", x, y);
          fire(doc, "up", x, y);
          assert.equal(opens.pop()?.[1].id, "parent");
          fire(blank, "down", x, y);
          if (mobile) await wait(420);
          fire(doc, "move", x, y - 32);
          assert.ok(card.classList.contains("is-dragging"));
          fire(doc, "up", x, y - 32);
          assert.equal(moves.length, 1);
          assert.equal(moves.pop().at(-1), 240);
          assert.equal(opens.length, 0);
          activity.children = Array.from({ length: 32 }, (_, line) => ({ ...children[0], line }));
          view.refresh();
          const long = root.querySelector(".tasktime-week-block .tasktime-children");
          assert.ok(long.scrollHeight > long.clientHeight && long.clientHeight > 0);
          if (mobile) {
            const [cx, cy] = center(long);
            fire(long, "down", cx, cy);
            fire(doc, "move", cx, cy - 35);
            fire(doc, "up", cx, cy - 35);
            assert.ok(long.scrollTop > 0);
            assert.equal(moves.length, 0);
          }
        }
      }
    } finally {
      doc.body.classList.add("is-mobile");
      t.openActivityModal = savedOpen;
      Object.assign(view, initialZoom);
    }
    const entries = [600, 610, 620].map(start => ({ id: String(start), name: "Short", start, duration: 10 }));
    t.getPlan = date => date === day ? entries : [];
    for (const layout of ["day-timeline", "week-horizontal"]) {
      report("Phone hit testing · " + layout);
      root.style.maxWidth = "320px";
      view.showPlanner(layout);
      view.selectDate(day);
      view.zoom = 1;
      view.refresh();
      await wait(420);
      const bars = root.querySelectorAll(".tasktime-bar");
      assert.equal(bars.length, 3);
      bars[0].scrollIntoView({ block: "center", inline: "center", behavior: "instant" });
      await wait(180);
      for (const bar of bars) {
        assert.ok(bar.contains(doc.elementFromPoint(...center(bar))), layout + " adjacent task hit");
      }
      if (layout !== "week-horizontal") continue;
      const pane = bars[0].closest(".tasktime-week-horizontal");
      const fixed = bars[0].closest(".tasktime-week-row").querySelector(".tasktime-week-horizontal-allday");
      const left = fixed.getBoundingClientRect().right;
      assert.ok(pane.classList.contains("is-compact-all-day"));
      pane.scrollLeft += bars[0].getBoundingClientRect().left - left - 12;
      await wait(180);
      const start = [bars[0].getBoundingClientRect().left + 1, center(bars[0])[1]];
      const dest = [left - 12, start[1]];
      const hit = doc.elementFromPoint(...start);
      assert.ok(bars[0].contains(hit) && fixed.contains(doc.elementFromPoint(...dest)));
      point(hit, "down", start);
      await wait(420);
      point(doc, "move", dest);
      assert.equal(doc.querySelector(".tasktime-all-day-drag-preview")?.textContent, "Outside the time grid");
      point(doc, "up", dest);
      assert.equal(moves.length, 0, "sticky column rejects timed drops");
    }
    report("Mobile task row sizing");
    t.getAllDay = date => date === day ? [{ id: "todo", name: "Groceries", allDay: true }] : [];
    Object.assign(t.data, { showDayTasks: true, hideDayAllDay: false });
    view.showPlanner("day-vertical");
    view.selectDate(day);
    view.refresh();
    await wait(350);
    for (const selector of [".tasktime-all-day-task", ".tasktime-item"]) {
      const row = root.querySelector(selector);
      assert.ok(row && row.offsetHeight <= 54 && row.scrollWidth <= row.clientWidth, selector + " compact mobile row");
      for (const button of row.querySelectorAll("button")) {
        assert.ok(button.offsetWidth >= 44 && button.offsetHeight >= 44, button.className + " touch target");
      }
    }
    assert.equal(root.querySelector(".tasktime-all-day-schedule").getAttribute("aria-label"), "Schedule Groceries");
  } finally {
    root.style.maxWidth = previousWidth;
    Object.assign(view, initialZoom);
    Object.assign(t, original);
    Object.assign(t.data, data);
    view.showPlanner("day-vertical");
    view.selectDate(day);
    view.refresh();
  }
}

module.exports = class DesktopQA extends Plugin {
  onload() {
    if (this.app.vault.adapter.getBasePath() !== fixture.vault) return;
    const result = { apiVersion, provider: fixture.provider, passed: [] };
    const report = stage => {
      result.stage = stage;
      fs.writeFileSync(fixture.report + ".tmp", JSON.stringify(result));
      fs.renameSync(fixture.report + ".tmp", fixture.report);
    };
    report("Loaded");
    this.app.workspace.onLayoutReady(() => {
      void this.test(result, report).then(() => { result.done = true; report("Passed"); })
        .catch(error => { result.error = error.stack; report(result.stage); });
    });
  }

  async test(result, report) {
    const app = this.app, vault = app.vault, plugins = app.plugins.plugins;
    const t = plugins.tasktime, journal = fixture.provider === "journals";
    const folder = journal ? "Journal" : "Days";
    const files = () => vault.getMarkdownFiles().map(f => f.path).sort();
    const read = name => vault.read(vault.getFileByPath(name));
    const pass = label => result.passed.push(label);
    report("Waiting for providers");
    await until(() => t?.data?.noteSource === fixture.provider && plugins.journals?.api);
    result.journals = plugins.journals.manifest.version;
    await until(async () => (await plugins.journals.api.listJournals({ writeType: "day" })).some(j => j.name === "QA"));
    const dates = Array.from({ length: 11 }, (_, i) => "2035-01-" + String(i + 1).padStart(2, "0"));
    const day = n => dates[n - 1], plan = n => t.getPlan(day(n));
    const target = folder + "/" + day(6) + ".md";
    if (fs.existsSync(require("path").join(fixture.vault, "..", "restart"))) {
      report("Verifying persisted state after desktop restart");
      assert.equal(t.data.cyclePanelMode, "tasks");
      assert.equal(t.data.continuousCycleAgenda, true);
      pass("Cycle Tasks mode and continuous agenda survive restart");
      assert.deepEqual([t.data.startHour, t.data.startMinute, t.data.endHour, t.data.endMinute], [8, 30, 17, 7]);
      pass("Minute-level day hours survive restart");
      assert.equal(t.data.activityColorsEnabled, false);
      assert.ok(t.data.activityColors.some(r => r.tag === "#area/office" && !r.aliases && !r.pendingTags));
      assert.ok(t.data.activityColors.some(r => r.tag === "#area/design" && r.color === "#ab1234" && r.name === "Visual design" && r.icon?.endsWith("star")));
      pass("Disabled activity colors retain saved rules after restart");
      assert.deepEqual([t.data.clockTickInterval, t.data.clockLabelInterval, t.data.blockLabelMode, t.data.showBlockProgress],
        [15, 3, "both", false]);
      assert.deepEqual([t.data.blockTaskStatus, t.data.showBlockEventDiamond, t.data.softenCompletedBlocks], ["dot", true, false]);
      pass("Appearance and status preferences survive restart");
      assert.equal(t.data.generateFutureRepeats, true);
      assert.equal((await read(folder + "/2037-02-03.md")).match(/Future event/g).length, 1);
      const before = files();
      await t.syncDays(dates);
      assert.deepEqual(dates.map(d => t.getPlan(d).length), [1,1,1,0,1,2,0,1,0,0,0]);
      assert.equal(plan(3)[0].name, "Updated");
      assert.equal(plan(6)[1].name, "Exception");
      assert.equal(plan(6)[1].done, true);
      assert.deepEqual(files(), before);
      const daily = folder + "/" + moment().format("YYYY-MM-DD") + ".md";
      await until(async () => (await read(daily)).includes("Startup copy"));
      await t.generateRepeats();
      assert.equal((await read(daily)).match(/Startup copy/g).length, 1);
      assert.ok(!(await read(daily)).includes("tasktime:repeat="));
      assert.ok(!(await read(target)).includes("tasktime:repeat="));
      pass("Startup generates one independent copy and preserves the moved copy");
      pass("Saved exception, restored skip, stop and history survive app restart");
      return;
    }
    let modal;
    const open = Modal.prototype.open;
    Modal.prototype.open = function(...args) { modal = this; return open.apply(this, args); };
    const button = text => [...modal.contentEl.querySelectorAll("button")].find(b => b.textContent.trim() === text);
    const click = async label => { await until(() => modal && button(label)); button(label).click(); };
    const input = (selector, value) => {
      const el = modal.contentEl.querySelector(selector);
      el.value = value;
      for (const name of ["input", "change"]) el.dispatchEvent(new Event(name, { bubbles: true }));
    };
    const manager = async () => {
      const previous = modal;
      assert.ok(app.commands.executeCommandById("tasktime:manage-repeats"));
      await until(() => modal !== previous && button("Edit from here"));
    };
    const expand = async label => {
      modal.contentEl.querySelector("details").open = true;
      await until(() => button(label));
    };
    try {
      const filesBeforeGuide = files();
      assert.ok(app.commands.executeCommandById("tasktime:getting-started"));
      await until(() => modal && button("Copy example"));
      assert.ok(modal.contentEl.querySelector("pre code").textContent.includes("## TaskTime"));
      assert.ok(modal.contentEl.textContent.includes(journal ? "QA" : "Daily Notes"));
      assert.ok(button("Open today"));
      modal.close();
      assert.deepEqual(files(), filesBeforeGuide);
      pass("Getting started matches the active provider and creates no notes");
      // First-run vault trust can leave Community plugins over the gesture targets.
      await wait(2000);
      app.setting.close();
      await wait(300);
      const checkEditorFocus = async mobile => {
        const enabled = t.data.activityTimerEnabled;
        try {
          for (const plainBullet of [false, true]) {
            t.data.activityTimerEnabled = plainBullet;
            const entry = { id: "focus-edit", name: "Draft", start: 0, duration: 1440, plainBullet, done: false };
            t.openActivityModal(moment().format("YYYY-MM-DD"), entry);
            const editor = modal;
            if (mobile) editor.containerEl.style.width = "320px";
            await until(() => editor.contentEl.querySelector(".tasktime-editor-focus"));
            const focus = editor.contentEl.querySelector(".tasktime-editor-focus");
            assert.equal(!!editor.contentEl.querySelector(".tasktime-editor-timer"), plainBullet);
            assert.ok(focus.parentElement.scrollWidth <= focus.parentElement.clientWidth);
            const input = editor.contentEl.querySelector(".tasktime-editor-title input");
            input.value = "Changed";
            input.dispatchEvent(new Event("input", { bubbles: true }));
            focus.click();
            assert.ok(!t.focusModal && focus.isConnected);
            input.value = entry.name;
            input.dispatchEvent(new Event("input", { bubbles: true }));
            focus.click();
            await until(() => t.focusModal?.modalEl.classList.contains("tasktime-focus"));
            assert.equal(t.focusModal.preferred, entry.id);
            t.focusModal.close();
          }
        } finally { t.data.activityTimerEnabled = enabled; }
        pass((mobile ? "Mobile" : "Desktop") + " edit opens Focus for the selected activity and protects unsaved changes");
      };
      await checkEditorFocus(false);
      report("Checking mobile planner with simulated touch");
      const body = app.workspace.containerEl.ownerDocument.body;
      const leaf = app.workspace.getLeaf("tab");
      body.addClass("is-mobile");
      try {
        await leaf.setViewState({ type: "tasktime-view", active: true });
        const phone = leaf.view, root = phone.contentEl, parent = root.parentElement;
        phone.showPlanner("day-vertical");
        phone.selectDate(day(1));
        await t.syncDays(dates);
        phone.refresh();
        const touch = (el, type, x, y) => el.dispatchEvent(new PointerEvent("pointer" + type,
          { bubbles: true, cancelable: true, pointerType: "touch", pointerId: 42, isPrimary: true, clientX: x, clientY: y }));
        // The first-run settings dialog can also appear late during simulated gestures.
        const closeSettings = () => {
          const settings = body.querySelector(".modal.mod-settings, .modal:has(.vertical-tab-header)");
          if (!settings) return;
          settings.querySelector(".modal-close-button")?.click();
          app.setting.close();
        };
        const dismissSettings = new MutationObserver(closeSettings);
        dismissSettings.observe(body, { childList: true, subtree: true });
        closeSettings();
        await wait(400);
        try { await checkTouchEdits(t, phone, day(1), report); }
        finally { dismissSettings.disconnect(); }
        pass("Hold to select and direct resize on seven mobile layouts");
        const wasEnabled = t.data.timeBlocksEnabled;
        t.data.timeBlocksEnabled = true;
        body.addClass("has-native-chrome");
        phone.refresh();
        body.addClass("is-phone");
        try {
          root.style.setProperty("--navbar-height", "52px");
          root.style.setProperty("--navbar-bottom-offset", "20px");
          const inset = () => parseFloat(getComputedStyle(root).paddingBottom);
          assert.ok(inset() >= 72, "Native main pane clears the bottom bar");
          assert.equal(getComputedStyle(root.querySelector(".tasktime-toolbar")).position, "sticky");
          body.addClass("is-hidden-nav");
          assert.ok(inset() >= 72, "Native navigation changes never resize the planner");
          body.removeClass("is-hidden-nav");
          body.addClass("is-sidebar-web-view");
          assert.ok(inset() < 72, "Sidebar has no native main-pane inset");
        } finally {
          body.removeClass("is-hidden-nav", "is-phone", "is-sidebar-web-view");
          root.style.removeProperty("--navbar-height");
          root.style.removeProperty("--navbar-bottom-offset");
        }
        const fallback = ".tasktime-layout-picker, .tasktime-visibility-menu";
        assert.ok(phone.mobileLayoutAction);
        assert.equal(root.querySelectorAll(fallback).length, 0);
        assert.equal(root.querySelector(".tasktime-add"), null);
        phone.onPaneMenu(new Menu(), "more-options");
        const previousMode = phone.mode, previousCycle = t.data.cycleEnabled, previousTimer = t.data.activityTimerEnabled;
        try {
          t.data.activityTimerEnabled = true;
          t.data.cycleEnabled = true;
          phone.refresh();
          const versions = new Set();
          for (const index of [2, 0, 1]) {
            root.querySelector(".tasktime-mode-switch").children[index].click();
            assert.equal(phone.mode, ["day", "week", "cycle"][index]);
            assert.ok(phone.moreButton.menuVersion);
            versions.add(phone.moreButton.menuVersion);
            const native = new Menu(), rows = [];
            const add = native.addItem.bind(native), separator = native.addSeparator.bind(native);
            native.addSeparator = () => { rows.push("|"); return separator(); };
            native.addItem = build => add(item => {
              const title = item.setTitle.bind(item);
              item.setTitle = text => { rows.push(text); return title(text); };
              build(item);
            });
            phone.onPaneMenu(native, "more-options");
            const start = rows.indexOf("Activity timer");
            assert.ok(start > 0, phone.mode);
            assert.deepEqual(rows.slice(start - 1, start + 3), ["|", "Activity timer", "Focus", "|"]);
            assert.equal(rows.includes("Task panel"), phone.mode === "day");
            assert.equal(rows.includes("Details panel"), phone.mode === "cycle");
          }
          assert.equal(versions.size, 3);
          const previousLayout = t.data.weekLayout;
          try {
            for (const [layout, icon] of [["list", "list"], ["vertical", "columns-3"], ["blocks", "layout-grid"]]) {
              t.data.weekLayout = layout;
              phone.refresh();
              assert.ok(phone.mobileLayoutAction.querySelector("svg.lucide-" + icon), "Header icon for " + layout);
            }
          } finally { t.data.weekLayout = previousLayout; }
          pass("Native main-pane menu version follows Cycle, Day and Week");
        } finally {
          phone.mode = previousMode;
          t.data.cycleEnabled = previousCycle;
          t.data.activityTimerEnabled = previousTimer;
          phone.refresh();
        }
        body.addClass("is-sidebar-web-view");
        phone.refresh();
        assert.equal(root.querySelectorAll(fallback).length, 2);
        body.removeClass("is-sidebar-web-view");
        phone.refresh();
        assert.equal(root.querySelectorAll(fallback).length, 0);
        phone.screen.toggle();
        assert.equal(root.querySelectorAll(fallback).length, 2);
        const fullSheet = root.closest(".tasktime-fullscreen");
        assert.ok(fullSheet);
        assert.ok(root.querySelector(".tasktime-toolbar .tasktime-exit-screen"));
        assert.ok(!root.classList.contains("tasktime-mobile-main"));
        assert.ok(!fullSheet.querySelector(".modal-header")?.offsetHeight);
        assert.ok(!fullSheet.querySelector(".modal-close-button")?.offsetHeight);
        for (const width of phoneWidths) {
          root.style.maxWidth = width + "px";
          const layoutButton = root.querySelector("button.tasktime-layout-picker");
          const optionsButton = root.querySelector(".tasktime-visibility-menu");
          const center = el => el.getBoundingClientRect().top + el.offsetHeight / 2;
          assert.ok(layoutButton.offsetHeight >= 40 && optionsButton.offsetHeight >= 40);
          assert.ok(Math.abs(center(layoutButton) - center(optionsButton)) < 1, "Aligned controls at " + width);
          for (const row of root.querySelectorAll(".tasktime-views, .tasktime-actions, .tasktime-tools-row")) {
            assert.ok(row.scrollWidth <= row.clientWidth + 1 && row.offsetHeight < 60,
              width + "px " + row.className + " height=" + row.offsetHeight);
          }
        }
        const present = Menu.prototype.showAtPosition;
        const opened = [];
        try {
          Menu.prototype.showAtPosition = function (...args) {
            opened.push(this);
            this.setUseNativeMenu(false);
            return present.apply(this, args);
          };
          for (let i = 0; i < 6; i++) {
            if (i === 3) phone.refresh();
            const button = root.querySelector(i % 2 ? ".tasktime-visibility-menu" : ".tasktime-layout-picker");
            const finger = new Touch({ identifier: 2, target: button, clientX: 30, clientY: 30 });
            touch(button, "down", 30, 30);
            button.dispatchEvent(new TouchEvent("touchstart", { bubbles: true, touches: [finger] }));
            touch(button, "up", 30, 30);
            assert.equal(opened.length, i);
            button.dispatchEvent(new TouchEvent("touchend", { bubbles: true, cancelable: true, changedTouches: [finger] }));
            assert.equal(opened.length, i + 1);
            assert.equal(button.getAttribute("aria-expanded"), "true");
            button.dispatchEvent(new MouseEvent("click", { bubbles: true, detail: 1 }));
            assert.equal(button.getAttribute("aria-expanded"), "true");
            touch(button, "down", 30, 30);
            button.dispatchEvent(new TouchEvent("touchstart", { bubbles: true, touches: [finger] }));
            touch(button, "up", 30, 30);
            button.dispatchEvent(new TouchEvent("touchend", { bubbles: true, cancelable: true, changedTouches: [finger] }));
            button.dispatchEvent(new MouseEvent("click", { bubbles: true, detail: 1 }));
            assert.equal(opened.length, i + 1);
            assert.equal(button.getAttribute("aria-expanded"), "false");
          }
          pass("Full-screen Layout and View options toggle on successive taps across refreshes");
        } finally {
          Menu.prototype.showAtPosition = present;
          opened.at(-1)?.hide();
        }
        root.querySelector(".tasktime-exit-screen").click();
        assert.equal(root.querySelectorAll(fallback).length, 0);
        assert.ok(root.classList.contains("tasktime-mobile-main"));
        assert.equal(root.parentElement, parent);
        pass("Mobile header, sidebar and full-screen toolbar fallback");
        checkMobileBlockLegend(t, phone, day(1));
        pass("Native mobile category chips stay above the Day and Week Blocks grid");
        const savedCycle = { ...t.data };
        Object.assign(t.data, { cycleEnabled: true, cyclePanelMode: "tasks", cycleLayout: "calendar" });
        for (const layout of ["day-vertical", "week-blocks", "month", "day-vertical"]) {
          phone.showPlanner(layout);
          phone.selectDate(day(1));
          phone.refresh();
          const panel = () => root.querySelector(".tasktime-block-panel");
          assert.equal(panel().open, false, layout);
          const summary = panel().querySelector("summary");
          assert.ok(summary.querySelector(".tasktime-block-left").textContent.endsWith(" available"));
          assert.equal(panel().querySelector(".tasktime-block-totals").offsetHeight, 0);
          assert.equal(panel().querySelectorAll(".tasktime-map-day").length, 0);
          assert.ok(summary.offsetHeight <= 44, layout + " compact height");
          assert.ok(panel().querySelector(".tasktime-block-scheduled").textContent.startsWith("Scheduled"));
          panel().querySelector("summary").click();
          await wait(80);
          phone.refresh();
          assert.equal(panel().open, true, layout + " preserves expanded strip");
          if (layout === "month") {
            assert.equal(phone.mode, "cycle");
            assert.equal(root.querySelectorAll(".tasktime-cycle-cell").length, 31);
            assert.ok(panel().querySelector(".tasktime-cycle-breakdown").offsetHeight);
            for (const width of [320, 390, 700]) {
              root.style.maxWidth = width + "px";
              assert.ok(panel().scrollWidth <= panel().clientWidth + 1);
            }
            panel().querySelector("summary").click();
            continue;
          }
          const chart = panel().querySelector(".tasktime-map-track");
          assert.ok(chart.getBoundingClientRect().width > 60, layout + " visible map");
          assert.ok(panel().querySelector(".tasktime-block-totals").offsetHeight > 0);
          assert.equal(panel().querySelectorAll(".tasktime-metric-short").length, 5);
          assert.ok(panel().querySelector(".tasktime-map-run"), layout + " booked slots");
          for (const width of [320, 390, 700]) {
            root.style.maxWidth = width + "px";
            assert.ok(panel().scrollWidth <= panel().clientWidth + 1, layout + " strip at " + width);
            const stats = panel().querySelector(".tasktime-block-stats");
            assert.ok(stats.scrollWidth <= stats.clientWidth + 1, layout + " statistics at " + width);
            if (width === 320) assert.ok(stats.querySelector(".tasktime-metric-short").offsetHeight > 0);
          }
          panel().querySelector("summary").click();
          await wait(80);
        }
        Object.assign(t.data, savedCycle);
        pass("Expandable time strip at phone and desktop widths in Day, Week and Month");
        t.data.timeBlocksEnabled = wasEnabled;
        root.style.removeProperty("max-width");
        phone.refresh();
        const nav = root.querySelector(".tasktime-date-nav");
        touch(nav, "down", 200, 50);
        touch(nav, "move", 120, 50);
        touch(nav, "up", 110, 50);
        assert.equal(phone.date, day(2));
        phone.screen.toggle();
        assert.ok(root.closest(".tasktime-fullscreen"));
        phone.screen.toggle();
        assert.equal(root.parentElement, parent);
        phone.selectDate(day(1));
        await t.syncDays(dates);
        phone.refresh();
        await wait(180);
        const block = root.querySelector(".tasktime-week-block");
        const { x, y, width, height } = block.getBoundingClientRect();
        touch(block, "down", x + width / 2, y + height / 2);
        await wait(410);
        assert.ok(body.querySelector(".tasktime-touch-preview"));
        touch(body, "cancel", x, y);
        assert.ok(!body.querySelector(".tasktime-touch-preview"));
        t.openActivityModal(day(1), undefined, { start: 240, duration: 60, name: "Draft" });
        await until(() => modal?.modalEl.querySelector(".tasktime-sheet-actions .mod-cta"));
        const save = modal.modalEl.querySelector(".tasktime-sheet-actions .mod-cta");
        assert.ok(!modal.contentEl.contains(save));
        modal.containerEl.style.width = "320px";
        modal.containerEl.style.height = "430px";
        await wait(280);
        const sheet = modal.modalEl.getBoundingClientRect();
        assert.ok(sheet.width <= 321 && sheet.height <= 430);
        assert.ok(Math.abs(sheet.bottom - modal.containerEl.getBoundingClientRect().bottom) <= 2);
        const checkFooter = labels => {
          const buttons = [...modal.modalEl.querySelectorAll(".tasktime-sheet-actions > button")];
          assert.deepEqual(buttons.map(b => b.textContent), labels);
          const bounds = modal.modalEl.getBoundingClientRect();
          const rects = buttons.map(b => b.getBoundingClientRect());
          rects.forEach((r, i) => {
            assert.ok(r.height >= 44 && r.width >= 44 && r.left >= bounds.left && r.right <= bounds.right);
            assert.ok(r.top === rects[0].top && (!i || r.left > rects[i - 1].right));
          });
        };
        checkFooter(["Add task", "Cancel"]);
        const editor = modal.contentEl;
        assert.equal(editor.querySelector("select").value, "task");
        const duration = editor.querySelector('input[type="number"]');
        const end = editor.querySelector(".tasktime-editor-end");
        assert.equal(editor.querySelectorAll(".tasktime-duration-options button").length, 6);
        assert.ok(button("2h").getBoundingClientRect().height >= 44);
        assert.ok(editor.scrollWidth <= editor.clientWidth + 1);
        assert.equal(button("1h").getAttribute("aria-pressed"), "true");
        button("2h").click();
        assert.equal(duration.value, "120");
        assert.match(end.textContent, /06:00|6:00 AM/);
        input('input[type="number"]', "37");
        assert.ok(!editor.querySelector('.tasktime-duration-options [aria-pressed="true"]'));
        assert.match(end.textContent, /04:37|4:37 AM/);
        input('input[type="time"]', "23:45");
        assert.ok(button("30m").disabled);
        assert.equal(end.dataset.invalid, "true");
        button("15m").click();
        assert.equal(end.textContent, "Ends at midnight");
        const date = editor.querySelector('input[type="date"]').getBoundingClientRect();
        const start = editor.querySelector('input[type="time"]').getBoundingClientRect();
        const allDay = editor.querySelector(".tasktime-editor-date .checkbox-container");
        assert.ok(Math.abs(date.left - start.left) < 2 && Math.abs(date.width - start.width) < 2);
        assert.ok(Math.abs(allDay.getBoundingClientRect().left - duration.getBoundingClientRect().left) < 2);
        assert.ok(Math.abs(start.top - duration.getBoundingClientRect().top) < 2, "Start and duration must align");
        allDay.click();
        assert.ok(!duration.isShown());
        allDay.click();
        assert.ok(duration.isShown());
        assert.equal(duration.value, "15");
        pass("Task default, custom duration, preset selection, midnight boundary and all-day draft restoration");
        modal.close();
        assert.deepEqual(files(), ["Rules.md"]);
        for (const plainBullet of [false, true]) {
          t.openActivityModal(day(1), { id: "draft", name: "Draft", start: 240, duration: 60, plainBullet, done: false });
          await until(() => modal?.modalEl.querySelector(".tasktime-sheet-actions .mod-cta"));
          modal.containerEl.style.width = plainBullet ? "390px" : "320px";
          await wait(280);
          checkFooter(["Save", "Cancel", "Delete"]);
          modal.modalEl.querySelector(".tasktime-sheet-actions > button:nth-child(2)").click();
        }
        pass("Mobile task and event actions stay in one primary-first row");
        await checkEditorFocus(true);
        pass("Simulated mobile date swipe, full screen, hold preview, cancellation and mobile sheet");
      } finally {
        body.removeClass("has-native-chrome", "is-sidebar-web-view", "is-mobile");
        await leaf.setViewState({ type: "empty", active: true });
      }
      report("Checking editor disclosure, keyboard handling and save recovery");
      const realAdd = t.addActivity, realPlan = t.getPlan;
      try {
        let attempts = 0;
        t.addActivity = async () => {
          attempts++;
          await wait(50);
          if (attempts === 1) throw Error("Test write failure");
          return attempts > 2;
        };
        t.getPlan = () => [{ name: "Busy", start: 540, duration: 30, id: "busy" }];
        t.data.defaultEntryType = "event";
        t.openTaskFromList(day(1));
        assert.equal(modal.contentEl.querySelector(".tasktime-editor-identity select").value, "event");
        assert.ok(modal.contentEl.querySelector('input[type="time"]').isShown());
        assert.ok(button("Add event"));
        modal.close();
        t.data.defaultEntryType = "task";
        t.openTaskFromList(day(1));
        const listDraft = modal.contentEl;
        const schedule = listDraft.querySelector(".tasktime-editor-when");
        assert.ok(schedule.open && schedule.querySelector("summary").textContent.includes(day(1)));
        assert.ok(schedule.querySelector("summary").textContent.includes("All-day"));
        assert.ok(!listDraft.querySelector('input[type="time"]').isShown());
        const listType = listDraft.querySelector(".tasktime-editor-identity select");
        assert.ok(listType.isShown());
        schedule.querySelector("summary").click();
        listType.value = "event";
        listType.dispatchEvent(new Event("change", { bubbles: true }));
        assert.ok(schedule.open && listDraft.querySelector('input[type="time"]').isShown());
        assert.ok(!schedule.querySelector("summary").textContent.includes("All-day"));
        assert.equal(listDraft.querySelector('input[type="number"]').value, "30");
        modal.close();
        t.openActivityModal(day(1), undefined, { start: 540, duration: 30, fromSelection: true });
        const form = modal.contentEl, field = ".tasktime-editor-title input";
        const title = form.querySelector(field);
        const key = (el, value, extra = {}) => el.dispatchEvent(new KeyboardEvent("keydown",
          { key: value, bubbles: true, cancelable: true, ...extra }));
        const selectedSchedule = form.querySelector(".tasktime-editor-when");
        assert.equal(selectedSchedule.open, false);
        assert.equal(form.querySelector(".tasktime-editor-advanced").open, false);
        const section = form.querySelector(".tasktime-editor-children");
        assert.equal(section.open, false);
        key(title, "Enter");
        assert.match(form.querySelector(".tasktime-editor-title .tasktime-editor-error").textContent, /name/);
        input(field, "[[Rules");
        key(title, "Enter");
        assert.equal(title.value, "[[Rules]]");
        assert.ok(!form.querySelector(".is-invalid"));
        key(title, "Enter");
        assert.match(form.querySelector(".tasktime-editor-timing.is-invalid").textContent, /Busy/);
        assert.ok(selectedSchedule.open);
        input('input[type="time"]', "10:00");
        assert.match(selectedSchedule.querySelector("summary").textContent, /10:00.*10:30/);
        section.querySelector("summary").click();
        await click("+ Subtask");
        input(".tasktime-nested-text", "Review");
        key(section.querySelector("input.tasktime-nested-text"), "Enter");
        assert.match(section.querySelector("summary").textContent, /2/);
        assert.equal(attempts, 0);
        key(title, "Enter");
        assert.ok(button("Saving…").disabled);
        key(title, "Enter");
        await until(() => form.textContent.includes("Test write failure"));
        assert.equal(attempts, 1);
        assert.equal(title.value, "[[Rules]]");
        assert.equal(section.querySelector(".tasktime-nested-text").value, "Review");
        key(title, "Enter");
        await until(() => form.textContent.includes("Not saved"));
        key(section.querySelector(".tasktime-nested-text"), "Enter", { ctrlKey: true });
        await until(() => !form.isConnected);
        assert.equal(attempts, 3);
        t.openActivityModal(day(1), undefined, { start: 600, duration: 30, nested: "- [ ] Review" });
        const second = modal.contentEl;
        assert.equal(second.querySelector(".tasktime-editor-children").open, true);
        key(second.querySelector(field), "Escape");
        await until(() => !second.isConnected);
        assert.equal(attempts, 3);
        pass("Editor keyboard actions, conflict validation, failure, cancellation, retry and disclosure");
      } finally { t.addActivity = realAdd; t.getPlan = realPlan; }
      report("Checking calendar and note creation");
      await t.openInMainPane();
      const view = app.workspace.getLeavesOfType("tasktime-view")[0].view;
      Object.assign(t.data, { cycleEnabled: true, cyclePanelMode: "tasks", cycleLayout: "calendar" });
      for (const mode of ["day-vertical", "day-blocks", "week-vertical", "week-blocks", "month"]) {
        view.showPlanner(mode);
        view.selectDate(day(1));
        await t.syncDays(dates);
        view.refresh();
        assert.ok(view.contentEl.querySelector(".is-projected"), mode);
      }
      assert.deepEqual(files(), ["Rules.md"]);
      pass("Day, Week and Month browsing creates no notes");
      report("Checking shared presentation in light and dark themes");
      const originalTheme = body.classList.contains("theme-dark") ? "theme-dark" : "theme-light";
      const themeNames = ["theme-light", "theme-dark"];
      const testStyle = body.ownerDocument.createElement("style");
      body.ownerDocument.head.append(testStyle);
      const pixel = body.ownerDocument.createElement("canvas").getContext("2d", { willReadFrequently: true });
      const luminance = color => {
        pixel.fillStyle = color;
        pixel.fillRect(0, 0, 1, 1);
        const [r, g, b] = Array.from(pixel.getImageData(0, 0, 1, 1).data, v => {
          const c = v / 255;
          return c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4;
        });
        return .2126 * r + .7152 * g + .0722 * b;
      };
      try {
        for (const skin of [{name: "Default"}, ...fixture.themes]) {
          testStyle.textContent = skin.path ? fs.readFileSync(skin.path, "utf8") : "";
          const surfaces = new Set();
          for (const theme of themeNames) {
            body.classList.remove(...themeNames);
            body.classList.add(theme);
            await wait(350);
            assert.ok(body.classList.contains(theme), skin.name + theme);
            const old = { activityColorsEnabled: t.data.activityColorsEnabled, activityColors: t.data.activityColors };
            try {
              t.data.activityColorsEnabled = true;
              t.data.activityColors = ["Work", "Meeting", "Health"].map(name => ({ name, tag: "#task/" + name.toLowerCase(), color: "#476abc", icon: "briefcase" }));
              t.openActivityModal(day(1), { id: "draft", name: "Work #task/work", start: 240, duration: 60, done: false });
              const form = modal.contentEl;
              form.querySelector(".tasktime-editor-advanced").open = true;
              const categoryWeight = getComputedStyle(form.querySelector(".tasktime-editor-category summary")).fontWeight;
              const labels = form.querySelectorAll(".tasktime-primary-field .setting-item-name");
              assert.deepEqual([...labels].map(el => el.textContent), ["Name", "Type"]);
              assert.ok([...labels].every(el => getComputedStyle(el).fontWeight === categoryWeight));
              assert.equal(getComputedStyle(form.querySelector(".tasktime-category-shortcuts svg")).color, "rgb(71, 106, 188)");
              const centerY = el => { const box = el.getBoundingClientRect(); return box.top + box.height / 2; };
              const aligned = (a, b) => assert.ok(Math.abs(centerY(a) - centerY(b)) < 3,
                [skin.name, theme, a.outerHTML.slice(0, 80), centerY(a), centerY(b)].join(" "));
              for (const width of [520, 320]) {
                form.style.width = width + "px";
                form.style.maxWidth = "100%";
                const type = form.querySelector(".tasktime-editor-identity select");
                const toggle = form.querySelector(".tasktime-editor-identity .checkbox-container");
                assert.ok(form.scrollWidth <= form.clientWidth + 1, skin.name + " editor overflow " + width);
                if (form.clientWidth >= 440) {
                  aligned(type, toggle);
                  aligned(form.querySelector(".tasktime-category-trigger"), form.querySelector(".tasktime-category-shortcuts button"));
                }
                for (const row of form.querySelectorAll(".tasktime-editor-identity > .setting-item, .tasktime-editor-advanced > .setting-item")) {
                  const control = row.querySelector("select, .checkbox-container");
                  if (control?.isShown()) aligned(row.querySelector(".setting-item-name"), control);
                }
              }
              modal.close();
              t.openTaskFromList(day(1));
              modal.contentEl.querySelectorAll(".tasktime-category-shortcuts button")[0].click();
              assert.equal(modal.contentEl.querySelector(".tasktime-editor-title input").value, "Work #task/work");
              modal.contentEl.querySelectorAll(".tasktime-category-shortcuts button")[1].click();
              assert.equal(modal.contentEl.querySelector(".tasktime-editor-title input").value, "Meeting #task/meeting");
            } finally {
              modal.close();
              Object.assign(t.data, old);
            }
            const editor = view.contentEl;
            const active = editor.querySelector('.tasktime-mode-switch [aria-pressed="true"]');
            const inactive = editor.querySelector('.tasktime-mode-switch [aria-pressed="false"]');
            assert.equal(getComputedStyle(body).getPropertyValue("--tt-feedback"), "");
            assert.ok(getComputedStyle(editor).getPropertyValue("--tt-feedback"));
            assert.notEqual(getComputedStyle(active).backgroundColor, getComputedStyle(inactive).backgroundColor);
            surfaces.add(getComputedStyle(active).backgroundColor);
            const bg = luminance(getComputedStyle(active).backgroundColor);
            const fg = luminance(getComputedStyle(active).color);
            const ratio = (Math.max(bg, fg) + .05) / (Math.min(bg, fg) + .05);
            assert.ok(ratio >= 4.5, skin.name + " " + theme + " contrast " + ratio);
            assert.ok(active.textContent.trim() || active.getAttribute("aria-label"));
            pass(skin.name + " " + theme + " selected view contrast " + ratio.toFixed(2));
            for (const bar of editor.querySelectorAll(".tasktime-actions, .tasktime-tools-row")) {
              assert.ok(bar.clientWidth > 0 && bar.scrollWidth <= bar.clientWidth + 1, theme);
            }
            if (matchMedia("(prefers-reduced-motion: no-preference)").matches) {
              assert.ok(!/all|width|height|transform/.test(getComputedStyle(active).transitionProperty));
            }
          }
          assert.equal(surfaces.size, 2);
        }
      } finally {
        testStyle.remove();
        body.classList.remove(...themeNames);
        body.classList.add(originalTheme);
      }
      pass("Theme-responsive controls, isolated styles and stable toolbar geometry");
      view.refresh();
      const monthRoot = view.contentEl;
      const cells = () => monthRoot.querySelectorAll(".tasktime-cycle-cell");
      const activeDate = () => monthRoot.querySelector('[data-cycle-date="' + day(1) + '"]');
      const selectedCell = activeDate();
      selectedCell.focus();
      view.refresh(new Set([day(1)]));
      assert.ok(!selectedCell.isConnected);
      assert.equal(cells().length, 31);
      assert.equal(body.ownerDocument.activeElement, activeDate());
      const stable = cells()[10];
      await t.syncDays(dates);
      assert.equal(stable, cells()[10]);
      pass("Monthly Cycle preserves keyboard focus across note updates");
      const previousAgenda = t.data.continuousCycleAgenda;
      const agendaPlan = t.getPlan;
      let retiredAgenda;
      try {
        t.data.continuousCycleAgenda = true;
        t.getPlan = date => Array.from({length: 24}, (_, i) => ({
          id: date + "-" + i, name: "Benchmark " + i, start: i * 60, duration: 30, done: false
        }));
        const begin = performance.now();
        view.refresh();
        const list = monthRoot.querySelector(".tasktime-task-pane");
        retiredAgenda = list;
        list.scrollTop = 500;
        assert.equal(list.scrollTop, 500);
        const full = performance.now() - begin;
        const update = performance.now();
        view.refresh(new Set([day(1)]));
        assert.equal(monthRoot.querySelector(".tasktime-task-pane").scrollTop, 500);
        pass("744 agenda tasks, scroll retained. Full " + full.toFixed(1) + " ms, single day " +
          (performance.now() - update).toFixed(1) + " ms");
      } finally {
        t.getPlan = agendaPlan;
        t.data.continuousCycleAgenda = previousAgenda;
        view.refresh();
      }
      const beforeScroll = view.date;
      retiredAgenda.dispatchEvent(new Event("scroll"));
      assert.equal(view.date, beforeScroll);
      report("Checking toolbar layout and keyboard navigation");
      const navRoot = view.contentEl;
      const navKey = (el, key) => {
        el.focus();
        el.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }));
      };
      const activeMode = () => navRoot.querySelector('.tasktime-mode-switch [aria-pressed="true"]');
      navKey(activeMode(), "Home");
      assert.equal(activeMode().textContent, "Day");
      navKey(activeMode(), "ArrowRight");
      assert.equal(activeMode().textContent, "Week");
      assert.equal(navRoot.ownerDocument.activeElement, activeMode());
      navKey(activeMode(), "End");
      assert.equal(activeMode().textContent, "Cycle");
      navKey(navRoot.querySelector(".tasktime-next-period"), "ArrowRight");
      assert.equal(view.date, "2035-02-01");
      navKey(navRoot.querySelector(".tasktime-next-period"), "ArrowLeft");
      assert.equal(view.date, day(1));
      const fixturePane = body.createDiv({ cls: "tasktime-view" });
      fixturePane.style.cssText = "position:fixed;left:0;top:0;visibility:hidden;padding:0;";
      const positions = new Map(), shared = new Map();
      const navSettings = { activityTimerEnabled: t.data.activityTimerEnabled, dayLayout: t.data.dayLayout, weekLayout: t.data.weekLayout, weeklyTasksEnabled: t.data.weeklyTasksEnabled, dayHoursEnabled: t.data.dayHoursEnabled,
        timeBlocksEnabled: t.data.timeBlocksEnabled, hideWeeklyNoteTasks: t.data.hideWeeklyNoteTasks };
      try {
        Object.assign(t.data, { activityTimerEnabled: true, weeklyTasksEnabled: true, hideWeeklyNoteTasks: true, dayHoursEnabled: true, timeBlocksEnabled: true });
        for (const mode of ["day-vertical", "week-vertical", "week-list", "cycle"]) {
          view.mode = mode.split("-")[0];
          t.data.dayLayout = "vertical";
          t.data.weekLayout = mode === "week-list" ? "list" : "vertical";
          view.refresh();
          fixturePane.replaceChildren(navRoot.querySelector(".tasktime-toolbar").cloneNode(true));
          const toolbar = fixturePane.firstElementChild;
          const actions = toolbar.querySelector(".tasktime-actions");
          const addButton = toolbar.querySelector(".tasktime-add");
          const timer = actions.querySelector('[aria-label="Activity timer"]');
          assert.equal(timer.nextElementSibling.getAttribute("aria-label"), "Open focus mode");
          // Include the optional Undo slot even though this test has not written any notes.
          actions.prepend(addButton.cloneNode(true));
          actions.firstElementChild.classList.remove("tasktime-add");
          for (const width of [280, 320, 400, 401, 420, 480, 481, 556, 600, 759, 760, 800, 900, 959, 960, 1000]) {
            fixturePane.style.width = width + "px";
            const rect = selector => toolbar.querySelector(selector).getBoundingClientRect();
            const tabs = rect(".tasktime-mode-switch"), add = rect(".tasktime-add"), date = rect(".tasktime-date-nav");
            assert.ok(toolbar.scrollWidth <= toolbar.clientWidth + 1, mode + " overflow at " + width);
            assert.ok(Math.abs(tabs.top - add.top) < 4, mode + " actions wrapped at " + width);
            assert.equal(date.top >= tabs.bottom, width < 760);
            const actual = [tabs.left, add.right, date.left].map(Math.round);
            if (!positions.has(width)) positions.set(width, actual);
            assert.deepEqual(actual, positions.get(width), mode + " controls moved at " + width);
            if (mode !== "cycle") {
              assert.equal(rect(".tasktime-layout-name").width > 0, width > 555 && (width < 760 || width >= 960));
              const anchors = [rect(".tasktime-layout-picker").left, rect(".tasktime-visibility-menu").right].map(Math.round);
              if (!shared.has(width)) shared.set(width, anchors);
              assert.deepEqual(anchors, shared.get(width), mode + " layout or view menu moved at " + width);
            }
            assert.equal(!!toolbar.querySelector(".tasktime-zoom-controls"), mode !== "cycle" && mode !== "week-list");
          }
        }
      } finally { Object.assign(t.data, navSettings); fixturePane.remove(); }
      pass("Keyboard navigation and stable toolbar positions from 280 to 1000 pixels");
      report("Checking responsive Today navigation in Day, Week and Cycle");
      {
        const saved = { ...t.data }, css = navRoot.style.cssText, originalMode = view.mode, originalDate = view.date;
        const mobileBefore = body.classList.contains("is-mobile");
        try {
          Object.assign(t.data, { cycleEnabled: true, cycleWeeks: 4, cycleAnchor: "2026-12-28", weekStartsOn: 1, weekDaysShown: 7, mobileWeekDaysShown: 7,
            enableWeekHorizontal: true, enableMinimalBlocks: true, hideCyclePanel: true });
          view.date = "2027-01-01";
          for (const mobile of [true, false]) {
            body.classList.toggle("is-mobile", mobile);
            for (const width of mobile ? phoneWidths : [320, 492, 760, 893, 980, 1040, 1200]) {
              navRoot.style.minWidth = navRoot.style.maxWidth = width + "px";
              let todayX;
              for (const [mode, layouts] of [["day", ["circle", "vertical", "blocks", "minimal"]],
                ["week", ["vertical", "horizontal", "blocks", "list", "minimal"]],
                ["cycle", ["weeks", "month", "quarter", "year"]]]) {
                for (const layout of layouts) {
                  view.mode = mode;
                  view.minimalBlocks = layout === "minimal";
                  if (!view.minimalBlocks) t.data[mode === "cycle" ? "cyclePeriod" : mode + "Layout"] = layout;
                  view.refresh();
                  const find = selector => navRoot.querySelector(selector);
                  const today = find(".tasktime-today"), caption = find(".tasktime-date-label");
                  const row = find(view.minimalBlocks ? ".tasktime-minimal-nav" : ".tasktime-tools-row");
                  const tag = [mobile ? "mobile" : "desktop", width, mode, layout, caption.textContent,
                    caption.clientWidth, caption.scrollWidth].join(" ");
                  assert.equal(today.textContent, "Today", tag);
                  assert.equal(find(".tasktime-date-picker").value, "2027-01-01", tag);
                  assert.ok(caption.clientWidth > 0 && caption.scrollWidth <= caption.clientWidth + 1, tag);
                  assert.ok(row.scrollWidth <= row.clientWidth + 1 && row.offsetHeight < 60, tag);
                  if (!view.minimalBlocks) {
                    const x = today.getBoundingClientRect().left;
                    todayX ??= x;
                    assert.ok(Math.abs(x - todayX) < 2, "Today moved " + tag);
                  }
                  if (mode === "day") assert.ok(caption.textContent.includes(new Intl.DateTimeFormat(undefined, { weekday: "short" }).format(new Date(2027, 0, 1))), tag);
                  if (mode === "week") assert.match(caption.textContent, /28.*3/, tag);
                  if (layout === "weeks") {
                    assert.equal(find(".tasktime-period-name").textContent, "4 weeks");
                    assert.match(caption.textContent, /28.*24/, tag);
                    for (const weeks of [12, 13, 26, 52]) {
                      t.data.cycleWeeks = weeks;
                      view.refresh();
                      const range = find(".tasktime-date-label");
                      const end = moment("2026-12-28").add(weeks * 7 - 1, "days").date();
                      const description = [mobile, width, weeks, range.textContent].join(" ");
                      assert.match(range.textContent, new RegExp("28.*" + end), description);
                      assert.ok(range.scrollWidth <= range.clientWidth + 1, description);
                      assert.equal(find(".tasktime-date-picker").value, "2027-01-01");
                    }
                    t.data.cycleWeeks = 4;
                  }
                  if (layout === "quarter") assert.equal(caption.textContent, "Q1 · 2027");
                  if (layout === "year") assert.equal(caption.textContent, "2027");
                }
              }
            }
          }
        } finally {
          body.classList.toggle("is-mobile", mobileBefore);
          navRoot.style.cssText = css;
          Object.assign(t.data, saved);
          view.minimalBlocks = false;
          view.mode = originalMode;
          view.date = originalDate;
          view.refresh();
        }
        pass("Today alignment, weekday, date picker and cross-year ranges at phone and desktop widths");
      }
      report("Checking Day controls, Now and Next and calendar geometry");
      checkDayLayouts(view, t);
      pass("Day panels, keyboard focus, Now and Next placement and Blocks intervals on desktop and mobile");
      report("Checking Week date selection and shared list controls");
      {
        const previous = { ...t.data }, date = view.date, persist = t.persist, weekly = t.getWeeklyTasks;
        try {
          t.persist = async () => view.refresh();
          Object.assign(t.data, { weekDaysShown: 3, enableWeekHorizontal: true, weeklyTasksEnabled: false,
            showWeekTasks: false, showActivityLegend: true, activityColorsEnabled: true,
            activityColors: [{ name: "Work", tag: "#work", color: "#4789e6" }] });
          view.mode = "week";
          view.selectDate(day(1));
          for (const layout of ["vertical", "horizontal", "blocks"]) {
            t.data.weekLayout = layout;
            view.refresh();
            const headers = () => navRoot.querySelectorAll('button[aria-label^="Show tasks for "]');
            assert.equal(headers().length, 3);
            const corner = () => navRoot.querySelector(".tasktime-week-number");
            assert.match(corner().textContent, /^W[0-9]{2}$/);
            assert.ok(corner().scrollWidth <= corner().clientWidth);
            corner().click();
            assert.equal(corner().getAttribute("aria-pressed"), "true");
            corner().click();
            assert.ok(!navRoot.querySelector(".tasktime-task-pane"));
            corner().click();
            assert.equal(navRoot.querySelectorAll(".tasktime-week-task-day").length, 3);
            assert.ok(navRoot.querySelector(".tasktime-divider"));
            navRoot.querySelector('[aria-label="Close week tasks"]').click();
            assert.equal(navRoot.ownerDocument.activeElement, corner());
            corner().click();
            headers()[1].click();
            assert.equal(view.mode, "week");
            assert.equal(view.date, day(2));
            assert.equal(headers()[1].getAttribute("aria-pressed"), "true");
            headers()[1].click();
            assert.ok(!navRoot.querySelector(".tasktime-task-pane"));
            headers()[1].click();
            assert.equal(navRoot.querySelectorAll(".tasktime-week-task-day").length, 1);
            assert.ok(navRoot.querySelector('[aria-label="Open Daily Note for ' + day(2) + '"]'));
            headers()[2].click();
            assert.deepEqual(view.displayedDays, [day(1), day(2), day(3)]);
            navRoot.querySelector('[aria-label="Close day tasks"]').click();
            assert.ok(!navRoot.querySelector(".tasktime-task-pane"));
          }
          t.getWeeklyTasks = () => [{ id: "sample", name: "Weekly #work", start: 0, duration: 0, allDay: true }];
          Object.assign(t.data, { weeklyTasksEnabled: true, hideWeeklyNoteTasks: false });
          view.refresh();
          navRoot.querySelector(".tasktime-week-number").click();
          assert.equal(navRoot.querySelectorAll(".tasktime-weekly-note-tasks").length, 1);
          assert.ok(navRoot.querySelector(".tasktime-week-task-list .tasktime-weekly-note-tasks"));
          navRoot.querySelector('[aria-label="Close week tasks"]').click();
          t.data.weekLayout = "list";
          view.refresh();
          const shelf = navRoot.querySelector(".tasktime-weekly-note-tasks");
          const legend = navRoot.querySelector(".tasktime-activity-legend");
          assert.ok(legend && legend.compareDocumentPosition(shelf) & 4);
          assert.ok(!shelf.querySelector("button[aria-expanded]"));
          navRoot.querySelector('[aria-label="Collapse all tasks"]').click();
          assert.ok(!navRoot.querySelector(".tasktime-weekly-note-body"));
          assert.equal(navRoot.querySelectorAll(".tasktime-list-day-body[hidden]").length, 3);
          navRoot.querySelector('[aria-label="Expand all tasks"]').click();
          assert.ok(navRoot.querySelector(".tasktime-weekly-note-body"));
        } finally {
          t.persist = persist;
          t.getWeeklyTasks = weekly;
          Object.assign(t.data, previous);
          view.mode = "cycle";
          view.selectDate(date);
        }
        pass("Week headers keep the page, list categories precede a single fold control");
      }
      {
        const previous = { ...t.data }, css = navRoot.style.cssText;
        const divider = () => navRoot.querySelector(".tasktime-divider");
        const panel = () => navRoot.querySelector(".tasktime-task-pane");
        const bounds = () => panel().getBoundingClientRect();
        const clock = () => navRoot.querySelector(".tasktime-clock-pane").getBoundingClientRect();
        try {
          Object.assign(t.data, { desktopTaskPanel: "auto", showDayTasks: true, showWeekTasks: true,
            dayLayout: "vertical", weekLayout: "vertical", weeklyTasksEnabled: true, hideWeeklyNoteTasks: false, hideDayAllDay: false });
          navRoot.style.minWidth = "1100px";
          for (const mode of ["day", "week", "cycle"]) {
            view.mode = mode;
            view.refresh();
            assert.equal(divider().getAttribute("aria-orientation"), "vertical", mode);
            assert.ok(bounds().left >= clock().right && bounds().top === clock().top, mode + " panel on right");
            if (mode === "week") assert.ok(panel().querySelector(".tasktime-weekly-note-tasks"));
            if (mode === "day") assert.ok(panel().querySelector(".tasktime-all-day"));
            divider().dispatchEvent(new MouseEvent("dblclick"));
            navKey(divider(), "ArrowRight");
            view.refresh();
            assert.equal(Math.round(bounds().width), 304, mode + " width persisted");
            divider().dispatchEvent(new MouseEvent("dblclick"));
            assert.equal(Math.round(bounds().width), 320);
          }
          t.data.desktopTaskPanel = "left";
          view.refresh();
          assert.ok(bounds().right <= clock().left);
          navRoot.style.minWidth = "0";
          navRoot.style.maxWidth = "650px";
          view.refresh();
          assert.equal(divider().getAttribute("aria-orientation"), "horizontal");
        } finally {
          Object.assign(t.data, previous);
          navRoot.style.cssText = css;
          view.mode = "cycle";
          view.refresh();
        }
        pass("Desktop side panels, width persistence, keyboard resizing and narrow fallback");
      }
      {
        const previous = { ...t.data }, css = navRoot.style.cssText;
        const before = files();
        report("Checking Cycle layout and read-only navigation");
        try {
          view.showPlanner("month");
          assert.equal(view.mode, "cycle");
          assert.equal(t.data.cyclePeriod, "month");
          assert.equal(navRoot.querySelectorAll(".tasktime-cycle-cell").length, 31);
          assert.equal(navRoot.querySelector('[data-tt-nav="month"]'), null);
          view.showPlanner("day-vertical");
          Object.assign(t.data, { cycleEnabled: true, cyclePanelMode: "overview", cycleLayout: "grid", cycleAnchor: day(1), cyclePeriod: "weeks",
            activityColorsEnabled: true, activityColors: [{ tag: "#work", color: "#5988aa" }],
            desktopTaskPanel: "auto", timeBlocksEnabled: true, showCycleBlocks: true });
          view.showPlanner("cycle");
          await wait(300);
          const cells = () => navRoot.querySelectorAll(".tasktime-cycle-cell");
          assert.equal(cells().length, 84);
          assert.equal(navRoot.querySelectorAll(".tasktime-cycle-row").length, 12);
          assert.ok(navRoot.querySelectorAll(".tasktime-cycle-month").length >= 3);
          assert.match(navRoot.querySelector(".tasktime-cycle-panel-head h4").textContent, / – /);
          assert.ok(navRoot.querySelector(".tasktime-cycle-blocks"));
          const cycleControls = () => navRoot.querySelector(".tasktime-cycle-controls");
          assert.ok(navRoot.querySelector(".tasktime-layout-icon svg"), "Grid icon visible");
          const strip = () => cycleControls().querySelector(".tasktime-block-panel");
          const cycleTitle = strip().querySelector("summary");
          const initialPosition = cycleTitle.getBoundingClientRect();
          const cycleRect = selector => navRoot.querySelector(selector).getBoundingClientRect();
          assert.ok(initialPosition.bottom <= cycleRect(".tasktime-cycle-head").top);
          assert.ok(cycleRect(".tasktime-cycle-metric").left - cycleRect(".tasktime-cycle-views").right < 16);
          assert.ok(cycleRect(".tasktime-cycle-period").left - cycleRect(".tasktime-cycle-nav").right < 16);
          assert.equal(strip().open, false);
          strip().querySelector("summary").click();
          assert.equal(strip().open, true);
          const expandedPosition = cycleTitle.getBoundingClientRect();
          assert.ok(Math.abs(initialPosition.top - expandedPosition.top) < 1);
          assert.ok(Math.abs(initialPosition.left - expandedPosition.left) < 1);
          assert.ok(strip().querySelector(".tasktime-cycle-blocks").offsetHeight);
          strip().querySelector("summary").click();
          cycleControls().querySelector('[data-tt-nav="cycle-tasks"]').click();
          assert.equal(navRoot.querySelector(".tasktime-cycle-week-picker").options.length, 12);
          cycleControls().querySelector('[data-tt-nav="cycle-overview"]').click();
          assert.match(navRoot.querySelector(".tasktime-cycle-panel-head h4").textContent, / – /);
          const metric = cycleControls().querySelector(".tasktime-cycle-metric");
          metric.value = "weekly";
          metric.dispatchEvent(new Event("change"));
          assert.ok(metric === cycleControls().querySelector(".tasktime-cycle-metric"));
          assert.ok(cycleTitle === strip().querySelector("summary"));
          assert.equal(navRoot.querySelectorAll(".tasktime-cycle-mix").length, 12);
          assert.ok(navRoot.querySelector(".tasktime-cycle-mix").getBoundingClientRect().height > 0);
          const scrollPane = navRoot.querySelector(".tasktime-clock-pane");
          const previousHeight = scrollPane.style.maxHeight;
          scrollPane.style.maxHeight = "210px";
          scrollPane.scrollTop = 150;
          assert.ok(scrollPane.scrollTop > 50);
          const legend = navRoot.querySelector(".tasktime-week-legend").getBoundingClientRect();
          const weekdays = navRoot.querySelector(".tasktime-cycle-weekdays").getBoundingClientRect();
          assert.ok(legend.top >= scrollPane.getBoundingClientRect().top - 1 && weekdays.top >= legend.bottom - 1);
          scrollPane.scrollTop = 0;
          scrollPane.style.maxHeight = previousHeight;
          pass("Weekly distribution legend stays above the weekday labels during scrolling");
          assert.deepEqual(Array.from(metric.options, option => option.value), ["workload", "availability", "weekly", "categories"]);
          const savedPlan = t.getPlan;
          try {
            t.getPlan = () => [{ name: "Plan #work", start: 600, duration: 90 }, { name: "Other", start: 720, duration: 30 }];
            view.refresh();
            const filter = () => navRoot.querySelector(".tasktime-week-legend button");
            filter().click();
            for (const width of [320, 390, 500, 760, 800, 840, 1000]) {
              navRoot.style.minWidth = navRoot.style.maxWidth = width + "px";
              view.refresh();
              const cell = cells()[0];
              const amount = cell.querySelector(width <= 500 ? ".tasktime-cycle-compact-hours" : ".tasktime-cycle-amount");
              assert.equal(amount.textContent, width <= 500 ? "1:30" : "1h 30m");
              assert.ok(amount.getBoundingClientRect().top >= cell.firstElementChild.getBoundingClientRect().bottom, "Stacked date and time " + width);
              assert.ok(amount.offsetWidth && cell.scrollWidth <= cell.clientWidth + 1, "Daily category time fits " + width);
              assert.ok(navRoot.querySelector(".tasktime-week-value").textContent.includes("75%"));
            }
            filter().click();
            assert.equal(navRoot.querySelector(".is-category-filtered"), null);
            const originalRules = t.data.activityColors;
            try {
              t.data.activityColors = [{ tag: "#task/work", color: "#5988aa" }, { tag: "#task/work/calls", color: "#ab1234" }];
              t.getPlan = () => [{ name: "Plan #task/work", start: 600, duration: 90 }, { name: "Sync #task/work/calls", start: 720, duration: 30 }];
              view.refresh();
              const panel = navRoot.querySelector(".tasktime-cycle-overview");
              assert.equal(panel.querySelectorAll(".tasktime-allocation-strip").length, 1);
              panel.querySelector('[aria-label="Subcategories of Work"]').click();
              panel.querySelector('[aria-label="Statistics for Calls"]').click();
              assert.equal(panel.querySelectorAll(".tasktime-tree-week").length, 12);
              assert.ok(panel.textContent.includes("25% of Work"));
              panel.querySelector('[aria-label="Filter daily and weekly hours by Calls"]').click();
              assert.ok(navRoot.querySelector(".tasktime-week-value").textContent.includes("25%"));
              navRoot.querySelector(".tasktime-week-legend [aria-expanded]").click();
              assert.ok(navRoot.querySelector(".tasktime-week-value").textContent.includes("100%"));
              navRoot.querySelector(".tasktime-week-legend .tasktime-all-categories").click();
              assert.equal(navRoot.querySelector(".is-category-filtered"), null);
            } finally { t.data.activityColors = originalRules; }
          } finally { t.getPlan = savedPlan; view.refresh(); }
          const weeklySummary = () => navRoot.querySelector(".tasktime-week-summary");
          weeklySummary().click();
          assert.equal(weeklySummary().getAttribute("aria-expanded"), "true");
          assert.ok(navRoot.querySelector(".tasktime-cycle-week-picker"));
          weeklySummary().click();
          assert.equal(weeklySummary().getAttribute("aria-expanded"), "false");
          const cycleLayout = async value => {
            const picker = navRoot.querySelector(".tasktime-layout-picker select");
            picker.value = value;
            picker.dispatchEvent(new Event("change"));
            await until(() => navRoot.querySelector(".tasktime-cycle-" + value));
          };
          for (const width of [320, 390, 760, 900, 1100]) {
            navRoot.style.minWidth = navRoot.style.maxWidth = width + "px";
            view.refresh();
            const panel = navRoot.querySelector(".tasktime-clock-pane");
            const toolbar = navRoot.querySelector(".tasktime-toolbar");
            assert.ok(panel.scrollWidth <= panel.clientWidth + 1, "Cycle grid overflow " + width);
            const mix = navRoot.querySelector(".tasktime-cycle-mix").getBoundingClientRect();
            assert.ok(Math.abs(mix.top - cells()[0].getBoundingClientRect().bottom) < 2, "Compact weekly line " + width);
            assert.ok(Math.abs(mix.left - cells()[0].getBoundingClientRect().left) < 1, "Weekly bar aligns with first day at " + width);
            assert.ok(Math.abs(mix.right - cells()[6].getBoundingClientRect().right) < 1, "Weekly bar ends at last day at " + width);
            const hours = navRoot.querySelector(".tasktime-week-value").getBoundingClientRect();
            assert.ok(hours.right <= mix.left && hours.top >= cells()[0].getBoundingClientRect().top && hours.bottom <= mix.top + 1, "Hours under week number at " + width);
            assert.ok(cycleControls().scrollWidth <= cycleControls().clientWidth + 1, "Cycle controls overflow " + width);
            const overview = navRoot.querySelector(".tasktime-cycle-overview");
            assert.ok(overview.scrollWidth <= overview.clientWidth + 1, "Cycle overview overflow " + width);
            assert.ok(cycleControls().offsetHeight < 85, "Compact cycle controls at " + width);
            assert.ok(toolbar.scrollWidth <= toolbar.clientWidth + 1, "Cycle toolbar overflow " + width);
            const nav = toolbar.querySelector(".tasktime-cycle-nav");
            assert.ok(nav.scrollWidth <= nav.clientWidth + 1, "Cycle nav overflow " + width);
            assert.ok(cells()[0].getBoundingClientRect().width >= 24, "Cycle cell width " + width);
            assert.ok(cells()[7].getBoundingClientRect().top >= cells()[0].getBoundingClientRect().bottom);
            assert.ok(nav.querySelector(".tasktime-jump").clientWidth > 60, "Cycle range visible " + width);
            assert.equal(!!navRoot.querySelector(".tasktime-side-panel"), width >= 900);
            await cycleLayout("calendar");
            const months = navRoot.querySelector(".tasktime-cycle-calendar");
            assert.equal(cells().length, 84);
            assert.ok(months.scrollWidth <= months.clientWidth + 1, "Cycle calendar overflow " + width);
            assert.ok(cells()[0].getBoundingClientRect().width >= 24);
            await cycleLayout("grid");
          }
          body.addClass("is-mobile");
          try {
            for (const width of phoneWidths) {
              navRoot.style.minWidth = navRoot.style.maxWidth = width + "px";
              view.refresh();
              for (const el of [cycleControls(), navRoot.querySelector(".tasktime-clock-pane"), navRoot.querySelector(".tasktime-cycle-panel")]) {
                assert.ok(el.scrollWidth <= el.clientWidth + 1, "Mobile Cycle overflow at " + width);
              }
              assert.ok(cycleControls().querySelector(".tasktime-cycle-metric").offsetHeight >= 44);
              t.data.timeInsightsEnabled = true;
              view.refresh();
              const head = cycleRect(".tasktime-cycle-head");
              const hide = cycleRect(".tasktime-cycle-hide");
              const tabs = cycleRect(".tasktime-cycle-views");
              assert.ok(hide.left >= tabs.right && Math.abs(hide.right - head.right) < 3, "Hide at outer edge " + width);
              assert.ok(Math.abs(hide.top - tabs.top) < 5 && hide.height >= 44, "Hide alongside tabs " + width);
              assert.ok(cycleControls().scrollWidth <= cycleControls().clientWidth + 1, "Insights fits " + width);
              t.data.timeInsightsEnabled = false;
              for (const layout of ["calendar", "grid"]) {
                t.data.cycleLayout = layout;
                view.refresh();
                const pane = navRoot.querySelector(".tasktime-clock-pane");
                assert.ok(pane.scrollWidth <= pane.clientWidth + 1, layout + " overflow at " + width);
                assert.ok(Array.from(cells()).every(cell => cell.offsetHeight >= 44 && cell.offsetWidth >= 24));
                if (layout === "calendar") {
                  const labels = pane.querySelector(".tasktime-cycle-card-row");
                  assert.equal(getComputedStyle(labels).position, "sticky");
                  pane.scrollTop = 100;
                  const heading = pane.querySelector("h4").getBoundingClientRect();
                  assert.ok(labels.getBoundingClientRect().top >= heading.bottom - 1);
                  pane.scrollTop = 0;
                }
              }
            }
            assert.equal(navRoot.querySelector(".tasktime-side-panel"), null);
            assert.ok(cells()[0].getBoundingClientRect().height >= 44);
            const phoneRules = t.data.activityColors;
            const phonePlan = t.getPlan;
            try {
              t.data.activityColors = ["work", "work/calls", "work/meeting", "work/reading", "work/writing", "work/training"]
                .map(tag => ({ tag: "#task/" + tag, color: "#4789e6" }));
              t.getPlan = () => t.data.activityColors.map(({tag}, i) => ({ name: "Test " + tag, start: 480 + i * 60, duration: 30 }));
              view.cycleDisplay.metric = "weekly";
              for (const width of phoneWidths) {
                navRoot.style.minWidth = navRoot.style.maxWidth = width + "px";
                view.refresh();
                const legend = () => navRoot.querySelector(".tasktime-week-legend");
                legend().querySelector('[aria-expanded="false"]').click();
                legend().querySelector("button:last-child").click();
                await wait(60);
                const selected = legend().querySelector('[aria-pressed="true"]');
                const clear = legend().querySelector(".tasktime-all-categories");
                assert.ok(clear.offsetHeight >= 44 && selected.offsetHeight >= 44);
                assert.equal(getComputedStyle(clear).position, "sticky");
                assert.ok(selected.getBoundingClientRect().right <= legend().getBoundingClientRect().right + 1);
                const hours = cells()[0].querySelector(".tasktime-cycle-compact-hours");
                assert.equal(hours.textContent, "30m");
                assert.ok(hours.getBoundingClientRect().top >= cells()[0].firstElementChild.getBoundingClientRect().bottom);
                assert.ok(cells()[0].scrollWidth <= cells()[0].clientWidth + 1);
                const activePlan = t.getPlan;
                t.getPlan = () => [];
                view.refresh();
                assert.ok(legend().querySelector('[aria-pressed="true"]'));
                legend().querySelector(".tasktime-all-categories").click();
                t.getPlan = activePlan;
              }
              pass("Mobile Cycle filters, stacked hours and empty periods at five phone widths");
              t.data.categoryDepth = 5;
              t.data.activityColors = ["body", "body/exercise", "body/exercise/strength",
                "body/exercise/strength/upper", "body/exercise/strength/upper/chest"]
                .map(tag => ({ tag: "#task/" + tag, color: "#4789e6" }));
              for (const width of phoneWidths) {
                navRoot.style.minWidth = navRoot.style.maxWidth = width + "px";
                view.refresh();
                const legend = () => navRoot.querySelector(".tasktime-week-legend");
                for (const name of ["Body", "Exercise", "Strength", "Upper", "Chest"]) {
                  [...legend().querySelectorAll("button")].find(b => b.textContent.startsWith(name)).click();
                }
                assert.ok(navRoot.querySelector(".tasktime-week-value").textContent.includes("20%"));
                legend().querySelector(".tasktime-legend-up").click();
                assert.ok(legend().querySelector('[aria-pressed="true"]').textContent.startsWith("Strength"));
                legend().querySelector(".tasktime-all-categories").click();
              }
              t.data.categoryDepth = 2;
              pass("Mobile five-level weekly filtering and parent navigation");
              report("Checking mobile overview category rows");
              t.data.activityColors = ["work", "work/calls", "health"].map(tag => ({ tag: "#task/" + tag, color: "#4789e6" }));
              const display = view.cycleDisplay;
              const original = { metric: display.metric, selection: display.selection };
              display.metric = "categories";
              for (const width of phoneWidths) {
                navRoot.style.minWidth = navRoot.style.maxWidth = width + "px";
                for (const selection of [undefined, "week", "day"]) {
                  display.selection = selection;
                  view.refresh();
                  const overview = navRoot.querySelector(".tasktime-cycle-overview");
                  const section = overview.querySelector(".is-compact-distribution");
                  const rows = [...section.querySelectorAll(":scope > .tasktime-cycle-allocation")];
                  const parts = section.querySelector(".tasktime-allocation-strip").children;
                  assert.equal(parts.length, 2);
                  assert.ok(Math.abs(parts[0].offsetWidth - 2 * parts[1].offsetWidth) <= 2);
                  assert.deepEqual(rows.map(row => row.querySelector(".tasktime-cycle-share").textContent), ["67%", "33%"]);
                  const edges = selector => rows.map(row => row.querySelector(selector).getBoundingClientRect());
                  for (const selector of [".tasktime-cycle-category", ".tasktime-cycle-duration", ".tasktime-cycle-share"]) {
                    const [one, two] = edges(selector);
                    const edge = selector.endsWith("category") ? "left" : "right";
                    assert.ok(Math.abs(one[edge] - two[edge]) < 1, "Aligned " + selector + " at " + width);
                  }
                  const toggle = rows[0].querySelector("button");
                  // The earlier weekly filter test leaves Work expanded across layouts.
                  if (toggle.getAttribute("aria-expanded") === "true") toggle.click();
                  assert.equal(toggle.getAttribute("aria-expanded"), "false");
                  toggle.click();
                  assert.equal(toggle.getAttribute("aria-expanded"), "true");
                  assert.ok(section.querySelector(".tasktime-tree-body .tasktime-cycle-category").offsetHeight >= 44);
                  assert.ok(overview.scrollWidth <= overview.clientWidth + 1, JSON.stringify([width, selection,
                    overview.clientWidth, overview.scrollWidth, [...overview.querySelectorAll("*")].filter(el =>
                      el.getBoundingClientRect().right > overview.getBoundingClientRect().right + 1).slice(0, 4).map(el =>
                      [el.tagName, el.className, el.offsetWidth, el.textContent.slice(0, 35)])]));
                  toggle.click();
                }
              }
              Object.assign(display, original);
              pass("Cycle, week and day share aligned category totals, proportional strips and expandable children");
            } finally {
              t.data.activityColors = phoneRules;
              t.getPlan = phonePlan;
              view.refresh();
            }
            navRoot.querySelector(".tasktime-cycle-week").click();
            const weeks = navRoot.querySelector(".tasktime-cycle-week-picker");
            weeks.focus();
            weeks.selectedIndex = 1;
            weeks.dispatchEvent(new Event("change"));
            const replacement = navRoot.querySelector(".tasktime-cycle-week-picker");
            assert.equal(replacement.selectedIndex, 1);
            assert.notEqual(replacement.ownerDocument.activeElement, replacement);
            navRoot.querySelector('[aria-label="Clear selection"]').click();
            t.data.cycleLayout = "calendar";
            view.refresh();
            assert.ok(cells()[0].getBoundingClientRect().height >= 44);
            assert.ok(navRoot.querySelector(".tasktime-cycle-calendar"));
            t.data.cycleLayout = "grid";
          } finally {
            body.removeClass("is-mobile");
          }
          view.refresh();
          cells()[10].click();
          assert.equal(cells()[10].getAttribute("aria-pressed"), "true");
          const switchMode = name => cycleControls().querySelector('[data-tt-nav="cycle-' + name + '"]').click();
          assert.ok(!navRoot.querySelector(".tasktime-cycle-panel .tasktime-all-day"));
          switchMode("tasks");
          assert.equal(cells()[10].getAttribute("aria-pressed"), "true");
          assert.ok(navRoot.querySelector(".tasktime-cycle-panel .tasktime-all-day"));
          switchMode("overview");
          cells()[10].click();
          assert.match(navRoot.querySelector(".tasktime-cycle-panel-head h4").textContent, / – /);
          navRoot.querySelector(".tasktime-cycle-week").click();
          assert.equal(navRoot.querySelectorAll(".tasktime-week-task-day").length, 0);
          switchMode("tasks");
          assert.equal(navRoot.querySelector(".tasktime-cycle-week").getAttribute("aria-pressed"), "true");
          assert.equal(navRoot.querySelectorAll(".tasktime-week-task-day").length, 7);
          navRoot.querySelector('[aria-label="Collapse all days"]').click();
          assert.equal(navRoot.querySelectorAll(".tasktime-list-day-body[hidden]").length, 7);
          navRoot.querySelectorAll(".tasktime-list-day-toggle")[6].click();
          assert.equal(navRoot.querySelectorAll(".tasktime-list-day-body[hidden]").length, 6);
          navRoot.querySelector('[aria-label="Collapse all days"]').click();
          navRoot.querySelector('[aria-label="Expand all days"]').click();
          assert.equal(navRoot.querySelectorAll(".tasktime-list-day-body[hidden]").length, 0);
          navKey(navRoot.querySelector(".tasktime-cycle-week"), "Escape");
          assert.equal(navRoot.querySelector(".tasktime-cycle-week").getAttribute("aria-pressed"), "false", "Escape clears the week");
          assert.equal(navRoot.querySelectorAll(".tasktime-week-task-day").length, 0);
          assert.equal(navRoot.querySelector(".tasktime-cycle-mode-overview").getAttribute("aria-pressed"), "true");
          switchMode("overview");
          assert.match(navRoot.querySelector(".tasktime-cycle-panel-head h4").textContent, / – /);
          t.data.cycleWeeks = 6;
          view.refresh();
          assert.equal(cells().length, 42);
          assert.equal(navRoot.querySelector(".tasktime-period-name").textContent, "6 weeks");
          assert.equal(navRoot.querySelector(".tasktime-today").textContent, "Today");
          assert.equal(navRoot.querySelector(".tasktime-date-picker").value, view.date);
          const boundary = cells()[41].getAttribute("data-cycle-date");
          navRoot.querySelector(".tasktime-next-period").click();
          assert.equal(view.date, moment(boundary).add(1, "day").format("YYYY-MM-DD"));
          t.data.cyclePeriod = "month";
          for (const layout of ["grid", "calendar"]) {
            t.data.cycleLayout = layout;
            view.selectDate("2036-02-29");
            assert.equal(cells().length, 29);
            assert.equal(navRoot.querySelector(".tasktime-cycle-adjacent"), null);
            assert.equal(cells()[28].getAttribute("data-cycle-date"), "2036-02-29");
          }
          Object.assign(t.data, { cycleLayout: "grid", dayHoursEnabled: true, cycleRange: "calendar", hideOutsideHours: false });
          view.selectDate(day(1));
          const timer = navRoot.querySelector(".tasktime-hours-toggle");
          assert.ok(timer);
          timer.click();
          assert.equal(t.data.hideOutsideHours, true);
          navRoot.querySelector(".tasktime-hours-toggle").click();
          pass("Monthly date boundaries and day hours");
          t.data.cyclePeriod = "month";
          t.data.cycleLayout = "grid";
          view.selectDate("2036-02-29");
          assert.equal(cells().length, 29);
          t.data.cycleLayout = "calendar";
          view.refresh();
          assert.equal(navRoot.querySelectorAll(".tasktime-cycle-card").length, 1);
          assert.equal(cells().length, 29);
          navRoot.querySelector(".tasktime-next-period").click();
          assert.equal(view.date, "2036-03-29");
          assert.equal(cells().length, 31);
          t.data.cycleLayout = "grid";
          t.data.cyclePeriod = "year";
          view.selectDate("2036-02-29");
          assert.equal(cells().length, 366);
          assert.equal(navRoot.querySelector(".tasktime-date-label").textContent, "2036");
          t.data.cycleLayout = "calendar";
          view.refresh();
          assert.equal(navRoot.querySelectorAll(".tasktime-cycle-card").length, 12);
          assert.equal(cells().length, 366);
          for (const layout of ["calendar", "grid"]) {
            t.data.cycleLayout = layout;
            t.data.hideCycleWeekNumbers = true;
            view.refresh();
            assert.equal(navRoot.querySelector(".tasktime-cycle-week").getClientRects().length === 0 ||
              getComputedStyle(navRoot.querySelector(".tasktime-cycle-week")).visibility === "hidden", true);
            switchMode("tasks");
            assert.equal(navRoot.querySelector(".tasktime-cycle-scopes"), null);
            t.data.continuousCycleAgenda = true;
            view.refresh();
            const panel = navRoot.querySelector(".tasktime-cycle-panel");
            assert.equal(panel.querySelectorAll(".tasktime-cycle-agenda-day").length, 366);
            assert.ok(panel.querySelectorAll(".tasktime-task-list-header").length < 100);
            cells()[300].click();
            const current = navRoot.querySelector(".tasktime-cycle-panel");
            assert.equal(current.querySelector(".is-agenda-focus").dataset.agendaDate, cells()[300].dataset.cycleDate);
            const selectedHeading = current.querySelector(".is-agenda-focus").getBoundingClientRect();
            assert.ok(Math.abs(selectedHeading.top - current.getBoundingClientRect().top - current.clientTop) < 2, "Date jump aligns with the panel");
            current.scrollTop = 0;
            current.dispatchEvent(new Event("scroll"));
            assert.equal(view.date, "2036-01-01");
            assert.equal(cells()[0].getAttribute("aria-pressed"), "true");
            t.data.hideCycleWeekNumbers = false;
            view.refresh();
            navRoot.querySelector(".tasktime-cycle-week").click();
            assert.ok(navRoot.querySelector(".tasktime-cycle-week-picker"));
            assert.ok(navRoot.querySelector(".tasktime-week-task-day"));
            assert.ok(navRoot.querySelector(".tasktime-cycle-agenda-day"));
            t.data.continuousCycleAgenda = false;
            view.refresh();
            assert.ok(!navRoot.querySelector(".tasktime-cycle-agenda-day"));
            view.selectDate("2036-02-29");
            switchMode("overview");
          }
          t.data.hideCycleWeekNumbers = false;
          pass("Cycle progressive agenda and hidden week numbers in both layouts");
          t.data.cycleLayout = "grid";
          t.data.cyclePeriod = "quarter";
          view.selectDate("2036-02-29");
          assert.equal(cells().length, 91);
          navRoot.querySelector(".tasktime-next-period").click();
          assert.equal(view.date, "2036-04-01");
          navRoot.querySelector(".tasktime-cycle-week").click();
          assert.equal(view.mode, "cycle");
          navRoot.querySelector(".tasktime-cycle-open").click();
          assert.equal(view.mode, "week");
          view.showPlanner("cycle");
          t.data.timeInsightsEnabled = true;
          view.selectDate("2020-03-15");
          navRoot.style.minWidth = navRoot.style.maxWidth = "320px";
          view.refresh();
          assert.ok(navRoot.querySelector('[data-tt-nav="insights"] svg'), "Insights chart icon");
          navRoot.querySelector('[data-tt-nav="cycle-insights"]').click();
          assert.equal(navRoot.querySelector(".tasktime-cycle-mode-insights").getAttribute("aria-pressed"), "true");
          await until(() => navRoot.querySelector(".tasktime-insight-cards"));
          const insights = navRoot.querySelector(".tasktime-insights");
          assert.ok(insights.scrollWidth <= insights.clientWidth + 1, "Cycle insights overflow");
          const oldRange = insights.querySelector(".tasktime-insight-range").textContent;
          const insightControl = key => navRoot.querySelector('[data-tt-nav="insight-' + key + '"]');
          const compareWith = value => {
            const select = insightControl("compare");
            select.value = value;
            select.dispatchEvent(new Event("change"));
          };
          compareWith("custom");
          assert.equal(insightControl("compare").selectedOptions[0].textContent, "Choose cycle");
          assert.ok(insightControl("date"));
          compareWith("range");
          assert.equal(insightControl("date"), null);
          const oldPlan = t.getPlan;
          try {
            t.getPlan = date => date.endsWith("-03") ? [
              { id: "work", name: "Write #work", start: 540, duration: 90 },
              { id: "other", name: "Lunch", start: 750, duration: 45, plainBullet: true },
            ] : [];
            for (const mobile of [false, true]) {
              body.classList.toggle("is-mobile", mobile);
              const setDate = (key, value) => {
                const field = insightControl(key);
                field.value = value;
                field.dispatchEvent(new Event("input"));
              };
              setDate("start", "2019-12-05");
              setDate("end", "2019-12-03");
              insightControl("apply").click();
              assert.ok(navRoot.querySelector(".tasktime-insight-error").textContent);
              const first = mobile ? "2019-12-02" : "2019-12-03";
              setDate("start", first);
              insightControl("apply").click();
              await until(() => navRoot.querySelector(".tasktime-insight-daily"));
              assert.equal(insightControl("history").getAttribute("aria-expanded"), "false");
              insightControl("history").click();
              await until(() => insightControl("point-5"));
              assert.equal(navRoot.querySelectorAll(".tasktime-trend-bar").length, 6);
              insightControl("point-0").click();
              assert.equal(insightControl("point-0").getAttribute("aria-pressed"), "true");
              for (const width of mobile ? phoneWidths : [280, 320, 390, 540, 760, 1100]) {
                navRoot.style.minWidth = navRoot.style.maxWidth = width + "px";
                view.refresh();
                assert.equal(insightControl("start").value, first);
                assert.equal(insightControl("end").value, "2019-12-03");
                if (mobile) assert.ok(insightControl("apply").offsetHeight >= 44);
                assert.equal(navRoot.querySelectorAll(".tasktime-insight-cards > div").length, 3);
                assert.equal(navRoot.querySelectorAll(".tasktime-insight-track").length, 2);
                insightControl("capacity").click();
                assert.ok(navRoot.querySelector(".tasktime-insight-details"));
                insightControl("row-0").click();
                assert.ok(navRoot.querySelector(".tasktime-insight-list"));
                assert.ok(navRoot.querySelector(".tasktime-observations"));
                assert.ok(insightControl("point-0").offsetHeight >= 44);
                for (const el of navRoot.querySelectorAll(".tasktime-insights, .tasktime-insight-row, .tasktime-insight-heading, .tasktime-insight-cards, .tasktime-insight-dates, .tasktime-insight-pair, .tasktime-trend, .tasktime-history")) {
                  assert.ok(el.scrollWidth <= el.clientWidth + 1, "Insights overflow " + width + " " + el.className);
                }
                if (mobile) assert.ok(insightControl("row-0").offsetHeight >= 44);
                insightControl("row-0").click();
                insightControl("capacity").click();
              }
              insightControl("history").click();
            }
            pass("Time Insights history, observations, summary, strips and drill-down at six desktop and five mobile widths");
          } finally {
            t.getPlan = oldPlan;
            body.removeClass("is-mobile");
            navRoot.style.minWidth = navRoot.style.maxWidth = "320px";
            view.refresh();
          }
          body.addClass("is-mobile");
          try {
            for (const unit of ["percent", "blocks", "hours"]) {
              const picker = navRoot.querySelector('[data-tt-nav="insight-unit"]');
              picker.focus();
              picker.value = unit;
              picker.dispatchEvent(new Event("change"));
              const next = navRoot.querySelector('[data-tt-nav="insight-unit"]');
              assert.equal(next.value, unit);
              assert.notEqual(next.ownerDocument.activeElement, next, "Do not reopen the units picker");
            }
          } finally { body.removeClass("is-mobile"); }
          navRoot.querySelector(".tasktime-previous-period").click();
          await until(() => navRoot.querySelector(".tasktime-insight-cards"));
          assert.notEqual(navRoot.querySelector(".tasktime-insight-range").textContent, oldRange);
          navRoot.querySelector('[data-tt-nav="insight-close"]').click();
          assert.equal(navRoot.querySelector(".tasktime-insights"), null);
          for (const mode of ["week", "day"]) {
            navRoot.querySelector('[data-tt-nav="cycle"]').click();
            navRoot.querySelector('[data-tt-nav="insights"]').click();
            assert.ok(navRoot.querySelector(".tasktime-insights"));
            navRoot.querySelector('[data-tt-nav="' + mode + '"]').click();
            assert.equal(view.mode, mode);
            assert.equal(navRoot.querySelector(".tasktime-insights"), null);
            assert.equal(navRoot.querySelector('[data-tt-nav="insights"]'), null);
          }
          t.data.timeInsightsEnabled = false;
          view.showPlanner("cycle");
          pass("Read-only historical Time Insights restricted to Cycle");
          t.data.cycleEnabled = false;
          view.refresh();
          assert.equal(view.mode, "week");
          assert.equal(navRoot.querySelector('[data-tt-nav="cycle"]'), null);
          await wait(200);
          assert.deepEqual(files(), before);
        } finally {
          Object.assign(t.data, previous);
          navRoot.style.cssText = css;
          view.mode = "cycle";
          view.selectDate(day(1));
        }
        pass("Cycle view at sidebar and desktop widths, date selection and quarter navigation");
      }
      report("Checking block appearance and activity highlights");
      const originalPlan = t.getPlan;
      const savedAppearance = { activityColorsEnabled: t.data.activityColorsEnabled, blockSpacing: t.data.blockSpacing,
        blockDensity: t.data.blockDensity, blockShape: t.data.blockShape };
      try {
        t.getPlan = date => date === day(1) ? [
          { id: "focus", name: "Focus #task/work", start: 480, duration: 30, children: [
            { text: "Review [[Folder/Brief|Brief]]", checked: true, line: 1, depth: 0, marker: "-" },
            { text: "Notes", line: 2, depth: 0, marker: "-" },
          ] },
          { id: "walk", name: "Walk #task/health", start: 520, duration: 10, plainBullet: true },
        ] : [];
        Object.assign(t.data, { blockSpacing: 6, blockDensity: "roomy", blockShape: "rectangle" });
        view.showPlanner("day-blocks");
        view.selectDate(day(1));
        const root = view.contentEl;
        assert.ok(!root.querySelector(".tasktime-activity-legend"));
        t.data.activityColorsEnabled = true;
        view.refresh();
        const label = root.querySelector(".tasktime-block-label");
        const tile = label.closest("button");
        assert.ok(label.getBoundingClientRect().width > tile.getBoundingClientRect().width * 2.8);
        assert.equal(getComputedStyle(label).pointerEvents, "none");
        const chip = root.querySelector(".tasktime-activity-legend button[aria-pressed]");
        assert.equal(chip.textContent, "Work · 30m");
        assert.equal(chip.getAttribute("aria-label"), "Work · 30m");
        const legend = chip.parentElement;
        assert.ok(legend.getBoundingClientRect().bottom <= root.querySelector(".tasktime-block-grid").getBoundingClientRect().top);
        legend.style.maxWidth = "280px";
        assert.equal(getComputedStyle(chip.querySelector(".tasktime-legend-time")).display, "none");
        assert.ok(legend.scrollWidth <= legend.clientWidth + 1);
        chip.click();
        assert.ok(root.querySelector(".tasktime-block-event.is-muted-activity"));
        assert.equal(chip.getAttribute("aria-pressed"), "true");
        assert.ok(chip.querySelector(".tasktime-legend-time").offsetWidth > 0);
        view.refresh();
        assert.ok(root.querySelector(".tasktime-block-event.is-muted-activity"));
        root.querySelector(".tasktime-activity-legend button[aria-pressed]").click();
        assert.ok(!root.querySelector(".is-muted-activity"));
        const priorRules = t.data.activityColors;
        const priorPlan = t.getPlan;
        try {
          t.data.activityColors = [...priorRules, { tag: "#task/work/calls", color: "#4789e6" }];
          t.getPlan = date => date === day(1) ? [...priorPlan(date), { id: "call", name: "Sync #task/work/calls", start: 600, duration: 30 }] : [];
          for (const layout of ["day-blocks", "week-list"]) {
            view.showPlanner(layout);
            view.selectDate(day(1));
            const parent = root.querySelector('.tasktime-activity-legend button[aria-expanded="false"]');
            const child = root.querySelector('.tasktime-activity-legend button[aria-label="Calls · 30m"]');
            assert.ok(child.hidden);
            parent.click();
            assert.ok(!child.hidden);
            child.click();
            assert.equal(child.getAttribute("aria-pressed"), "true");
            if (layout === "week-list") {
              assert.ok(root.querySelector(".tasktime-item.is-category-hidden"));
              assert.ok(root.querySelector(".tasktime-item:not(.is-category-hidden)").textContent.includes("Sync"));
            }
            child.click();
            assert.ok(child.hidden);
            assert.ok(!root.querySelector(".is-category-hidden"));
          }
        } finally { t.data.activityColors = priorRules; t.getPlan = priorPlan; view.showPlanner("day-blocks"); view.refresh(); }
        report("Checking linked Blocks and tooltip navigation");
        const originalOpenLink = t.openTaskLink;
        const visits = [];
        try {
          t.openTaskLink = (target, newLeaf, date) => visits.push([target, newLeaf, date]);
          t.getPlan = date => date === day(1) ? [{ id: "link", name: "Read [[Books/Plan|Plan]]", start: 600, duration: 60 }] : [];
          for (const layout of ["day-blocks", "week-blocks"]) {
            view.showPlanner(layout);
            view.selectDate(day(1));
            view.refresh();
            const button = root.querySelector(".tasktime-block-task");
            const link = button.querySelector(".tasktime-task-link");
            assert.equal(link?.textContent, "Plan", layout);
            assert.equal(getComputedStyle(link).pointerEvents, "auto");
            link.click();
            assert.deepEqual(visits.at(-1), ["Books/Plan", false, day(1)]);
            button.dispatchEvent(new MouseEvent("mouseenter"));
            const popup = root.ownerDocument.querySelector(".tasktime-task-tooltip");
            button.dispatchEvent(new MouseEvent("mouseleave", { relatedTarget: popup }));
            popup.dispatchEvent(new MouseEvent("mouseenter"));
            assert.ok(!popup.textContent.includes("[["));
            popup.querySelector(".tasktime-task-link").dispatchEvent(new MouseEvent("click", { bubbles: true, ctrlKey: true }));
            assert.deepEqual(visits.at(-1), ["Books/Plan", true, day(1)]);
            popup.dispatchEvent(new MouseEvent("mouseleave"));
          }
        } finally { t.openTaskLink = originalOpenLink; t.getPlan = priorPlan; view.refresh(); }
        pass("Day and Week Blocks links and tooltip targets");
        report("Checking activity colors across planner layouts");
        const oldOverrides = t.data.activityDisplayOverrides;
        t.data.activityDisplayOverrides = { lists: { showBlockTags: true, showBlockEventDiamond: true, blockLabelMode: "both", blockTaskStatus: "completed", softenCompletedBlocks: true, strikeCompletedTitles: false } };
        for (const [mode, selectors] of [
          ["day-timeline", [".tasktime-seg", ".tasktime-bar"]],
          ["day-vertical", [".tasktime-week-block"]],
          ["week-vertical", [".tasktime-week-block"]],
          ["week-horizontal", [".tasktime-bar"]],
          ["week-list", [".tasktime-item"]],
          ["month", [".tasktime-item"]],
        ]) {
          view.showPlanner(mode);
          view.selectDate(day(1));
          if (mode !== "week-list" && mode !== "month") {
            const legends = root.querySelectorAll(".tasktime-activity-legend");
            assert.equal(legends.length, 1, mode);
            const work = legends[0].querySelector("button[aria-pressed]");
            assert.equal(work.textContent, "Work · 30m");
            work.click();
            for (const selector of selectors) {
              assert.ok(root.querySelector(selector + ".is-event.is-muted-activity"), mode + selector);
              assert.ok(!root.querySelector(selector + ".is-muted-activity:not(.is-event)"));
            }
            view.refresh();
            assert.ok(root.querySelector(".is-event.is-muted-activity"));
            root.querySelector(".tasktime-activity-legend button[aria-pressed]").click();
            assert.ok(!root.querySelector(".is-muted-activity"));
          }
          for (const selector of selectors) {
            const task = root.querySelector(selector + ".tasktime-tinted:not(.is-event)");
            const event = root.querySelector(selector + ".tasktime-tinted.is-event");
            assert.equal(task?.style.getPropertyValue("--tt-tint"), "#4789e6", mode + selector);
            assert.equal(event?.style.getPropertyValue("--tt-tint"), "#26976c", mode + selector + " event");
            if (selector === ".tasktime-item") {
              assert.equal(task.querySelector(".tasktime-category-chip")?.textContent, "Work");
              assert.ok(task.querySelector(".tasktime-completion"));
              assert.ok(event.querySelector(".tasktime-event-marker"));
              assert.ok(!event.querySelector(".tasktime-completion"));
              const toggle = task.querySelector(".tasktime-children-toggle");
              assert.match(toggle.textContent, /1\/1/);
              toggle.click();
              assert.equal(toggle.getAttribute("aria-expanded"), "false");
              toggle.click();
            } else {
              const popup = () => root.ownerDocument.querySelector(".tasktime-task-tooltip");
              task.dispatchEvent(new MouseEvent("mouseenter"));
              assert.equal(popup()?.querySelector(".tasktime-tooltip-kind").textContent, "Task");
              assert.equal(popup().querySelector(".tasktime-category-chip").textContent, "Work");
              assert.equal(popup().querySelector(".tasktime-tooltip-summary").textContent, "1/1 complete");
              assert.equal(popup().querySelector(".tasktime-tooltip-child").textContent, "☑ Review Brief");
              task.dispatchEvent(new MouseEvent("mouseleave"));
              assert.ok(!popup());
              event.dispatchEvent(new MouseEvent("mouseenter", { buttons: 1 }));
              assert.ok(!popup());
              event.dispatchEvent(new MouseEvent("mouseenter"));
              assert.equal(popup()?.querySelector(".tasktime-tooltip-kind").textContent, "Event");
              root.ownerDocument.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
              assert.ok(!popup());
            }
            if (selector === ".tasktime-seg") assert.equal(getComputedStyle(event).fill, "rgb(38, 151, 108)");
            else assert.equal(getComputedStyle(task).borderInlineStartColor, "rgb(71, 137, 230)", mode + selector);
          }
        }
        t.data.activityDisplayOverrides = oldOverrides;
        assert.equal(root.querySelectorAll(".tasktime-cycle-dots span").length, 2);
        t.data.showPlannerTooltips = false;
        view.refresh();
        const quietEntry = root.querySelector(".tasktime-cycle-cell");
        quietEntry.dispatchEvent(new MouseEvent("mouseenter"));
        assert.ok(!root.ownerDocument.querySelector(".tasktime-task-tooltip"));
        assert.ok(quietEntry.getAttribute("aria-label"));
        assert.ok(!root.querySelector("[title]"));
        t.data.showPlannerTooltips = true;
        t.data.activityColorsEnabled = false;
        view.refresh();
        assert.ok(!root.querySelector(".tasktime-tinted"));
        const markers = root.querySelectorAll(".tasktime-cycle-dots span");
        assert.equal(markers.length, 1);
        assert.equal(markers[0].style.getPropertyValue("--tt-dot"), "var(--text-muted)");
        t.data.activityColorsEnabled = true;
        view.showPlanner("day-blocks");
        view.selectDate(day(1));
        pass("Tag colors on the Clock, timelines, list, Cycle month dots and agenda");
        const firstText = element => {
          const range = element.ownerDocument.createRange();
          range.setStart(element.firstChild, 0);
          range.setEnd(element.firstChild, 1);
          return range.getBoundingClientRect();
        };
        t.getPlan = date => date === day(1) ? [{ id: "day-label", name: "Plan", start: 480, duration: 20 }] : [];
        view.refresh();
        const dayLabel = root.querySelector(".tasktime-block-label");
        assert.equal(dayLabel.closest(".tasktime-block-content").style.getPropertyValue("--tt-run"), "2");
        assert.ok(Math.abs(firstText(dayLabel).left - dayLabel.closest("button").getBoundingClientRect().left) < 8);
        t.getPlan = date => date === day(1) ? [
          { id: "week-label", name: "Long scheduled activity ".repeat(20), start: 480, duration: 120 },
          { id: "neighbor", name: "Next", start: 600, duration: 60 },
        ] : [];
        view.showPlanner("week-blocks");
        view.selectDate(day(1));
        view.refresh();
        const [weekLabel, neighbor] = root.querySelectorAll(".tasktime-block-label");
        const first = weekLabel.closest("button").getBoundingClientRect();
        assert.equal(weekLabel.closest(".tasktime-block-content").style.getPropertyValue("--tt-run"), "2");
        assert.ok(Math.abs(firstText(weekLabel).top - first.top) < 8);
        assert.ok(weekLabel.getBoundingClientRect().bottom > first.bottom);
        assert.ok(weekLabel.getBoundingClientRect().bottom <= neighbor.closest("button").getBoundingClientRect().top);
        assert.equal(getComputedStyle(weekLabel).pointerEvents, "none");
        assert.ok(weekLabel.closest("button").classList.contains("joins-next"));
        assert.equal(root.querySelectorAll(".joins-previous").length, 1);
        const savedColors = t.data.activityColors;
        try {
          t.data.activityColors = [{ tag: "#work", color: "#4080c0", icon: "lucide-star" }];
          t.getPlan = date => date === day(1) ? [
            { id: "half", name: "Review #work", start: 510, duration: 60 },
            { id: "short", name: "Standup #work", start: 620, duration: 10, plainBullet: true },
          ] : [];
          view.refresh();
          const [half, short] = root.querySelectorAll(".tasktime-block-content");
          for (const box of [half, short]) {
            const icon = box.querySelector(".tasktime-category-icon").getBoundingClientRect();
            const area = box.getBoundingClientRect();
            if (area.height < 10 || area.width < 12) assert.equal(icon.height, 0);
            else assert.ok(icon.height > 0 && icon.top >= area.top - 1 && icon.bottom <= area.bottom + 1);
          }
          assert.equal(getComputedStyle(short.querySelector(".tasktime-block-label")).fontSize, "0px");
          assert.ok(short.closest("button").getAttribute("aria-label").includes("Standup"));
          view.showPlanner("day-timeline");
          view.selectDate(day(1));
          const clockIcon = root.querySelector(".tt-clock-label svg.tt-clock-symbol");
          assert.ok(clockIcon && clockIcon.getBBox().width <= 16);
          assert.equal(getComputedStyle(clockIcon).pointerEvents, "none");
          const previousStyle = root.style.cssText;
          const wasMobile = document.body.classList.contains("is-mobile");
          try {
            for (const mobile of [true, false]) {
              document.body.classList.toggle("is-mobile", mobile);
              for (const width of mobile ? phoneWidths : [320, 760, 1100]) {
                root.style.minWidth = root.style.maxWidth = width + "px";
                for (const [layout, selector] of [["day-vertical", ".tasktime-week-block-name"], ["week-horizontal", ".tasktime-bar-name"], ["week-list", ".tasktime-item-name"]]) {
                  view.showPlanner(layout);
                  view.selectDate(day(1));
                  const entry = root.querySelector(selector + " .tasktime-category-icon");
                  assert.ok(entry && entry.getBoundingClientRect().width > 0, layout + " icon at " + width);
                }
              }
            }
          } finally {
            root.style.cssText = previousStyle;
            document.body.classList.toggle("is-mobile", wasMobile);
            view.showPlanner("week-blocks");
          }
          pass("Shared icons across mobile and desktop calendars and lists");
          pass("Partial Week fills contain their icons and compact labels retain accessible titles");
        } finally { t.data.activityColors = savedColors; }
        report("Checking proportional blocks, gap targets and real overlaps");
        const savedBlocks = t.data.blockDurations, savedMinimal = t.data.enableMinimalBlocks;
        try {
          t.data.blockDurations = { day: 60, week: 60 };
          t.data.enableMinimalBlocks = true;
          t.getPlan = date => date === day(1) ? [
            { id: "first", name: "Plan", start: 480, duration: 20 },
            { id: "second", name: "Rest", start: 500, duration: 30, plainBullet: true },
            { id: "third", name: "Draft", start: 540, duration: 60 },
            { id: "fourth", name: "Call", start: 550, duration: 20 },
          ] : [];
          for (const mobile of [false, true]) {
            document.body.classList.toggle("is-mobile", mobile);
            for (const week of [false, true]) for (const minimal of [false, true]) {
              view.showPlanner(week ? "week-blocks" : "day-blocks");
              view.selectDate(day(1));
              view.minimalBlocks = minimal;
              view.refresh();
              const tile = root.querySelector(".tasktime-block-task").parentElement;
              tile.scrollIntoView({ block: "center", inline: "center" });
              const bounds = tile.getBoundingClientRect();
              const along = week ? "height" : "width", cross = week ? "width" : "height";
              const pieces = [...tile.querySelectorAll("button")];
              assert.equal(pieces.length, 3);
              pieces.forEach((piece, i) => {
                const r = piece.getBoundingClientRect();
                assert.ok(Math.abs(r[along] - bounds[along] * [20, 30, 10][i] / 60) < 1);
                assert.ok(Math.abs(r[cross] - bounds[cross]) < 1);
                const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
                assert.ok(piece.contains(hit), [mobile, week, minimal, i, hit?.className].join(" "));
              });
              assert.ok(pieces[2].matches(".tasktime-block-remainder:enabled"));
              const lanes = tile.nextElementSibling.querySelectorAll(".has-lane");
              assert.equal(lanes.length, 2);
              for (const el of lanes) assert.ok(Math.abs(el.getBoundingClientRect()[cross] - bounds[cross] / 2) < 1);
            }
          }
          pass("Day and Week proportional splits and free hit targets on desktop and simulated mobile, including Minimal Blocks");
        } finally {
          document.body.classList.remove("is-mobile");
          view.minimalBlocks = false;
          t.data.enableMinimalBlocks = savedMinimal;
          t.data.blockDurations = savedBlocks;
        }
        report("Checking overlapping activity lanes and calendar headers");
        t.getPlan = date => date === day(1) ? [
          { id: "one", name: "One", start: 540, duration: 60 },
          { id: "two", name: "Two", start: 550, duration: 30 },
        ] : [];
        for (const mode of ["day-vertical", "week-vertical", "day-timeline", "week-horizontal"]) {
          view.showPlanner(mode);
          view.selectDate(day(1));
          view.refresh();
          const vertical = mode.endsWith("vertical");
          const lanes = root.querySelectorAll(vertical ? ".tasktime-week-block.has-lane" : ".tasktime-bar.has-lane");
          assert.equal(lanes.length, 2, mode);
          const [a, b] = [...lanes].map(node => node.getBoundingClientRect());
          assert.ok(a.width && a.height && b.width && b.height, mode);
          assert.ok(vertical ? a.right <= b.left : a.bottom <= b.top, mode);
          if (mode === "week-vertical") {
            const headers = root.querySelectorAll(".tasktime-week-head .tasktime-week-day");
            const cols = root.querySelectorAll(".tasktime-week-col");
            assert.equal(headers.length, cols.length);
            headers.forEach((cell, i) => assert.ok(Math.abs(cell.getBoundingClientRect().left - cols[i].getBoundingClientRect().left) < 2));
            assert.equal(getComputedStyle(root.querySelector(".tasktime-week-head")).position, "sticky");
          }
          if (mode === "week-horizontal") {
            assert.equal(getComputedStyle(root.querySelector(".tasktime-week-horizontal-heading")).position, "sticky");
            const rows = root.querySelectorAll(".tasktime-week-row");
            assert.equal(new Set([...rows].map(row => row.offsetHeight)).size, 1);
          }
        }
        pass("Calendar overlap lanes, aligned columns, sticky rulers and uniform rows");
      } finally { t.getPlan = originalPlan; Object.assign(t.data, savedAppearance); }
      pass("First-tile label placement, bounded expansion and activity legend across refresh");
      checkBlockShading(t, view, day(1));
      pass("Only empty Day and Week blocks receive outside-hours shading");
      report("Testing block gestures");
      const originalShape = t.data.blockShape;
      const originalMove = t.moveActivityToDay;
      const moves = [];
      t.moveActivityToDay = async (...args) => { moves.push(args); return true; };
      try {
        for (const weekly of [false, true]) {
          t.data.blockShape = weekly ? "circle" : "square";
          view.showPlanner(weekly ? "week-blocks" : "day-blocks");
          view.selectDate(day(1));
          await t.syncDays(dates);
          view.refresh();
          const root = view.contentEl;
          // Let pane layout and resize observers settle before caching drag targets.
          // A fully occluded macOS test window may suspend animation frames indefinitely.
          await Promise.race([new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))), wait(250)]);
          const source = root.querySelector(".tasktime-block-task");
          assert.ok(source, JSON.stringify({ date: view.date, mode: view.mode, layout: t.data.dayLayout, count: plan(1).length, visible: view.contentEl.textContent.slice(0, 150) }));
          const tile = source.closest(".tasktime-block-tile");
          const bounds = tile.getBoundingClientRect();
          assert.ok(bounds.width > 0 && Math.abs(bounds.width - bounds.height) < 1, t.data.blockShape);
          assert.equal(getComputedStyle(tile).borderTopLeftRadius, weekly ? "50%" : "16%");
          if (source.classList.contains("is-partial")) {
            // Clip all slices to one shared silhouette, leaving their interior seam straight.
            assert.equal(getComputedStyle(tile).overflow, "hidden");
            assert.equal(getComputedStyle(source).borderTopLeftRadius, "0px");
            assert.ok(tile.querySelector(".tasktime-block-remainder"));
          } else assert.equal(getComputedStyle(source).borderTopLeftRadius, getComputedStyle(tile).borderTopLeftRadius);
          const shaped = root.querySelector(".has-shaped-blocks");
          const blockGrid = shaped.querySelector(".tasktime-block-grid");
          const middleX = el => el.getBoundingClientRect().left + el.getBoundingClientRect().width / 2;
          assert.ok(Math.abs(middleX(shaped) - middleX(blockGrid)) < 1);
          assert.ok(blockGrid.offsetWidth <= parseFloat(shaped.style.getPropertyValue("--tt-shaped-width")) + 1);
          const column = source.closest(".tasktime-block-column");
          const next = weekly ? column.nextElementSibling : column;
          const body = root.querySelector(".tasktime-block-grid");
          report("Checking " + (weekly ? "Week" : "Day") + " Blocks keyboard and gestures");
          source.focus({ preventScroll: true });
          source.dispatchEvent(new KeyboardEvent("keydown", { bubbles: true, cancelable: true, key: weekly ? "ArrowDown" : "ArrowRight" }));
          assert.ok(body.ownerDocument.activeElement.closest(".tasktime-block-tile") === tile.nextElementSibling, "Focus moves to the next block");
          body.ownerDocument.activeElement.blur();
          body.scrollTop = source.getBoundingClientRect().top - body.getBoundingClientRect().top + body.scrollTop - 55;
          const pointer = (type, button, edge = false) => {
            const rect = button.getBoundingClientRect();
            const x = edge && !weekly ? rect.right - 2 : rect.left + rect.width / 2;
            const y = edge && weekly ? rect.bottom - 2 : rect.top + rect.height / 2;
            const event = new PointerEvent(type, { pointerId: 28, pointerType: weekly ? "touch" : "mouse",
              isPrimary: true, clientX: x, clientY: y, bubbles: true, cancelable: true });
            (type === "pointerdown" ? button : root.ownerDocument).dispatchEvent(event);
          };
          for (const resize of [false, true]) {
            const button = resize && !weekly ? column.children[50].querySelector("button") : source;
            const dest = (resize ? column : next).children[weekly ? 9 : 52].querySelector("button");
            pointer("pointerdown", button, resize);
            if (weekly) {
              if (resize) view.refresh();
              assert.ok(button.isConnected, "The pending touch survives planner refresh");
              await until(() => body.classList.contains("is-block-dragging"));
            }
            pointer("pointermove", dest);
            const box = dest.getBoundingClientRect();
            const hit = root.ownerDocument.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2);
            assert.ok(root.querySelector(".is-block-preview"), "Block preview " + JSON.stringify({
              weekly, resize, connected: dest.isConnected, hit: hit?.className, box: box.toJSON(),
              body: body.getBoundingClientRect().toJSON(), error: root.ownerDocument.querySelector(".is-invalid-preview")?.textContent
            }));
            pointer("pointerup", dest);
            assert.ok(!root.querySelector(".is-block-preview"));
            const result = moves.shift();
            assert.ok(result, "Gesture reached the move service");
            assert.deepEqual(result.slice(2), [weekly && !resize ? day(2) : day(1),
              resize ? 480 : weekly ? 540 : 520, resize ? (weekly ? 120 : 50) : 30]);
          }
        }
      } finally { t.moveActivityToDay = originalMove; t.data.blockShape = originalShape; }
      pass("Block move and resize previews and service arguments with mouse and simulated touch");
      report("Selecting two hours in the calendar");
      for (const mode of ["day-blocks", "week-blocks", "day-vertical", "day-timeline", "week-vertical", "week-horizontal", "day-clock"]) {
        view.showPlanner(mode);
        view.selectDate(day(1));
        const clock = mode === "day-clock";
        const vertical = mode.endsWith("vertical");
        const blocks = mode.endsWith("blocks");
        const selector = blocks ? ".tasktime-block-column" : clock ? ".tasktime-seg.is-empty" : vertical ? ".tasktime-week-col" : ".tasktime-tl-track";
        await until(() => view.contentEl.querySelector(selector)?.getBoundingClientRect().width);
        const surface = view.contentEl.querySelector(selector);
        if (blocks) {
          const icon = view.contentEl.querySelector(".tasktime-layout-picker svg");
          assert.ok(icon?.getBoundingClientRect().width, mode + " layout icon");
          assert.equal(surface.querySelector(".tasktime-block-free").textContent, "");
        }
        const doc = surface.ownerDocument;
        const rect = (clock ? surface.ownerSVGElement : surface).getBoundingClientRect();
        const send = (type, hour) => {
          if (blocks) {
            const perHour = mode === "day-blocks" ? 6 : 1;
            const target = surface.children[hour * perHour - (hour === 6 ? 1 : 0)].querySelector("button");
            const tile = target.getBoundingClientRect();
            assert.ok(tile.width > 0 && tile.height > 0);
            (type === "pointerdown" ? target : doc).dispatchEvent(new PointerEvent(type, {
              bubbles: true, cancelable: true, pointerId: 17, isPrimary: true, pointerType: "mouse",
              clientX: tile.left + tile.width / 2, clientY: tile.top + tile.height / 2,
            }));
            return;
          }
          const angle = hour * Math.PI / 6;
          const x = clock ? 0.5 + 0.41 * Math.sin(angle) : vertical ? 0.5 : hour / 24;
          const y = clock ? 0.5 - 0.41 * Math.cos(angle) : vertical ? hour / 24 : 0.5;
          (type === "pointerdown" ? surface : doc).dispatchEvent(new PointerEvent(type, {
            bubbles: true, cancelable: true, pointerId: 17, isPrimary: true, pointerType: "mouse",
            clientX: rect.left + rect.width * x, clientY: rect.top + rect.height * y,
          }));
        };
        send("pointerdown", 4);
        send("pointermove", 6);
        assert.ok(view.contentEl.querySelector(blocks ? ".tasktime-block-tile.is-selected" : clock ? ".tasktime-selection-arc" : ".tasktime-selection"), mode);
        send("pointerup", 6);
        await until(() => modal?.contentEl.querySelector('input[type="time"]'));
        view.refresh();
        assert.ok(view.contentEl.querySelector(blocks ? ".tasktime-block-tile.is-selected" : clock ? ".tasktime-selection-arc" : ".tasktime-selection"), mode + " preview behind editor");
        assert.equal(modal.contentEl.querySelector('input[type="time"]').value, "04:00", mode);
        assert.equal(modal.contentEl.querySelector('input[type="number"]').value, "120", mode);
        const when = modal.contentEl.querySelector(".tasktime-editor-when");
        assert.equal(when.open, false, mode);
        assert.match(when.querySelector("summary").textContent, /4:00.*6:00.*2hr/);
        assert.equal(modal.contentEl.querySelector(".tasktime-editor-children").open, false);
        when.querySelector("summary").click();
        assert.ok(when.querySelector('input[type="time"]').isShown());
        await click("Cancel");
        await until(() => !view.contentEl.querySelector(".tasktime-selection, .tasktime-selection-arc, .tasktime-block-tile.is-selected"));
      }
      assert.deepEqual(files(), ["Rules.md"]);
      pass("All seven calendar layouts preview two hours and prefill the task dialog without writing notes");
      const move = () => t.saveActivityEdit(day(4), day(6), { ...plan(4)[0], name: "Moved", start: 660, done: true });
      let saving = move();
      await click("Cancel");
      assert.equal(await saving, false);
      assert.deepEqual(files(), ["Rules.md"]);
      saving = move();
      await click("Create note and continue");
      assert.ok(await saving);
      await until(() => files().includes(target));
      assert.ok(!(await read(target)).includes("tasktime:repeat="));
      await until(async () => (await read("Rules.md")).includes("generated: " + day(4)));
      const saved = await read(target);
      assert.match(saved, /\[x\].*Moved/);
      assert.ok(saved.includes("- [ ] Read"));
      pass("Canceled and confirmed move via " + folder);
      report("Copying blocks and undoing schedule changes");
      view.showPlanner("day-blocks");
      view.selectDate(day(6));
      await t.syncDay(day(6));
      view.refresh();
      const scheduled = view.contentEl.querySelector(".tasktime-block-task.is-block-done");
      const grid = scheduled.closest(".tasktime-block-grid");
      grid.scrollTop += scheduled.getBoundingClientRect().top - grid.getBoundingClientRect().top - 35;
      const copyTarget = scheduled.closest(".tasktime-block-column").children[72].querySelector("button");
      for (const type of ["pointerdown", "pointermove", "pointerup"]) {
        const start = type === "pointerdown";
        const rect = (start ? scheduled : copyTarget).getBoundingClientRect();
        (start ? scheduled : scheduled.ownerDocument).dispatchEvent(new PointerEvent(type, {
          bubbles: true, cancelable: true, pointerId: 33, isPrimary: true, pointerType: "mouse", altKey: true,
          clientX: rect.left + rect.width / 2, clientY: rect.top + rect.height / 2,
        }));
        if (type === "pointermove") assert.ok(scheduled.ownerDocument.querySelector(".tasktime-all-day-drag-preview").textContent.includes("Copy"));
      }
      await until(() => plan(6).some(a => a.start === 720 && a.name === "Moved"));
      assert.equal((await read(target)).split("- [ ] Read").length, 3);
      assert.ok(plan(6).find(a => a.start === 660).done);
      assert.ok(!plan(6).find(a => a.start === 720).done);
      assert.ok(app.commands.executeCommandById("tasktime:undo-schedule"));
      await until(async () => (await read(target)) === saved && !t.canUndoSchedule);
      const copiedButton = view.contentEl.querySelector(".tasktime-block-task.is-block-done");
      const freeButton = copiedButton.closest(".tasktime-block-column").children[72].querySelector("button");
      for (const [button, key] of [[copiedButton, "c"], [freeButton, "v"]]) {
        button.focus();
        const shortcut = new KeyboardEvent("keydown", { bubbles: true, cancelable: true, key, metaKey: true });
        button.dispatchEvent(shortcut);
        assert.ok(shortcut.defaultPrevented, "Blocks shortcut " + key);
      }
      await until(() => plan(6).some(a => a.start === 720 && a.name === "Moved" && !a.done));
      assert.equal((await read(target)).split("- [ ] Read").length, 3);
      assert.ok(await t.undoSchedule());
      await until(async () => (await read(target)) === saved && !t.canUndoSchedule);
      t.blockClipboard.actions(true).clear();
      pass("Day Blocks keyboard copy, paste and undo");
      const sourceTask = plan(6).find(a => a.start === 660);
      assert.ok(await t.moveActivity(day(6), sourceTask.id, 660, 50));
      await until(() => view.contentEl.querySelector('[aria-label="Undo last schedule change"]'));
      view.contentEl.querySelector('[aria-label="Undo last schedule change"]').click();
      await until(async () => (await read(target)) === saved && !t.canUndoSchedule);
      pass("Option-drag copy, nested Markdown, command and toolbar undo");
      await t.syncDay(day(6));
      const forNotice = plan(6).find(a => a.start === 660);
      assert.ok(await t.moveActivity(day(6), forNotice.id, 660, 50));
      const noticeUndo = [...view.contentEl.ownerDocument.querySelectorAll(".tasktime-feedback button")].at(-1);
      assert.equal(noticeUndo?.textContent, "Undo");
      assert.ok(noticeUndo.closest("[role=status]").querySelector(".tasktime-feedback-check[aria-hidden=true]"));
      if (!view.contentEl.ownerDocument.defaultView.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        await until(() => view.contentEl.querySelector('.tasktime-slot-saved[data-tt-slot="' + day(6) + '/660"]'));
      }
      noticeUndo.click();
      await until(async () => (await read(target)) === saved && !t.canUndoSchedule);
      pass("Schedule feedback undoes the exact change");
      t.data.showNotifications = false;
      assert.ok(await t.moveActivity(day(6), plan(6).find(a => a.start === 660).id, 660, 50));
      assert.ok(!t.feedback && t.canUndoSchedule);
      assert.ok(await t.undoSchedule());
      assert.equal(await read(target), saved);
      assert.ok(!t.feedback);
      t.data.showNotifications = true;
      pass("Quiet mode keeps accessible labels and schedule undo");
      await t.syncDay(day(6));
      t.duplicateActivity(day(6), plan(6).find(a => a.start === 660));
      await until(() => button("Add task"));
      assert.equal(modal.contentEl.querySelector('input[placeholder="Deep work"]').value, "Moved");
      assert.equal(modal.contentEl.querySelector('input[type="time"]').value, "11:30");
      await click("Add task");
      await until(() => plan(6).some(a => a.start === 690));
      assert.equal((await read(target)).split("- [ ] Read").length, 3);
      assert.ok(await t.undoSchedule());
      assert.equal(await read(target), saved);
      pass("Duplicate draft proposes free time, saves children and undoes cleanly");
      report("Returning timed blocks to all-day");
      for (const weekly of [false, true]) {
        view.showPlanner(weekly ? "week-blocks" : "day-blocks");
        view.selectDate(day(6));
        await t.syncDays(dates);
        view.refresh();
        const root = view.contentEl;
        const drop = async date => {
          const button = root.querySelector(".tasktime-block-task.is-block-done");
          const grid = button.closest(".tasktime-block-grid");
          grid.scrollTop += button.getBoundingClientRect().top - grid.getBoundingClientRect().top - 35;
          const header = () => root.querySelectorAll(".tasktime-week-all-day-band .tasktime-all-day-toggle")[weekly ? view.displayedDays.indexOf(date) : 0];
          const touch = weekly;
          for (const type of ["pointerdown", "pointermove", "pointerup"]) {
            const start = type === "pointerdown";
            const rect = (start ? button : header()).getBoundingClientRect();
            (start ? button : button.ownerDocument).dispatchEvent(new PointerEvent(type, {
              bubbles: true, cancelable: true, pointerId: 53, isPrimary: true, pointerType: touch ? "touch" : "mouse",
              clientX: rect.left + rect.width / 2, clientY: rect.top + rect.height / 2,
            }));
            if (start && touch) await until(() => grid.classList.contains("is-block-dragging"));
            if (type === "pointermove") {
              assert.ok(header().closest(".tasktime-all-day-drop-target"), JSON.stringify({
                date, rect, connected: button.isConnected, hit: root.ownerDocument.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2)?.className,
                preview: root.ownerDocument.querySelector(".tasktime-all-day-drag-preview")?.textContent,
              }));
              assert.ok(button.ownerDocument.querySelector(".tasktime-all-day-drag-preview").textContent.includes(date));
            }
          }
          assert.ok(!root.querySelector(".tasktime-all-day-drop-target"));
        };
        if (weekly) {
          await drop(day(5));
          await click("Cancel");
          await until(() => !root.ownerDocument.querySelector(".modal-container"));
          assert.equal(await read(target), saved);
          assert.ok(!files().includes(folder + "/" + day(5) + ".md"));
        }
        await drop(day(6));
        await until(() => t.getAllDay(day(6)).some(a => a.done && a.name === "Moved"));
        assert.equal(await read(target), saved.replace("11:00 - 11:30 ", ""));
        if (weekly) {
          const originalWidth = root.style.width;
          const scrollRule = root.ownerDocument.head.createEl("style", { text: ".tasktime-view .tasktime-block-grid { overflow-y: scroll; }" });
          const originalDays = t.data.weekDaysShown;
          try {
            root.style.width = "340px";
            for (const count of [7, 3]) {
              t.data.weekDaysShown = count;
              view.selectDate(day(6));
              view.refresh();
              const buttons = () => [...root.querySelectorAll(".is-compact-all-day .tasktime-all-day-toggle")];
              const current = () => buttons().find(el => el.dataset.day === day(6));
              assert.equal(buttons().length, count);
              current().click();
              const drawer = root.querySelector(".tasktime-all-day-drawer");
              assert.ok(drawer.textContent.includes("Moved"));
              assert.ok(drawer.querySelector(".tasktime-all-day-grip"));
              assert.ok(drawer.clientWidth > 200 && drawer.scrollWidth <= drawer.clientWidth);
              assert.equal(current().getAttribute("aria-expanded"), "true");
              assert.ok(root.ownerDocument.activeElement === current());
              const grid = root.querySelector(".tasktime-block-grid");
              const headers = root.querySelectorAll(".tasktime-week-day");
              const center = element => {
                const box = element.getBoundingClientRect();
                return box.left + box.width / 2;
              };
              grid.querySelectorAll(".tasktime-block-column").forEach((column, i) => {
                assert.ok(Math.abs(center(column) - center(headers[i])) < 1);
                assert.ok(Math.abs(center(column) - center(buttons()[i])) < 1);
              });
              buttons().find(el => el !== current()).click();
              assert.equal(current().getAttribute("aria-expanded"), "false");
              buttons().find(el => el.getAttribute("aria-expanded") === "true").click();
              assert.ok(!root.querySelector(".tasktime-all-day-drawer"));
            }
          } finally {
            scrollRule.remove();
            root.style.width = originalWidth;
            t.data.weekDaysShown = originalDays;
            view.refresh();
          }
          pass("Week count alignment, keyboard focus and full-width all-day lists at three and seven days");
        }
        assert.ok(await t.undoSchedule());
        assert.equal(await read(target), saved);
      }
      pass("Blocks to all-day by mouse and touch, canceled cross-date creation and exact undo");
      report("Quick add on Clock and timelines");
      for (const showPaint of [false, true]) {
        for (const mode of ["day-clock", "day-timeline", "day-vertical", "week-horizontal", "week-vertical"]) {
          t.data.showPaintButton = showPaint;
          t.data.activityColorsEnabled = true;
          view.showPlanner(mode);
          view.selectDate(day(6));
          await t.syncDays(dates);
          view.refresh();
          const root = view.contentEl;
          assert.equal(root.querySelectorAll(".tasktime-paint, .tasktime-quick-toggle").length, 0);
          const clock = mode === "day-clock";
          if (clock) {
            const surface = root.querySelector(".tasktime-seg.is-empty");
            const svg = surface.ownerSVGElement;
            svg.scrollIntoView({ block: "center" });
            const rect = svg.getBoundingClientRect();
            for (const type of ["pointerdown", "pointermove", "pointerup"]) {
              const start = type === "pointerdown";
              const angle = (start ? 4 : 6) * Math.PI / 6;
              (start ? surface : root.ownerDocument).dispatchEvent(new PointerEvent(type, {
                bubbles: true, cancelable: true, pointerId: 61, isPrimary: true, pointerType: "mouse",
                clientX: rect.left + rect.width * (0.5 + 0.41 * Math.sin(angle)),
                clientY: rect.top + rect.height * (0.5 - 0.41 * Math.cos(angle)),
              }));
            }
          } else {
            const vertical = mode.endsWith("vertical");
            const index = mode.startsWith("week") ? view.displayedDays.indexOf(day(6)) : 0;
            const surface = root.querySelectorAll(vertical ? ".tasktime-week-col" : ".tasktime-tl-track")[index];
            const rect = surface.getBoundingClientRect();
            surface.dispatchEvent(new MouseEvent("click", { bubbles: true, detail: 1,
              clientX: rect.left + rect.width * (vertical ? 0.5 : 4 / 24),
              clientY: rect.top + rect.height * (vertical ? 4 / 24 : 0.5) }));
          }
          await until(() => button("Work"));
          assert.ok(root.querySelector(clock ? ".tasktime-selection-arc" : ".tasktime-selection"), mode + " preview behind picker");
          assert.equal(await read(target), saved);
          input('input[aria-label="Name (Optional)"]', "Write [[Draft]]");
          input("select", "task");
          await click("Work");
          const name = "Write [[Draft]] #task/work";
          await until(() => plan(6).some(a => a.name === name && !a.plainBullet));
          const time = clock ? "04:00 - 06:00 " : "04:00 - 04:30 ";
          assert.ok((await read(target)).includes("- [ ] " + time + name), mode);
          assert.ok(await t.undoSchedule());
          assert.equal(await read(target), saved);
        }
      }
      pass("Quick add and on-demand categories by Clock drag and timeline clicks with exact Markdown undo");
      report("Checking category picker and full task dialog");
      view.showPlanner("day-blocks");
      view.selectDate(day(6));
      await t.syncDays(dates);
      t.data.showPaintButton = true;
      t.data.activityColorsEnabled = true;
      const selectBlock = () => view.contentEl.querySelector(`.tasktime-block-free[aria-label^="${day(6)}"]`).click();
      for (const layout of ["week-blocks", "day-blocks"]) {
        view.showPlanner(layout);
        view.refresh();
        assert.ok(view.contentEl.querySelector(".tasktime-paint-open"));
        selectBlock();
        assert.ok(modal.contentEl.querySelector(".tasktime-category-picker"), layout);
        modal.close();
        await wait(120);
      }
      pass("Visible Paint shortcut allows Quick Add in Day and Week Blocks");
      t.data.showPaintButton = false;
      view.refresh();
      assert.ok(!view.contentEl.querySelector(".tasktime-paint"));
      report("Desktop Quick Add grid and keyboard navigation");
      const priorCategories = t.data.activityColors;
      try {
        t.data.activityColors = [...priorCategories, ...Array.from({ length: 15 }, (_, i) => ({
          name: "Research project " + i, tag: "#task/work/research-" + i, color: "#4789e6" }))];
        selectBlock();
        await wait(280);
        const choices = modal.contentEl.querySelector(".tasktime-category-picker");
        const find = modal.contentEl.querySelector('input[type="search"]');
        const nameInput = modal.contentEl.querySelector('[aria-label="Name (Optional)"]');
        assert.equal(nameInput.ownerDocument.activeElement, nameInput);
        const quickLabels = modal.contentEl.querySelectorAll(".tasktime-primary-field .setting-item-name");
        assert.deepEqual([...quickLabels].map(el => el.textContent), ["Type", "Name (Optional)"]);
        assert.ok([...quickLabels].every(el => Number(getComputedStyle(el).fontWeight) >= 600));
        const key = (el, value) => el.dispatchEvent(new KeyboardEvent("keydown", { key: value, bubbles: true }));
        for (const [width, columns] of [[360, 2], [540, 3], [740, 4]]) {
          modal.modalEl.style.width = width + "px";
          assert.ok(nameInput.offsetWidth > find.offsetWidth, "Activity name takes priority at " + width);
          assert.equal(getComputedStyle(choices).gridTemplateColumns.split(" ").length, columns);
          assert.ok(choices.scrollWidth <= choices.clientWidth + 1);
          choices.firstElementChild.focus();
          key(choices.firstElementChild, "ArrowDown");
          assert.equal(choices.ownerDocument.activeElement, choices.children[columns]);
        }
        find.value = "project 12";
        find.dispatchEvent(new Event("input"));
        key(find, "ArrowDown");
        assert.equal([...choices.children].filter(el => el.offsetHeight).length, 1);
        assert.ok(choices.ownerDocument.activeElement.textContent.includes("project 12"));
        modal.close();
        await wait(100);
        pass("Desktop Quick Add columns, search and keyboard focus");
      } finally { t.data.activityColors = priorCategories; }
      report("Mobile Quick Add with nested categories");
      const beforeMobile = t.data.activityColors;
      body.addClass("is-mobile");
      try {
        t.data.activityColors = [...beforeMobile, ...Array.from({ length: 15 }, (_, i) => ({
          name: "Research project " + i, tag: "#task/work/research-" + i, color: "#4789e6" }))];
        for (const sidebar of [true, false]) {
          t.data.quickAddFocus = "search";
          body.toggleClass("is-sidebar-web-view", sidebar);
          try {
            selectBlock();
            const host = modal.containerEl, form = modal.contentEl;
            const input = form.querySelector('input[type="search"]');
            const name = form.querySelector(".tasktime-quick-activity input");
            assert.ok(host.classList.contains("tasktime-mobile-quick"));
            name.focus();
            await wait(350);
            assert.equal(form.ownerDocument.activeElement, input);
            for (const width of phoneWidths) {
              host.style.width = width + "px";
              for (const height of [780, 380]) {
                host.style.height = height + "px";
                const keyboard = host.getBoundingClientRect().top + 380;
                let top;
                for (const value of ["research", "project 12", "unmatched", "project 12", ""]) {
                  input.value = value;
                  input.dispatchEvent(new Event("input", { bubbles: true }));
                  await wait(20);
                  const box = input.getBoundingClientRect();
                  top ??= box.top;
                  assert.ok(Math.abs(box.top - top) <= 1, "Stable mobile search " + width);
                  const match = form.querySelector(".tasktime-category-picker button") ?? form.querySelector(".tasktime-mobile-categories .tasktime-hint");
                  const rect = match.getBoundingClientRect();
                  assert.ok(rect.height && rect.top >= box.bottom && rect.bottom <= Math.min(keyboard,
                    form.getBoundingClientRect().bottom) + 1, JSON.stringify({width,height,value,box,rect,keyboard}));
                }
              }
            }
            modal.close();
            await wait(120);
            t.data.quickAddFocus = "name";
            selectBlock();
            const quickName = modal.contentEl.querySelector(".tasktime-quick-activity input");
            assert.equal(modal.contentEl.ownerDocument.activeElement, quickName);
            const nameForm = modal.contentEl;
            for (const width of phoneWidths) {
              modal.containerEl.style.width = width + "px";
              modal.containerEl.style.height = "380px";
              nameForm.scrollTop = nameForm.scrollHeight;
              quickName.ownerDocument.defaultView.visualViewport.dispatchEvent(new Event("resize"));
              const box = quickName.getBoundingClientRect(), bounds = nameForm.getBoundingClientRect();
              assert.ok(box.top >= bounds.top && box.bottom <= bounds.bottom, "Name visible at " + width);
            }
            quickName.value = "Plan [[";
            quickName.dispatchEvent(new Event("input", { bubbles: true }));
            const accept = new KeyboardEvent("keydown", { bubbles: true, cancelable: true, key: "Enter" });
            quickName.dispatchEvent(accept);
            assert.ok(accept.defaultPrevented && quickName.value.endsWith("]]") && quickName.isConnected, quickName.value);
            const preview = nameForm.querySelector(".tasktime-field-label");
            assert.ok(!preview.hidden && preview.querySelector(".tasktime-task-link"));
            assert.ok(!preview.textContent.includes("[[") && quickName.ownerDocument.activeElement === quickName);
            modal.close();
            await wait(120);
            pass((sidebar ? "Sidebar" : "Main pane") + " Quick Add focus and stable results with overlay and resized keyboards");
          } finally { body.removeClass("is-sidebar-web-view"); }
        }
        t.data.quickAddFocus = "search";
        selectBlock();
        t.data.quickAddFocus = "name";
        const quick = modal.contentEl;
        const find = quick.querySelector('input[type="search"]');
        const choices = quick.querySelector(".tasktime-category-picker");
        const dock = modal.modalEl.querySelector(".tasktime-quick-dock");
        assert.ok(find && dock);
        modal.containerEl.style.height = "480px";
        await wait(280);
        assert.equal(quick.ownerDocument.activeElement, find);
        for (const width of phoneWidths) {
          modal.containerEl.style.width = width + "px";
          assert.ok(quick.querySelector('[aria-label="Name (Optional)"]').offsetWidth > find.offsetWidth);
          const customize = quick.querySelector(".tasktime-quick-toolbar button");
          assert.ok(Math.abs(find.getBoundingClientRect().top - customize.getBoundingClientRect().top) < 10);
          assert.equal(getComputedStyle(choices).gridTemplateColumns.split(" ").length, 2);
          assert.ok([...choices.children].every(el => el.offsetHeight >= 44));
          assert.ok(quick.scrollWidth <= quick.clientWidth + 1 && dock.scrollWidth <= dock.clientWidth + 1, "Quick picker width " + width);
          const buttons = [...dock.querySelectorAll("button")];
          assert.deepEqual(buttons.map(b => b.textContent.trim()), ["Cancel", "Open editor", "Save"]);
          assert.ok(buttons.every(b => b.offsetHeight >= 44 && b.offsetWidth >= 44 && b.offsetTop === buttons[0].offsetTop));
          assert.ok(buttons[2].disabled && buttons[2].classList.contains("mod-cta") && !buttons[2].hasAttribute("data-shortcut"));
          const top = dock.getBoundingClientRect().top;
          quick.scrollTop = quick.scrollHeight;
          assert.equal(top, dock.getBoundingClientRect().top);
          assert.ok(dock.getBoundingClientRect().bottom <= modal.modalEl.getBoundingClientRect().bottom + 1);
          quick.scrollTop = 0;
        }
        const browseCategories = quick.querySelector(".tasktime-quick-nav button");
        browseCategories.click();
        choices.querySelector("button[aria-expanded]").click();
        for (const width of phoneWidths) {
          modal.containerEl.style.width = width + "px";
          assert.ok(quick.scrollWidth <= quick.clientWidth + 1);
          assert.ok(choices.querySelector(".tasktime-quick-leaf").offsetHeight >= 44);
        }
        browseCategories.click();
        find.value = "project 12";
        find.dispatchEvent(new Event("input"));
        assert.equal([...choices.children].filter(el => el.offsetHeight).length, 1);
        quick.querySelector(".tasktime-quick-toolbar button").click();
        assert.equal(quick.querySelectorAll(".tasktime-quick-row").length, t.data.activityColors.length);
        assert.ok(find.offsetHeight && !find.value);
        assert.ok(!quick.querySelector('[aria-label="Name (Optional)"]').offsetHeight);
        const checks = () => [...quick.querySelectorAll('.tasktime-quick-row input[type="checkbox"]')];
        for (const width of phoneWidths) {
          modal.containerEl.style.width = width + "px";
          assert.ok(quick.scrollWidth <= quick.clientWidth + 1, "Visibility controls fit at " + width);
          assert.ok(checks().every(input => input.offsetWidth > 0 && input.offsetWidth <= 44 && input.parentElement.offsetHeight >= 44));
        }
        find.value = "research-12";
        find.dispatchEvent(new Event("input"));
        assert.equal(checks().filter(el => el.offsetWidth).length, 1);
        find.value = "";
        find.dispatchEvent(new Event("input"));
        checks()[0].click();
        const positions = () => [...quick.querySelectorAll(".tasktime-quick-position")];
        assert.ok(positions().at(-1).hidden);
        const last = positions().at(-2);
        last.value = "1";
        last.dispatchEvent(new Event("change"));
        assert.equal(positions()[0], last);
        assert.equal(last.value, "1");
        dock.querySelector(".tasktime-quick-toolbar button:nth-child(2)").click();
        assert.equal(find.value, "project 12");
        assert.equal([...choices.children].filter(el => el.offsetHeight).length, 1);
        modal.close();
        await wait(100);
        assert.deepEqual(t.data.hiddenQuickCategories, []);
        pass("Mobile Quick Add grid, visibility, search and pinned actions at five phone widths");
        for (const editing of [false, true]) {
          const entry = { id: "preview", name: "Review #task/work/research-1", start: 600, duration: 30, plainBullet: true };
          t.openActivityModal(day(6), editing ? entry : undefined, editing ? undefined : entry);
          const form = modal.contentEl;
          const trigger = form.querySelector(".tasktime-category-trigger");
          const section = form.querySelector(".tasktime-editor-category");
          const summary = section.querySelector("summary");
          summary.click();
          assert.ok(!section.open && summary.textContent.includes("Work › Research project 1"));
          summary.click();
          assert.ok(section.open);
          trigger.click();
          await wait(200);
          const results = form.querySelector(".tasktime-category-results");
          const search = form.querySelector(".tasktime-category-options input");
          assert.equal(results.querySelector('[aria-pressed="true"]').title, "#task/work/research-1");
          for (const width of phoneWidths) {
            modal.containerEl.style.width = width + "px";
            assert.ok(form.scrollWidth <= form.clientWidth + 1 && results.scrollWidth <= results.clientWidth + 1);
            assert.ok([...results.children].filter(el => !el.classList.contains("tasktime-hint")).every(el => el.offsetHeight >= 44));
          }
          const fold = results.querySelector('[aria-label="Subcategories of Work"]');
          assert.equal(fold.getAttribute("aria-expanded"), "true");
          fold.click();
          assert.ok(results.querySelector('[aria-pressed="true"]').hidden);
          assert.equal(trigger.value, "#task/work/research-1");
          const filterCategories = text => {
            search.value = text;
            search.dispatchEvent(new Event("input"));
          };
          modal.containerEl.style.height = "380px";
          search.focus();
          filterCategories("unmatched");
          const searchTop = search.getBoundingClientRect().top;
          filterCategories("project 12");
          const hit = results.querySelector("button.is-child:not([hidden])").getBoundingClientRect();
          assert.ok(Math.abs(search.getBoundingClientRect().top - searchTop) <= 1 && hit.bottom <= form.getBoundingClientRect().bottom + 1,
            JSON.stringify({searchTop, hit, form: form.getBoundingClientRect()}));
          assert.equal(fold.getAttribute("aria-expanded"), "true");
          assert.equal(results.querySelectorAll("button.is-child:not([hidden])").length, 1);
          filterCategories("");
          assert.equal(fold.getAttribute("aria-expanded"), "false");
          filterCategories("project 12");
          results.querySelector("button.is-child:not([hidden])").click();
          assert.equal(trigger.value, "#task/work/research-12");
          assert.ok(form.querySelector(".tasktime-editor-title input").value.includes("Review #task/work/research-12"));
          trigger.click();
          form.querySelector(".tasktime-category-options input").dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }));
          assert.ok(trigger.isConnected, "Escape keeps the editor open");
          assert.ok(!form.querySelector(".tasktime-category-results"), "Escape closes the category picker");
          trigger.click();
          form.querySelector('.tasktime-category-results [aria-label="None"]').click();
          assert.equal(form.querySelector(".tasktime-editor-title input").value, "Review");
          modal.close();
        }
        pass("Add and edit event category search, selection, Escape and clearing at five mobile widths");
        const prior = t.data.activityColors;
        const basePath = "#task/work/research-1";
        const leaf = basePath + "/phase/testing/coverage";
        t.data.activityColors = [...prior, ...["phase", "phase/testing", "phase/testing/coverage"].map(path =>
          ({ tag: basePath + "/" + path, color: "#4789e6" }))];
        for (const limit of [5, 2]) {
          t.data.categoryDepth = limit;
          const entry = { id: "preview", name: "Review " + leaf, start: 600, duration: 30, plainBullet: true };
          t.openActivityModal(day(6), entry);
          const form = modal.contentEl;
          form.querySelector(".tasktime-category-trigger").click();
          await wait(200);
          const results = form.querySelector(".tasktime-category-results");
          assert.equal(results.querySelector('[aria-pressed="true"]').title, limit === 5 ? leaf : basePath);
          assert.equal(form.querySelector(".tasktime-editor-title input").value, entry.name);
          assert.equal(!!results.querySelector('[title="' + leaf + '"]'), limit === 5);
          for (const width of phoneWidths) {
            modal.containerEl.style.width = width + "px";
            assert.ok(form.scrollWidth <= form.clientWidth + 1 && results.scrollWidth <= results.clientWidth + 1);
          }
          modal.close();
          await wait(100);
        }
        t.data.activityColors = prior;
        pass("Deep editor paths preserve existing hidden assignments");
        for (const [index, width] of phoneWidths.entries()) {
          selectBlock();
          modal.containerEl.style.width = width + "px";
          modal.containerEl.style.height = "360px";
          const selector = '[aria-label="Name (Optional)"]';
          const field = modal.contentEl.querySelector(selector);
          const save = modal.modalEl.querySelector(".tasktime-quick-dock .mod-cta");
          const enter = opts => field.dispatchEvent(new KeyboardEvent("keydown", {
            key: "Enter", bubbles: true, cancelable: true, ...opts,
          }));
          input(selector, "   ");
          assert.ok(save.disabled);
          const asEvent = index % 2 === 1;
          input("select", asEvent ? "event" : "task");
          input(selector, "  Mobile [[Plan]] #other  ");
          assert.ok(!save.disabled);
          enter({});
          enter({ metaKey: true, isComposing: true });
          enter({ ctrlKey: true, repeat: true });
          assert.ok(field.isConnected);
          if (index < 2) assert.equal(enter({ metaKey: !index, ctrlKey: !!index }), false);
          else save.click();
          await until(() => plan(6).some(a => a.name === "Mobile [[Plan]] #other" && a.duration === 10 && !!a.plainBullet === asEvent));
          assert.ok(await t.undoSchedule());
          assert.equal(await read(target), saved);
        }
        pass("Mobile Quick Add saves without a category by touch or external keyboard at five widths");
      } finally {
        t.data.activityColors = beforeMobile;
        body.removeClass("is-mobile");
      }
      t.data.defaultEntryType = "event";
      selectBlock();
      assert.equal(modal.contentEl.querySelector("select").value, "event");
      await click("Open editor");
      await until(() => button("Add event"));
      await click("Cancel");
      t.data.defaultEntryType = "task";
      pass("Mixed mode defaults apply to list, quick category and full dialogs");
      const originalCategories = t.data.activityColors;
      t.data.activityColors = [...originalCategories, { tag: "#task/work/calls", color: "#4789e6" }];
      selectBlock();
      const quickTags = () => [...modal.contentEl.querySelectorAll(".tasktime-category-picker button")].map(b => b.title);
      const initialTags = quickTags();
      assert.ok(modal.contentEl.querySelector('[title="#task/work/calls"]').offsetWidth);
      const moveShortcut = async () => {
        await click("Customize");
        modal.contentEl.querySelectorAll(".tasktime-order-grip")[1].dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowUp" }));
      };
      await moveShortcut();
      modal.contentEl.querySelector(".tasktime-quick-toolbar:last-child button:nth-child(2)").click();
      assert.deepEqual(quickTags(), initialTags);
      await moveShortcut();
      await click("Save changes");
      await until(() => quickTags()[0] === "#task/work/calls");
      await click("Cancel");
      selectBlock();
      assert.equal(quickTags()[0], "#task/work/calls");
      const shortcutsVisible = () => [...modal.contentEl.querySelectorAll('.tasktime-quick-row input[type="checkbox"]')];
      await click("Customize");
      shortcutsVisible()[1].click();
      await click("Save changes");
      await until(() => quickTags()[0] === "#task/work/calls" && !quickTags().includes(initialTags[0]));
      await click("Cancel");
      selectBlock();
      assert.deepEqual(quickTags(), ["#task/work/calls", ...initialTags.slice(2)]);
      await click("Customize");
      assert.equal(shortcutsVisible().at(-1).checked, false);
      shortcutsVisible().at(-1).click();
      await click("Remove all");
      await click("Save changes");
      await until(() => !quickTags().length);
      assert.ok(button("Open editor"));
      const searchAll = modal.contentEl.querySelector('input[type="search"]');
      searchAll.value = "WORK / calls";
      searchAll.dispatchEvent(new Event("input"));
      assert.deepEqual(quickTags(), ["#task/work/calls"]);
      searchAll.value = "";
      searchAll.dispatchEvent(new Event("input"));
      const browse = modal.contentEl.querySelector(".tasktime-quick-nav button");
      browse.click();
      const quickBranch = () => modal.contentEl.querySelector(".tasktime-quick-branch button[aria-expanded]");
      assert.ok(!quickTags().includes("#task/work/calls"));
      quickBranch().click();
      assert.ok(quickTags().includes("#task/work/calls"));
      quickBranch().click();
      assert.ok(!quickTags().includes("#task/work/calls"));
      browse.click();
      assert.deepEqual(quickTags(), []);
      await click("Customize");
      assert.ok(shortcutsVisible().every(input => !input.checked));
      await click("Add all");
      await click("Save changes");
      await until(() => quickTags()[0] === "#task/work/calls");
      assert.deepEqual(quickTags(), ["#task/work/calls", initialTags[0], ...initialTags.slice(2)]);
      await click("Customize");
      await click("Use category order");
      assert.equal(modal.contentEl.querySelector(".tasktime-quick-position").value, "1");
      assert.equal(t.data.quickCategoryOrder[0], "#task/work/calls");
      await click("Save changes");
      await until(() => quickTags()[0] === initialTags[0]);
      await click("Cancel");
      t.data.activityColors = originalCategories;
      pass("Quick Add shows children and remembers independent shortcut order");
      selectBlock();
      await click("Cancel");
      assert.equal(await read(target), saved);
      assert.ok(!view.contentEl.querySelector(".tasktime-block-tile.is-selected"));
      selectBlock();
      assert.ok(view.contentEl.querySelector(".tasktime-block-tile.is-selected"));
      await click("Open editor");
      await until(() => button("Add task"));
      assert.ok(view.contentEl.querySelector(".tasktime-block-tile.is-selected"));
      await click("Cancel");
      assert.ok(!view.contentEl.querySelector(".tasktime-block-tile.is-selected"));
      const quickTitle = 'input[aria-label="Name (Optional)"]';
      for (const method of ["metaKey", "ctrlKey", "button"]) {
        selectBlock();
        const field = modal.contentEl.querySelector(quickTitle);
        const enter = opts => field.dispatchEvent(new KeyboardEvent("keydown", {
          key: "Enter", bubbles: true, cancelable: true, ...opts,
        }));
        input(quickTitle, "   ");
        assert.ok(button("Save").disabled);
        enter({ metaKey: true });
        assert.ok(field.isConnected);
        const asEvent = method === "ctrlKey";
        input("select", asEvent ? "event" : "task");
        input(quickTitle, "  Review [[Project]] #other  ");
        assert.ok(!button("Save").disabled);
        enter({ ctrlKey: true, isComposing: true });
        enter({ metaKey: true, repeat: true });
        assert.ok(field.isConnected);
        if (method === "button") await click("Save");
        else assert.equal(enter({ [method]: true }), false);
        await until(() => plan(6).some(a => a.name === "Review [[Project]] #other" && a.duration === 10 && !!a.plainBullet === asEvent));
        assert.ok(await t.undoSchedule());
        assert.equal(await read(target), saved);
      }
      pass("Desktop Quick Add saves a named task or event without adding a category");
      selectBlock();
      input(quickTitle, "  Draft [[Project]] #other  ");
      await click("Work");
      await until(() => plan(6).some(a => a.name === "Draft [[Project]] #other #task/work" && a.duration === 10 && !a.plainBullet));
      assert.ok(await t.undoSchedule());
      assert.equal(await read(target), saved);
      selectBlock();
      assert.equal(modal.contentEl.querySelector(quickTitle).value, "");
      input("select", "event");
      input(quickTitle, "   ");
      await click("Work");
      await until(() => plan(6).some(a => a.name === "Work #task/work" && a.duration === 10 && a.plainBullet));
      assert.ok(await t.undoSchedule());
      assert.equal(await read(target), saved);
      view.showPlanner("week-blocks");
      view.selectDate(day(6));
      await t.syncDays(dates);
      view.refresh();
      view.contentEl.querySelectorAll(".tasktime-block-column")[view.displayedDays.indexOf(day(6))].querySelector(".tasktime-block-free").click();
      input("select", "task");
      input(quickTitle, "Review #task/work");
      await click("Work");
      await until(() => plan(6).some(a => a.name === "Review #task/work" && a.duration === 60 && !a.plainBullet));
      assert.ok(await t.undoSchedule());
      assert.equal(await read(target), saved);
      view.contentEl.querySelectorAll(".tasktime-block-column")[view.displayedDays.indexOf(day(6))].querySelector(".tasktime-block-free").click();
      input("select", "task");
      input(quickTitle, "Review [[Plan]]");
      await click("Open editor");
      await until(() => button("Add task"));
      assert.equal(modal.contentEl.querySelector('input[type="number"]').value, "60");
      assert.equal(modal.contentEl.querySelector('input[placeholder="Deep work"]').value, "Review [[Plan]]");
      button("45m").click();
      input('input[placeholder="Deep work"]', "Report [[Plan]] #task/personal #other");
      const category = modal.contentEl.querySelector(".tasktime-category-trigger");
      assert.equal(category.value, "#task/personal");
      const shortcuts = modal.contentEl.querySelectorAll(".tasktime-category-shortcuts button");
      assert.equal(shortcuts.length, 3);
      shortcuts[0].click();
      assert.equal(category.value, shortcuts[0].title);
      assert.equal(shortcuts[0].getAttribute("aria-pressed"), "true");
      shortcuts[0].click();
      assert.equal(category.value, "");
      assert.ok(modal.contentEl.querySelector(".tasktime-category-dot"));
      category.click();
      modal.contentEl.querySelector('.tasktime-category-results [title="#task/work"]').click();
      await click("Add task");
      await until(() => plan(6).some(a => a.name === "Report [[Plan]] #other #task/work" && a.duration === 45 && !a.plainBullet));
      assert.ok(await t.undoSchedule());
      assert.equal(await read(target), saved);
      t.data.showPaintButton = true;
      t.data.activityColorsEnabled = false;
      view.refresh();
      pass("Quick category titles, blank fallback, tag deduplication and full editor handoff");
      report("Painting in Day and Week Blocks");
      for (const weekly of [false, true]) {
        view.showPlanner(weekly ? "week-blocks" : "day-blocks");
        view.selectDate(day(6));
        await t.syncDay(day(6));
        view.refresh();
        const root = view.contentEl;
        root.querySelector(".tasktime-paint-open").click();
        const priorRules = t.data.activityColors;
        t.data.activityColorsEnabled = true;
        t.data.activityColors = [
          { name: "Work", tag: "#task/work", icon: "briefcase", color: "#476abc" },
          { name: "Rest", tag: "#task/rest", color: "#81ad46" },
        ];
        view.refresh();
        const [work, rest] = root.querySelectorAll(".tasktime-paint-choices button");
        assert.equal(getComputedStyle(work.querySelector("svg")).color, "rgb(71, 106, 188)");
        assert.equal(work.textContent.trim(), "Work");
        assert.ok(rest.querySelector(".tasktime-category-dot"));
        assert.notEqual(getComputedStyle(work).backgroundColor, getComputedStyle(rest).backgroundColor);
        const oldPrefs = { categoryDepth: t.data.categoryDepth, hiddenQuickCategories: t.data.hiddenQuickCategories,
          quickCategoryOrder: t.data.quickCategoryOrder };
        const nested = Array.from({ length: 44 }, (_, i) => ({
          tag: i < 4 ? "#task/work" + "/group".repeat(i + 1) : "#task/group" + i,
          name: i === 3 ? "Deep yoga" : "Group " + i, color: "#4789e6",
        }));
        Object.assign(t.data, { categoryDepth: 5, activityColors: [...t.data.activityColors, ...nested],
          quickCategoryOrder: ["#task/rest", "#task/work"], hiddenQuickCategories: nested.map(rule => rule.tag) });
        view.refresh();
        const palette = () => root.querySelector(".tasktime-paint");
        const findPaint = () => palette().querySelector(".tasktime-paint-search");
        const paintInput = palette().querySelector("input");
        const paintFormat = palette().querySelector("select");
        paintInput.value = "Morning [[Plan]] #other";
        paintInput.dispatchEvent(new Event("input"));
        paintFormat.value = "event";
        paintFormat.dispatchEvent(new Event("change"));
        const favorites = [...palette().querySelectorAll(".tasktime-paint-choices button")];
        assert.deepEqual(favorites.map(b => b.textContent), ["Rest", "Work"]);
        favorites[0].click();
        favorites[1].click();
        assert.equal(palette().querySelector("input").value, "Morning [[Plan]] #other");
        assert.equal(palette().querySelector("select").value, "event");
        if (weekly) body.addClass("is-mobile");
        try {
          findPaint().click();
          await wait(270);
          const picker = modal.contentEl;
          const search = picker.querySelector('input[type="search"]');
          assert.equal(picker.ownerDocument.activeElement === search, true);
          for (let i = 0; i < 4; i++) picker.querySelector('button[aria-expanded="false"]').click();
          assert.ok(picker.querySelector('[title="#task/work/group/group/group/group"]'));
          for (const width of weekly ? phoneWidths : [360, 480, 740]) {
            if (weekly) modal.containerEl.style.width = width + "px";
            else modal.modalEl.style.width = width + "px";
            assert.ok(picker.scrollWidth <= picker.clientWidth + 1);
            assert.ok(picker.querySelector(".tasktime-quick-leaf").offsetHeight >= (weekly ? 44 : 36));
          }
          if (weekly) modal.containerEl.style.height = "380px";
          const paintTop = search.getBoundingClientRect().top;
          search.value = "work / yoga";
          search.dispatchEvent(new Event("input"));
          if (weekly) assert.ok(Math.abs(search.getBoundingClientRect().top - paintTop) <= 1);
          assert.equal(picker.querySelectorAll(".tasktime-category-picker button[title]").length, 1);
          search.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true }));
          assert.equal(findPaint().textContent, "Deep yoga");
          assert.equal(palette().querySelector("input").value, "Morning [[Plan]] #other");
          assert.equal(palette().querySelector("select").value, "event");
          assert.equal(await read(target), saved);
          findPaint().click();
          modal.contentEl.querySelector(".tasktime-quick-modes button:last-child").click();
          const activity = modal.contentEl.querySelector(".tasktime-paint-results button");
          assert.ok(activity);
          const expected = activity.title;
          activity.click();
          assert.equal(palette().querySelector("input").value, expected);
          palette().querySelector(".tasktime-paint-clear").click();
          assert.equal(palette().querySelector("input").value, "");
          assert.equal(findPaint().textContent, "Category");
        } finally {
          if (weekly) body.removeClass("is-mobile");
          Object.assign(t.data, oldPrefs);
        }
        pass("Paint favorites, nested search, browsing and activity reuse in " + (weekly ? "mobile Week" : "desktop Day"));
        t.data.activityColors = priorRules;
        t.data.activityColorsEnabled = false;
        view.refresh();
        const firstChoice = root.querySelector(".tasktime-paint-choices button");
        firstChoice.click();
        assert.equal(firstChoice.getAttribute("aria-pressed"), "true");
        const column = root.querySelectorAll(".tasktime-block-column")[weekly ? view.displayedDays.indexOf(day(6)) : 0];
        const grid = column.closest(".tasktime-block-grid");
        if (weekly) {
          const title = root.querySelector(".tasktime-paint-name");
          title.value = "Plan #design";
          title.dispatchEvent(new Event("input"));
          const type = root.querySelector(".tasktime-paint-row select");
          type.value = "task";
          type.dispatchEvent(new Event("change"));
          const tile = column.children[11];
          const gap = tile.querySelector(".tasktime-paint-gap");
          assert.equal(tile.querySelector(".tasktime-block-task").style.getPropertyValue("--tt-to"), "50%");
          assert.ok(Math.abs(gap.getBoundingClientRect().height - tile.getBoundingClientRect().height / 2) < 1);
          gap.click();
          await until(() => plan(6).some(a => a.start === 690 && a.duration === 30 && !a.plainBullet));
          assert.ok((await read(target)).includes("- [ ] 11:30 - 12:00 Plan #design"));
        } else {
          const paintType = root.querySelector(".tasktime-paint-row select");
          assert.equal(paintType.value, "task");
          paintType.value = "event";
          paintType.dispatchEvent(new Event("change"));
          grid.scrollTop = 0;
          for (const type of ["pointerdown", "pointermove", "pointerup"]) {
            const start = type === "pointerdown";
            const slot = column.children[start ? 0 : 1].querySelector(".tasktime-paint-slot");
            const rect = slot.getBoundingClientRect();
            (start ? slot : slot.ownerDocument).dispatchEvent(new PointerEvent(type, {
              bubbles: true, cancelable: true, pointerId: 50, isPrimary: true, pointerType: "mouse",
              clientX: rect.left + rect.width / 2, clientY: rect.top + rect.height / 2,
            }));
            if (type === "pointermove") assert.equal(column.querySelectorAll(".is-paint-preview").length, 2);
          }
          await until(() => plan(6).some(a => a.start === 0 && a.duration === 20 && a.plainBullet));
          assert.ok((await read(target)).includes("- 00:00 - 00:20 Work"));
        }
        root.querySelector(".tasktime-paint-close").click();
        assert.ok(await t.undoSchedule());
        assert.equal(await read(target), saved);
      }
      pass("Day paint drag, Week partial block, custom task and exact undo");
      report("Editing this and following");
      await manager();
      input("input[type=date]", day(2));
      await click("Edit from here");
      await until(() => button("Update series"));
      assert.ok(modal.contentEl.textContent.includes("1 saved and 1 skipped"));
      input('input[placeholder="Deep work"]', "Updated");
      input("input[type=time]", "09:30");
      await click("Update series");
      await until(async () => (await read("Rules.md")).includes("previous: meet"));
      await t.syncDays(dates);
      assert.equal(plan(1)[0].name, "Review");
      assert.equal(plan(2)[0].start, 570);
      assert.equal(plan(3).length + plan(4).length + plan(11).length, 0);
      assert.equal(plan(10).length, 1);
      assert.deepEqual(plan(6).map(x => x.name), ["Updated", "Moved"]);
      assert.equal(await read(target), saved);
      pass("Split preserves count, history and exceptions");
      report("Restoring skipped date");
      await manager();
      await expand("Restore");
      assert.ok(modal.contentEl.textContent.includes("Independent copy created"));
      await click("Restore");
      await until(() => plan(3)[0]?.name === "Updated" && button("Edit from here"));
      assert.deepEqual(files(), ["Rules.md", target].sort());
      pass("Restore inherited skip without note creation");
      modal.close();
      report("Editing the independent copy");
      const rulesBeforeEdit = await read("Rules.md");
      t.openActivityModal(day(6), plan(6)[1]);
      await until(() => button("Save"));
      input('input[placeholder="Deep work"]', "Exception");
      await click("Save");
      await until(async () => (await read(target)).includes("Exception"));
      assert.match(await read(target), /\[x\].*Exception/);
      assert.equal(await read("Rules.md"), rulesBeforeEdit);
      assert.equal(plan(5)[0].name, "Updated");
      pass("Edit moved exception independently");
      report("Skipping and stopping");
      await manager();
      input("input[type=date]", day(7));
      await click("Skip");
      await until(() => !plan(7).length && button("Edit from here"));
      input("input[type=date]", day(9));
      await click("Stop…");
      await click("Stop repeating");
      await until(() => !plan(9).length && modal.contentEl.querySelector("details"));
      modal.close();
      t.resetNoteCache();
      await t.syncDays(dates);
      assert.deepEqual(dates.map(d => t.getPlan(d).length), [1,1,1,0,1,2,0,1,0,0,0]);
      pass("Skip, stop and rebuild from Markdown");
      report("Checking month ends and today's batch");
      const today = moment().format("YYYY-MM-DD");
      const rules = vault.getFileByPath("Rules.md");
      const block = (id, start, template, cadence = "frequency: daily") =>
        ["", "```tasktime-repeat", "id: " + id, "start: " + start, cadence, "", template, "```", ""].join("\n");
      await vault.process(rules, text => text +
        block("end", "2036-01-31", "- 10:00 - 11:00 Close", "frequency: monthly\nmonthly: last\ncount: 3") +
        block("today", today, "- [ ] Ready", "frequency: daily\ncount: 1") +
        block("a", today, "- 12:00 - 13:00 A", "frequency: daily\ncount: 1") +
        block("b", today, "- 12:30 - 13:30 B", "frequency: daily\ncount: 1"));
      await t.syncDays(["2036-02-29", "2036-03-31", "2036-04-30", today]);
      assert.deepEqual(["2036-02-29", "2036-03-31", "2036-04-30"].map(d => t.getPlan(d).length), [1,1,0]);
      assert.ok(app.commands.executeCommandById("tasktime:add-todays-repeats"));
      await click("Add 1");
      await click("Create note and continue");
      const daily = folder + "/" + today + ".md";
      await until(async () => files().includes(daily) && (await read(daily)).includes("- [ ] Ready"));
      await t.syncDay(today);
      assert.ok(!(await read(daily)).includes("tasktime:repeat="));
      assert.deepEqual(files(), ["Rules.md", target, daily].sort());
      assert.ok(!(await read("Rules.md")).includes("pending:"));
      report("Creating a repeat template without saving any occurrence");
      Object.assign(t.data, { repeatHeading: "{title}", repeatHeadingLevel: 3, repeatHeadingSeparator: true });
      const before = files();
      assert.ok(app.commands.executeCommandById("tasktime:create-repeat-rule"));
      await until(() => button("Create rule"));
      assert.equal(modal.contentEl.querySelector("select").value, "task");
      input("select", "event");
      input('input[type=date]', "2026-12-18");
      await click("FR");
      await click("TU");
      const summary = () => modal.contentEl.querySelector(".tasktime-repeat-summary").textContent;
      assert.ok(summary().includes("2026-12-22") && summary().includes("No end date"));
      const setEnd = value => {
        const control = [...modal.contentEl.querySelectorAll("select")].find(el => el.querySelector('option[value="count"]'));
        control.value = value;
        control.dispatchEvent(new Event("change", { bubbles: true }));
      };
      setEnd("count");
      assert.ok(summary().includes("2027-02-23"));
      setEnd("until");
      input('.tasktime-repeat-options input[type=date]', "2027-02-22");
      assert.ok(summary().includes("2027-02-16"));
      setEnd("");
      await click("TU");
      await click("MO");
      pass("Friday start previews Tuesday occurrences and updates the last date");
      input('input[placeholder="Team meeting"]', "Team meeting");
      input('input[type=date]', "2038-01-04");
      await click("WE");
      await click("FR");
      await click("+ Bullet");
      input(".tasktime-nested-text", "Review agenda");
      const dialog = modal;
      await vault.process(rules, text => text + "\nEdit while creating a rule\n");
      await click("Create rule");
      await until(() => !dialog.contentEl.isConnected);
      assert.ok((await read("Rules.md")).includes("Edit while creating a rule\n\n---\n\n### Team meeting\n\n```tasktime-repeat"));
      await until(async () => (await read("Rules.md")).includes("id: team-meeting"));
      assert.ok((await read("Rules.md")).includes("days: MO,WE,FR\n\n- 09:00 - 09:30 Team meeting\n" + (vault.getConfig("useTab") ? "\t" : " ".repeat(vault.getConfig("tabSize"))) + "- Review agenda"));
      assert.deepEqual(files(), before);
      pass("Create repeat rule command writes only the requested Markdown block");
      assert.equal(plan(4).length, 0);
      assert.equal(plan(6)[1].repeat, undefined);
      if (!journal) {
        await checkMobileSettings(app, t, report);
        pass("Settings index, all 15 pages and missing rules at five phone widths in light and dark");
      }
      report("Checking compact repeat settings");
      await app.setting.open();
      await app.setting.openTabById("tasktime");
      let settingsRoot = app.setting.activeTab.containerEl.ownerDocument;
      const settingRow = name => [...settingsRoot.querySelectorAll(".setting-item-name")]
        .find(el => el.textContent.trim() === name && el.isShown())?.closest(".setting-item");
      await until(() => settingRow("Repeating activities"));
      for (const name of ["Notes and storage", "Calendar preferences", "Appearance", "Day", "Week", "Cycle", "Blocks",
        "Day hours", "Time blocks", "Categories", "Priorities", "Integrations", "Troubleshooting"]) assert.ok(settingRow(name), name);
      assert.ok(!settingRow("Manage repeats"));
      assert.ok(!settingRow("Review recovery"));
      settingRow("Repeating activities").click();
      await until(() => settingRow("Review recovery"));
      assert.ok(settingRow("Manage repeats"));
      assert.ok(!settingRow("Create repeat rules note"));
      const selectedNote = settingRow("Repeat rules note");
      assert.ok(selectedNote.textContent.includes("Rules.md"));
      assert.deepEqual([...selectedNote.querySelectorAll("button")].map(b => b.textContent), ["Open", "Change"]);
      assert.equal(settingRow("Repeat heading").querySelector("input").value, "{title}");
      assert.equal(settingRow("Repeat heading level").querySelector("select").value, "3");
      assert.ok(settingRow("Add divider before repeat rules").querySelector(".checkbox-container.is-enabled"));
      const auto = () => settingRow("Automatically generate today’s copies")?.querySelector(".checkbox-container");
      assert.ok(settingRow("Generate missed occurrences"));
      auto().click();
      await until(() => auto() && !settingRow("Generate missed occurrences"));
      assert.ok(!settingRow("Ask to create missing Daily Notes"));
      auto().click();
      await until(() => settingRow("Generate missed occurrences"));
      pass("Compact repeat settings and conditional copy preferences");
      report("Checking future copies on note creation");
      const future = settingRow("Generate repeats in new future Daily Notes");
      assert.equal(t.data.generateFutureRepeats, false);
      future.querySelector(".checkbox-container").click();
      await until(() => t.data.generateFutureRepeats);
      const later = "2037-02-03";
      const futurePath = folder + "/" + later + ".md";
      await vault.process(rules, text => text +
        block("future-event", later, "- 09:00 - 09:30 Future event", "frequency: daily\ncount: 1") +
        block("future-task", later, "- [ ] Future task", "frequency: daily\ncount: 1"));
      t.data.showFutureRepeats = false;
      t.data.autoGenerateRepeats = false;
      if (journal) {
        await plugins.journals.api.ensureNote({ journal: "QA", writeType: "day" }, later, { confirm: false, prompt: false });
      } else {
        const blank = await vault.create(folder + "/Untitled.md", "# Manual note\n");
        await wait(1200);
        await vault.rename(blank, futurePath);
      }
      await until(async () => (await read(futurePath)).includes("Future task") && (await read(futurePath)).includes("Future event"));
      assert.equal((await read(futurePath)).match(/Future event/g).length, 1);
      assert.equal((await read(futurePath)).match(/Future task/g).length, 1);
      t.data.showFutureRepeats = true;
      t.data.autoGenerateRepeats = true;
      pass("New future note receives one task and one event with previews and today's automation off");
      const originalRules = await read("Rules.md");
      await vault.delete(rules);
      await until(() => settingRow("Create repeat rules note"));
      const createRow = settingRow("Create repeat rules note");
      const folderInput = settingRow("Choose folder").querySelector("input");
      assert.equal(folderInput.value, "");
      assert.equal(settingRow("Repeat note name").querySelector("input").value, "Rules");
      const exampleFolder = vault.getAllFolders(false).find(f => !f.path.startsWith(".")).path;
      folderInput.focus();
      folderInput.value = exampleFolder.slice(0, 2).toLowerCase();
      folderInput.dispatchEvent(new Event("input", { bubbles: true }));
      const suggestion = () => [...settingsRoot.querySelectorAll(".suggestion-item")].find(el => el.isShown() && el.textContent === exampleFolder);
      await until(suggestion);
      suggestion().click();
      await until(() => folderInput.value === exampleFolder && createRow.textContent.includes(exampleFolder + "/Rules.md"));
      folderInput.value = "";
      folderInput.dispatchEvent(new Event("input", { bubbles: true }));
      folderInput.blur();
      assert.ok(!settingRow("Manage repeats"));
      assert.ok(!vault.getFileByPath("Rules.md"));
      createRow.querySelector("button").click();
      await click("Create and select");
      await until(() => vault.getFileByPath("Rules.md") && settingRow("Manage repeats") && !settingRow("Create repeat rules note"));
      app.setting.close();
      pass("Deleted rules note offers confirmed creation at its previous path");
      await vault.process(vault.getFileByPath("Rules.md"), () => originalRules + block("startup", today, "- 15:00 - 15:30 Startup copy", "frequency: daily\ncount: 1"));
      report("Reviewing repeats for an existing future note");
      const existing = vault.getFileByPath(futurePath);
      await app.workspace.getLeaf(false).openFile(existing);
      await vault.process(vault.getFileByPath("Rules.md"), text => text +
        block("command-task", later, "- [ ] Command task", "frequency: daily\ncount: 1") +
        block("command-event", later, "- 11:00 - 11:30 Command event", "frequency: daily\ncount: 1") +
        block("command-clash", later, "- 09:10 - 09:25 Command clash", "frequency: daily\ncount: 1"));
      t.data.showFutureRepeats = false;
      const invoke = () => assert.ok(app.commands.executeCommandById("tasktime:add-future-repeats"));
      invoke();
      await until(() => button("Add 2"));
      assert.ok(modal.contentEl.textContent.includes("Command clash"));
      await click("Cancel");
      assert.ok(!(await read(futurePath)).includes("Command task"));
      invoke();
      await click("Add 2");
      await until(async () => (await read(futurePath)).includes("Command event") && (await read(futurePath)).includes("Command task"));
      const afterCommand = await read(futurePath);
      assert.ok(!afterCommand.includes("Command clash"));
      assert.equal(afterCommand.match(/Future task/g).length, 1);
      assert.equal(afterCommand.match(/Command task/g).length, 1);
      await t.addFutureRepeats(existing);
      assert.equal(await read(futurePath), afterCommand);
      pass("Future command respects cancellation, conflicts and existing copies");
      // Restore the preview preference before subsequent settings saves and restart checks.
      t.data.showFutureRepeats = true;
      report("Checking task and event priorities");
      assert.equal(t.data.prioritiesEnabled, false);
      t.data.prioritiesEnabled = true;
      t.openActivityModal(later, undefined, { start: 840, duration: 30, name: "Plan ⏫ #work" });
      const prioritySelect = modal.contentEl.querySelector('option[value="⏫"]').parentElement;
      assert.equal(prioritySelect.value, "⏫");
      assert.equal(prioritySelect.closest("details").open, true);
      const typeSelect = modal.contentEl.querySelector('option[value="event"]').parentElement;
      const selectValue = (el, value) => {
        el.value = value;
        el.dispatchEvent(new Event("change", { bubbles: true }));
      };
      selectValue(typeSelect, "event");
      assert.ok(!prioritySelect.isShown());
      selectValue(typeSelect, "task");
      assert.ok(prioritySelect.isShown());
      selectValue(prioritySelect, "low");
      assert.equal(modal.contentEl.querySelector('input[placeholder="Deep work"]').value, "Plan #work #priority/low");
      selectValue(prioritySelect, "🔺");
      assert.equal(modal.contentEl.querySelector('input[placeholder="Deep work"]').value, "Plan #work 🔺");
      await click("Cancel");
      for (const [format, original, allowed, hidden] of [["tags", "⏫", "low", "🔺"], ["emoji", "#priority/high", "🔽", "low"]]) {
        t.data.priorityFormat = format;
        t.openActivityModal(later, undefined, { start: 840, duration: 30, name: "Plan " + original });
        const selector = modal.contentEl.querySelector('option[value="' + allowed + '"]').parentElement;
        assert.ok(!selector.querySelector('option[value="' + hidden + '"]'));
        assert.ok(selector.selectedOptions[0].disabled);
        const name = modal.contentEl.querySelector('input[placeholder="Deep work"]');
        assert.equal(name.value, "Plan " + original);
        selectValue(selector, allowed);
        assert.equal(name.value, format === "tags" ? "Plan #priority/low" : "Plan 🔽");
        assert.ok(!selector.querySelector("option:disabled"));
        selectValue(selector, "");
        assert.equal(name.value, "Plan");
        await click("Cancel");
      }
      t.data.priorityFormat = "both";
      t.data.prioritiesEnabled = false;
      pass("Priority selector switches between tags and emojis and hides on events");
      report("Checking live appearance previews");
      const openAppearance = async page => {
        await app.setting.open();
        await app.setting.openTabById("tasktime");
        settingsRoot = app.setting.activeTab.containerEl.ownerDocument;
        await until(() => settingRow(page));
        settingRow(page).click();
      };
      await openAppearance("Day");
      await until(() => settingRow("Clock ticks"));
      const preview = name => settingRow(name + " preview").querySelector(".tasktime-example");
      assert.ok(preview("Clock").inert && preview("Clock").offsetHeight > 0);
      selectValue(settingRow("Clock ring").querySelector("select"), "24");
      selectValue(settingRow("Clock ticks").querySelector("select"), "15");
      selectValue(settingRow("Clock numbers").querySelector("select"), "3");
      assert.equal(preview("Clock").querySelectorAll(".tasktime-dial-minute").length, 96);
      assert.equal(preview("Clock").querySelectorAll(".tasktime-num").length, 8);
      app.setting.close();
      await openAppearance("Appearance");
      await until(() => settingRow("Grid line interval"));
      selectValue(settingRow("Grid line interval").querySelector("select"), "15");
      assert.equal(preview("Grid").querySelectorAll(".tasktime-tl-grid-line").length, 24);
      for (const mode of ["Light", "Dark"]) {
        const slider = settingRow(mode + " mode line visibility").querySelector("input");
        slider.value = "64";
        for (const kind of ["input", "change"]) slider.dispatchEvent(new Event(kind, { bubbles: true }));
        const pane = preview("Grid").querySelector(".tasktime-example-grid-" + mode.toLowerCase());
        assert.equal(pane.style.getPropertyValue("--tasktime-grid-" + mode.toLowerCase()), "0.64");
      }
      app.setting.close();
      report("Checking block settings");
      await app.setting.open();
      await app.setting.openTabById("tasktime");
      settingsRoot = app.setting.activeTab.containerEl.ownerDocument;
      await until(() => settingRow("Blocks"));
      settingRow("Blocks").click();
      await until(() => settingRow("Block density"));
      assert.ok(settingRow("Block density") && settingRow("Block spacing"));
      assert.ok(preview("Block").inert && preview("Block").offsetHeight > 0);
      selectValue(settingRow("Block shape").querySelector("select"), "rectangle");
      preview("Block").scrollIntoView({ block: "center", behavior: "instant" });
      await until(() => preview("Block").querySelector(".tasktime-block-column").offsetWidth > 120);
      const period = settingRow("Block preview").querySelector("select");
      const joinToggle = settingRow("Connect consecutive blocks").querySelector(".checkbox-container");
      for (const layout of ["week", "day"]) {
        selectValue(period, layout);
        const run = preview("Block").querySelector('[data-period="' + layout + '"] .joins-next');
        assert.ok(run);
        const content = run.querySelector(".tasktime-block-content");
        const bounds = content.getBoundingClientRect();
        const first = run.parentElement.getBoundingClientRect();
        const vertical = layout === "week";
        const last = run.parentElement.parentElement.children[vertical ? 2 : 3].getBoundingClientRect();
        const middle = rect => vertical ? rect.top + rect.height / 2 : rect.left + rect.width / 2;
        assert.ok(Math.abs((vertical ? bounds.top : bounds.left) - middle(first)) < 1, layout + " partial start");
        assert.ok(Math.abs((vertical ? bounds.bottom : bounds.right) - middle(last)) < 1,
          layout + " partial end " + JSON.stringify({ bounds, first, last, style: content.style.cssText }));
        if (vertical) {
          const rest = run.parentElement.querySelector(".tasktime-block-remainder");
          assert.ok(rest && getComputedStyle(rest).boxShadow !== "none");
          assert.equal(rest.tagName, "BUTTON");
          const free = rest.getBoundingClientRect();
          const booked = run.getBoundingClientRect();
          assert.ok(Math.abs(free.top - first.top) < 1 && Math.abs(free.bottom - booked.top) < 1);
          assert.ok(Math.abs(free.width - first.width) < 1);
        }
        const current = preview("Block").querySelector(".tasktime-block-tile.is-current");
        assert.equal(getComputedStyle(current).outlineStyle, "none");
        assert.equal(getComputedStyle(current, "::before").pointerEvents, "none");
        if (vertical) {
          const fill = current.querySelector(".tasktime-block-task, .tasktime-block-event").getBoundingClientRect();
          const title = current.querySelector(".tasktime-block-label").getBoundingClientRect();
          const [start, end] = [...preview("Block").querySelectorAll(".tasktime-block-axis > div")].slice(1, 3)
            .map(el => el.getBoundingClientRect().top + parseFloat(getComputedStyle(el).lineHeight) / 2);
          assert.ok(Math.abs(fill.top - (start + end) / 2) < 1, "09:45 is between 09:30 and 10:00");
          assert.ok(title.top > fill.top && title.bottom <= current.querySelector(".tasktime-block-content").getBoundingClientRect().bottom);
        }
        const bridge = getComputedStyle(run, "::before");
        assert.equal(bridge.pointerEvents, "none");
        assert.equal(bridge[layout === "week" ? "height" : "width"], getComputedStyle(run).getPropertyValue("--tt-gap").trim());
        joinToggle.click();
        assert.equal(preview("Block").querySelector(".joins-next"), null);
        joinToggle.click();
        assert.ok(preview("Block").querySelector(".joins-next"));
      }
      selectValue(period, "narrow");
      const compactPreview = preview("Block");
      assert.equal(compactPreview.querySelectorAll(".is-compact-all-day .tasktime-all-day-toggle").length, 7);
      const initials = compactPreview.querySelector('[data-initials="DR"]');
      assert.ok(initials && getComputedStyle(initials, "::after").content.includes("DR"));
      assert.ok(initials.closest("button").getAttribute("aria-label").includes("Design review"));
      selectValue(period, "day");
      selectValue(settingRow("Block shape").querySelector("select"), "circle");
      assert.equal(preview("Block").querySelector(".joins-next"), null);
      selectValue(settingRow("Block spacing").querySelector("select"), "6");
      const sampleGrid = () => preview(settingRow("Category preview") ? "Category" : "Block").querySelector(".tasktime-shape-circle");
      assert.equal(sampleGrid().style.getPropertyValue("--tt-gap"), "6px");
      assert.ok(sampleGrid().querySelector(".tasktime-block-label"));
      settingRow("Show block progress").querySelector(".checkbox-container").click();
      assert.ok(!sampleGrid().querySelector(".is-elapsed"));
      assert.ok(sampleGrid().querySelector(".is-current"));
      app.setting.close();
      await openAppearance("Appearance");
      await until(() => settingRow("Activity labels"));
      const appearanceRow = () => settingRow("Configure appearance");
      const activityPreview = () => appearanceRow().querySelector(".tasktime-example");
      const layout = () => appearanceRow().querySelector(".tasktime-appearance-picker");
      const chooseLayout = async key => {
        const present = Menu.prototype.showAtPosition;
        const labels = { all: "All views", blocks: "Blocks", vertical: "Vertical calendar", horizontal: "Horizontal timeline",
          lists: "Task lists", focus: "Focus mode", clock: "Clock" };
        let openings = 0;
        try {
          Menu.prototype.showAtPosition = function (...args) {
            openings++;
            this.setUseNativeMenu(false);
            return present.apply(this, args);
          };
          const trigger = layout();
          if (settingsRoot.body.classList.contains("is-mobile") && key === "lists") {
            for (const type of ["pointerdown", "pointerup"]) trigger.dispatchEvent(new PointerEvent(type,
              { pointerType: "touch", pointerId: 41, isPrimary: true, bubbles: true, cancelable: true }));
            trigger.dispatchEvent(new MouseEvent("click", { detail: 1, bubbles: true }));
          } else trigger.click();
          const option = () => [...settingsRoot.querySelectorAll(".menu-item-title")].find(el =>
            el.isShown() && el.textContent.startsWith(labels[key]));
          await until(option);
          option().closest(".menu-item").click();
          await until(() => layout().dataset.scope === key && (key === "all" ? settingRow("Activity labels") : settingRow("Use shared appearance")));
          assert.equal(openings, 1, "Single appearance menu for " + key);
        } finally { Menu.prototype.showAtPosition = present; }
      };
      assert.equal(layout().dataset.scope, "all");
      assert.ok(!settingRow("Customize by view"));
      const originalOverrides = JSON.stringify(t.data.activityDisplayOverrides);
      for (const [key, selector] of [["vertical", ".tasktime-week-block"], ["horizontal", ".tasktime-bar"],
        ["lists", ".tt-display-line input"], ["focus", ".tt-display-line"], ["clock", ".tt-clock-label"], ["blocks", ".tasktime-block-label"]]) {
        await chooseLayout(key);
        await until(() => activityPreview().querySelector(selector));
        assert.ok(!settingRow("Activity labels"));
      }
      assert.equal(JSON.stringify(t.data.activityDisplayOverrides), originalOverrides);
      await chooseLayout("all");
      const symbols = () => [...activityPreview().querySelectorAll(".tasktime-block-label")].map(el => el.getAttribute("data-status"));
      assert.deepEqual(symbols(), [null, null, "✓"]);
      assert.ok(activityPreview().querySelector(".is-block-softened"));
      const marker = settingRow("Task status indicator").querySelector("select");
      selectValue(marker, "checkbox");
      assert.deepEqual(symbols(), ["☐", null, "☑"]);
      selectValue(marker, "none");
      assert.deepEqual(symbols(), [null, null, null]);
      settingRow("Show event diamond").querySelector(".checkbox-container").click();
      settingRow("Soften completed activities").querySelector(".checkbox-container").click();
      selectValue(marker, "dot");
      assert.deepEqual(symbols(), ["○", "◆", "●"]);
      assert.ok(!activityPreview().querySelector(".is-block-softened"));
      assert.ok(activityPreview().querySelector(".is-block-done"));
      const toggleShared = () => settingRow("Use shared appearance").querySelector(".checkbox-container").click();
      await chooseLayout("vertical");
      toggleShared();
      await until(() => settingRow("Activity labels"));
      assert.match(layout().textContent, /Custom/);
      selectValue(settingRow("Activity labels").querySelector("select"), "none");
      assert.equal(activityPreview().querySelector(".tasktime-week-block-name").textContent, "");
      assert.equal(t.data.blockLabelMode, "both");
      const appearanceBody = settingsRoot.body;
      const mobileBefore = appearanceBody.classList.contains("is-mobile");
      appearanceBody.classList.add("is-mobile");
      try {
        await chooseLayout("blocks");
        await chooseLayout("lists");
        await until(() => appearanceRow().querySelector(".tasktime-preview-disclosure"));
        const disclosure = appearanceRow().querySelector(".tasktime-preview-disclosure");
        assert.ok(disclosure && !disclosure.open);
        disclosure.querySelector("summary").click();
        await until(() => disclosure.open && activityPreview().querySelector(".tt-display-line"));
        const savedRules = t.data.activityColors, colorsOn = t.data.activityColorsEnabled;
        t.data.activityColorsEnabled = true;
        t.data.activityColors = ["health", "health/rest", "health/cardio"].map((path, index) => ({
          tag: "#time/" + path, name: ["Health", "Rest", "Cardio"][index], color: "#26976c", icon: "heart"
        }));
        toggleShared();
        await until(() => settingRow("Show category icons"));
        assert.ok(!settingRow("Task status indicator"));
        const toggleTags = () => settingRow("Show category tags").querySelector(".checkbox-container").click();
        toggleTags();
        assert.deepEqual([...activityPreview().querySelectorAll(".tasktime-category-chip")].map(chip => chip.textContent), ["Health", "Rest", "Cardio"]);
        assert.ok(!activityPreview().textContent.includes("#"));
        toggleTags();
        assert.equal(activityPreview().querySelectorAll(".tasktime-category-chip").length, 0);
        assert.ok(!activityPreview().textContent.includes("#"));
        assert.equal(activityPreview().querySelectorAll(".tasktime-category-icon").length, 3);
        t.data.activityColors = savedRules;
        t.data.activityColorsEnabled = colorsOn;
        for (const width of phoneWidths) {
          const row = appearanceRow();
          const previous = row.style.cssText;
          row.style.width = width + "px";
          row.style.maxWidth = width + "px";
          assert.ok(row.scrollWidth <= row.clientWidth + 1, "Appearance at " + width);
          assert.ok(activityPreview().querySelector("input[type=checkbox]"));
          row.style.cssText = previous;
        }
        toggleShared();
        await until(() => !settingRow("Show category icons"));
      } finally { appearanceBody.classList.toggle("is-mobile", mobileBefore); }
      await chooseLayout("clock");
      toggleShared();
      await until(() => settingRow("Clock labels"));
      assert.ok(!settingRow("Show category tags"));
      toggleShared();
      await until(() => !settingRow("Clock labels"));
      await chooseLayout("vertical");
      await until(() => settingRow("Activity labels"));
      assert.equal(settingRow("Activity labels").querySelector("select").value, "none");
      toggleShared();
      await until(() => !settingRow("Activity labels"));
      assert.ok(activityPreview().querySelector(".tasktime-week-block-name").textContent.includes("Plan"));
      assert.equal(JSON.stringify(t.data.activityDisplayOverrides), originalOverrides);
      await chooseLayout("all");
      pass("Live task status, event diamond, per-view overrides and completed fill previews");
      selectValue(settingRow("Activity labels").querySelector("select"), "none");
      assert.ok(!activityPreview().querySelector(".tasktime-block-label"));
      assert.ok(activityPreview().querySelector(".is-current"));
      assert.ok(activityPreview().querySelector(".tasktime-block-task").getAttribute("aria-label").includes("Plan"));
      selectValue(settingRow("Activity labels").querySelector("select"), "both");
      app.setting.close();
      await openAppearance("Week");
      await until(() => settingRow("Week preview"));
      assert.equal(preview("Week").querySelectorAll(".tasktime-example-days").length, 2);
      const desktopDays = () => settingRow("Days shown on desktop").querySelector("select");
      selectValue(desktopDays(), "4");
      await until(async () => (await t.loadData()).weekDaysShown === 4);
      assert.equal(preview("Week").querySelector(".tasktime-example-days").children.length, 4);
      for (const action of ["Cancel", "Reset"]) {
        report("Week reset " + action);
        const resetButton = () => [...settingRow("Reset Week").querySelectorAll("button")].find(b => b.textContent === "Reset");
        await until(() => resetButton() && !resetButton().disabled && !resetButton().closest(".is-sliding"));
        resetButton().click();
        await until(() => modal?.contentEl.textContent.includes("Reset Week?"));
        await click(action);
        await until(() => !modal?.contentEl.textContent);
        if (action === "Reset") await until(() => desktopDays()?.value === "7");
        assert.equal(desktopDays().value, action === "Cancel" ? "4" : "7");
        assert.equal(t.data.blockShape, "circle");
      }
      assert.equal(preview("Week").querySelector(".tasktime-example-days").children.length, 7);
      pass("Week live preview and confirmed page-only reset");
      app.setting.close();
      await openAppearance("Notes and storage");
      await until(() => settingRow("Daily Markdown preview"));
      assert.ok(preview("Daily Markdown").textContent.includes(t.data.noteHeading));
      app.setting.close();
      await openAppearance("Categories");
      await until(() => settingRow("Enable activity colors"));
      assert.ok(!settingRow("Category list"));
      settingRow("Enable activity colors").querySelector(".checkbox-container").click();
      await until(() => settingRow("Category list"));
      await until(() => !settingRow("Category list")?.closest(".is-sliding") && settingRow("Category list")?.clientWidth > 440);
      const categoryDayBefore = await read(target);
      const taggedDay = categoryDayBefore + "\n- [ ] Office #task/work\n  - [ ] Keep #task/work\n";
      await vault.process(vault.getFileByPath(target), () => taggedDay);
      const categoryButton = text => [...settingRow("Category list").querySelectorAll("button")].find(b => b.textContent === text);
      const categoryRows = () => [...settingRow("Category list").querySelectorAll(".tasktime-color-rule")];
      const categoryTag = row => row.querySelector('[aria-label="Category tag"]');
      const categoryByTag = value => categoryRows().find(row => categoryTag(row).value === value);
      const categoryName = row => row.querySelector('[aria-label="Category name"]');
      {
        const [first, next] = categoryRows();
        const grip = first.querySelector(".tasktime-order-grip");
        const doc = grip.ownerDocument;
        doc.body.addClass("is-mobile");
        // Synthetic pointers do not create native capture sessions.
        grip.setPointerCapture = () => {};
        try {
          next.scrollIntoView({ block: "center", behavior: "instant" });
          await wait(100);
          const start = grip.getBoundingClientRect(), end = next.getBoundingClientRect();
          const x = start.left + start.width / 2;
          const pointer = (type, y) => grip.dispatchEvent(new PointerEvent("pointer" + type, {
            pointerType: "touch", isPrimary: true, pointerId: 53, bubbles: true, clientX: x, clientY: y,
          }));
          const pan = el => el.dispatchEvent(new Event("touchmove", { bubbles: true, cancelable: true }));
          assert.equal(pan(next), true);
          assert.equal(getComputedStyle(grip).touchAction, "none");
          for (const finish of ["cancel", "up"]) {
            pointer("down", start.top + start.height / 2);
            assert.equal(pan(grip), false);
            pointer("move", end.bottom - 4);
            assert.ok(next.classList.contains("is-drop-after"));
            pointer(finish, end.bottom - 4);
            assert.ok(!doc.querySelector(".tasktime-drop-hint"));
            assert.ok(categoryRows()[finish === "cancel" ? 0 : 1] === first);
          }
          categoryButton("Undo move").click();
          assert.ok(categoryRows()[0] === first);
          pass("Mobile category grip captures downward drag, supports cancel and leaves rows scrollable");
        } finally {
          delete grip.setPointerCapture;
          doc.body.removeClass("is-mobile");
        }
      }
      const typeName = (row, value) => {
        const field = categoryName(row);
        field.value = value;
        field.dispatchEvent(new Event("input", { bubbles: true }));
      };
      categoryButton("Add category").click();
      const newColor = categoryRows().at(-1);
      typeName(newColor, "Design work");
      const pickIcon = async label => {
        newColor.querySelector(".tasktime-icon-toggle").click();
        const option = () => [...settingsRoot.querySelectorAll(".tasktime-icon-option")].find(el => el.textContent.trim() === label);
        await until(option);
        option().click();
        await until(() => !option());
      };
      await pickIcon("Health");
      assert.ok(sampleGrid().querySelector("svg.tasktime-category-icon path[fill-opacity]"));
      await pickIcon("star");
      assert.ok(sampleGrid().querySelector(".tasktime-block-label .tasktime-category-icon"));
      await pickIcon("No icon");
      assert.ok(!sampleGrid().querySelector(".tasktime-block-label .tasktime-category-icon"));
      await pickIcon("star");
      pass("Category icon picker, removal and unsaved tile preview");
      const tag = categoryTag(newColor);
      assert.equal(tag.value, "design-work");
      tag.value = "design";
      tag.dispatchEvent(new Event("input", { bubbles: true }));
      typeName(newColor, "Creative work");
      assert.equal(tag.value, "design");
      const picker = newColor.querySelector('input[type="color"]');
      const toggle = newColor.querySelector(".tasktime-color-toggle");
      const palette = newColor.querySelector(".tasktime-color-panel");
      assert.ok(palette.hidden);
      toggle.click();
      assert.ok(palette.isShown());
      const list = newColor.closest(".tasktime-category-rows");
      const size = el => el.getBoundingClientRect();
      const savedTag = tag.value;
      tag.value = "#task/team/planning/very-long-category-tag-for-small-screens";
      for (const width of [440, 280]) {
        list.style.maxWidth = width + "px";
        assert.equal(list.clientWidth, width);
        assert.ok(list.scrollWidth <= list.clientWidth + 1, "Category overflow at " + width);
        const stacked = list.clientWidth <= 375;
        const existing = categoryRows()[0];
        const disclosure = existing.querySelector(".tasktime-rule-edit");
        assert.ok(disclosure.offsetWidth);
        if (stacked) {
          assert.equal(categoryName(existing).offsetWidth, 0);
          disclosure.click();
          assert.ok(categoryName(existing).offsetWidth);
          disclosure.click();
        }
        assert.equal(size(tag).top >= size(categoryName(newColor)).bottom, stacked);
        assert.ok(size(toggle).right <= size(categoryName(newColor)).left);
        assert.ok(size(newColor.querySelector(".tasktime-remove-category")).left >= size(tag).right);
        assert.ok(size(palette.querySelector("button")).width >= 30);
      }
      list.style.removeProperty("max-width");
      tag.value = savedTag;
      assert.ok(settingRow("Category list").querySelector(".tasktime-category-status").textContent.includes("1 unsaved"));
      const otherToggle = categoryRows()[0].querySelector(".tasktime-color-toggle");
      otherToggle.click();
      assert.ok(palette.hidden);
      toggle.click();
      assert.equal(otherToggle.getAttribute("aria-expanded"), "false");
      assert.equal(palette.querySelectorAll("button").length, 12);
      assert.equal(palette.querySelector('[aria-pressed="true"]').title, "Blue");
      palette.querySelector('[aria-label="Purple"]').click();
      assert.ok(palette.hidden);
      assert.equal(picker.value, "#9968da");
      assert.equal(sampleGrid().querySelector(".tasktime-block-task").style.getPropertyValue("--tt-tint"), "#9968da");
      toggle.click();
      assert.equal(palette.querySelector('[aria-pressed="true"]').title, "Purple");
      picker.value = "#ab1234";
      for (const kind of ["input", "change"]) picker.dispatchEvent(new Event(kind, { bubbles: true }));
      await wait(200);
      assert.ok(!palette.querySelector('[aria-pressed="true"]'));
      assert.equal(toggle.style.getPropertyValue("--tt-tint"), "#ab1234");
      toggle.click();
      const badge = newColor.querySelector(".tasktime-color-sample");
      assert.equal(badge?.style.getPropertyValue("--tt-tint"), "#ab1234", "Inline draft tint");
      assert.equal(settingRow("Category preview").querySelectorAll(".tasktime-example").length, 1);
      assert.equal(sampleGrid().querySelector(".tasktime-block-task").style.getPropertyValue("--tt-tint"), "#ab1234");
      assert.ok(!t.data.activityColors.some(r => r.tag === "#task/design"));
      pass("Live clock, grid and tile previews, accessible hidden labels and unsaved color draft");
      for (const [old, next] of [["work", "office"], ["health", "exercise"]]) {
        const field = categoryTag(categoryByTag(old));
        field.value = next;
        field.dispatchEvent(new Event("input", { bubbles: true }));
      }
      categoryButton("Add category").click();
      const second = categoryRows().at(-1);
      typeName(second, "Side projects");
      const parentToggle = second.querySelector(".tasktime-rule-toggle");
      parentToggle.click();
      assert.equal(parentToggle.getAttribute("aria-pressed"), "true");
      categoryButton("Add category").click();
      const accidental = categoryRows().at(-1);
      typeName(accidental, "Accidental");
      accidental.querySelector(".tasktime-remove-category").click();
      assert.ok(!accidental.isConnected);
      assert.equal(categoryRows().at(-1), second);
      assert.equal(parentToggle.getAttribute("aria-pressed"), "true");
      categoryButton("Add category").click();
      const nestedRule = categoryRows().at(-1);
      typeName(nestedRule, "Planning");
      assert.equal(categoryTag(nestedRule).value, "planning");
      const childField = categoryTag(nestedRule);
      childField.value = "planning/extra";
      childField.dispatchEvent(new Event("input", { bubbles: true }));
      assert.equal(childField.getAttribute("aria-invalid"), "true");
      categoryButton("Save all").click();
      await wait(350);
      assert.ok(!t.data.activityColors.some(r => r.tag.includes("side-projects")));
      assert.equal(childField.ownerDocument.activeElement, childField);
      childField.value = "planning";
      childField.dispatchEvent(new Event("input", { bubbles: true }));
      const parentField = categoryTag(second);
      parentField.value = "projects";
      parentField.dispatchEvent(new Event("input", { bubbles: true }));
      assert.equal(childField.title, "#task/projects/planning");
      parentField.value = "side-projects";
      parentField.dispatchEvent(new Event("input", { bubbles: true }));
      const foldRule = second.querySelector('[aria-label="Subcategories of Side projects"]');
      foldRule.click();
      assert.ok(nestedRule.hidden);
      foldRule.click();
      assert.ok(!nestedRule.hidden);
      second.querySelector(".tasktime-color-toggle").click();
      second.querySelector('[aria-label="Teal"]').click();
      second.querySelector(".tasktime-remove-category").click();
      assert.ok(second.isConnected && nestedRule.isConnected);
      assert.ok(!second.classList.contains("is-pending-removal"));
      assert.equal(categoryTag(second).value, "side-projects");
      const savedBreak = categoryByTag("break");
      const removeBreak = savedBreak.querySelector(".tasktime-remove-category");
      removeBreak.click();
      assert.ok(savedBreak.classList.contains("is-pending-removal"));
      removeBreak.click();
      assert.ok(!savedBreak.classList.contains("is-pending-removal"));
      removeBreak.click();
      for (const action of ["Cancel", "Update notes"]) {
        categoryButton("Save all").click();
        await until(() => modal?.contentEl.querySelector(".tasktime-update-files"));
        assert.ok(modal.contentEl.textContent.includes(target));
        assert.equal(await read(target), taggedDay);
        await click(action);
        await until(() => !categoryButton("Save all").disabled);
      }
      await wait(350);
      if (newColor.isConnected) report("Save category list " + [...newColor.ownerDocument.querySelectorAll(".notice")].map(n => n.textContent).join(" / "));
      await until(() => !newColor.isConnected && categoryByTag("design"));
      assert.equal(categoryName(categoryByTag("office")).value, "Work");
      assert.ok(categoryByTag("exercise"));
      assert.equal(categoryByTag("side-projects").querySelector('input[type="color"]').value, "#13999b");
      assert.ok(!categoryByTag("break"));
      const savedChild = t.data.activityColors.find(rule => rule.tag === "#task/side-projects/planning");
      assert.equal(savedChild.color, "#13999b");
      assert.ok(savedChild.inheritColor && savedChild.inheritIcon);
      assert.equal(await read(target), taggedDay.replace("Office #task/work", "Office #task/office"));
      report("Checking category preview, cancellation and confirmed updates");
      const moved = categoryRows()[1];
      const movedTag = categoryTag(moved).value;
      const shiftCategory = (row, key) => row.querySelector(".tasktime-order-grip").dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true }));
      shiftCategory(moved, "ArrowUp");
      assert.equal(categoryRows()[0], moved);
      assert.notEqual(t.data.activityColors[0].tag, "#task/" + movedTag);
      assert.ok(settingRow("Category list").querySelector(".tasktime-category-status").textContent.includes("1 unsaved"));
      categoryButton("Save all").click();
      await until(() => !moved.isConnected && categoryRows().length > 1);
      assert.equal((await t.loadData()).activityColors[0].tag, "#task/" + movedTag);
      assert.equal(await read(target), taggedDay.replace("Office #task/work", "Office #task/office"));
      const renamed = categoryByTag("design");
      typeName(renamed, "Visual design");
      shiftCategory(categoryRows()[0], "ArrowDown");
      assert.equal(categoryTag(categoryRows()[1]).value, movedTag);
      assert.equal(categoryName(renamed).value, "Visual design");
      categoryButton("Save all").click();
      await until(() => !renamed.isConnected && categoryByTag("design"));
      assert.equal(await read(target), taggedDay.replace("Office #task/work", "Office #task/office"));
      await until(async () => (await read(target)).includes("Office #task/office"));
      assert.ok((await read(target)).includes("Keep #task/work"));
      await vault.process(vault.getFileByPath(target), () => categoryDayBefore);
      pass("Batch category edits, confirmation and scoped updates");
      assert.equal(t.data.activityColors.find(r => r.tag === "#task/design").color, "#ab1234");

      const originalNote = await read(target);
      const rootSample = originalNote + "\n- [ ] Parent #task/side-projects\n- [ ] Child #task/side-projects/planning\n  - Keep #task/side-projects\n";
      await vault.process(vault.getFileByPath(target), () => rootSample);
      const rootField = settingRow("Category root tag").querySelector("input");
      rootField.value = "area";
      rootField.dispatchEvent(new Event("change", { bubbles: true }));
      assert.equal(rootField.value, "#area");
      for (const action of ["Cancel", "Update notes"]) {
        categoryButton("Save all").click();
        await until(() => modal?.contentEl.querySelector(".tasktime-update-files"));
        assert.ok(modal.contentEl.textContent.includes(target));
        assert.equal(await read(target), rootSample);
        assert.equal(t.data.categoryRootTag, "#task");
        await click(action);
        await until(() => !categoryButton("Save all").disabled);
      }
      await until(async () => (await read(target)).includes("Child #area/side-projects/planning"));
      assert.ok((await read(target)).includes("Parent #area/side-projects"));
      assert.ok((await read(target)).includes("Keep #task/side-projects"));
      assert.equal((await t.loadData()).categoryRootTag, "#area");
      await vault.process(vault.getFileByPath(target), () => originalNote);
      pass("Root change preview, cancellation and confirmed parent and child migration");
      const setDepth = n => {
        const menu = settingRow("Maximum category depth").querySelector("select");
        assert.equal(menu.options.length, 5);
        menu.value = String(n);
        menu.dispatchEvent(new Event("change", { bubbles: true }));
      };
      const saveDepth = async n => {
        const button = categoryButton("Save all");
        button.click();
        await until(() => !button.isConnected && categoryByTag("planning") && t.data.categoryDepth === n);
        assert.equal((await t.loadData()).categoryDepth, n);
      };
      await until(() => categoryByTag("side-projects") && !rootField.isConnected);
      assert.equal(t.data.categoryDepth, 2);
      setDepth(5);
      categoryByTag("side-projects").querySelector(".tasktime-category-fold").click();
      let branch = categoryByTag("planning");
      for (const name of ["Sprint", "Sketch", "Research"]) {
        branch.querySelector(".tasktime-rule-toggle").click();
        categoryButton("Add category").click();
        branch = categoryRows().find(row => !categoryTag(row).value);
        typeName(branch, name);
      }
      const deepTag = "#area/side-projects/planning/sprint/sketch/research";
      assert.equal(categoryTag(branch).title, deepTag);
      await saveDepth(5);
      assert.ok(t.data.activityColors.some(rule => rule.tag === deepTag));
      const deepNote = originalNote + "\n- [ ] Research " + deepTag + "\n";
      await vault.process(vault.getFileByPath(target), () => deepNote);
      setDepth(2);
      await saveDepth(2);
      assert.equal(await read(target), deepNote);
      assert.ok(t.data.activityColors.some(rule => rule.tag === deepTag));
      await vault.process(vault.getFileByPath(target), () => originalNote);
      pass("Five-level organizer and lossless depth reduction");
      app.setting.close();
      body.addClass("is-mobile");
      try {
        await openAppearance("Categories");
        await until(() => settingRow("Category list")?.querySelector(".tasktime-rule-toggle"));
        await until(() => !settingRow("Category list")?.closest(".is-sliding") && settingRow("Category list")?.clientWidth > 0);
        const editor = settingRow("Category list").querySelector(".tasktime-category-rows");
        const parent = categoryByTag("side-projects");
        const child = categoryByTag("planning");
        for (const width of phoneWidths) {
          editor.style.maxWidth = width - 40 + "px";
          const toggle = parent.querySelector(".tasktime-rule-edit");
          const grip = parent.querySelector(".tasktime-order-grip");
          assert.ok(toggle.offsetHeight >= 44 && grip.offsetWidth >= 44,
            "Mobile category touch size " + [width, editor.clientWidth, toggle.offsetHeight, grip.offsetWidth, grip.offsetHeight]);
          assert.equal(toggle.getAttribute("aria-expanded"), "false");
          if (!child.hidden) parent.querySelector(".tasktime-category-fold").click();
          assert.ok(child.hidden && !categoryTag(parent).offsetHeight);
          const select = parent.querySelector(".tasktime-rule-toggle");
          select.click();
          assert.equal(select.getAttribute("aria-pressed"), "true");
          assert.ok(child.hidden && !categoryTag(parent).offsetHeight);
          toggle.click();
          assert.ok(child.hidden && categoryTag(parent).offsetHeight >= 44);
          assert.equal(select.getAttribute("aria-pressed"), "true");
          select.click();
          assert.ok(categoryTag(parent).offsetHeight >= 44);
          parent.querySelector(".tasktime-category-fold").click();
          const left = item => item.querySelector(".tasktime-rule-toggle").getBoundingClientRect().left;
          assert.ok(left(child) > left(parent), "Nested name is indented at " + width);
          for (const peer of categoryRows().filter(r => !r.hidden && !r.classList.contains("is-subcategory"))) {
            assert.equal(left(peer), left(parent), "Root alignment at " + width);
          }
          child.querySelector(".tasktime-rule-toggle").click();
          assert.ok(categoryTag(child).offsetHeight >= 44);
          child.querySelector(".tasktime-color-toggle").click();
          const swatch = child.querySelector(".tasktime-color-choice");
          assert.ok(swatch.offsetHeight >= 44 && swatch.offsetWidth >= 44);
          child.querySelector(".tasktime-color-toggle").click();
          assert.ok(editor.scrollWidth <= editor.clientWidth + 1, "Mobile categories fit " + width);
          child.querySelector(".tasktime-rule-toggle").click();
          toggle.click();
        }
        setDepth(5);
        for (const key of ["planning", "sprint", "sketch"]) {
          const row = categoryByTag(key);
          if (row.querySelector(".tasktime-category-fold").getAttribute("aria-expanded") === "false")
            row.querySelector(".tasktime-category-fold").click();
        }
        const deep = categoryByTag("research");
        assert.ok(!deep.hidden);
        deep.querySelector(".tasktime-rule-edit").click();
        for (const width of phoneWidths) {
          editor.style.maxWidth = width - 40 + "px";
          assert.ok(editor.scrollWidth <= editor.clientWidth + 1, "Deep category overflow at " + width);
        }
        parent.querySelector(".tasktime-category-fold").click();
        assert.ok(deep.hidden);
        setDepth(2);
        pass("Mobile category editor and disclosure at five phone widths");
      } finally {
        body.removeClass("is-mobile");
      }
      settingRow("Enable activity colors").querySelector(".checkbox-container").click();
      await until(() => !settingRow("Category list"));
      app.setting.close();
      pass("Optional tag and native color picker");
      report("Checking minute-level day hours");
      await app.setting.open();
      await app.setting.openTabById("tasktime");
      // Reopening Settings can create a new document.
      settingsRoot = app.setting.activeTab.containerEl.ownerDocument;
      await until(() => settingRow("Day hours"));
      settingRow("Day hours").click();
      await until(() => settingRow("Enable day hours"));
      settingRow("Enable day hours").querySelector(".checkbox-container").click();
      await until(() => settingRow("Start time"));
      preview("Day hours").scrollIntoView({ block: "center", behavior: "instant" });
      await until(() => preview("Day hours").querySelector(".tasktime-hours-track")?.offsetWidth > 0);
      for (const [label, value] of [["Start time", "08:30"], ["End time", "17:07"]]) {
        const field = settingRow(label).querySelector('input[type="time"]');
        assert.equal(field.step, "300");
        field.value = value;
        field.dispatchEvent(new Event("input", { bubbles: true }));
        assert.ok(field.validity.valid);
      }
      assert.ok(preview("Day hours").textContent.includes("8h 37m"));
      const hoursTrack = preview("Day hours").querySelector(".tasktime-hours-track");
      const trackWidth = hoursTrack.offsetWidth;
      const fill = hoursTrack.firstElementChild;
      assert.ok(trackWidth > 0);
      assert.ok(Math.abs(parseFloat(getComputedStyle(fill).marginInlineStart) - trackWidth * 510 / 1440) < 1);
      assert.ok(Math.abs(fill.offsetWidth - trackWidth * 517 / 1440) < 1);
      assert.notEqual(t.data.endMinute, 7);
      settingRow("Save day hours").querySelector("button").click();
      await until(async () => (await t.loadData()).endMinute === 7);
      app.setting.close();
      pass("Day hours accept picker increments and exact typed minutes");
      report("Checking focus mode and Daily Note completion");
      const previousText = await read(daily);
      const originalColorsEnabled = t.data.activityColorsEnabled;
      t.data.activityColorsEnabled = true;
      const originalFiles = files();
      const todayFile = vault.getFileByPath(daily);
      const repeats = t.data.repeatsEnabled;
      t.data.repeatsEnabled = false;
      try {
        const header = previousText.startsWith("---") ? previousText.split(/\n---\s*\n/)[0] + "\n---\n" : "";
        const sample = header + "## TaskTime\n- [ ] 00:00 - 24:00 Focus [[Project|work]] #area/design\n  - [ ] Child\n";
        await vault.process(todayFile, () => sample);
        assert.ok(app.commands.executeCommandById("tasktime:open-focus"));
        await until(() => modal?.contentEl.querySelector(".tasktime-focus-time"));
        assert.equal(modal.contentEl.querySelector("h2").textContent, "Focus work");
        assert.ok(modal.contentEl.querySelector("h2 .tasktime-category-icon"));
        assert.equal(modal.contentEl.querySelector("h2 a").textContent, "work");
        t.data.showBlockTags = true;
        modal.refresh();
        assert.equal(modal.contentEl.querySelector("h2").textContent, "Focus work · Visual design");
        t.data.showBlockTags = false;
        modal.refresh();
        assert.equal(modal.contentEl.querySelector(".tasktime-focus-stage").style.getPropertyValue("--tt-tint"), "#ab1234");
        const clock = () => modal.contentEl.querySelector(".tasktime-focus-time").textContent;
        const ring = modal.contentEl.querySelector(".tasktime-focus-ring");
        assert.ok(ring && ring.clientWidth >= 120);
        assert.equal(ring.style.getPropertyValue("--tt-ring-color"), "#ab1234");
        assert.ok(ring.querySelector('[role="progressbar"]').hasAttribute("aria-valuenow"));
        assert.ok(ring.querySelector(".tasktime-focus-time").getBoundingClientRect().width <= ring.clientWidth - 14);
        const initial = clock();
        await until(() => clock() !== initial);
        assert.equal(await read(daily), sample);
        await click("Complete");
        await until(async () => (await read(daily)).includes("- [x] 00:00"));
        assert.equal(await read(daily), sample.replace("- [ ] 00:00", "- [x] 00:00"));
        await until(() => modal.contentEl.querySelector("h2")?.textContent === "Free time");
        await until(() => [...view.contentEl.ownerDocument.querySelectorAll(".tasktime-feedback")].some(node =>
          node.textContent.includes("Task completed") && node.querySelector(".tasktime-feedback-check")));
        const storedPlan = t.getPlan;
        try {
          t.getPlan = date => date === today ? [] : [{ id: "tomorrow", name: "Check plan", start: 540, duration: 45 }];
          modal.refresh();
          assert.equal(modal.contentEl.querySelector(".tasktime-focus-next-label").textContent, "Next · Tomorrow");
          assert.equal(modal.contentEl.querySelector(".tasktime-focus-caption").textContent, "until next activity");
          assert.match(clock(), /^\d\d:\d\d:\d\d$/);
          assert.equal(modal.contentEl.querySelector(".tasktime-focus-transition").textContent, "Task · 45m");
          assert.ok(!button("Complete"));
        } finally { t.getPlan = storedPlan; }
        await vault.process(todayFile, () => header + "## TaskTime\n- 00:00 - 24:00 Focus event\n");
        await t.syncDay(today);
        await until(() => modal.contentEl.querySelector("h2")?.textContent === "Focus event");
        assert.ok(!button("Complete"));
        modal.close();
        assert.deepEqual(files(), originalFiles);
        pass("Focus countdown, linked title, guarded checkbox completion, live event update and no new notes");
      } finally {
        t.data.activityColorsEnabled = originalColorsEnabled;
        await vault.process(todayFile, () => previousText);
        t.data.repeatsEnabled = repeats;
        await t.syncDay(today);
      }
      report("Transferring a block to Weekly Tasks and back");
      const weekJournal = await plugins.journals.api.ensureNote({ journal: "QAWeek", writeType: "week" }, day(6),
        { confirm: false, prompt: false });
      const weekFile = weekJournal.note.file;
      const weekStart = weekJournal.note.date;
      const originalSettings = { ...t.data };
      // Even in the Daily Notes profile the round trip uses Journals for both periods.
      const dayFile = (await plugins.journals.api.ensureNote({ journal: "QA", writeType: "day" }, day(6),
        { confirm: false, prompt: false })).note.file;
      const originalDay = await vault.read(dayFile);
      try {
        Object.assign(t.data, { weeklyTasksEnabled: true, noteSource: "journals", journalName: "QA", weeklyJournalName: "QAWeek",
          hideWeeklyNoteTasks: false, weekStartsOn: moment(weekStart).day(), weekDaysShown: 7,
          dayHoursEnabled: false, weekLayout: "blocks", showWeekTasks: false });
        t.resetNoteCache();
        await vault.process(dayFile, text => text + (journal ? "" : "\n## " + t.data.noteHeading) + "\n- [ ] 13:00 - 14:00 Transfer #work\n  - [ ] Read [[Plan]]\n");
        view.showPlanner("week-blocks");
        view.selectDate(day(6));
        await t.syncDays(view.displayedDays);
        view.refresh();
        const calendar = view.contentEl;
        const column = () => calendar.querySelectorAll(".tasktime-block-column")[view.displayedDays.indexOf(day(6))];
        const drag = (from, to) => {
          const grid = calendar.querySelector(".tasktime-block-grid");
          const tile = from.closest(".tasktime-block-tile") || to.closest(".tasktime-block-tile");
          if (grid && tile) grid.scrollTop += tile.getBoundingClientRect().top - grid.getBoundingClientRect().top - 30;
          else {
            from.scrollIntoView({ block: "nearest", behavior: "instant" });
            to.scrollIntoView({ block: "nearest", behavior: "instant" });
          }
          for (const type of ["pointerdown", "pointermove", "pointerup"]) {
            const start = type === "pointerdown";
            const r = (start ? from : to).getBoundingClientRect();
            (start ? from : calendar.ownerDocument).dispatchEvent(new PointerEvent(type, {
              bubbles: true, cancelable: true, pointerId: 85, isPrimary: true, pointerType: "mouse",
              clientX: r.left + r.width / 2, clientY: r.top + r.height / 2,
            }));
            if (type === "pointermove") assert.ok(to.closest(".tasktime-all-day-drop-target"));
          }
        };
        const scheduled = column().querySelector('[aria-label*="Transfer #work"]');
        assert.ok(scheduled, "Scheduled transfer task");
        drag(scheduled, calendar.querySelector(".tasktime-weekly-note-tasks .tasktime-task-list-header"));
        await until(() => t.getWeeklyTasks(weekStart).some(a => a.name === "Transfer #work"));
        assert.ok((await vault.read(weekFile)).includes("- [ ] Transfer #work\n  - [ ] Read [[Plan]]"));
        assert.ok(!(await vault.read(dayFile)).includes("Transfer #work"));
        const handle = calendar.querySelector(".tasktime-weekly-note-task .tasktime-all-day-grip");
        drag(handle, column().children[15].querySelector("button"));
        await until(() => plan(6).some(a => a.start === 900 && a.duration === 60 && a.name === "Transfer #work"));
        assert.ok((await vault.read(dayFile)).includes("15:00 - 16:00 Transfer #work\n  - [ ] Read [[Plan]]"));
        assert.ok(!(await vault.read(weekFile)).includes("Transfer #work"));
        pass("Live weekly Journals note round trip preserves tag and nested checklist");
        report("Scheduling a Weekly Task on the Cycle grid");
        t.data.cycleEnabled = true;
        t.data.cycleAnchor = day(1);
        t.data.cyclePeriod = "weeks";
        await t.transferWeekly(weekStart, false, plan(6).find(a => a.name === "Transfer #work").id, day(6));
        view.showPlanner("cycle");
        await t.syncDays([day(6)]);
        view.refresh();
        view.selectDate(day(6));
        calendar.querySelector('[data-tt-nav="cycle-tasks"]').click();
        const grip = calendar.querySelector(".tasktime-weekly-note-task .tasktime-all-day-grip");
        drag(grip, calendar.querySelector('[data-cycle-date="' + day(6) + '"]'));
        await until(() => t.getAllDay(day(6)).some(a => a.name === "Transfer #work"));
        assert.ok((await vault.read(dayFile)).includes("- [ ] Transfer #work\n  - [ ] Read [[Plan]]"));
        assert.ok(!(await vault.read(weekFile)).includes("Transfer #work"));
        pass("Cycle grid drop moves Weekly Tasks to Daily Notes with tags and children");
        t.data.continuousCycleAgenda = true;
        await t.persist();
        assert.equal(t.data.continuousCycleAgenda, true);
      } finally {
        Object.assign(t.data, originalSettings, { cyclePanelMode: t.data.cyclePanelMode, continuousCycleAgenda: t.data.continuousCycleAgenda });
        await vault.process(dayFile, () => originalDay);
        await t.persist();
      }
      result.files = files();
      pass("Leap month end and conflict-filtered today command");
    } catch (error) {
      result.modal = modal?.contentEl.textContent.slice(0, 500);
      throw error;
    } finally { Modal.prototype.open = open; }
  }
};

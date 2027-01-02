import { currentFreeSlot, currentTimerTask } from "../../domain/activity-timer";
import { mobileUI } from "../mobile";
import { renderActivityLabel } from "../activity-label";
import { enabledActivityColors, tintActivity } from "../activity-tint";
import { markRepeat } from "../task-tooltip";
import { completionCounts } from "../../domain/task-details";
import { iconButton } from "./icon-button";
import { moment } from "../../integrations/moment";
import { setIcon } from "obsidian";
import type { Activity, Slot } from "../../core/types";
import { currentSlot, dateKey, MIN_ACTIVITY, nextFreeSpan, formatClock, formatDuration, parseKey, slotColor, weekdayName } from "../../domain/plan";
import { displayTaskName, priorityFromTitle } from "../../domain/priority";
import { isWeekend, weekNumber, weekStart, weeklyKey } from "../../domain/weekly";
import type TaskTimePlugin from "../../main";
import { bindAllDaySource, bindAllDayTarget } from "../calendar/all-day-drag";
import { drawChildItems } from "../children-view";
import { bindEntryKeys, bindTaskContext } from "../task-actions";
import { calendarTitle, decorateTitle } from "../activity-display";
import { activityDisplay } from "../../core/config";
import type { PlannerContext } from "./context";
type TaskListContext = Pick<PlannerContext, "groupedWeekTasks" | "closeWeekTasks" | "minimalBlocks" | "displayedDays" | "plugin" | "date" | "mode" | "selectDate" | "hideAllDay" | "collapsedListDays" | "collapsedSchedules" | "showTasks" | "expandedEmptyDays" | "collapsedAllDay" | "expandedAllDay" | "contentEl" | "render" | "busy" | "dirty" | "priorityTags" | "childDisclosure" | "weeklyTasksCollapsed">;

/** Daily, weekly-note, and grouped task presentation; mutations stay in the plugin API. */
export class PlannerTaskLists {
  constructor(private context: TaskListContext) { }
  private get display() { return activityDisplay(this.context.plugin.data, "lists"); }
  private get colors() { return enabledActivityColors(this.context.plugin.data); }
  private eventMarker(row: HTMLElement) {
    row.addClass("is-event");
    if (this.display.showBlockEventDiamond) row.createSpan({ cls: "tasktime-event-marker", attr: { role: "img", "aria-label": "Event", title: "Event" } });
  }

  drawPills(root: HTMLElement, plan: ReturnType<TaskTimePlugin["getPlan"]>, nowMin: number, create: (start: number, duration: number) => void) {
    const { plugin, date } = this.context;
    const schedule = plugin.timerSchedule?.(date);
    const { current } = currentSlot(plan, nowMin);
    const next = plan.find(task => task.start > nowMin && !task.done);
    if (!current) return;
    // Filtered bookings still reserve time. Never suggest a free slot over one.
    const slot = { day: date, start: current.start, duration: current.duration };
    if (current.empty && !currentFreeSlot(slot, schedule, new Date())) return;
    const end = current.start + current.duration;
    const remaining = (current.empty ? (schedule ?? []).reduce((until, item) =>
      !item.allDay && item.start > nowMin ? Math.min(until, item.start) : until, end) : end) - nowMin;
    const gap = !next && schedule ? nextFreeSpan(schedule, current.empty ? nowMin : end) : undefined;
    // A gap already in progress belongs to Now, even if the user folded Next earlier.
    const nowOnly = current.empty && !next && (!gap || gap.start === nowMin);
    const addGap = (card: HTMLElement) => {
      if (!gap) return;
      const start = formatClock(gap.start, plugin.data.clockFormat);
      const duration = formatDuration(gap.duration);
      const add = card.createEl("button", { cls: "tasktime-next-add", text: "+ Add",
        attr: { type: "button", "aria-label": `Add activity at ${start} · ${duration} free` } });
      add.onclick = () => create(gap.start, Math.min(30, gap.duration));
    };
    const key = "tasktime:now-next:collapsed";
    const collapsed = plugin.app?.loadLocalStorage?.(key) === true;
    const box = root.createDiv({ cls: "tasktime-pills", attr: { "data-position": plugin.data.nowNextPosition } });
    const openFocus = () => plugin.openFocus(current.empty ? undefined : current.id);
    const row = (label: "Now" | "Next", entry: Slot, time: string) => {
      const card = box.createDiv({ cls: "tasktime-card" });
      if (!entry.empty) tintActivity(card, entry.name, this.colors);
      markRepeat(card, entry);
      if (!entry.empty) bindTaskContext(card, point => this.context.plugin.showTaskMenu(point, this.context.date, entry));
      if (label === "Now" && plugin.data.showNowFocusButton) {
        const focus = card.createEl("button", { cls: "tasktime-card-label tasktime-focus-open", text: label,
          attr: { "aria-label": "Open focus mode", title: "Open focus mode" } });
        focus.onclick = openFocus;
      } else card.createSpan({ cls: "tasktime-card-label", text: label });
      const title = card.createSpan({ cls: "tasktime-pill-name" });
      if (entry.plainBullet) card.addClass("is-event");
      calendarTitle(title, entry, { ...this.display, priorityTags: this.context.priorityTags, activityColors: this.colors },
        (target, newLeaf) => void this.context.plugin.openTaskLink(target, newLeaf, this.context.date), true);
      if (!entry.empty || remaining >= MIN_ACTIVITY) {
        const open = () => entry.empty ? create(nowMin, Math.min(remaining, 30)) : plugin.openActivityModal(date, entry);
        title.setAttribute("role", "button");
        bindEntryKeys(title, open);
        title.onclick = event => {
          if (!event.defaultPrevented && !(event.target as Element).closest("a,button")) open();
        };
      }
      card.createSpan({ cls: "tasktime-left", text: time });
      if (label === "Now") {
        const timer = plugin.activityTimer;
        if (plugin.data.showNowActivityTimer && timer && (timer.active ||
          (plugin.data.activityTimerEnabled && (entry.empty || currentTimerTask(date, entry, new Date()))))) {
          iconButton(card, timer.active ? "timer" : "circle-play", timer.menuLabel, () => {
            if (timer.active) timer.open();
            else if (entry.empty) timer.open(undefined, slot);
            else timer.open(entry);
          }).addClass("tasktime-now-timer");
        }
        if (nowOnly) return addGap(card);
        const toggle = iconButton(card, collapsed ? "chevron-down" : "chevron-up",
          (collapsed ? "Expand" : "Collapse") + " Now and Next", () => {
            plugin.app.saveLocalStorage(key, !collapsed);
            this.context.render();
            this.context.contentEl.querySelector<HTMLElement>(".tasktime-now-toggle")?.focus({ preventScroll: true });
          });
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
    const duration = formatDuration(gap.duration);
    addGap(card);
    card.createSpan({ cls: "tasktime-left", text: `${start} · ${duration} free` });
  }

  drawAllDay(root: HTMLElement, day: string, variant?: "count" | "drawer") {
    if (this.context.hideAllDay) return;
    const host = root.createDiv({ cls: "tasktime-all-day" });
    const items = this.context.plugin.getAllDay(day);
    const collapsed = variant ? this.context.expandedAllDay !== day : this.context.collapsedAllDay.has(day) ||
      (this.context.mode === "day" && !items.length && !this.context.expandedEmptyDays.has(day));
    if (variant === "drawer") {
      host.createDiv({ cls: "tasktime-all-day-label", text: weekdayName(day) + " · " + day });
    } else {
      const count = variant === "count";
      const toggle = host.createEl("button", {
        cls: "tasktime-all-day-label tasktime-all-day-toggle",
        text: count ? String(items.length) : `${collapsed ? "▸" : "▾"} All-day · ${items.length}`,
        attr: { "aria-expanded": String(!collapsed), "aria-label": `${collapsed ? "Expand" : "Collapse"} all-day tasks for ${day} (${items.length})` }
      });
      if (count) {
        toggle.setAttribute("data-day", day);
        if (!items.length) toggle.addClass("is-empty-count");
      }
      toggle.onclick = () => {
        if (count) this.context.expandedAllDay = collapsed ? day : undefined;
        else if (collapsed) {
          this.context.collapsedAllDay.delete(day);
          if (!items.length && this.context.mode === "day") this.context.expandedEmptyDays.add(day);
        } else {
          this.context.collapsedAllDay.add(day);
          this.context.expandedEmptyDays.delete(day);
        }
        this.context.render();
        if (this.context.mode === "day") this.context.contentEl.querySelector<HTMLElement>(".tasktime-all-day-toggle")?.focus({ preventScroll: true });
        if (count) this.context.contentEl.querySelector<HTMLElement>(`.tasktime-all-day-toggle[data-day="${day}"]`)?.focus({ preventScroll: true });
      };
    }
    bindAllDayTarget(host, () => ({ date: day, convertToAllDay: true }), (task, target) => {
      if (this.context.mode === "cycle" && !task.date.startsWith("weekly:")) return task.preserveTime
        ? this.context.plugin.moveTimedToAllDay(task.date, task.id, target.date, true)
        : this.context.plugin.moveTaskToDate(task.date, task.id, target.date);
      return task.preserveTime ? this.context.plugin.moveTimedToAllDay(task.date, task.id, target.date) : this.context.plugin.moveAllDay(task.date, task.id, target.date);
    });
    if (variant === "count" || collapsed) return; // Keep the header registered as a drop target while folded.
    if (!items.length) host.createDiv({ cls: "tasktime-all-day-empty", text: "Drop here to make all-day" });
    for (const task of items) {
      const row = host.createDiv({ cls: "tasktime-all-day-task" });
      tintActivity(row, task.name, this.colors);
      markRepeat(row, task);
      {
        const handle = row.createEl("button", { cls: "clickable-icon tasktime-all-day-grip", attr: { "aria-label": `Drag ${task.name} to a day or time`, title: "Drag to another day or onto a time slot" } });
        setIcon(handle, "grip-vertical");
        bindAllDaySource(handle, { date: day, id: task.id, name: task.name }, (busy) => {
          this.context.busy = busy; if (!busy && this.context.dirty) this.context.render();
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
      renderActivityLabel(title, displayTaskName(task.name, this.context.priorityTags, task.plainBullet, undefined, this.display.showBlockTags), this.colors, (target, newLeaf) => void this.context.plugin.openTaskLink(target, newLeaf, day));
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
      drawChildItems(row, task.children, (line, done) => this.context.plugin.markChildDone(day, task.id, line, done),
        (target, newLeaf) => void this.context.plugin.openTaskLink(target, newLeaf, day), this.context.childDisclosure(day, task.id));
    }
  }

  drawWeeklyNoteTasks(root: HTMLElement, grouped = false) {
    const start = weekStart(this.context.displayedDays[0], this.context.plugin.data.weekStartsOn);
    const tasks = this.context.plugin.getWeeklyTasks(start);
    const shelf = root.createDiv({ cls: "tasktime-weekly-note-tasks" });
    bindAllDayTarget(shelf, () => ({ date: weeklyKey(start), label: "Weekly Tasks", convertToAllDay: true }),
      (task) => task.date === weeklyKey(start) ? Promise.resolve(true) : this.context.plugin.transferWeekly(start, false, task.id, task.date));
    const header = shelf.createDiv({ cls: "tasktime-task-list-header" });
    if (grouped) {
      header.createEl("h4", { text: `Weekly Tasks · ${tasks.length}` });
    } else {
      const toggle = header.createEl("button", {
        text: `${this.context.weeklyTasksCollapsed ? "▸" : "▾"} Weekly Tasks · ${tasks.length}`,
        attr: { "aria-expanded": String(!this.context.weeklyTasksCollapsed) }
      });
      toggle.onclick = () => { this.context.weeklyTasksCollapsed = !this.context.weeklyTasksCollapsed; this.context.render(); };
    }
    const actions = header.createDiv({ cls: "tasktime-weekly-note-actions" });
    iconButton(actions, "plus", "Add task to weekly note", () => this.context.plugin.openWeeklyTaskDialog(start));
    if (this.context.weeklyTasksCollapsed) return;
    const body = shelf.createDiv({ cls: "tasktime-weekly-note-body" });
    const error = this.context.plugin.getWeeklyError(start);
    body.createDiv({ cls: "tasktime-hint", text: error ?? (tasks.length ? this.context.mode === "cycle" ? "Drag to a date to plan an all-day task." : "Drag to a day or time slot. Drop daily tasks here to return them to the week." : "No weekly tasks yet. Add a task or drop a daily task here.") });
    for (const task of tasks) {
      const row = body.createDiv({ cls: "tasktime-weekly-note-task", attr: { tabindex: "0", "aria-label": `Edit ${task.name}` } });
      tintActivity(row, task.name, this.colors);
      bindTaskContext(row, point => this.context.plugin.showWeeklyTaskMenu(point, start, task, this.context.displayedDays));
      row.onclick = () => this.context.plugin.openWeeklyTaskDialog(start, task);
      row.onkeydown = event => {
        if (event.target === row && (event.key === "Enter" || event.key === " ")) {
          event.preventDefault(); this.context.plugin.openWeeklyTaskDialog(start, task);
        }
      };
      const handle = row.createEl("button", { cls: "clickable-icon tasktime-all-day-grip", attr: { "aria-label": `Plan ${task.name} on a day` } });
      setIcon(handle, "grip-vertical");
      handle.onclick = event => event.stopPropagation();
      bindAllDaySource(handle, { date: weeklyKey(start), id: task.id, name: task.name }, busy => {
        this.context.busy = busy; if (!busy && this.context.dirty) this.context.render();
      });
      if (task.plainBullet) this.eventMarker(row);
      else {
        const check = row.createEl("input", { attr: { type: "checkbox", "aria-label": task.name } });
        check.checked = !!task.done;
        check.onclick = event => event.stopPropagation();
        check.onchange = () => void this.context.plugin.markWeeklyDone(start, task.id, check.checked);
      }
      const title = row.createSpan({ cls: task.done && this.display.softenCompletedBlocks ? "tasktime-weekly-title is-done" : "tasktime-weekly-title" });
      const tags = this.context.priorityTags;
      renderActivityLabel(title, displayTaskName(task.name, tags, task.plainBullet, undefined, this.display.showBlockTags), this.colors, (target, newLeaf) => void this.context.plugin.openTaskLink(target, newLeaf, weeklyKey(start)));
      decorateTitle(title, task, { ...this.display, activityColors: this.colors });
      const priority = !task.plainBullet && tags && priorityFromTitle(task.name, tags);
      if (priority) title.createSpan({ cls: "tasktime-priority", text: priority });
      const plan = row.createEl("button", { attr: { "aria-label": `Choose a day for ${task.name}` } });
      if (mobileUI(row.ownerDocument)) {
        plan.classList.add("clickable-icon", "tasktime-plan-day");
        setIcon(plan, "calendar-plus");
      } else plan.textContent = "Plan…";
      plan.onclick = event => { event?.stopPropagation(); const r = plan.getBoundingClientRect(); this.context.plugin.showWeeklyTaskMenu({ x: r.left, y: r.bottom }, start, task, this.context.displayedDays); };
      drawChildItems(row, task.children, (line, done) => this.context.plugin.markWeeklyDone(start, task.id, done, line),
        (target, newLeaf) => void this.context.plugin.openTaskLink(target, newLeaf, weeklyKey(start)), this.context.childDisclosure(`weekly:${start}`, task.id));
    }
  }

  drawSelectedDay(root: HTMLElement, day: string, nowMin: number, today: string) {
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

  private closePaneButton(parent: HTMLElement, day?: string) {
    iconButton(parent, "x", day ? "Close day tasks" : "Close week tasks", () => this.context.closeWeekTasks(day));
  }

  drawWeekList(root: HTMLElement, nowMin: number, today: string, panelHeader?: HTMLElement) {
    const section = root.createDiv({ cls: "tasktime-week-task-list" });
    const { displayedDays, collapsedListDays, plugin } = this.context;
    const header = panelHeader ?? section.createDiv({ cls: "tasktime-week-list-heading" });
    if (!panelHeader) header.createEl("h3", { text: `Week ${weekNumber(displayedDays[0], plugin.data.weekStartsOn).week} tasks` });
    const rows: { day: string; button: HTMLElement; body: HTMLElement }[] = [];
    const weekly = plugin.data.weeklyTasksEnabled && !plugin.data.hideWeeklyNoteTasks;
    if (weekly && !panelHeader) this.drawWeeklyNoteTasks(section, true);
    const allFolded = () => (!weekly || this.context.weeklyTasksCollapsed) &&
      displayedDays.every(day => collapsedListDays.has(day));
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
    }, false) : undefined;
    if (!panelHeader && this.context.groupedWeekTasks) this.closePaneButton(header);
    function update() {
      if (toggleAll) {
        const expand = allFolded();
        const label = (expand ? "Expand" : "Collapse") + (weekly ? " all tasks" : " all days");
        toggleAll.setAttribute("aria-label", label);
        toggleAll.title = label;
        setIcon(toggleAll, expand ? "chevrons-up-down" : "chevrons-down-up");
      }
      for (const { day, button, body } of rows) {
        body.hidden = collapsedListDays.has(day);
        button.setAttribute("aria-expanded", String(!body.hidden));
      }
    }
    for (const day of displayedDays) {
      const group = section.createDiv({ cls: "tasktime-week-task-day" });
      if (plugin.data.shadeWeekends && isWeekend(day, plugin.data.weekendDays)) group.addClass("tasktime-weekend");
      const heading = this.drawTaskListHeader(group, day, moment(parseKey(day)).format("ddd, D MMM"), true);
      const button = heading.querySelector<HTMLElement>(".tasktime-list-day-toggle")!;
      if (day === today) button.setAttribute("aria-current", "date");
      const body = group.createDiv({ cls: "tasktime-list-day-body" });
      rows.push({ day, button, body });
      button.onclick = () => {
        if (!collapsedListDays.delete(day)) collapsedListDays.add(day);
        update();
      };
      this.bindDayListTarget(group, day);
      this.drawAllDay(body, day);
      const plan = plugin.getPlan(day);
      if (plan.length) this.drawList(body, plan, day === today ? nowMin : null, day);
      else body.createDiv({ cls: "tasktime-hint", text: "No schedule · Use + or drop a task here" });
    }
    update();
  }

  bindDayListTarget(group: HTMLElement, day: string) {
    bindAllDayTarget(group, () => ({ date: day, preserveTime: true }), (task) =>
      task.date.startsWith("weekly:") ? this.context.plugin.moveAllDay(task.date, task.id, day) : this.context.plugin.moveTaskToDate(task.date, task.id, day));
  }

  taskActions(row: HTMLElement, controls: HTMLElement, date: string, task: Activity) {
    bindEntryKeys(row, () => this.context.plugin.openActivityModal(date, task));
    bindTaskContext(row, (point) => this.context.plugin.showTaskMenu(point, date, task));
    const more = controls.createEl("button", { cls: "clickable-icon tasktime-task-more", attr: { "aria-label": `Actions for ${task.name}`, title: "Task actions" } });
    setIcon(more, "ellipsis");
    more.onclick = (event) => {
      event.stopPropagation(); const rect = more.getBoundingClientRect();
      this.context.plugin.showTaskMenu({ x: rect.left, y: rect.bottom }, date, task);
    };
  }

  drawTaskListHeader(root: HTMLElement, date: string, title: string, collapsible = false) {
    const header = root.createDiv({ cls: "tasktime-task-list-header" });
    const heading = header.createEl("h4");
    if (collapsible) {
      const button = heading.createEl("button", { cls: "tasktime-list-day-toggle", attr: { type: "button" } });
      setIcon(button.createSpan({ attr: { "aria-hidden": "true" } }), "chevron-down");
      button.createSpan({ text: title });
    } else heading.textContent = title;
    const tasks = [...this.context.plugin.getPlan(date), ...(this.context.hideAllDay ? [] : this.context.plugin.getAllDay(date))];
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
        if (this.context.busy) return;
        this.context.showTasks = false;
        this.context.render();
        void this.context.plugin.persist();
        this.context.contentEl.querySelector<HTMLElement>(".tasktime-day-tasks")?.focus({ preventScroll: true });
      };
      const button = iconButton(header, "x", "Close task panel", close);
      button.addClass("tasktime-day-close");
      button.setAttribute("data-tt-nav", "day-close");
      root.onkeydown = event => {
        if (event.key !== "Escape" || event.defaultPrevented || this.context.busy ||
          (event.target as Element).closest('textarea,input:not([type="checkbox"]),[contenteditable="true"]') ||
          root.ownerDocument.querySelector(".menu, .modal-container")) return;
        event.stopPropagation();
        close();
      };
    }
    return heading;
  }

  drawList(root: HTMLElement, plan: ReturnType<TaskTimePlugin["getPlan"]>, nowMin: number | null, date = this.context.date) {
    const side = root.closest(".tasktime-side-panel");
    if (this.context.mode === "day") {
      this.drawTaskListHeader(root, date, "Tasks");
      this.drawAllDay(root, date);
    }
    if (this.context.mode === "day" || (side && plan.length)) {
      const section = root.createEl("details", { cls: "tasktime-panel-schedule" });
      section.createEl("summary", { text: "Scheduled · " + plan.length });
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
    const list = root.createEl("ul", { cls: "tasktime-list", attr: { tabindex: "0", "aria-label": "Scheduled tasks" } });
    for (const a of plan) {
      const active = nowMin !== null && nowMin >= a.start && nowMin < a.start + a.duration;
      const li = list.createEl("li", { cls: active ? "tasktime-item is-active" : "tasktime-item" });
      li.setAttribute("data-tt-slot", date + "/" + a.start);
      const tint = tintActivity(li, a.name, this.colors);
      markRepeat(li, a);
      if (a.done && this.display.softenCompletedBlocks) li.addClass("is-done");
      if (date < dateKey(new Date()) || (nowMin !== null && a.start + a.duration <= nowMin)) li.addClass("is-past");
      if (a.plainBullet) this.eventMarker(li);
      else {
        const check = li.createEl("input", {
          cls: "tasktime-completion",
          attr: { type: "checkbox", "aria-label": `${a.done ? "Mark unfinished" : "Mark done"}: ${a.name}` },
        });
        check.checked = !!a.done;
        check.onclick = (event) => event.stopPropagation();
        check.onchange = async () => {
          check.disabled = true;
          if (!await this.context.plugin.markBlockDone(date, a.id, check.checked)) check.checked = !!a.done;
          check.disabled = false;
        };
        const dot = li.createSpan({ cls: "tasktime-dot" });
        dot.style.background = tint ?? slotColor(a) ?? "var(--text-faint)";
      }
      const label = li.createSpan({ cls: "tasktime-item-label" });
      if (a.repeat) label.createSpan({ cls: "tasktime-repeat-label", text: a.repeat.conflict ? "↻ ⚠" : "↻", attr: { title: a.repeat.description } });
      {
        const reschedule = side && (this.context.mode === "day" || this.context.mode === "week") ? {
          duration: a.duration,
          move: (to: string, start: number) => this.context.plugin.moveActivityToDay(date, a.id, to, start, a.duration),
        } : undefined;
        const handle = (mobile ? li : label).createEl("button", { cls: "clickable-icon tasktime-month-task-grip", attr: { "aria-label": reschedule ? `Drag ${a.name} to a day or time` : `Drag ${a.name} to another day` } });
        setIcon(handle, "grip-vertical");
        handle.onclick = event => event.stopPropagation();
        bindAllDaySource(handle, { date, id: a.id, name: a.name, preserveTime: true, reschedule }, busy => {
          this.context.busy = busy; if (!busy && this.context.dirty) this.context.render();
        });
      }
      const title = label.createSpan({ cls: "tasktime-item-name" });
      renderActivityLabel(title, displayTaskName(a.name, this.context.priorityTags, a.plainBullet, undefined, this.display.showBlockTags), this.colors, (target, newLeaf) => void this.context.plugin.openTaskLink(target, newLeaf, date));
      decorateTitle(title, a, { ...this.display, activityColors: this.colors });
      const priority = !a.plainBullet && priorityFromTitle(a.name, this.context.priorityTags);
      if (priority) label.createSpan({ cls: "tasktime-priority", text: priority, attr: { "aria-label": `${priority} priority` } });
      const time = li.createSpan({
        cls: "tasktime-item-time",
        text: `${formatClock(a.start, fmt)}–${formatClock(a.start + a.duration, fmt)}`,
      });
      time.createSpan({ cls: "tasktime-item-duration", text: " · " + formatDuration(a.duration) });
      drawChildItems(li, a.children, (line, done) => this.context.plugin.markChildDone(date, a.id, line, done),
        (target, newLeaf) => void this.context.plugin.openTaskLink(target, newLeaf, date), this.context.childDisclosure(date, a.id));
      this.taskActions(li, li, date, a);
      li.onclick = () => this.context.plugin.openActivityModal(date, a);
    }
  }
}

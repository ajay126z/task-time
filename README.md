# TaskTime for Obsidian

Plan a day, a week or a longer cycle from your Daily Notes. Drag a task onto the calendar to give it a time, resize it when plans change, or move it back to **All-day**. TaskTime updates the Markdown in your vault.

[Install](#install-or-update) · [User guide](docs/USER_GUIDE.md) · [What’s new in 1.7.0](docs/releases/1.7.0.md) · [Latest release](https://github.com/ajay126z/task-time/releases/latest)

![Week in Vertical layout with five days of color-coded activities and 20 hours available](docs/images/week-vertical.png)

*Week view with Workweek, day hours and category colors enabled. Requires Obsidian 1.13.4 or later on desktop or mobile.*

## What’s new in 1.7.0

- **Follow note links** from Quick Add, activity dialogs, Blocks, tooltips and notifications. Type `[[` in Name to search your vault.
- **Get start and end reminders** for tasks, events or both while Obsidian is running. Enable them under **Appearance → Activity notifications**.
- **[Copy and paste in Blocks](docs/USER_GUIDE.md#copy-and-paste-in-blocks)** within a day or across the displayed week using keyboard shortcuts or touch menus.
- **Mobile Quick Add** keeps Name visible as the keyboard opens in the main pane and sidebar.

### Upgrading from before 1.6.0

**Daily and weekly notes now share one source.** If you used different providers, TaskTime keeps your daily provider for both. Weekly tasks from the previous source may no longer appear in the planner. The original notes stay in your vault. Review **Settings → TaskTime → Integrations → Note source** before adding weekly tasks. [Read the upgrade guide](docs/USER_GUIDE.md#upgrading-to-160).

### Highlights from 1.6.0

- **Day** lets you position Now and Next and choose which layouts show it.
- **Week** opens a day’s tasks from its date or grouped tasks from the calendar week number. The calendar stays visible.
- **Cycle** keeps your selection as you switch between Overview, Tasks and optional Insights.
- **Mobile** keeps search results steady in Quick Add and brings related actions together in the menu.

### Highlights from 1.5.0

**Quick Add and Paint share favorites.** Star your most-used categories in [Quick Add → Customize](docs/USER_GUIDE.md#quick-add-visibility-and-order). Search by name, path or tag, or browse the category tree to find the rest. Choose whether Quick Add opens with focus on Name or Category search.

**Reuse a scheduled activity.** In [Paint](docs/USER_GUIDE.md#paint-activities), open the search button and select **Activities**. Choose an entry from the displayed day or week, then tap or drag across free time to schedule it again.

### Highlights from 1.4.0

Choose one to five [category levels](docs/USER_GUIDE.md#nested-categories) below your root tag. The default stays at two. Lower the limit to simplify your shortcuts and roll up historical time to the nearest visible parent. Raise it again to see the breakdown. Changing the limit alone leaves Markdown untouched.

### Highlights from 1.3.1

TaskTime verifies both notes when a move reports a write error. If the outcome is unclear, check both notes before retrying. Activity timers keep the recording for review if the schedule cannot be verified, including stops requested by another device.

### Highlights from 1.3.0

**Move activities with checklists.** In Day and Week vertical calendars, drag the title, time or empty space below the checklist. On touch screens, hold before dragging. The checklist moves with its parent, and you can still scroll through long lists.

**Choose how activities look.** Go to [Appearance → Activity display](docs/USER_GUIDE.md#shared-activity-display). Choose **All views** to edit the defaults, or select a layout to preview and customize it. Your existing Block preferences carry over.

**Save with or without a category.** In [Quick Add](docs/USER_GUIDE.md#quick-add), type a name and choose **Save**, press **⌘ Enter** or **Ctrl + Enter**, or tap a category to save with its tag. The full editor now groups categories and offers your first three Quick Add favorites.

**Focus on the current activity.** Open an active task or event and choose [Focus mode](docs/USER_GUIDE.md#focus-mode) for its scheduled countdown.

**Upgrading with category aliases?** Sync your notes before opening **Settings → TaskTime → Categories → Review note updates**. [Review the affected files](docs/USER_GUIDE.md#reviewing-previous-category-tags) before approving. After migration, older tags in skipped files no longer match.

### Upgrading from 0.7.x

**Breaking change for Month users.** The standalone Month tab has moved to **Cycle → period menu → Calendar month**. Choose **Tasks** for the agenda or **Overview** for totals. TaskTime imports saved Month preferences automatically. If Cycle is missing, enable it in **Settings → TaskTime → Cycle**. [Read the upgrade guide](docs/USER_GUIDE.md#upgrading-to-100).

- Plan a month, quarter, year or 1–52 weeks. Select a date or week to switch between its schedule and its category totals.
- Group categories under a parent, then use **Quick Add → Customize** to keep your most-used shortcuts within reach.
- Enable **Time insights** in Cycle to compare periods and explore six cycles of scheduling history.

## Plan your first day

1. Enable **Daily Notes** or **Periodic Notes**. If you use **Journals**, choose your daily journal in **Settings → TaskTime → Integrations**.
2. Run **TaskTime: Open getting started guide** in the command palette. **Copy example** gives you Markdown matched to your settings. Paste it into today’s Daily Note, or try the default example below.
3. Click the clock in the ribbon to see today. Drag **Book train tickets** from **All-day** to a free slot. Open the note again to see its new time.

```markdown
## TaskTime
- [ ] 09:00 - 10:00 Draft proposal
- 10:00 - 10:30 Team meeting
- [ ] Book train tickets
```

**Draft proposal** is a task you can check off. **Team meeting** is an event that reserves time without adding to your task count. Untimed top-level checkboxes appear in **All-day** even under other headings. If you already have a schedule heading, set it in **Notes and storage**. In Mixed mode, you can also [choose whether new entries start as tasks or events](docs/USER_GUIDE.md#choose-a-default-entry-type).

Prefer to start on the calendar? Drag across free time from 09:00 to 11:00 to select two hours. With category colors configured, choose a category to save or **Open editor** to add details. Otherwise the editor opens directly. On a touchscreen, hold before dragging. TaskTime asks before creating a missing Daily Note for a manual move or addition.

## Choose a view

| [Day · Clock](docs/USER_GUIDE.md#clock-and-timeline) | [Day · Blocks](docs/USER_GUIDE.md#blocks-layout) |
| --- | --- |
| ![Day Clock showing four planned morning hours and a task list below](docs/images/day-clock.png) | ![Day Blocks in dark mode with 15-minute intervals and a free half hour after lunch](docs/images/day-blocks.png) |
| Switch between AM, PM and 24 hours. Expand the timeline or choose Vertical for a linear schedule. | Drag across tiles to book time. Use [Paint](docs/USER_GUIDE.md#paint-activities) to repeat an activity across gaps. Pick a Quick Add favorite, search categories or reuse a timed entry. |

**Week** offers vertical and horizontal timelines, Blocks and a task list. Set the number of days separately for desktop and mobile. With [Weekly Tasks](docs/USER_GUIDE.md#checklists-bullets-and-weekly-task-lists) enabled, drag an item from your Weekly Note to the day you want to do it.

**[Cycle](docs/USER_GUIDE.md#cycle-view)** covers a calendar month, quarter, year or 1–52 weeks. Enable it under **Settings → TaskTime → Cycle**. Choose **Calendar** for month cards with category dots or **Grid** to compare workload, availability and categories across weeks.

### Cycle · Calendar

For a monthly agenda, choose **Cycle → period menu → Calendar month** and switch to **Tasks**. Select a date or week number to see its tasks. Enable **Settings → TaskTime → Cycle → Continuous cycle agenda** to scroll through the rest of the month. Existing Month hotkeys open this period in Cycle.

![Cycle Calendar with category dots under the dates and the May 14 schedule beside the calendar](docs/images/cycle-calendar.png)

### Cycle · Grid

Switch to **Overview** and choose **Grid → Compare categories → Weekly distribution**. Each bar shows how the week’s scheduled time splits across categories. Select a category in the legend to see its daily hours and weekly share.

![Cycle Grid in dark mode with weekly distribution bars and a monthly overview showing 100 scheduled hours across five categories](docs/images/cycle-grid.png)

### Planner controls

On a [phone](docs/USER_GUIDE.md#cycle-on-a-phone), Calendar keeps the month and weekday labels visible while you scroll. Tap a date or week number and switch between **Overview** and **Tasks** to inspect the same selection.

Open **TaskTime: Open weekly planner in main pane** for a full tab. The ribbon opens the sidebar. On a phone, swipe the date bar to navigate. In the main pane, tap the current layout icon in the header to change layouts. In the sidebar, full screen or a pane with a hidden header, use the layout and eye buttons in the planner.

Select **Tasks** beside zoom in Day, or a date or week number in Week, to plan alongside the calendar. In Day, choose **Now and Next** from the view menu to show today’s summary in the current layout. Drag the divider to resize the panel or drag a task onto a free time. Cycle uses the same layout for its agenda. Choose the panel position in **Settings → TaskTime → Appearance**. Click the zoom percentage to choose a preset.

## Make it yours

| If you want to… | Try this |
| --- | --- |
| Record actual time | Enable the [Activity timer](docs/USER_GUIDE.md#activity-timer) in Planning. Choose **Done** when you finish. |
| Shorten the Quick Add list | Choose [Customize](docs/USER_GUIDE.md#quick-add-visibility-and-order), star your favorites and save. Search or browse all categories anytime. |
| Find the largest category each day | With activity colors enabled, choose **Cycle → Grid → Compare categories → Dominant category**. |
| Organize [nested categories](docs/USER_GUIDE.md#nested-categories) | Select a parent and choose **Add category** to create a subcategory. Drag an existing category onto a parent to nest it. Choose **Save all** to review tag changes. For older aliases, see [Reviewing previous category tags](docs/USER_GUIDE.md#reviewing-previous-category-tags). |
| Compare planning cycles | Enable [Time insights](docs/USER_GUIDE.md#time-insights) in Cycle to compare matching days or full periods, explore six-cycle trends by category and check remaining availability. |
| See how much time is free | Enable [Time blocks](docs/USER_GUIDE.md#time-blocks). See unscheduled minutes in Day, Week and Cycle. Expand the strip to compare total bookings with time booked ahead. |
| Color activities by project | In [Categories](docs/USER_GUIDE.md#activity-colors), give a tag like `#task/work` a name and color. Select it in the legend to highlight matching entries. |
| Schedule recurring meetings | Enable [Repeating activities](docs/USER_GUIDE.md#repeating-tasks-and-events) and choose a rules note. Preview future dates before creating copies. |
| Show [category icons](docs/USER_GUIDE.md#category-icons) | Choose an icon beside the category color, then select **Icon only** or **Icon and text** under **Appearance → Activity display → Activity labels**. Choose a layout in **Configure appearance** to customize it. |
| Show [task status](docs/USER_GUIDE.md#task-status-indicators) | In **Blocks**, choose completed-only checks, checkboxes, dots or no task symbol. Preview event diamonds and softer completed fills separately. |
| See what’s next | Open [Focus mode](docs/USER_GUIDE.md#focus-mode) for a countdown and the next activity. Choose full screen in Appearance and keep the screen awake on supported devices. |
| Adjust a schedule | Drag a task or its edge to move or resize it. Hold Option or Alt while dragging to copy. [Undo](docs/USER_GUIDE.md#duplicate-and-undo) can reverse the last eligible change in this session. |

## Install or update

Look for **TaskTime** in **Settings → Community plugins → Browse**. To install manually from GitHub, follow these steps.

1. Download `main.js`, `manifest.json`, and `styles.css` from the [same release](https://github.com/ajay126z/task-time/releases/latest).
2. Place them in `.obsidian/plugins/tasktime/` inside your vault. Create the folder if needed. When updating, keep your existing `data.json`.
3. Reload Obsidian and enable **TaskTime** under **Settings → Community plugins**.

## Your notes and other plugins

Saved entries stay in your Daily and Weekly Notes. The selected Markdown rules note holds repeat schedules and exceptions. Removing TaskTime leaves those notes intact. Unsaved occurrences appear only in TaskTime. The plugin’s `data.json` stores settings only. Day and Week zoom are saved separately on each device.

- **Daily Notes, Periodic Notes, and Journals** provide the notes where you plan. Choose one **Note source** for both periods in **Integrations**. For Journals, select the daily journal and a weekly journal if Weekly Tasks is enabled.
- **Day Planner** can share timed entries when both plugins use the same notes and heading.
- **Tasks** tags, emoji metadata, recurrence text, and block references stay in your notes. Tasks handles its own recurrence and completion dates. Use a separate TaskTime repeat rule only for entries you want TaskTime to schedule.

[Task priorities](docs/USER_GUIDE.md#priority-tags-and-emojis) are off by default. Enable them under **Settings → TaskTime → Priorities** and choose **Priority format** to offer tags, Obsidian Tasks emojis, or both in the task dialog. Events have no priority selector.

See the [user guide](docs/USER_GUIDE.md) for heading options, calendar controls, and keyboard shortcuts.

## Privacy and network access

TaskTime works locally, makes no direct network requests, and collects no analytics or telemetry.

Optional [activity timer sync](docs/USER_GUIDE.md#privacy-and-network-access) uses your existing vault sync provider to transfer `ActivityTimer.json` between devices. Timer sync is off by default. The **Keep screen on** option uses your device’s Screen Wake Lock API and requires no network connection.

### Why Obsidian reports one network call

Obsidian’s disclosure lists one network call for TaskTime 1.1.0. One possible explanation is that the scanner counted the [screen wake lock request](src/ui/focus-wake-lock.ts). It asks the device to keep the screen awake and sends no data over the network. The disclosure doesn’t identify which call was counted.

## License and credits

TaskTime is licensed under the [MIT License](LICENSE), copyright 2026 Ajay Zapadiya. Third-party portions retain their respective copyrights.

See [THIRD_PARTY_LICENSES.md](THIRD_PARTY_LICENSES.md) for retained adapted code and bundled dependency notices. These notices are also embedded in the generated bundle and must remain in distributions.

The interface takes inspiration from [Day Planner Enhanced](https://github.com/jagaldol/obsidian-day-planner-enhanced).

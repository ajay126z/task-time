# TaskTime for Obsidian

Plan your day, week and month from your Daily Notes. Drag a task onto the calendar to give it a time, resize it when plans change, or move it back to **All-day**. TaskTime updates the Markdown in your vault.

[Install](#install-or-update) · [User guide](docs/USER_GUIDE.md) · [What’s new in 0.7.32](docs/releases/0.7.32.md) · [Latest release](https://github.com/ajay126z/task-time/releases/latest)

![A five-day workweek in TaskTime with a color legend and separate times for work, meetings, health, breaks and personal plans](docs/images/week-vertical.png)

*Week view with Workweek, day hours and category colors enabled. Requires Obsidian 1.13.4 or later on desktop or mobile.*

## What’s new in 0.7.32

This maintenance update addresses a CSS compatibility warning for the [mobile toolbar](docs/USER_GUIDE.md#find-the-controls). The controls and spacing stay the same. No settings or note changes are needed.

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

Prefer to start on the calendar? Drag across free time from 09:00 to 11:00 and the editor opens with two hours selected. On a touchscreen, hold before dragging. TaskTime asks before creating a missing Daily Note for a manual move or addition.

## Choose a view

| [Day · Clock](docs/USER_GUIDE.md#clock-and-timeline) | [Day · Blocks](docs/USER_GUIDE.md#blocks-layout) |
| --- | --- |
| ![Morning clock showing a walk, a proposal and a meeting above the daily task list](docs/images/day-clock.png) | ![Dark theme with a day divided into 15-minute tiles and a free half hour after lunch](docs/images/day-blocks.png) |
| Switch between AM, PM and 24 hours. Expand the timeline or choose Vertical for a linear schedule. | Drag across tiles to book time. Use Paint to add the same activity in several gaps. |

**Week** offers vertical and horizontal timelines, Blocks and a task list. Set the number of days separately for desktop and mobile. With [Weekly Tasks](docs/USER_GUIDE.md#checklists-bullets-and-weekly-task-lists) enabled, drag an item from your Weekly Note to the day you want to do it.

**Month** offers **Detailed** for activity previews and completion counts, and **Compact** for dates with category dots. Select a date to see its agenda, move an entry to another day, or click a week number to open the week.

![May calendar with week numbers, shaded weekends and the May 15 agenda below](docs/images/month.png)

**[Cycle](docs/USER_GUIDE.md#cycle-view)** shows 1–52 weeks or a calendar month, quarter or year. It defaults to 12 weeks when enabled. Use the period menu to change the length. Choose **Calendar** for month cards or **Grid** to compare workload, free time or categories across weeks. Use **Overview** to review time and completion, then switch to **Tasks** to plan a day, a week or the entire period. Calendar and Grid show category dots beneath dates. Tap a date or week number to see its tasks. Turn on **Continuous cycle agenda** with the **Period** button in Tasks to keep scrolling through later dates. This is off by default. Detailed previews remain available in Month. Run **TaskTime: Open Cycle calendar month** for the selected month. The separate Month view remains available. TaskTime remembers your mode after restart. Enable it under **Settings → TaskTime → Cycle**.

Open **TaskTime: Open weekly planner in main pane** for a full tab. The ribbon opens the sidebar. On a phone, swipe the date bar to navigate. In the main pane, tap the grid in the header to change layouts. In the sidebar, full screen or a pane with a hidden header, use the layout and eye buttons in the planner.

On desktop, turn on **Tasks list** in Day or Week to plan beside your calendar. Drag the divider to resize the panel or drag a task onto a free time. Month uses the same layout for its agenda. Choose the panel position in **Settings → TaskTime → Appearance**. Click the zoom percentage to choose a preset.

## Make it yours

| If you want to… | Try this |
| --- | --- |
| Compare weeks within a cycle | With activity colors enabled, choose **Cycle → Grid → Compare categories**. Use **Weekly distribution** to compare time across weeks or **Dominant category** to see which category took the most time each day. |
| Compare planning cycles | Enable [Time insights](docs/USER_GUIDE.md#time-insights) in Cycle to compare scheduled time and category totals with the previous cycle. |
| See how much time is free | Enable [Time blocks](docs/USER_GUIDE.md#time-blocks). See unscheduled minutes in Day, Week, Month and Cycle. Expand the strip to compare total bookings with time booked ahead. |
| Color activities by project | In [Categories](docs/USER_GUIDE.md#activity-colors), give a tag like `#task/work` a name and color. Select it in the legend to highlight matching entries. |
| Schedule recurring meetings | Enable [Repeating activities](docs/USER_GUIDE.md#repeating-tasks-and-events) and choose a rules note. Preview future dates before creating copies. |
| Show [category icons](docs/USER_GUIDE.md#category-icons) | Choose an icon beside the category color, then select **Icon only** or **Icon and text** under **Blocks → Block labels**. |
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

- **Daily Notes, Periodic Notes, and Journals** provide the notes where you plan. For Journals, select the daily journal and, optionally, a weekly journal.
- **Day Planner** can share timed entries when both plugins use the same notes and heading.
- **Tasks** tags, emoji metadata, recurrence text, and block references stay in your notes. Tasks handles its own recurrence and completion dates. Use a separate TaskTime repeat rule only for entries you want TaskTime to schedule.

[Task priorities](docs/USER_GUIDE.md#priority-tags-and-emojis) are off by default. Enable them under **Settings → TaskTime → Priorities** and choose **Priority format** to offer tags, Obsidian Tasks emojis, or both in the task dialog. Events have no priority selector.

See the [user guide](docs/USER_GUIDE.md) for heading options, calendar controls, and keyboard shortcuts.

## License and credits

TaskTime is licensed under the [MIT License](LICENSE), copyright 2026 Ajay Zapadiya. Third-party portions retain their respective copyrights.

See [THIRD_PARTY_LICENSES.md](THIRD_PARTY_LICENSES.md) for retained adapted code and bundled dependency notices. These notices are also embedded in the generated bundle and must remain in distributions.

The interface takes inspiration from [Day Planner Enhanced](https://github.com/jagaldol/obsidian-day-planner-enhanced).

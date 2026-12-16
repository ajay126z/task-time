# TaskTime for Obsidian

Plan your day, week, and month using tasks stored in your Daily Notes and Weekly Notes. TaskTime brings your Markdown checkboxes into a visual calendar, with a clock view, timelines, and task lists.

[Release notes for 0.7.22](docs/releases/0.7.22.md) · Obsidian 1.13.4 or later · Ajay Zapadiya

## Choose a view

- **Day** shows a clock with an optional horizontal timeline or a vertical schedule. Preview a free slot before adding a task.
- **Week** shows days in columns, rows or a task list. Plan a full week or just your workdays, and optionally shade weekends.
- **Month** shows completion bars in the sidebar and draggable task previews in wider panes. Select a date to see its agenda, or select a week number to plan the week.

## Installation

If TaskTime is available in **Settings → Community plugins → Browse**, install and enable it there. For a manual installation, follow these steps.

1. Download `main.js`, `manifest.json` and `styles.css` from the [latest GitHub release](https://github.com/ajay126z/task-time/releases/latest). Use all three files from the same version.
2. Put the files directly in `.obsidian/plugins/tasktime/` inside your vault. Create the folder if needed. When updating, keep your existing `data.json`.
3. Reload Obsidian and enable **TaskTime** under **Settings → Community plugins**.

Both license notices are embedded in `main.js`. If you have a manual-install ZIP, extract its `tasktime` folder into `.obsidian/plugins/` and merge it with any existing installation.

## Quick start

1. Configure Daily Notes, Periodic Notes, or a daily journal in Journals.
2. In TaskTime settings, choose the matching provider, journal if applicable, and the heading containing your timed tasks. The default heading is `TaskTime`.
3. Use the Day, Week, or Month commands to open TaskTime in the sidebar. Choose **TaskTime: Open weekly planner in main pane** for a full tab.
4. Choose **Day**, **Week**, or **Month**, and navigate to the date you want to plan.
5. Click a free time slot to add a timed task, or use **Add task** to create an all-day task.

Here is a Daily Note with two scheduled tasks and one all-day task.

```markdown
## TaskTime

- [ ] 09:00 - 10:00 Work on [[Project Note]]
  - [ ] Review the outline
  - [ ] Draft the introduction
  - Keep the scope small
- [ ] 14:00 - 14:30 Review progress

## Tasks

- [ ] Read the proposal
```

Timed entries are read from the configured schedule heading. Top-level untimed checkboxes throughout the Daily Note appear as all-day tasks. Nested checkboxes and bullets stay with their parent task.

## Task headings

In **Settings → TaskTime**, configure **Daily notes** and **Weekly notes** independently. Choose the heading name, level (H1–H6), and whether to add a `---` divider before a new section. Weekly settings appear when **Weekly Tasks** is enabled. The defaults are H2 and no divider. TaskTime reuses an existing heading by name and preserves its formatting.

## Calendar controls

| Control | What it does |
| --- | --- |
| **‹ Mon ›**, **‹ W51 ›**, **‹ Dec ›** | Step by day, week or month. Click the middle button to return to today. In Day Vertical it also centers the current time. |
| **2026-12-14** | Pick a date in any view. Dates use `YYYY-MM-DD`. |
| Calendar with a check mark | Show or hide Weekly Tasks when weekly notes are enabled. The choice persists across restarts. |
| Sun | Show or hide all-day tasks. Day and Week remember separate choices across restarts. |
| Checklist | Show or hide the task pane. Each view remembers its preference. |
| Timer | Turn on **Settings → TaskTime → Time range → Enable day hours** to show the timer. It switches between a shaded full day and your configured range. |
| Document | Open the selected Daily Note or, in Week with Weekly Tasks enabled, the Weekly Note. |

In **Settings → TaskTime → Week view**, set **Days shown on desktop** and **Days shown on mobile** independently. The defaults are seven days on desktop and three on mobile. Choose one to seven consecutive days. The arrows move by that many days, so a three-day view advances from Monday–Wednesday to Thursday–Saturday, then Sunday–Tuesday. **Workweek (Mon–Fri)** moves by one calendar week.

## Optional time blocks

In **Settings → TaskTime → Time blocks**, turn on **Enable time blocks** to see the current block and how many whole blocks are still free in the strip below navigation. The Clock center shows planned time and task count. Time blocks start off disabled. Choose **Off**, 10, 15, 30 or 60 minutes separately for **Day blocks**, **Week blocks** and **Month blocks**. New installations use 10 minutes for Day and 60 minutes for Week and Month. Existing settings retain their previous duration for all three views. The calendar grid is independent.

Day, Week and Month share a time strip showing the current block, elapsed progress and availability. With hourly blocks in a full Monday–Sunday week, Thursday at 13:00 shows **Block 86/168**. Week counts only displayed days. Month counts all dates by default. Enable **Exclude weekends from Month blocks** to count Monday through Friday while keeping weekend tasks visible. Hover over the Week strip or a Month date for daily availability.

Choose **Settings → TaskTime → Toolbar → Desktop view options** to use **Individual buttons** or the **Dropdown menu** in every desktop pane. **Automatic** uses the eye menu in panes up to 400 px wide and buttons in wider panes. Mobile always uses the eye menu. Day, Week and Month remember their visibility separately, including after a restart.

By default, use the **timer** in Day, Week or Month to switch Time Blocks across all views. When highlighted, it counts only your configured hours, starting with Block 1 at the start hour. When unhighlighted, it counts 24 hours from midnight. Block numbers, free and remaining counts, progress and day slices switch together. The Month timer appears when day hours, Month blocks and **Time blocks follow day hours** are enabled. Turn off **Time blocks follow day hours** to count all 24 hours per displayed day even when the timeline is cropped.

Turn on **Enable day slices** to group blocks by named parts of your day. Expand the current slice in Day view to see each time range, block numbers and free blocks.

## Moving and editing tasks

Click a task to edit it. Drag calendar blocks to change their time or day, and drag their edges to change duration. Task lists also provide drag handles and action menus.

**On touchscreens**, tap a timed task to edit it. On the Clock and timelines you can hold before dragging. A stationary long press does nothing. Use **⋯** in the task list for the full action menu.

- Drop an all-day task on a time slot to schedule it.
- Drop a timed task into an **All-day** section to remove its time while preserving tags and nested items.
- Move tasks between days to transfer their Markdown entries between Daily Notes.
- If a destination note does not exist, TaskTime asks before creating it through your selected note provider.

Day and Week calendar drags stay within the selected week. Month date drops and task-dialog date edits can move tasks across weeks. New or moved timed tasks cannot overlap other timed tasks. Existing overlaps in notes remain visible.

## Weekly Tasks

Enable **Settings → TaskTime → Weekly notes → Enable Weekly Tasks**. Choose Periodic Notes / Calendar or Journals, and configure the weekly heading (default: `Tasks`). Align the provider’s week boundaries with TaskTime’s week start.

The **Weekly Tasks** section appears in Week view. Add or edit tasks there, drag them onto a day or time slot, or move daily tasks back into the weekly list. Dates written in weekly task text do not automatically schedule them. Weekly-note planning is disabled by default.

## Settings and commands

Day hours are off by default. All times are visible without shading. Set your day hours, first weekday and grid spacing in **Settings → TaskTime**. New installations use 30-minute grid lines. You can adjust contrast separately for light and dark themes. Continuous Month agenda and tag-based priorities are off by default.

In the task dialog, type `[[` to link a note. Add subtasks or bullets, press Enter for another row, and drag the handles to reorder them.

Search for **TaskTime** in the command palette to open a specific Day or Week layout, open Month, go to today, add a timed task for today, or reload Daily Notes. Assign shortcuts through Obsidian’s Hotkeys settings. Commands for optional horizontal layouts are available when those layouts are enabled.

## Your notes remain the source of truth

TaskTime reads and writes tasks directly in Markdown. `data.json` stores plugin configuration only. TaskTime remembers Day and Week zoom separately for each vault on this device. Click the zoom percentage to reset it to 100%. Task IDs, caches, selected dates and interaction state stay in memory. Removing TaskTime leaves tasks in your Daily and Weekly Notes intact.

Moves preserve tags, links, and nested content. Before writing, TaskTime checks that the original entry still matches. Conflicting edits are reported instead of overwritten. Missing notes are never created just by browsing a calendar.

## Compatibility

| Integration | Support |
| --- | --- |
| Daily Notes / Periodic Notes | Configured note folders, filenames, and templates. |
| Journals | Selected daily and optional weekly journals through its public API; notelets are excluded. |
| Day Planner | Shared explicit time-range Markdown entries when using the same notes and heading. |
| Tasks | Checkbox text, tags, emoji metadata, recurrence text, and block references are preserved. TaskTime does not run Tasks recurrence or completion-date automation. |

TaskTime focuses on note-based scheduling. It does not generate recurring tasks or create future notes automatically.

## Documentation

- [User guide](docs/USER_GUIDE.md): detailed instructions for views, task dialogs, drag/drop, nested items, settings, and upgrades.
- [Architecture](docs/ARCHITECTURE.md): module boundaries, data flow, guarded note writes, and testing.
- [Source review](docs/SOURCE_REVIEW.md): completed checks, fixes, and remaining live-app validation.
- [Publishing guide](docs/PUBLISHING.md): release preparation, verification, and community submission.
- [Interaction design](docs/DESIGN.md): layout and interaction decisions.

## Development

Use Node.js 22.13+ (22.x), 24.x, or 26+ for the build, lint, and test tools.

```sh
npm ci
npm run lint
npm test -- --cache=false
npm run build
```

The build type-checks TypeScript and generates `main.js`. Source code lives in `src/`; automated tests live in `tests/`. Do not edit the generated bundle directly.

Run `npm run release` to validate and stage the release files locally. See the [publishing guide](docs/PUBLISHING.md) for packaging and verification.

## License and credits

TaskTime is licensed under the [MIT License](LICENSE), copyright 2026 Ajay Zapadiya. Third-party portions retain their respective copyrights.

See [THIRD_PARTY_LICENSES.md](THIRD_PARTY_LICENSES.md) for retained adapted code and bundled dependency notices. These notices are also embedded in the generated bundle and must remain in distributions.

The interface takes inspiration from [Day Planner Enhanced](https://github.com/jagaldol/obsidian-day-planner-enhanced).

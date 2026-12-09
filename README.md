# TaskTime for Obsidian

Plan your day, week, and month using tasks stored in your Daily Notes and Weekly Notes. TaskTime brings your Markdown checkboxes into a visual calendar, with a clock view, timelines, and task lists.

**Version:** 0.7.18 · **Author:** Ajay Zapadiya · **Requires:** Obsidian 1.13.4 or later

## Features

- **Day:** Clock with an optional horizontal timeline, or a vertical schedule.
- **Week:** Vertical calendar, horizontal calendar with a shared time axis, or a task list.
- **Month:** Calendar overview with a resizable task pane, optional continuous agenda, and links to week views.
- **Timed and all-day tasks:** Create, edit, complete, resize, and move tasks directly in the planner.
- **Weekly planning:** Optionally collect tasks in a Weekly Note, then drag them into Daily Notes or move them back.
- **Subtasks and bullets:** Edit compact rows in the task dialog, reorder them, and check off subtasks.
- **Note links:** Type `[[` in the dialog for note-name autocomplete.
- **Flexible layout:** Use the sidebar or a full workspace pane, show or hide task lists, and resize panes.
- **Calendar controls:** Zoom, pinch gestures, configurable visible hours, week start, grid intervals, and light/dark grid visibility.
- **Optional priorities:** Map tags to High, Medium, and Low priorities. Disabled by default.

## Installation

TaskTime is being prepared for community-directory submission. Until it is listed, use manual installation.

### Manual installation

1. Download the [TaskTime 0.7.18 release](https://github.com/ajay126z/task-time/releases/tag/0.7.18), or build the files from this repository.
2. Create a `tasktime` folder inside your vault’s `.obsidian/plugins/` directory.
3. Copy these files into it:

   ```text
   .obsidian/plugins/tasktime/
   ├── main.js
   ├── manifest.json
   ├── styles.css
   ├── LICENSE
   └── THIRD_PARTY_LICENSES.md
   ```

4. Reload Obsidian and enable **TaskTime** under **Settings → Community plugins**. Allow community plugins if Obsidian prompts you.
5. Open **Settings → TaskTime** and choose your Daily Note provider and schedule heading.

Obsidian’s community installer downloads only `main.js`, `manifest.json`, and `styles.css`. Both license notices are embedded in `main.js`; the additional license files are included with manual packages.

The source repository folder is named `TaskTime`; the installed plugin folder and ID remain `tasktime`. When updating an existing installation, replace the release files and retain your existing `data.json` settings file.

## Quick start

1. Configure Daily Notes, Periodic Notes, or a daily journal in Journals.
2. In TaskTime settings, choose the matching provider, journal if applicable, and the heading containing your timed tasks. The default heading is `TaskTime`.
3. Open the command palette and run **TaskTime: Open weekly planner in main pane**, or use the ribbon icon for the sidebar.
4. Choose **Day**, **Week**, or **Month**, and navigate to the date you want to plan.
5. Click a free time slot to add a timed task, or use **Add task** to create an all-day task.

For example, a Daily Note can contain:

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

## Moving and editing tasks

Click a task to edit it. Drag calendar blocks to change their time or day, and drag their edges to change duration. Task lists also provide drag handles and action menus.

- Drop an all-day task on a time slot to schedule it.
- Drop a timed task into an **All-day** section to remove its time while preserving tags and nested items.
- Move tasks between days to transfer their Markdown entries between Daily Notes.
- If a destination note does not exist, TaskTime asks before creating it through your selected note provider.

Day and Week calendar drags stay within the selected week. Month date drops and task-dialog date edits can move tasks across weeks. New or moved timed tasks cannot overlap other timed tasks; existing overlaps in notes remain visible.

## Weekly Note tasks

Enable **Settings → TaskTime → Weekly note tasks → Enable weekly note tasks**. Choose Periodic Notes / Calendar or Journals, and configure the weekly heading (default: `Tasks`). Align the provider’s week boundaries with TaskTime’s week start.

The **Weekly note tasks** section appears in Week view. Add or edit tasks there, drag them onto a day or time slot, or move daily tasks back into the weekly list. Dates written in weekly task text do not automatically schedule them. Weekly-note planning is disabled by default.

## Settings and commands

Settings are grouped by Daily Notes, Weekly Notes, Day, Week, Month, calendar grid, time range, and priorities. Day and Week remember their task-list visibility separately. Continuous Month agenda and priorities are disabled by default.

Search for **TaskTime** in the command palette to open a specific Day or Week layout, open Month, go to today, add a timed task for today, or reload Daily Notes. Assign shortcuts through Obsidian’s Hotkeys settings. Commands for optional horizontal layouts are available when those layouts are enabled.

### Upgrading local test installations

This release requires Obsidian **1.13.4 or later** and uses searchable settings definitions. The sidebar and main-pane command IDs are now `tasktime:open-sidebar` and `tasktime:open-main-pane`. If you assigned hotkeys to the earlier `tasktime:open-tasktime` or `tasktime:open-tasktime-pane` commands, reassign those two hotkeys in Obsidian. Existing notes, plugin settings, and other command IDs are unchanged.

## Your notes remain the source of truth

Tasks live in Markdown, not a separate task database. `data.json` stores plugin configuration only. Task IDs, caches, selected dates, zoom, and interaction state are held in memory. Removing TaskTime leaves your Daily and Weekly Note tasks intact.

Moves preserve tags, links, and nested content. Before writing, TaskTime checks that the original entry still matches; conflicting edits are reported instead of overwritten. Missing notes are never created just by browsing a calendar.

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

This repository starts with a standalone snapshot of **0.7.18**. Its Git history and version compatibility map begin at that release.

## License and credits

TaskTime is licensed under the [MIT License](LICENSE), copyright 2026 Ajay Zapadiya. Third-party portions retain their respective copyrights.

See [THIRD_PARTY_LICENSES.md](THIRD_PARTY_LICENSES.md) for retained adapted code and bundled dependency notices. These notices are also embedded in the generated bundle and must remain in distributions.

The interface takes inspiration from [Day Planner Enhanced](https://github.com/jagaldol/obsidian-day-planner-enhanced).

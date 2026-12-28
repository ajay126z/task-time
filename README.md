# TaskTime for Obsidian

Turn timed tasks and events in your Daily Notes into a calendar. Drag a task onto a free hour, move it to another day, or leave it on your all-day list until you know when to do it. Each change updates the Markdown in your vault.

Requires Obsidian 1.13.4 or later.

[What’s new in 0.7.28](docs/releases/0.7.28.md) · [User guide](docs/USER_GUIDE.md) · [Download](https://github.com/ajay126z/task-time/releases/latest)

**New in 0.7.28** · Plan in [Day and Week Blocks](docs/USER_GUIDE.md#blocks-layout), [copy or undo a schedule change](docs/USER_GUIDE.md#duplicate-and-undo), and open [Focus mode](docs/USER_GUIDE.md#focus-mode) to see what’s happening now and what’s next.

Open **Settings → TaskTime** to browse [settings by topic](docs/USER_GUIDE.md#find-a-setting) or search by name. Most changes save immediately. Day hours, day slices and category edits have dedicated save buttons. You can reset an individual page without changing your Markdown files.

## Plan your first day

1. Enable **Daily Notes** in Obsidian, or use your existing Periodic Notes or Journals setup.
2. Choose your provider in **Settings → TaskTime → Integrations**. In **Notes and storage**, set the daily schedule heading. The default is `TaskTime`.
3. Click the clock in the ribbon to open today in the sidebar. For a full tab, run **TaskTime: Open weekly planner in main pane** from the command palette.
4. Click a free time on the Clock or timeline for a draft of up to 30 minutes. In Blocks, tap a tile to use its duration. Drag across empty time to choose a longer range. Use **+** for an all-day task.

**Try a two-hour meeting.** On the Clock or a Day or Week timeline, [drag from 09:00 to 11:00](docs/USER_GUIDE.md#drag-to-select-a-duration). Release to open the editor with **09:00** and **120 minutes** filled in. In Mixed mode, choose **Event**, enter the meeting title and save.

On a touchscreen, hold empty time until it highlights, then drag. Swipe immediately to scroll.

You can also write tasks directly in today’s Daily Note. Try this example with the default heading.

```markdown
## TaskTime

- [ ] 09:00 - 10:00 Draft [[Project proposal]]
  - [ ] Review the outline
  - [ ] Write the introduction
- [ ] 14:00 - 14:30 Call Sam

## Errands

- [ ] Pick up groceries
```

The first two tasks appear on the timeline. Groceries appears in **All-day** because TaskTime picks up top-level untimed checkboxes anywhere in the note. The two subtasks stay with the proposal when you move it.

## Choose how timed entries look

Under **Settings → TaskTime → Notes and storage → Timed task format**, choose **Mixed** (default), **Checkbox**, or **Plain bullet**. Mixed lets you schedule tasks and events together. New entries default to **Task**. Choose **Event** for a plain bullet.

For timed entries, pick a duration from **10m** to **2h** or enter custom minutes. The editor shows the end time and disables shortcuts that would run past midnight. Press **Enter** in the name field to save, or **Ctrl/Command+Enter** elsewhere. Expand **Subtasks and notes** for checklists and bullets.

```markdown
- [ ] 09:00 - 10:00 Send the proposal
- 10:00 - 10:30 Team meeting
```

In **Mixed** mode, select a free slot and choose **Task** or **Event** under **Type**. A teal diamond marks events on the clock, timelines, calendar, and lists. You can check off the proposal. The meeting reserves time without affecting completion counts. Right-click a timed entry and choose **Convert to event** or **Convert to task**. You can also change **Type** in the edit dialog. The time, tags, links, and nested items stay in place. Switching modes leaves your notes untouched. All-day tasks remain checkboxes.

## Choose your view

Switch between **Day**, **Week** and **Month** on the left. The layout selector shows its name when space allows. Date controls move below the view switch in narrower panes. Use **Previous period** and **Next period** from the command palette or assign them shortcuts in Obsidian’s **Hotkeys** settings.

| View | How to use it |
| --- | --- |
| **Day** | Choose Clock, Vertical or Blocks. Expand the horizontal timeline below the clock for a closer look. |
| **Week** | Choose Vertical, Horizontal, Blocks or Tasks list. Drag tasks between days to balance your week. |
| **Month** | Select a date to see its agenda, drag a task to another date, or select a week number to open Week view. |

**[Quick add](docs/USER_GUIDE.md#quick-add)** lets you choose an activity once on the Clock or a Day or Week timeline. Tap a suggestion or enter your own title, then tap or drag across free time to save directly to the Daily Note. Choose **×** to return to the editor.

**Try Blocks.** Choose **Blocks** from the layout selector in Day or Week. Day starts with 10-minute tiles and Week with hourly tiles. In Week, drag across the 09:00 and 10:00 tiles to plan a two-hour activity ending at 11:00. Drop an all-day task on one empty tile to schedule it for that tile’s duration. Drag the center of a scheduled block back to **All-day** to remove its time. Blocks works even when the optional Time blocks summary is off.

**[Paint activities](docs/USER_GUIDE.md#paint-activities)** in Day or Week Blocks. Choose **Paint**, pick an activity or type a title, then tap or drag across free time. Each stroke saves one task or event in the Daily Note. Partly filled tiles show where a shorter entry fits.

**[Quick category picker](docs/USER_GUIDE.md#quick-category-picker)** lets you choose time first on the Clock, Day and Week timelines and Blocks. Configure activity colors and turn off **Show Paint and Quick add** in **Categories**. Tap or drag across free time, enter an optional title and pick a category to save. A blank title uses the category name.

**[Personalize your planner](docs/USER_GUIDE.md#appearance-previews)** in Settings → TaskTime. Preview clock ticks and numbers in **Day**, compare light and dark grid lines in **Appearance**, and try tile shapes, spacing, labels and progress fills in **Blocks**. Preview tag colors in **Categories**.

**[Activity colors](docs/USER_GUIDE.md#activity-colors)** are off by default. In **Settings → TaskTime → Categories**, turn on **Enable activity colors** and assign colors to nested tags such as `#task/work`. Choose **Add category** to set a display name, tag and color. Add or remove several categories, then choose **Save all**. Changing a tag keeps previous tags as aliases by default. You can also review and update matching notes. The same color follows each activity across Day, Week, Month and Focus mode. Pick a **Category** in the task dialog to add its tag. Select a legend tag on the Clock, timelines or Blocks to highlight matching activities. Select it again to clear.

**[Focus mode](docs/USER_GUIDE.md#focus-mode)** shows your current activity, a live countdown ring and what’s next. During a gap it counts down to the next scheduled activity. Run **TaskTime: Open focus mode** from the command palette or tap **Now** in the activity row below today’s Clock. You can complete a checkbox task directly from the popup.

**On your phone**, swipe the date bar to change dates. Tap a block to edit it in a bottom sheet, or hold until the preview appears to move or resize it. For extra room, open **View options → Full screen**.

Week on mobile shows three days by default. Tap the next arrow to go from Monday–Wednesday to Thursday–Saturday, then Sunday–Tuesday. Desktop starts with seven days. Choose each device’s range separately under **Settings → TaskTime → Week**.

**Choose your weekend** under **Calendar preferences → Weekend days**. Saturday and Sunday are selected by default. If you work Sunday through Thursday, select Friday and Saturday instead. Choose **Workweek** to hide those dates in Week, or **Shade weekends** to mark them in Week and Month. [See how weekend settings work](docs/USER_GUIDE.md#weekend-days).

Use the eye icon to show or hide sections on mobile and in narrow desktop panes. Prefer a single menu on a wide screen too? Choose **Appearance → Desktop view options → Dropdown menu**. TaskTime remembers your visibility choices and saves Day and Week zoom separately on each device.

## Change your plans

- **Reschedule** by dragging a task to another slot or date. Drag an edge to change its duration. On a touchscreen, hold the task and then drag.
- **[Duplicate a task or event](docs/USER_GUIDE.md#duplicate-and-undo)** from its action menu. To copy directly, hold Option on Mac or Alt on Windows or Linux before dragging a timed entry to a free slot in Day or Week.
- **Undo the last schedule change** with the curved arrow in the toolbar or the TaskTime command palette. Undo lasts for one change in the current session and checks for later note edits.
- **Remove the time** by dragging a task from the Clock or a timeline into **All-day**, or choose **Move to all-day** from its menu. Drag it back onto the timeline when you’re ready to schedule it.
- **Edit the details** by opening the task. Type `[[` to link a note, press Enter for another checklist item, or drag rows to reorder them.
- **Plan before choosing a day** by turning on **Notes and storage → Enable Weekly Tasks** and choosing Periodic Notes or Journals in **Integrations**. Drag a weekly task onto a day or a free Week block. Drag the center of a scheduled block back to **Weekly Tasks** to remove its time and move it to the Weekly Note.

Moving a task between dates transfers it between Daily Notes with its links, tags, and nested items. TaskTime asks before creating a missing note. Browsing dates alone never creates notes.

## Repeat tasks and events

Repeats are off by default. Under **Settings → TaskTime → Repeating activities**, enable repeats to choose an existing Markdown note or create `TaskTime Repeats.md` in a folder you choose. By default, TaskTime copies due entries at startup, when the day changes and when today’s Daily Note appears. It asks before creating a missing note. Use the same page to turn automatic copies off, change the rules note or check your templates.

To create a schedule without writing any Daily Notes, run **TaskTime: Create repeat rule** from the command palette. Under **Repeating activities → Rules note**, you can [organize templates with headings and dividers](docs/USER_GUIDE.md#organize-the-rules-note). [See the weekly meeting example](docs/USER_GUIDE.md#create-a-rule-without-saving-the-first-entry).

In a daily task or event dialog, choose **Repeat** and a schedule. Weekly schedules can start on any date. The dialog previews the first and last matching dates. New entries are saved on the first matching day, with future dates shown dashed. Browsing never creates future notes. Choose **Create copy** on a preview or complete, move, resize or edit it. Each copy is an ordinary Markdown entry with no repeat comment. Moving or deleting a copy leaves the original date marked as generated, so TaskTime won’t recreate it. Use **Skip this occurrence** to leave a date out without creating its note.

For advance planning, turn on **Generate repeats in new future Daily Notes**. It starts off. [Future note generation](docs/USER_GUIDE.md#fill-a-future-daily-note) works with Daily Notes and Journals.

- **New note** — TaskTime adds matching entries when the selected provider recognizes the note.
- **Existing note** — Open it, run **TaskTime: Add repeats to open future Daily Note** and review the entries before confirming.

Run **TaskTime: Manage repeats** to review generated dates, restore skipped dates, or change a schedule. **Edit repeating template** keeps earlier dates and generated copies intact. **Add today’s repeats to Daily Note** lets you review today’s planned entries before saving them. Monthly schedules support the same date or the last day of each month.

See [repeat rule examples](docs/USER_GUIDE.md#markdown-examples).

## See how much time is free

If you work **08:30–17:00**, you can keep evening appointments visible while counting only working hours.

1. Under **Settings → TaskTime → Day hours**, enable day hours, enter your start and end times and choose **Save day hours**. Leave **Hide hours outside day hours** off.
2. Enable **Time blocks**. Set the calculation range to **Always use day hours** in each view where you want to count working hours.
3. Choose a block length for each view. For Week and Month, choose **Exclude weekends** to skip your selected weekend days while keeping them visible.

| View | Block length | What you’ll see |
| --- | --- | --- |
| Day | 10 minutes | 51 blocks from 08:30 to 17:00 |
| Week | 60 minutes | 42.5 hours across five working days |
| Month | 60 minutes | 195.5 hours in a month with 23 working days |

With hourly blocks, the last slot runs from 16:30 to 17:00. It gets its own number and adds half an hour to the total. [Learn how partial blocks work](docs/USER_GUIDE.md#partial-blocks).

The **Time blocks** strip starts in **Compact** with the current block, an elapsed progress line and time left. Click or tap it for **Expanded** to see booked and free blocks by date, scheduled and available time, and completed tasks. Day, Week and Month each remember your choice while the pane stays open.

To count all 168 hours of a week on a three-day phone screen, choose **Always use 24 hours** and **Full calendar week**. By default, counts [follow calendar visibility](docs/USER_GUIDE.md#time-block-calculation-range). Choose **Off** for any view where you don’t need the strip.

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

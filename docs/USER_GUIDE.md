# TaskTime user guide

Plan timed and all-day activities in Day, Week and Cycle. Daily Notes and optional Weekly Notes hold saved entries. A separate Markdown note holds repeat schedules and exceptions when enabled. `data.json` contains configuration only.

This standalone TaskTime plugin uses the `tasktime` plugin ID and `.obsidian/plugins/tasktime/` folder. Its default Daily Note heading is `TaskTime`; choose any existing heading in settings to read tasks from your current notes.

**[New in 1.7.0](releases/1.7.0.md)** · [Activity timer](#activity-timer) · [Mobile controls](#find-the-controls) · [Touch gestures](#move-resize-and-schedule) · [Blocks layout](#blocks-layout) · [Category icons](#category-icons) · [Task status](#task-status-indicators) · [Focus mode](#focus-mode)

[Time strip](#day-week-and-cycle-progress) · [Duplicate and undo](#duplicate-and-undo) · [Appearance previews](#appearance-previews) · [Drag to select a duration](#drag-to-select-a-duration) · [Choose your weekend](#weekend-days) · [Set exact day hours](#day-hours) · [Understand partial blocks](#partial-blocks) · [Privacy and network access](#privacy-and-network-access)

## Upgrading to 1.7.0

Start and end alerts are off by default. Enable them under **Settings → TaskTime → Appearance → Activity notifications**. Existing wikilinks work without editing your notes. See [note links in Blocks](#note-links-in-blocks) and [copy and paste](#copy-and-paste-in-blocks) for the new controls.

If you are upgrading from before 1.6.0, review the shared note source below.

## Upgrading to 1.6.0

**Daily and weekly notes now share one note source.** If you previously chose different providers, TaskTime keeps your daily source and applies it to Weekly Tasks. Both journal names are remembered. TaskTime leaves existing Markdown files in place.

Before adding weekly tasks, open **Settings → TaskTime → Integrations → Note source**. If you already used matching providers, you can keep your current settings.

| Your daily source | Where TaskTime looks for weekly tasks |
| --- | --- |
| Daily Notes / Periodic Notes | Weekly notes configured in Periodic Notes or Calendar |
| Journals | The selected Weekly journal. Check that its week starts on the same day as TaskTime. |

If a week looks empty after upgrading, open its original note in the vault and check the source before recreating any tasks. Switching providers changes both the daily and weekly schedules. TaskTime does not automatically transfer entries between providers.

Use **Today** to return to the current period. In Week, tap a date for that day’s tasks or the calendar week number for grouped tasks. In Cycle, use **Insights** beside **Overview** and **Tasks** when Time Insights is enabled.

## Upgrading to 1.5.0

Your visible Quick Add shortcuts become [Favorites](#quick-add-visibility-and-order) in the same order. Previously hidden shortcuts stay off the favorites row and are now searchable. [Paint](#paint-activities) uses the same favorites. Quick Add still starts in Name unless you choose Category search under **Settings → TaskTime → Categories → Quick Add initial focus**. No note migration is needed.

## Upgrading to 1.4.0

Existing vaults start with two [category levels](#nested-categories) below the root tag. No migration is required. Update all devices before creating deeper categories.

## Upgrading to 1.3.1

No migration is needed from 1.3.0. If a move is interrupted, check both notes before retrying. TaskTime keeps the destination copy when it cannot confirm that the original is intact.

## Upgrading to 1.3.0

Upgrading from 1.2.x requires no note changes. Your existing Block display preferences now apply across layouts. To change a single layout, open [Appearance → Activity display](#shared-activity-display), select it and turn off **Use shared appearance**. Tile shape, spacing and progress remain under **Blocks**.

If you skipped 1.2, review the category migration below before updating older tags.

## Upgrading to 1.2.0

- **Category aliases** are now a one-time migration. Sync the vault and enable all sources you want to update before reviewing [previous category tags](#reviewing-previous-category-tags). You can cancel the preview and continue using the previous tags until you’re ready.
- **Quick Add** opens after you select free time when activity colors and categories are configured. The lightning button and activity row are gone from the Clock and timelines. Your previous toolbar preference now controls [Paint in Blocks](#paint-activities) only.
- **Zoom** keeps your existing desktop values. Mobile starts with separate defaults for Day and Week. Adjust each once on your phone.

## Upgrading to 1.0.0

These steps also apply if you upgrade directly from 0.7.x to 1.3.0. The [activity timer](#activity-timer) and cross-device timer sync are off by default.

The standalone **Month** tab is gone. To open a familiar monthly agenda, choose **Cycle → period menu → Calendar month**, select the **Calendar** layout and switch to **Tasks**. Select a date for its entries or a week number for the week. The task panel holds the titles and drag handles. Switch to **Overview** to inspect totals for the same selection.

| Previously | In 1.0.0 |
| --- | --- |
| Month tab or saved Month hotkey | The hotkey opens **Calendar month** in Cycle. If the tab is missing, enable **Settings → TaskTime → Cycle → Enable Cycle view**. |
| Continuous month agenda | **Cycle → Continuous cycle agenda** lets you scroll from your selection through the end of the period. |
| Month block preferences | Check **Blocks → Cycle blocks** and **Cycle block calculation range**. Your imported choices also apply to longer cycles. |
| Minimal Blocks in Day and Week | Turn on **Blocks → Enable Minimal Blocks** to restore the layout option. |

TaskTime imports [saved Month preferences](#month-overview) on upgrade. New installations start with Cycle disabled. The upgrade leaves your Markdown entries and tags intact. If you might return to 0.7.32, back up `.obsidian/plugins/tasktime/data.json` before updating. The new settings file replaces the old Month keys.

## Plan your first day

Run **TaskTime: Open getting started guide** or select **Settings → TaskTime → Notes and storage → Open guide**. The example uses your current heading level, heading name, clock format and timed entry format. Opening the guide creates no notes. **Copy example** copies plain Markdown to your clipboard.

1. Paste the example into today’s Daily Note. If the heading already exists, paste just the list under it. You can also skip the example and drag across empty time on the calendar.
2. Choose **Open today** to open the Day sidebar. Under **All-day**, drag **Book train tickets** to a free time. Its line in the note now includes the time range.
3. To change the duration, drag an edge or open the entry and expand **Schedule**. Drag a checkbox task back to **All-day** to remove the time.

If the schedule is empty, check **Integrations** for the correct source and **Notes and storage** for the exact heading. Run **TaskTime: Reload Daily Notes** after correcting a note.

## Find a setting

Open **Settings → TaskTime**. Each row opens a page. Editable pages show a current value, such as the grid interval or active day hours. Use Obsidian’s back button to return to the list, or search for a setting by name.

| Group | Pages |
| --- | --- |
| General | Notes and storage, Calendar preferences, Appearance |
| Views | Day, Week, Cycle, Blocks |
| Planning | Day hours, Time blocks, Activity timer, Categories, Priorities, Repeating activities |
| Advanced | Integrations, Troubleshooting |

Turn on optional features to reveal their controls. For example, enable **Weekly Tasks** in **Notes and storage** to set the heading and, if using Journals, choose the weekly journal in **Integrations**. **Troubleshooting → Sync now** rereads loaded notes without editing them.

Under **Settings → TaskTime → Appearance → Activity notifications**, enable **Notify at start**, **Notify at end**, or both. Both switches start off. Use **Notify for** to choose tasks, events or both. Tap a note link in the notice to open that note, or tap elsewhere on the notice to open the entry. All-day entries and completed tasks are skipped.

Alerts work only while Obsidian is running and able to run timers. Missed alerts are skipped after sleep or restart. TaskTime checks the latest schedule, including changes made directly in Markdown. A range such as `23:30 - 00:10` in the starting day’s note can trigger an end alert the next day. Tap that notice to open the original line. The planner still only schedules activities through midnight.

Under **Appearance → Feedback**, turn off **Show planner tooltips** to hide hover hints or **Show notifications** to silence confirmations and Undo popups. Toolbar Undo, errors, confirmation dialogs and drag previews remain available.

Most changes save immediately. Use **Save day hours**, **Save slices** and **Save all** in Categories to apply related edits together before leaving the page. **Reset** at the bottom of each editable page asks for confirmation and restores only that page’s settings. It leaves Markdown unchanged. Resetting Categories clears custom rules and pending tag mappings, so existing tags may lose their colors. Resetting Repeating activities clears the selection and keeps the rules file.

Changing a heading or provider changes where TaskTime reads and saves entries. It leaves existing notes in place. Choosing **Update tags in notes** can rewrite Markdown after you review and confirm the affected files. Automatic repeat generation can add entries to Daily Notes.

## Open the planner

Use the command palette: **TaskTime: Open weekly planner in main pane** opens a full workspace tab. In a sidebar, use **Open TaskTime in main pane** in the desktop header or **Main pane** in the mobile View options menu. These shortcuts disappear when the planner is already in the main pane. Repeating the command focuses the existing main-pane planner without resetting its selected date.

The ribbon icon and **Open weekly planner in sidebar** return to today in Day view. The Day, Week and Cycle layout commands use the sidebar’s selected date. Both locations can stay open together and edit the same Daily Notes.

## Timed task format

Choose **Settings → TaskTime → Notes and storage → Timed task format**. **Checkbox** writes `- [ ] 09:00 - 10:00 Review`. **Plain bullet** writes `- 09:00 - 10:00 Review`. Both use your selected clock format.

**Mixed** shows tasks and events together and is the default for new installations. A teal diamond marks events on the clock, timelines and lists.

**Checkbox** and **Plain bullet** each show only their own timed entries. Switching formats leaves your notes untouched. Hidden entries still block overlapping saves. All-day and untimed Weekly Tasks remain checkboxes. Uncheck a completed task before scheduling it as a plain bullet. Moving a plain bullet back to All-day or Weekly Tasks gives it an unchecked box.

### Choose a default entry type

1. Open **Settings → TaskTime → Notes and storage**.
2. Set **Timed task format** to **Mixed**. Only this mode shows **Default entry type**.
3. Choose **Task** for a checkbox you can complete or **Event** for a timed bullet without a completion status. The Daily Markdown preview shows the marker TaskTime will use.

TaskTime starts with **Task** and remembers your choice across restarts. If you switch to a single format, the preference is ignored until you return to Mixed.

The default applies to the entry dialog, quick category picker and new repeat rules. For example, if most entries are meetings, choose **Event**. To add a reminder, change **Type** to **Task** for that entry. The next entry still starts as an event. Editing, duplicating, moving or resizing an existing entry preserves its type in Mixed mode.

In Mixed mode, right-click a timed entry and choose **Convert to event** or **Convert to task**. You can also use **⋯** in the task list, or open the entry, change **Type**, and select **Save**. The menu asks for confirmation before converting a completed task. Changing only the type adds or removes the parent checkbox. The original time range, tags, links, and nested items stay intact. Saving a completed task as an event clears its completion status. An event becomes an unchecked task unless you turn on **Completed** before saving.

### What opens in the editor

Enter **Name**, choose **Type** in Mixed mode and pick a **Category** if configured.

- **Time selected on the Clock, a timeline or Blocks** — The selected time stays highlighted behind the category picker and full editor until you save or dismiss the dialog. Schedule starts collapsed. Its summary shows the date, time range and duration. Save directly or expand it to adjust the selection.
- **Toolbar or daily task list +** — With **Event** as your Mixed mode default, the dialog opens with a 30-minute event at the start of your day (09:00 by default). Otherwise it opens with **All-day** on. Expand **Schedule** to adjust the date and time.
- **Weekly Tasks +** — The task stays in the Weekly Note without a daily schedule.
- **Editing or duplicating** — Schedule opens for review. If a date or time fails validation, Schedule reopens automatically.

For a timed entry, choose **10m**, **15m**, **30m**, **45m**, **1h** or **2h** under **Start** and **Duration (min)**. You can also type any whole number of minutes from 10 through the time remaining in the day. Check the end time before saving. Shortcuts that would run past midnight are disabled. For example, starting at 23:45 lets you choose **15m** to finish at midnight.

Priority and repeat settings appear in a collapsible section when enabled. Existing priorities and repeat schedules open automatically. Expand **Subtasks and notes** to add items. Its heading shows the number of checklist and bullet rows, and existing items open automatically.

Press **Enter** in **Name** to save or **Ctrl/Command+Enter** anywhere in the form. Enter accepts an open note suggestion first. In a subtask, Enter creates another row. **Escape** dismisses the open suggestion or closes the editor. During a save, the button reads **Saving…**. If a date, time or name needs attention, correct the highlighted field. If saving fails, the draft stays open for another attempt.

Dragging on the calendar keeps the exact selected duration. Turning **All-day** on hides the time fields. Turn it off before saving to restore your draft times.

Plain bullets reserve time and support nested checklists. They have no completion controls and do not affect completion totals. You can still check off their subtasks individually.

In Day and Week vertical calendars, drag an activity by its title, time, grip or unused space to move it with its checklist and notes. On touch screens, hold before dragging. Drag the top or bottom edge to resize. Scroll longer checklists inside the activity. On desktop, hover over a card to reveal the six-dot grip. On mobile, cards with checklists or notes show a grip when space allows. You can still drag small cards from the middle. Small cards hide the grip to leave room for the title.

In task lists, a checkbox marks a task and a diamond marks an event. When activity colors are on, matching tags appear as category labels. A checklist heading such as **Checklist 2/3** counts completed subtasks and excludes plain bullets. Select it to collapse or expand the details. Narrow panes keep the time range and hide the extra duration label.

Hover over a scheduled entry on the clock, timeline, or Blocks grid to preview its time, categories and first six child items. Press Escape to dismiss the preview. Open the entry for the complete list.

## Repeating tasks and events

Use repeating tasks and events to see your schedule before the corresponding Daily Notes exist. Browsing Day, Week or Cycle never creates those notes. Other plugins can only find entries actually saved in Markdown.

Look for **↻** in the agenda and a dashed edge on planned repeats. Hover over the clock or timeline for details. Saving a planned occurrence gives it a solid edge. Turning repeats off hides planned repeats and leaves saved entries intact.

Visible timed repeats count toward Time Blocks. Hidden future previews still prevent overlapping saves, even though they do not appear in the free-block calculation. All-day tasks use no time. If times overlap, the agenda shows both entries and flags the repeat with **⚠**. Overlapping minutes count once. If the rules note is missing or invalid, saved entries remain visible. Fix the rules or disable repeats before scheduling new times.

1. Go to **Settings → TaskTime → Repeating activities** and turn on **Enable repeating tasks and events**. It starts off.
2. Under **Repeat rules note**, select **Choose note** to search existing Markdown files by name or folder. TaskTime shows the full path to distinguish identical titles. Selecting a file leaves its contents untouched.
3. Alternatively, type in **Choose folder** to search existing folders, enter a new folder, or leave it blank for the vault root. Enter **Repeat note name** with or without the .md extension. **Create repeat rules note** previews the full path as you type, for example `Planning/TaskTime Repeats.md`. Select **Create** and confirm the full path. TaskTime creates missing folders, refuses to overwrite existing files and selects the new note.
4. After you select a note, the creation form disappears. Under **Rules note**, the selected path appears beside **Open** and **Change**. Choose **Open** to edit the note or **Change** to select a different one. The starter example is inside a longer code fence so it stays inactive. Copy only its inner three-backtick block to use it.
5. Under **Repeating activities → Maintenance**, select **Check** beside **Check repeat rules** to validate the selected note. If a note goes missing, TaskTime shows its path and offers to choose another note or create a new one at the missing path. The **Create** button starts a fresh note after confirmation. To recover previous rules, restore the original note from trash or a backup before creating a replacement. Turning repeats off keeps your selection.

### Organize the rules note

After selecting your note, open **Settings → TaskTime → Repeating activities → Rules note**.

- **Repeat heading** accepts a shared name such as `Meetings` or a pattern such as `Event – {title}`. For a meeting called Team sync, that pattern creates a heading named **Event – Team sync**. Leave the field blank to append at the end of the note.
- **Repeat heading level** sets H1 through H6 for new headings. The default is H2. TaskTime reuses the first matching heading at its current level.
- **Add divider before repeat rules** inserts `---` before a new heading or between templates. It also works with a blank heading. TaskTime avoids leading and duplicate dividers.

Headings and dividers are optional and off by default. They apply to new rules and template revisions. Existing rules stay where they are, and TaskTime reads them throughout the file. Generated copies follow your Daily Note settings.

### Automatic copies

Open **Repeating activities → Calendar and Daily Notes** to adjust the settings below. The main page shows **Automatic** if either today’s or future generation is enabled. Turn off both for **Manual**. Turning off today’s generation hides the missing-note and catch-up settings while preserving their values.

The rules note owns the schedule. Each generated task or event is an ordinary Markdown entry in a Daily Note. Edit, move, complete or delete it freely. A generated date stays recorded even if you delete the copy. This prevents TaskTime from silently bringing it back.

| Setting | Default | Behavior |
| --- | --- | --- |
| Show future previews | On | Upcoming entries appear with a dashed edge. Hidden previews still reserve their time when saving. |
| Automatically generate today’s copies | On | With repeats enabled and a rules note selected, TaskTime checks at startup, on a local date change and when today’s note is created. Conflicts stay planned. |
| Generate repeats in new future Daily Notes | Off | Create matching copies when a new future note is recognized by the selected Daily Notes or Journals provider. This works independently of today’s automation and preview visibility. |
| Ask to create missing Daily Notes | On | Approve creation through your daily provider or cancel. Turning this off waits for an existing note. |
| Generate missed occurrences | Off | At startup and on date changes, also fill existing notes from the previous seven days. This never creates missing past notes. |

### Fill a future Daily Note

Enable **Generate repeats in new future Daily Notes** under **Calendar and Daily Notes**. Turning it on leaves existing notes alone.

**New note.** Create the note through Journals or manually using your configured Daily Notes folder and date format. When creating an untitled note manually, give it its date within a minute. TaskTime only fills the new note. It does not create future notes, scan existing ones for copies, or fill dates just because you browse them. Skipped dates, previously generated copies and conflicting times are excluded.

**Existing note.** Open the note and run **TaskTime: Add repeats to open future Daily Note**. Confirm the date and entries. The command uses the selected provider, works with hidden previews and skips conflicts and previously generated copies. It never creates a missing note.

**Single entry.** To save one occurrence without enabling future generation, open its preview menu and choose **Create copy**. If the Daily Note is missing, TaskTime asks before creating it.

If an entry seems to be missing, check the selected Daily Note provider, timed task format and time conflicts. **Manage repeats → Exceptions** shows which dates were skipped or already generated. Deleting a copy leaves its generated date recorded. Running the command again will not replace it.

### Create a rule without saving the first entry

Run **TaskTime: Create repeat rule** from the command palette. The dialog shows the selected rules note. For a meeting every Monday, Wednesday and Friday, follow these steps.

1. Enter **Team meeting** as the name. Leave **Rule ID** blank to use the suggested `team-meeting`, or enter a unique ID.
2. Set **Start date** to a Monday, such as 2026-12-14. Choose **Event** and set the time to 09:00–09:30.
3. Under **Every**, enter **1** and choose **Weeks** and **Week starts on** to **MO**. Select **MO**, **WE** and **FR**. You can start on any day. Only selected weekdays count.
4. Leave **Ends** at **Never** or choose a limit. Check **First occurrence** and **Last occurrence**, then use **+ Bullet** to add **Review agenda**.
5. Choose **Create rule**. TaskTime adds a `tasktime-repeat` block to your selected Markdown note. The command itself writes only the template. Automatic generation or a manual action can create the first copy.

The rule dialog uses your **Default entry type** in Mixed mode, **Task** in Checkbox mode and **Event** in Plain bullet mode. Choose **All-day task** for an untimed checkbox. The dialog also supports daily and monthly schedules. Your timed entry format determines which events and tasks appear on the calendar.

### Create a series

Open a new or existing daily task or event. For a weekly backlog task, schedule it on a date first. To start an existing entry on another day, move it before setting the repeat.

1. Choose **Repeat** and select **Daily**, **Weekdays**, **Weekly**, **Monthly** or **Custom**. Choose **Custom → Weeks** to select different weekdays from the start date.
2. Choose **Never**, **On date** or **After occurrences** under **Ends**. The first and last scheduled dates update as you change the pattern. **Never** shows **No end date**.
3. Save. For a new entry, TaskTime writes the template and saves a copy in the first matching day’s Daily Note. An existing entry stays in place. If its weekday is outside the schedule, it remains independent and the first matching occurrence stays planned. If the Daily Note is missing, you can cancel the creation prompt without starting a series.

### Weekly start dates

The start date is the earliest eligible date. For example, set **Start date** to Friday, December 18, 2026, select only **TU**, and choose **After occurrences → 10**. The first meeting is Tuesday, December 22, 2026. The tenth is Tuesday, February 23, 2027. If you instead end on Monday, February 22, the last meeting is Tuesday, February 16. The end date is inclusive. A date range must contain at least one matching weekday.

For intervals longer than one week, **Week starts on** determines the first active week containing the start date. With a Monday week start and the same Friday start, every two weeks on Tuesdays begins on December 29. December 22 falls in the intervening week.

### Change one occurrence

- Use the task menu or right-click and choose **Create copy** to save a planned entry as it is.
- Edit, drag, resize or complete an occurrence to save that change on its own date. Moving it saves it on the destination date and suppresses the original. A scheduled entry already on the destination date keeps its own slot. Pick another time if they overlap.
- A task and its checklist start unchecked on each new date. To move a preview to **Weekly Tasks**, first choose **Create copy**, then move the saved entry. Events have no completion status, but their checklist items can be completed.
- Choose **Skip this occurrence** for a planned entry, or **Skip** in its dialog. Only the rules note changes. The notice offers **Undo skip** for 12 seconds.
- Delete a generated copy like any task or event. Its original date remains recorded as generated.
- **Stop repeating** ends planned entries from the selected original date onward. All saved entries remain, including future ones. The rules note records this cutoff in the `stop` field.

### Manage a series

Run **TaskTime: Manage repeats** or use **Settings → TaskTime → Repeating activities → Manage**. The commands become available after you enable repeats and select a rules note. Each series shows its current template, frequency, status and next unsaved date.

- Pick an occurrence date and choose **Edit from here**, **Skip** or **Stop**. The date must match the schedule.
- Expand **Exceptions** to see generated dates, skipped dates and past versions. Independent copies have no tracking ID, so the manager cannot locate them after a move.
- Choose **Restore** to undo a skip, including after a restart. A date outside the current schedule stays in history. Restoring a date puts the template back on the calendar without creating a Daily Note. It cannot recover deleted Markdown or custom edits.

### Edit this and following occurrences

On a preview, select **Edit repeating template** in its menu or **Edit this and following** in its dialog. The editor starts from the series template. It shows how many saved and skipped dates will stay unchanged. Change the title, time, checklist or schedule and review the first matching dates before choosing **Update series**. A new start date may be later than the selected date. Dates in the gap will have no planned entries.

For example, changing a Monday meeting from 09:00 to 10:00 starting next Monday leaves earlier meetings at 09:00. A saved meeting keeps its own time. If a meeting moved to Tuesday, its original Monday stays suppressed. To change that copy too, edit it directly in the calendar or its Daily Note.

A count-based schedule starts the editor with its remaining count, including the selected date. For monthly repeats choose **Same date** to skip missing dates or **Last day of month** to include February 28 or 29. The first date for the latter must be a month end.

### Save today’s planned entries

Run **TaskTime: Add today’s repeats to Daily Note**. Review the visible tasks and events. Conflicting times are excluded. Confirm to save them one at a time. A missing note requires confirmation. Cancellation or a failed save stops the batch and keeps the entries already saved.

### Markdown examples

Use a dedicated note, separate from your daily and weekly schedules. You can put the following two blocks in it.

````markdown
```tasktime-repeat
id: exercise
start: 2026-12-14
frequency: daily
interval: 1

- [ ] 07:00 - 07:30 Exercise #health
  - [ ] Stretch
```

```tasktime-repeat
id: team-meeting
start: 2026-12-14
frequency: weekly
week-start: MO
days: MO,WE,FR
skipped: 2026-12-25

- 09:00 - 09:30 [[Team]] meeting
  - Review the agenda
```
````

Use a unique `id` of 1–80 characters. Start with an ASCII letter or digit, then use letters, digits, underscores or hyphens. Each block also needs a `start` date, a `frequency` of `daily`, `weekly` or `monthly`, a blank line, and one template. Use an unchecked timed or all-day task, or a timed event. Indented checklists and bullets are allowed. Leave Tasks-managed recurring entries out of these blocks.

- `interval` defaults to 1. Optionally set `until` to an inclusive date or `count` to a positive integer.
- Weekly rules use two-letter weekdays from `MO` through `SU`. Any start date is valid. TaskTime counts only matching weekdays on or after that date. Omit `days` for the start weekday alone. In a handwritten block, omitting `week-start` uses Monday. The rule dialog starts with your planner’s week start and lets you choose a different one.
- Monthly rules use the original day of the month. A series starting on January 31 skips February without using an occurrence from `count`. A skipped or moved occurrence still counts toward the limit.
- `monthly: last` selects the last day of each month. Omit it for the original day number.
- `previous` links a revised schedule to its earlier version. Keep earlier blocks and their IDs so saved copies and skips stay linked.
- `generated` lists original dates already copied, for example `generated: 2026-12-14,2026-12-16`. Keep these dates even when moving or deleting a copy.
- `skipped` lists omitted dates. The same date cannot appear twice.
- `stop` is the first date excluded from the series. Existing copies remain in their Daily Notes.
- `pending` is temporary recovery information. If it remains after a save, use **Review recovery** before changing the template.

**Check** validates templates and checks generated and skipped dates against each schedule. It reads only the selected rules note. It never needs to find or inspect an independent copy.

### Recover an interrupted repeat save

If TaskTime finds an unfinished save at startup, it displays a notice. Open **Settings → TaskTime → Repeating activities → Maintenance → Review recovery**. Check the original date and proposed action before confirming. Recovery writes only to the selected rules note. Cancel leaves the notes unchanged.

| What you find | What to do |
| --- | --- |
| Copy creation was interrupted | Review the proposed change. TaskTime compares the Daily Note with its before and after fingerprints. If neither matches, compare file history and restore the intended version before retrying. |
| The provider, heading or file path changed | Restore the original settings and paths before retrying. |

Run **Check** again after each repair. Review handles one pending operation at a time. Avoid editing the same schedule on two devices during recovery.

## Planning

On desktop, the segmented **Day**, **Week** and optional **Cycle** buttons stay on the left. The layout selector beside them shows the current layout name in wider panes and its icon in compact panes. View options and note actions stay near **Add task** on the right. In wide panes the date and zoom controls sit between these groups. In narrow panes they move to the next row. Click the zoom percentage to select a preset, including **100% (Reset)**. Cycle and the Week tasks list omit zoom.

**Keyboard navigation** works when the corresponding controls have focus. Tab to a view button and press **Left** or **Right** to switch views. **Home** selects Day and **End** selects the last enabled view. On the previous, current or next period button, press **Left** or **Right** to move by a period and **Home** to return to today. The date input keeps its native editing keys.

Use the **Day**, **Week** and optional **Cycle** buttons to switch views. The arrows move one day in Day and one full period in Cycle. In Week they move by the number of days shown, except that Workweek moves by a full week. Choose **Today** between the arrows to return to the current date. It is highlighted when today is visible. Select the adjacent date or range to jump to a date. Day includes the weekday. Week shows the first and last displayed dates, or a single date for a one-day page. Selecting a day’s tasks keeps the same range. The default week begins on Monday. Change it under **Settings → TaskTime → Week → Week starts on**.

### Reading the calendar

- A red marker shows the current time on the clock and timelines. Vertical entries reveal more detail as you zoom in. Hover over a short entry to see its full details.
- If a note already contains overlapping entries, vertical timelines show them side by side and horizontal timelines stack them. TaskTime still checks for conflicts when scheduling.
- In Week, select a date header to see just that day’s tasks alongside the calendar. Tap another date to switch days without moving the calendar. Headers and the horizontal time ruler stay visible while you scroll. Long all-day lists scroll inside their rows.
- In Blocks, consecutive rectangles for the same activity connect visually by default. Each block still opens its original note entry. Week progress fills from top to bottom, and Day progress fills from left to right.
- Cycle task lists show wiki link aliases. The highlighted agenda heading follows the selected date as you scroll a continuous agenda.

### Activity timer

Enable **Settings → TaskTime → Planning → Activity timer** to record an activity without estimating its duration. It starts off. Choose **Activity timer** from **View options**, the native mobile three-dot menu or the command palette. When desktop View options expand into toolbar buttons, use the play icon. These controls open **Timer setup** for a new activity, even when browsing another date. If a timer is running, they reopen it. If a recording needs review, they open **Review recording**.

- For the current free block, Quick Add opens in **Schedule** mode. Choose **Timer** to review the limits without starting a recording. Switch back to **Schedule** to keep the original time slot.
- Type a name and choose **Start timer**, or select a Quick Add category to start immediately. A blank name uses the category name. Mixed mode lets you choose a task or event.
- To replace an estimate, tap or click a saved task or event currently in progress. Choose **Timer setup** beside the editor heading to review the start time and limits before recording. Save any edits and reopen the entry first. You can also choose **Timer setup** from the entry’s actions menu. Review the session limits and select **Start timer**. For a scheduled entry, **Start time** defaults to its scheduled start. Edit it manually, tap **Now** for the current minute, or tap **Activity start** to restore the scheduled time. Elapsed time and the maximum duration count from the chosen start. Unscheduled timers start when you press Start timer. A successful save replaces the range, keeps nested notes and leaves checkbox completion unchanged. Completed tasks, repeat previews and all-day entries are excluded.
- Starting a recording opens the stopwatch in full screen by default. Disable **Open activity timer in full screen** under **Planning → Activity timer** for a compact dialog. This is independent of Focus mode. The category-colored ring shows elapsed time toward the next automatic stop. Close the dialog to keep recording while you work.
- The running strip stays visible as you navigate. Tap its title to see the start, elapsed time and cutoff, change the screen preference or discard the recording. Desktop also shows the stopwatch in Obsidian’s status bar.
- Select **Done** to save to the starting Daily Note. For example, starting Shower at 08:00 and finishing at 08:20 saves `- 08:00 - 08:20 Shower #task/personal` in event mode with the Personal tag. Times use whole clock minutes. The calendar and totals update after saving.
- A conflict, a declined note creation or a recording shorter than 10 minutes leaves the recording in **Review recording**. Adjust the start or duration, or resolve the conflict in the note and retry. For a short recording you can also choose **Continue** to count from the original start, including time spent in review. Closing review keeps the recording.

**Maximum duration (min)** defaults to 180 minutes. Set 10–1440 minutes in **Planning → Activity timer**. You can override the duration for any new or scheduled activity. During a recording, tap its title, expand **Timer limits**, edit the limits and select **Apply limits**. The maximum counts from the original start. Session changes leave the defaults untouched. At the limit or local midnight, whichever comes first, the timer stops for review. Check the duration before saving. A forgotten timer never writes the maximum automatically.

**Stop at next scheduled activity** is on by default. The timer shows the next timed task or event and the time until it starts. All-day tasks and the entry being timed are skipped. Hidden timed entries still reserve time. Change this setting in **Planning → Activity timer** or for one session.

If the next activity starts before the maximum or midnight, TaskTime stops at its start and saves a valid recording. For example, a shower starting at 08:00 automatically ends at 08:20 when Breakfast starts. TaskTime leaves Breakfast unchanged. A tie with the maximum requires review. Disabling the option lets the timer run past the next start, but you must resolve any overlaps before saving.

**Keep screen on while timing** is optional. You can also change this preference from the running timer. Obsidian requests it only while visible and timing. Device support and power-saving settings can limit it. The stopwatch uses timestamps even when the display sleeps.

By default, one running or unsaved recording is kept in vault-local storage on this device. Reopen TaskTime on the same device to recover it. If Obsidian was suspended or closed at the cutoff, TaskTime applies the cutoff when it resumes. Turning off the feature prevents new timers and leaves any existing recording accessible.

**Sync activity timer across devices** is off by default. Enable it in **Planning → Activity timer** on each device using the same vault and Daily Note settings. Finish any existing local recording first. Your vault sync service must include `ActivityTimer.json` beside `data.json` in the plugin folder (normally `.obsidian/plugins/tasktime/`). Use the same configuration folder on both devices and ensure your sync service includes hidden folders and this JSON file. When sync is enabled and `ActivityTimer.json` is missing, TaskTime migrates a valid `TaskTime Timer.json` from the plugin folder or, for earlier versions, the vault root. The file contains the current activity name and tags, timing, entry type and note settings in plain text. A finished or discarded timer leaves only a format identifier and session ID.

Start on one device and open TaskTime on another. After the file arrives, the elapsed time updates locally every second. Tap **Done** to stop the timer and save to the Daily Note on the device you are using, even if the starting device is offline. Done clears the timer on other devices when they sync. If the recording is too short or overlaps another entry, review and save it on the device where you tapped Done. The unsaved review stays local, including if you choose Continue. The starting device handles automatic saves. It can shorten a recording to an earlier booking. If the next booking moved later, disappeared or cannot be verified, choose **Review** to check the recording before saving. If another device is saving, wait for sync. An interrupted save can be retried after a minute. Check the Daily Note before retrying. Discarding a running shared timer clears it for everyone.

Wait for vault sync before switching devices or starting another timer. Independent offline starts or saves can conflict because a file sync service cannot lock both devices. Turning timer sync off disconnects that device without deleting the shared timer. Re-enable it to reconnect.

### Focus mode

Open a task or event that’s in progress and choose **Focus mode** in the Edit dialog to see its scheduled countdown. This works even when Activity timer is off. **Timer setup** is a separate action for recording actual time.

Run **TaskTime: Open focus mode** from the command palette, even when the planner is closed. You can also select **Focus** from View options, choose **Open focus mode** from an active entry’s action menu, or tap the **Now** label below today’s Clock.

Turn on **Settings → TaskTime → Appearance → Open Focus mode in full screen** to fill the Obsidian window the next time you open Focus. The default is a compact dialog. Tap **Close** or press Escape to return to the planner. This preference is independent of the planner’s full-screen view.

Focus asks your device to keep the screen on while the panel is visible, including breaks. Tap **Allow sleep** to turn this off for the session, or **Keep screen on** to turn it back on. Closing Focus or switching away releases the request. Returning to Focus requests it again if enabled. Some devices or power-saving modes may decline. **Retry** requests it again. If unavailable, normal screen timeout applies and the countdown still works.

Focus follows your local time, regardless of the date you’re browsing. It shows the current task or event, its scheduled range, a countdown and a ring showing the percentage elapsed. The ring follows the activity color when configured. The next activity shows its start time, duration and whether you have a break, a direct transition or an overlapping start. If today has no later entry, Focus looks through tomorrow. During a gap it shows **Free time** and counts down to the next activity if one is scheduled today or tomorrow. It skips all-day entries and completed tasks.

- For overlapping activities, Focus follows the most recently started entry. To choose another, open Focus from that entry’s menu.
- **Complete** checks off the current task in its Daily Note. For a repeating preview, this follows the normal copy and note creation prompts. Events have no completion button.
- At the scheduled end, Focus advances automatically. It leaves unfinished tasks unchecked.
- Closing Focus leaves your schedule intact. Opening it creates no notes. The countdown stops when you close the dialog.

**Keyboard access to activities** — Tab to a timeline entry or task row, then press **Enter** or **Space** to edit. Press **Shift+F10** for actions on supported entries. In Blocks, use the arrow keys to move between tiles. **Home** and **End** go to the first and last tiles on that date. Enter activates the focused tile, including immediate scheduling when Paint is on.

### Planning on mobile

#### Find the controls

The toolbar stays visible as you scroll. In a narrow phone pane, the first row switches between **Day**, **Week** and optional **Cycle**. The second row holds the date controls and, in layouts that support it, zoom.

- **Main pane** — Tap the layout icon in Obsidian’s header to change layouts. In Cycle, choose Calendar or Grid. Tap **•••** for actions and display options.
- **Sidebar, full screen or hidden header** — Use **Layout** beside Day and Week, and the eye button for **View options**.

| To… | Choose… |
| --- | --- |
| Create an entry without picking a time | **Add task**. This also opens a timed event if you chose Event as your Mixed mode default. Week uses the selected date if it is visible, otherwise the first displayed day. |
| Read the source note | **Daily note** in Day or Cycle. In Week, **Weekly note** appears when Weekly Tasks is enabled. |
| Show the task panel | The checklist beside zoom or **Task panel** in Day’s menu. In Week, tap a date or the calendar’s week number. Each view remembers its own choice. |
| Toggle today’s summary | **Now and Next** in Day’s menu. Each layout remembers its own choice. |
| Bring back category chips | **Categories** on the Clock, timelines or Blocks with activity colors enabled. |
| Reverse the last eligible change | **Undo schedule** or tap **Undo** in the confirmation. |
| Expand the planner | **Full screen**. Tap **Exit full screen** to return. |
| Open a sidebar planner in a tab | **Main pane** in the sidebar’s eye menu. |

The mobile menu groups task and note actions first, followed by **Activity timer** and **Focus**, display toggles, planning options and window controls. During a recording, the timer shows elapsed time when the menu is built. **Review timer** opens a stopped recording. On desktop, the timer and Focus shortcuts sit together when individual buttons are visible.

On phones with **Native interface**, the main pane leaves a fixed gap for Obsidian’s bottom controls. The calendar stays the same height while you scroll, so you can reach the final block or task.

In the sidebar and full screen, tap **Layout** or **View options** (eye) once to open the menu. Tap the same button to close it without making a selection, or tap the other button to switch menus.

Full screen puts the inward arrows for **Exit full screen** beside the eye instead of using a separate title row. In Minimal Blocks, the inward arrows sit to the left of the date. The expand button on the right exits Minimal Blocks.

The mobile editor keeps **Add task**, **Add event** or **Save** first in a single bottom row. **Cancel** comes next, followed by **Delete** or **Skip** when available.

Category chips start hidden on mobile, including after an update. Your category icons and colors still appear on activities. **Categories** and **Settings → TaskTime → Categories → Show activity legend** control the same mobile preference. Desktop keeps its own choice. Category chips sit above the calendar on desktop and mobile, including Day and Week Blocks.

#### Move, resize and schedule

| Gesture | Result |
| --- | --- |
| Tap an activity | Open its editor. Scroll for details and subtasks. The action buttons stay below the form. |
| Hold empty time, then drag | Select a range and open a draft with the duration filled in. |
| Hold the middle of an activity, then drag | Move the activity. Check the date and times in the preview before releasing. |
| Hold an edge, then drag | Resize when the preview says **Resize start** or **Resize end**. |
| Hold and lift without dragging | Show round handles. Drag one to resize a short activity precisely. Holding alone leaves your note unchanged. |
| Touch with a second finger | Cancel the edit. Pinch to zoom. |

If your activity starts at 08:30 and the visible day starts at 09:00, dragging the end from 10:00 to 10:30 keeps the 08:30 start. To move the whole activity outside the visible hours, show the full day first.

While dragging, pause just inside the calendar edge to scroll. Move closer to the edge to scroll faster or back toward the center to stop. This also works on a zoomed Clock. An invalid destination shows a warning. Release there to cancel or move back to a valid slot. In Week horizontal, keep the resize handle clear of the fixed columns and time ruler.

In lists, drag the grip on the left to move an activity. Tap the clock beside an All-day task to schedule it, or the calendar-plus icon beside a Weekly Task to choose a day. Timed entries show the time below the title.

#### Navigate and scroll

- Swipe left or right on the date bar to move by the same step as the arrows. You can also swipe across a vertical or Blocks grid when it fits the pane width.
- Swipe immediately to scroll. Flick to glide, touch again to stop, or pause before lifting for a precise stop. Tap the percentage in Day for zoom presets, including **100% (Reset)**. In Week, tap it to reset directly.
- Horizontal timelines keep short activities wide enough to select. Scroll sideways to see other hours. In a narrow Week pane, tap the All-day count to open that day’s list.
- A saved time change briefly highlights the new slot. Completing a task or subtask shows a checkmark. Use **Appearance → Feedback** to silence routine notices. With reduced motion enabled, swipes stop when you lift your finger, edge scrolling slows down and decorative animations are suppressed.

### View options on desktop

In **Settings → TaskTime → Appearance → Desktop view options**, choose how Day, Week and Cycle display their visibility controls. **Automatic** (default) groups controls in the eye menu below 960 px and shows individual buttons from 960 px. With Automatic or Dropdown menu, the toolbar fits on one row from 760 px. Choose **Dropdown menu** or **Individual buttons** to keep one style at every desktop width. Mobile always uses the menu. Switching styles preserves your visibility preferences.

Open **View options** with the eye icon. A checkmark shows what is active. Select an item to toggle it. The menu includes only options available in the current layout, such as Weekly tasks, All-day tasks, Task panel, Day hours only and Time blocks. When no options apply, the eye is hidden. Open note and Add task stay on the toolbar when available.

Use the layout selector beside the view buttons to switch Day or Week layouts. The mobile header uses the icon for the selected layout. The timer shows or hides hours outside the configured range, the sun toggles all-day tasks and the checklist toggles the task pane. Week’s Tasks list layout keeps the all-day toggle and the optional Weekly Tasks toggle. The document icon immediately before **Add task** opens the selected Daily Note in Day and Cycle. In Week it opens the Weekly Note when Weekly Tasks is enabled. Hover over an icon for its label.

- Day layouts: Clock with a collapsible horizontal timeline, Vertical and Blocks. Click the **Timeline** header beneath the clock to collapse or expand it; both displays edit the same daily tasks.
- Week layouts: Vertical, Horizontal, Blocks and Tasks list.
- Add, edit, complete, or delete timed tasks, and show untimed Daily Note checkboxes as all-day tasks.
- On Week timelines, drag entries between days or drag their edges to resize.
- Optionally enable priority tags and Tasks emojis. Priorities are off by default.

### Appearance previews

Open **Settings → TaskTime** and choose a page below. The examples use sample activities so you can adjust the appearance without opening a Daily Note. On mobile, tap a preview heading to expand it. In **Blocks**, select a layout and tap **Show example**. The grid and Day hours previews stay visible. Use **Save all** for category edits, **Save day hours** for the time range and **Save slices** for day slices.

On phones, the Week summary shows your mobile day count. The desktop day count is in the **Desktop** section of Week. Adjust desktop workspace options from Obsidian on desktop.

| Settings page | Preview and controls |
| --- | --- |
| **Day** | Try the 12-hour or 24-hour ring. **Clock ticks** offers 10, 15 or 30 minutes, or **Hours only**. **Clock numbers** offers every hour, every three hours or none. Defaults are 10-minute ticks and hourly numbers. The time below the sample uses your clock format. |
| **Appearance** | Compare three hours of light and dark grid lines side by side. Change the interval or either visibility slider. Hour lines stay stronger than subdivisions. |
| **Notes and storage** | Inspect the Markdown that would be added for a new daily or weekly section. |
| **Calendar preferences** and **Week** | Check the week start and shading, then compare desktop and mobile day counts. |
| **Day hours** | Check the selected range and its duration before saving. |
| **Categories** | Preview a draft category color on the sample schedule before saving. |
| **Blocks** | Switch between Day (10-minute tiles), Week (30-minute tiles) and Narrow week (seven dates in a sidebar). Try different shapes, densities and spacing. **Activity labels** defaults to **Icon and text**. **Show block progress** starts on. |

#### Shared activity display

Open **Settings → TaskTime → Appearance → Activity display**. Your saved Block label, status, tag, event and shading choices become the shared defaults. Choose **All views** in **Configure appearance** to edit the shared settings. The preview uses sample Blocks, even if your Blocks layout has its own settings.

Choose a layout in the same dropdown to preview it. Turn off **Use shared appearance** to copy the current defaults and reveal the controls for that layout. The dropdown marks it **Custom**. Turn the switch back on to discard its custom settings and follow shared changes again. Day and Week share each layout. Minimal Blocks follows Blocks and uses icons unless labels are off.

- Vertical calendars and horizontal timelines show titles when space allows. Narrow entries use icons or initials. The Clock uses icons or initials on arcs with room, with status taking priority on short arcs.
- Daily, weekly, all-day and Cycle task lists retain readable names and working checkboxes. Focus also keeps the activity name.
- **Show category tags** includes tags and category names in titles. When hidden, tag-only titles show **Task** or **Event**. Colors, tooltips and Markdown stay intact.
- **Strike through completed titles** is off by default. It works independently of **Soften completed activities**.

Choose **None** under **Activity labels** to hide names and symbols. You can still focus or hover over tiles for details and select them to edit. Turn off **Show block progress** under **Blocks** to remove elapsed fills while keeping the current time visible. The calendar’s current-time dot and line track the minute inside the active block. The line runs vertically in Day and horizontally in Week. Keyboard focus and valid drops use a solid outline. Invalid drops use a dashed error outline. These controls apply to Day and Week Blocks even if you hide the progress summary. They leave task durations, drag snapping, scheduling and the elapsed percentage in the time strip unchanged.

### Blocks layout

Minimal Blocks is off by default. Turn on **Settings → TaskTime → Blocks → Enable Minimal Blocks**, then choose **Minimal Blocks** from the Day or Week layout selector for a compact grid with time labels and category icons. Each interval stays separate even when connected blocks are enabled. Week keeps its day headers. Use the arrows to browse, tap **Today** to return to the current date, or use the expand icon to restore the full planner. This mode is temporary and applies only to the current pane. Your saved layout, task lists and other display preferences stay intact. Tap or drag on free blocks to plan time and select an activity to see its details.

Choose **Blocks** in the Day or Week layout selector, or run **TaskTime: Open Day: Blocks** or **TaskTime: Open Week: Blocks** from the command palette.

**Blocks** is a calendar layout for scheduling. **Time blocks** is the optional progress strip above the calendar. You can use either one on its own. To change tile duration, enable **Settings → TaskTime → Time blocks → Enable time blocks**, then choose **Day blocks** or **Week blocks**. Hide the strip through **View options** to keep your preferred tile size without showing the counts.

In **Settings → TaskTime → Blocks → Block shape**, choose **Rectangle** (default), **Square** or **Circle**. The choice applies to both Day and Week and remains available when progress summaries are off. Circles and squares stay grouped in the center of wide panes. Their date headers and all-day counts follow the same columns. Use **Block density** to choose Compact, Standard or Roomy rows and **Block spacing** to change the gaps. New setups use Standard rows and Small gaps. Very narrow cells temporarily reduce the gap to keep labels readable. Your saved spacing returns when you widen the pane. Rows expand to fill the pane when there are only a few visible hours.

Labels start inside the colored part of a block. For example, an 08:30 meeting in an hourly Week grid starts halfway down the 08:00 tile. Longer titles can extend through connected rectangles up to the end of the booking. Small fills use the category icon or initials from the title. For example, **Design review** becomes **DR**. Labels shorten automatically without changing the note. Hover or focus for details, or tap to open the entry. Completed tasks use a softer fill.

Day groups each hour into a row. At 10 minutes per block, a full day has 144 blocks. Week gives each displayed date a column. The current block fills from left to right in Day and from top to bottom in Week. Earlier blocks are filled. Hover over an empty block to see its exact time.

- Tap a free block for a draft covering that block. Drag across free blocks in either direction to include both ends. On touchscreens, hold until the first block highlights before dragging. For 09:00–11:00 in an hourly Week grid, select the 09:00 and 10:00 blocks.
- When the columns in Week Blocks or Week Vertical are narrow, the **All-day** row shows a count under each date. Select a count to open that day’s tasks across the pane. Select a different count to switch days, or the same count to close the list. You can drop a task on any count, including zero.
- Drag an all-day task by its handle onto a free block. The highlighted block sets the date, start and duration. A shorter final block uses only its visible minutes.
- **Connect consecutive blocks** is on by default in **Settings → TaskTime → Blocks**. Touching rectangles with the same title, category, type and completion status share a tint and one label. Connections follow each Day row or Week column through back-to-back activities, stopping at gaps, real overlaps and row wraps. Full hourly Day blocks connect vertically. Circles and squares stay separate.
- Select any tile to edit its original entry. Turning connections off restores the gaps between rectangles and gives each separate entry its own label. Neither choice changes your notes.
- A check marks a completed task by default. [Customize task status](#task-status-indicators) separately from category icons. Select an entry to edit its exact time or date.
- In Day, Week and Minimal Blocks, activities share a block in proportion to their duration. Day reads left to right and Week reads top to bottom. A 20-minute task followed by a 40-minute event fills an hour completely. Only overlapping entries use separate lanes. Labels shorten to icons or initials, then color alone when space is very tight. Select any colored segment to edit the original entry.
- Click or tap a free segment of at least 10 minutes to start a draft for that exact interval. For example, a meeting from 09:20 to 09:50 leaves 20 minutes before it and 10 after it. Dragging stops at the next booking. **Paint** also works in these gaps.

Choosing **Off** for a period uses the layout default of 10 minutes in Day or 60 minutes in Week. The grid follows visible calendar hours and dates even when the summary counts a different range.

#### Task status indicators

Open **Settings → TaskTime → Appearance → Activity display**. The Blocks preview shows partial bookings for an unfinished task, an event and a completed task. Select **Narrow week** in the separate **Blocks → Block preview** to check all-day counts and how small blocks use icons or initials. **Task status indicator** controls calendar symbols and the first tile of each activity in Blocks.

| Indicator | Unfinished | Completed |
| --- | --- | --- |
| Completed only (default) | No symbol | ✓ |
| Checkbox | ☐ | ☑ |
| Status dot | ○ | ● |
| None | No symbol | No symbol |

**Show event diamond** adds ◆ to events and starts off. **Soften completed activities** starts on and reduces the fill across the whole completed activity. An elapsed task stays unfinished until you check it off.

Choose **None** for the task indicator to keep category icons without task symbols. For identical fills, also disable **Soften completed activities**. Choosing **None** under **Activity labels** hides calendar titles, icons and symbols. Task lists and Focus keep readable titles. The editor, task lists and accessible names still report completion. The indicators are visual only. Select the block to edit the entry.

#### Category icons

1. In **Settings → TaskTime → Categories**, turn on **Enable activity colors** and select the icon button beside a category’s color.
2. The grid previews icons in your category color. Choose one of the 16 two-tone TaskTime icons or browse Obsidian’s library. Search by name, such as `briefcase`, `coffee` or `heart`. Choose **No icon** to clear a selection. Choose **Save all** when you finish editing the list.
3. In **Settings → TaskTime → Appearance → Activity display → Activity labels**, choose how Day and Week tiles appear.

| Choice | First tile of each activity |
| --- | --- |
| Icon only | Category icon with an optional corner badge. If no icon is available, the enabled indicator or title initials appear. |
| Text only | Title and any enabled indicator |
| Icon and text | Category icon alongside the usual label |
| None | Color only, with the full accessible name retained |

On small tiles, icons or initials take precedence over the full title. The status symbol stays visible when space allows. The icon also appears in the activity legend and category shortcuts. Changing icons leaves note text untouched. If you previously turned off block labels, **None** stays selected.

#### Activity colors

In **Settings → TaskTime → Categories**, turn on **Enable activity colors**. This is off by default and works independently of the Time blocks summary. Each matching title uses the same color on the Clock, timelines, Blocks, task lists, all-day rows, Weekly Tasks and in Focus mode.

Cycle shows up to three category dots under each date. Select a date in **Tasks** to see its activities and category colors.

Enable **Hide category tags in notes** under **Categories** to hide configured tags on named tasks and events in Reading view and Live Preview. Live Preview shows the tags on the selected line. Source mode always shows them. This is off by default and leaves Markdown and planner display settings unchanged.

**Category root tag** defaults to `#task`. Set it once for the entire category list. The organizer shows full paths ending in `work` for Work and `work/meetings` for its Meetings child. The actual Markdown tag is `#task/work/meetings`. Only the final segment is editable. The root does not count toward the [category depth](#nested-categories).

To change the root, enter a single tag such as `#area` and choose **Save all**. Review the old and new tags and the affected files. **Cancel** leaves the saved root and notes intact. **Update notes** changes matching tags in TaskTime task and event titles in the configured Daily Notes, enabled Weekly Notes and repeat templates. It leaves child bullets, unrelated text and other notes alone.

1. Select the pencil beside a category to edit it. New configurations start with `#task/work`, `#task/meeting`, `#task/health`, `#task/personal` and `#task/break`. Existing settings stay unchanged.
2. With no parent selected, choose **Add category** to create a top-level category. Enter a **Category name** such as **Deep work**. TaskTime suggests `deep-work`. Edit this segment without a slash or hash. Once you edit it, changing the name leaves your tag alone. Select the color dot in the editor. Pick one of 12 common colors in a single tap or use **Custom color** for the full color picker. A check mark identifies the selected preset. The panel shows the current color code and a preview of the category name. Press Escape to close it. The preview updates immediately and **Save all** applies your choices.
3. The trash icon discards a new category immediately. For a saved category, it marks the row for removal. Use the undo icon to restore it before saving. An accent line marks edited rows. Check the unsaved change count and choose **Save all** once. Invalid or duplicate tags leave the entire batch available to correct. Removing a category keeps its tags in Markdown.
4. Use a standalone tag in a title. For example, `- [ ] 09:00 - 09:30 Review proposal #task/meeting` appears as **Review proposal · Meeting**. `Meeting #task/meeting` appears as **Meeting**. TaskTime keeps the full tag in Markdown and the editable name. Matching ignores case and requires a whole tag. The first matching rule determines the color. Drag the grip in **Category list** to change the order, then choose **Save all**. You can also tap the grip for move options or focus it and press the up or down arrow key. Parents move with their children. You can also move a child between parents or back to the top level. Reordering alone leaves note text unchanged.

TaskTime uses the category name in the planner, legend, task dialog and quick picker. Leaving it blank uses the last part of the tag. Changing only the display name never edits existing notes.

### Categories on phones

Tap a parent name to select it for **Add category**. Tap the pencil to edit its name, tag, color or icon. Tap the chevron to show or hide its children. Drag the six-dot grip to reorder or nest a category. On mobile, the drag label shows the category and its destination. Swipe elsewhere on the row to scroll through settings. Hold near the top or bottom of the list to scroll, or tap the grip for move options.

In the mobile main pane and sidebar, choosing **Name** as the initial focus keeps the name field in view when the keyboard opens. Focusing category search scrolls the search field to the top of the form. Scroll back up to edit the name or type. The Quick Add sheet shows two buttons per row. A smaller parent name distinguishes children with similar names. The footer stays within reach while you scroll.

Swipe the category row horizontally in Day, Week or Cycle. Tap **← All** to clear a filter. The selected category stays visible when you navigate to dates with no matching activity. In the Cycle grid, compact durations such as **30m**, **1h** and **1:30** appear below the date. **1:30** means one hour and thirty minutes.

On desktop, Quick Add fits two, three or four columns to the dialog width. Press Down from search to focus the first match. Use the arrow keys to move, Home or End to jump to the first or last match, and Enter to save.

### Quick Add visibility and order

**Favorites** shows your saved shortcuts. Search by name, ancestor, path or tag to find any category within the configured depth, including those outside Favorites. Clear search to return to your previous view. Press Enter on a single match to choose it. With several matches, Enter focuses the first one.

Choose **All categories** to browse. Use the chevron to expand a branch and the name to select a category. With a category focused, Right expands and Left collapses. A category selection saves the scheduled item or starts the timer in Timer mode.

Choose **Customize** to star or unstar categories. **Remove all** clears the draft list and **Add all** restores every eligible category. To start with a short list, remove all and search for the ones you want. Clear the search to drag favorites or choose their position numbers. **Use category order** restores the organizer order without changing your stars. Choose **Save changes** to apply or **Cancel** to discard.

Existing shortcuts keep their order and visibility. By default, new categories fill up to eight favorite slots. Once you have a custom order or unstarred categories, new ones are available through search and browsing. You can star as many as you want.

### Nested categories

In **Settings → TaskTime → Categories**, enable activity colors. Choose **Maximum category depth** (1–5, default 2) and **Save all**. At depth 3, select Body and add Exercise, then select Exercise and add Strength.

Lowering the limit alone leaves notes and saved categories intact. Deeper categories stay in the organizer but disappear from the editor choices, Quick Add, timer shortcuts and Paint. Editing another field keeps the original tag. Increase the limit to see the deeper choices again.

For example, if Strength has 4 hours and Cardio has 2 hours under Body → Exercise, depth 2 shows 6 hours under Exercise. Depth 1 includes those 6 hours under Body. Cycle and Time Insights count the time once, including previous periods. In a nested legend, tap the parent arrow to go up one level or **← All** to clear the filter.

To organize existing categories, open **Settings → TaskTime → Categories**. Drag the grip on Meeting onto Work. The highlighted row and **Nest under Work** preview show where it will go. With the root set to `#time`, saving changes `#time/meeting` to `#time/work/meeting`. Tap the grip and choose **Move under Work** for the same result without dragging.

- Drop at the top or bottom edge to insert before or after a row. The bottom edge of an expanded parent inserts its first child. Dropping in the center appends the last child.
- Drag a child to a top-level insertion line or the left edge of a child row, or select **Move to top level**. Dragging a parent moves its entire group. A move must fit the entire branch within the selected depth.
- Focus the grip and use the up and down arrows to reorder. Press Enter to access move options. Escape cancels a drag. Choose **Undo move** before saving to reverse the last move.
- Use the pencil to edit a category and the chevron to show or hide its children. Collapsing a branch clears selection inside it.
- Select **Health**, choose **Add category** and type **Exercise**. Select **Health** again to clear the highlight and add at the top level. If Exercise already exists, drag it onto Health. Check the full tag and choose **Save all**. The name suggests a tag until you edit the tag directly. Newly created children inherit color and icon. Moving an existing category preserves its appearance. Enable **Use parent color** or **Use parent icon** to follow the new parent.
- Move or remove the children before removing their parent. Deleting a new category discards it immediately. For a saved category, you can undo removal until you choose **Save all**. Its Markdown stays in place. Reordering, changing names and styling alone leave notes unchanged. Custom Quick Add order and visibility follow moved categories.

Select **Work › Meetings** in the task editor or tap **Meetings** with **Work** underneath in Quick Add. The child tag alone is enough. If a title has both Work and Meetings tags, the more specific child wins within that group.

On phones, **Cycle → Overview** shows one category strip for the cycle, selected week or selected day. The colors follow the rows below in descending order of scheduled time. Each percentage is a share of that period’s scheduled time. In **Weekly distribution**, tap the name to filter or the chevron to expand.

In **Cycle → Overview**, expand Work to see each child’s hours and share of Work. **Work only** counts activities assigned directly to Work. Expand Meetings to see its share of the selected range. In the full cycle overview, this also shows its weekly average and weekly totals. The average includes partial weeks as displayed. In **Weekly distribution**, select a parent in the legend to reveal its children and filter the weekly bars. Choose Work to include all its children or Meetings to isolate it.

### Reviewing previous category tags

Each category has one tag. If you used aliases in an earlier version, sync your vault and enable the note sources you want included. In **Categories**, select **Review note updates**. Review the replacements and file paths before selecting **Update notes**. The same preview appears when **Save all** changes a tag path, including moving a category or changing the root.

**Cancel** leaves saved settings and notes unchanged. Until you approve the migration, old tags still match. A confirmed update covers TaskTime titles in available Daily Notes, enabled Weekly Notes and enabled repeat templates. It skips other notes, nested bullets, links and inline code. No files are created. Offline files and disabled sources are excluded and their old tags will no longer match after completion.

If a note changes during the update, earlier files may already be updated. TaskTime retains pending replacements so you can review and retry the remaining files. After success, TaskTime clears the previous tags. To reuse a tag currently assigned to another category, finish the first move and save before assigning it again.

With activity colors enabled and at least one rule configured, the task dialog includes **Category** for tasks, events, all-day entries and Weekly Tasks. Collapse **Category** to see just the selected path. Expand it and open the picker to browse all categories. Use the arrow beside a parent to show or hide its children, or select the parent name to apply it. Search by name, parent or tag to reveal matches inside collapsed groups. Clearing the search restores the previous groups. Press Escape to close the list without changing your selection. If you choose a category with a blank name, the editor fills in the category title and tag, such as `Work #task/work`. Changing categories updates this title until you type your own. Clearing the category removes the automatic title and tag. Custom titles stay in place.

When you reopen an entry, TaskTime treats an exact match for the category name and tag as automatic. An entry containing only the category tag gets a suggested title in the editor. The note changes only when you save.

Choose a shortcut to apply its category or select it again to clear it. The first three favorites in **Quick Add → Customize** appear as shortcuts. Reorder or hide shortcuts there to change them. Hidden categories are still available in the full picker. Typing a matching tag in **Name** updates the picker and shortcuts. Choosing a category replaces all configured category tags in the name with one tag. Choose **None** to clear them. Other tags, links and trailing block IDs stay in place. Saving without changing the category preserves titles with multiple tags.

**Show activity legend** displays parent categories on the Clock, Day and Week timelines, Blocks and the Week task list. On mobile, enable **Categories** in View options. A + count shows how many subcategories have entries. Select Work to reveal its children and Work only. Choose **← All** to return to the full list. Select a child to narrow the list to those entries. Other scheduled activities stay dimmed on the calendar so occupied time remains visible. Select the active category again to clear the filter. In narrow panes, the selected category shows its scheduled duration. Scroll horizontally to see more categories. Your filter stays selected across dates, even when a date has no matching entries. The Clock and its timeline share one highlight and one daily total across both rings. The legend uses the displayed dates and calendar hours. A 15-minute meeting in an hourly tile counts as 15 minutes. Overlapping entries with the same color rule count shared minutes once. Completed tasks still count.

Disabling activity colors keeps your rules. Editing or removing a rule leaves tags in your notes untouched.

#### Move or resize a scheduled block

| Gesture | Day | Week |
| --- | --- | --- |
| Move | Drag the center of any block in the entry, including an unlabeled continuation. | Drag the center up or down, or across to another displayed date. |
| Remove the time | Drag the center to **All-day** above the grid. | Drag the center to the **All-day** section of the destination day. |
| Change the start | Drag the left edge of the first block. | Drag the top edge of the first block. |
| Change the end | Drag the right edge of the last block. | Drag the bottom edge of the last block. |

On mobile, tap to edit or swipe immediately to scroll. Hold the center of an occupied block to move it. To resize, hold the outer edge of the first or last tile until the resize preview appears, then drag to the desired tile. Use the left and right edges in Day rows, or the top and bottom edges in Week and single-column Day grids. You can also lift and drag a round handle. Handles appear at visible endpoints, even when the activity spans several tiles. The preview shows the proposed date, time and duration. Drag near the top or bottom of the grid to scroll. Release on a valid destination to save.

Moves snap to the block grid and preserve the original duration. A resize stays on the same date and changes only the dragged endpoint. For example, on a 10-minute grid, dragging the end of a 09:00–09:30 task onto the 09:40 block extends it through 09:50.

A red outline and a message explain why the change would overlap another entry, exceed visible hours or violate the ten-minute minimum. Release there or outside the grid to cancel. Escape also cancels. Moving to a date with no Daily Note prompts you before creating it.

### Quick Add

Select free time on the Clock or a Day or Week calendar. On a touchscreen, hold before dragging. With activity colors and categories configured, the [quick category picker](#quick-category-picker) opens automatically. Otherwise, the full editor opens. Existing entries still open for editing.

To schedule the same activity in several slots, use [Paint](#paint-activities) in Day or Week Blocks.

### Note links in Blocks

In Day and Week Blocks, select the underlined note name to open it. Select the rest of the block to edit the activity. Link text appears when your layout displays titles and has room for the label. On desktop, you can also follow links from activity tooltips, including links in the checklist preview.

### Copy and paste in Blocks

In Day or Week Blocks, Shift-click a scheduled block or focus it with Tab, then press **Cmd/Ctrl+C**. Shift-click or focus a free slot and press **Cmd/Ctrl+V**. You can also right-click a block and choose **Copy**, then right-click a free slot and choose **Paste here**.

On mobile, hold the block to select it, release, then tap the selected block and choose **Copy**. Tap a free slot and choose **Paste here**. Repeat as needed. Choose **Clear copy** to restore direct tap-to-add. Turn off Paint before using these controls.

Day copies stay within that date. Week copies work across the same week according to your week start. Each mode has its own temporary copy. Pasting keeps duration, links, tags and nested items, resets checkboxes and removes block IDs. A paste needs enough free time and confirmation to create a missing note. Use **Undo** to reverse the latest paste.

### Quick category picker

Enable **Activity colors** and configure your tags in **Settings → TaskTime → Categories**. In Blocks, selecting free time opens Quick Add even when Paint is visible. If you select or type a Paint activity, selecting free time saves that activity directly. Close Paint with **×** to return to Quick Add.

Tap free time on the Clock or a timeline for up to 30 minutes, or drag to select a range. In Blocks, select one or more free tiles. In Week, start on the date you want. The picker shows the date, time and duration before anything is saved. In Mixed mode, **Type** uses your default entry type. Choose **Event** for a plain bullet.

- To save without adding a category, type an activity name and choose **Save**. On desktop or with an external keyboard on mobile, press **⌘ Enter** or **Ctrl + Enter**. This keeps any tags and links you typed. The shortcut applies only to scheduling.
- Quick Add focuses **Name (Optional)** by default. To start in search, choose **Settings → TaskTime → Categories → Quick Add initial focus → Category search**. Type a name and choose a category to save immediately. For example, enter `Review proposal` and choose **Work** to save `Review proposal #task/work`. Leave the name blank to save `Work #task/work`. The category you choose replaces configured category tags in the name and keeps unrelated tags and note links.
- Choose **Open editor** to keep the name, selected date, time, duration and type while adding details or subtasks.
- Choose **Cancel** to leave the note unchanged. With activity colors off or no configured tags, selection opens the full dialog directly.

### Paint activities

Enable **Show Paint in Blocks** in Categories or use the **Paint tool** toggle in the Blocks toolbar or View options.

1. Choose **Paint** above Day or Week Blocks. Pick a [Quick Add favorite](#quick-add-visibility-and-order) or open **Category** to search by name, path or tag. Use the chevrons to browse. Selecting a category sets the brush. It keeps your custom name and task or event type. A blank name uses the category name. With categories off, the presets are Work, Meeting and Break.
2. To reuse a timed entry from the displayed dates, open the search button and choose **Activities**. Search by title, category or type. A selection restores the title, tags and type without copying completion, block IDs, subtasks or repeat rules. Single-format modes use the configured type. You can also type a title without choosing a category.
3. Tap a free tile or a dashed gap of at least 10 minutes. Drag in either direction within one day to cover several tiles. On a touchscreen, hold before dragging. The preview stops at the next occupied minute. Release outside the date column or press Escape during a drag to cancel.
4. Each stroke saves one timed Markdown entry immediately. TaskTime asks before creating a missing Daily Note. **Undo last schedule change** reverses the latest stroke. Choose **Clear brush** to return to Quick Add on free time while the palette stays open. With categories off, this opens the editor. Choose **×** to stop painting.

For example, a 09:00–09:30 meeting fills the top half of an hourly Week tile. Tap the dashed lower half to paint 09:30–10:00. Both entries remain independently editable. Painting keeps the selected activity in the open pane only.

### Duplicate and undo

**Duplicate from the menu.** Right-click a Daily Note entry or tap **⋯** on its task list row. Choose **Duplicate task…** or **Duplicate event…**. Review the proposed date, time and details in the add dialog. TaskTime suggests a nearby free time for a timed entry. If that day has no suitable gap, it suggests the following day. You can change the date and time before saving. Cancel discards the draft.

Untimed tasks stay untimed and get a `(copy)` suffix. The menu for an untimed Weekly Task also offers duplication in the same Weekly Note.

**Copy by dragging.** Hold **Option** on Mac or **Alt** on Windows or Linux before pressing a timed entry. Drag to a free slot on the Clock, a Day or Week timeline, or the Blocks grid. In Week you can copy across dates in the same calendar week. Look for **Copy** in the preview. Release to save directly, or press Escape to cancel. The source stays occupied. The copy keeps its duration. If the destination note is missing, TaskTime asks before creating it.

Both methods preserve the entry type, title, tags, note links, nested checklists and bullets. Copied checkboxes start unchecked. TaskTime omits trailing Obsidian block IDs from the copy. Text metadata such as Tasks due dates stays unchanged. Duplicating a planned repeat makes a separate one-off entry and leaves the occurrence available. **Create copy** on a planned repeat instead saves that occurrence and records it in the rules note.

**Undo.** Choose **Undo** in the brief confirmation after a scheduling change, select the curved arrow on desktop or **View options → Undo schedule** on mobile or run **TaskTime: Undo last schedule change**. TaskTime remembers a single scheduling change in memory, including an addition, copy, move or resize. Undo restores the entire saved change, including any other fields edited at the same time. A later task edit can replace or clear that record. Restarting or reloading TaskTime clears it. Deletions and series management are outside this command.

TaskTime checks the affected notes before restoring them. If a note changed, review it manually. Undo keeps any newly created note and its original template. No undo history is written to plugin settings.

### Drag to select a duration

These steps describe the default editor. If you use the [quick category picker](#quick-category-picker), select **Open editor** after dragging.

1. Find an empty stretch of time in Day or Week. For a two-hour meeting, start at **09:00**.
2. Drag to **11:00**. A highlight follows the pointer. On a touchscreen, hold empty time until the highlight appears, then drag.
3. Release. The collapsed **Schedule** shows the two-hour selection. Expand it to change **Start** or **Duration (min)**. In Mixed mode, choose **Task** or **Event**. Enter a title, adjust the draft if needed and save.

| Where | How to select |
| --- | --- |
| Day Clock | Drag along the empty ring in either direction. On the 12-hour clock, cross noon to continue on the other ring. |
| Day Vertical or Week Vertical | Drag up or down within the day’s column. |
| Timeline beneath the Clock or Week Horizontal | Drag left or right along the time axis. In Week, start in the row for the date you want. |

**Selection limits on the Clock and timelines.** Both ends snap in ten-minute steps, independently of the grid interval and Time blocks settings. The selection stays on its starting date and stops at the next occupied time, a cropped boundary or midnight. For example, if a task starts at 10:30, dragging from 09:00 toward 11:00 gives you a 90-minute draft. A gap shorter than ten minutes cannot hold a new entry.

**Cancel or change your mind.** Press Escape while dragging to cancel. On touchscreens, swipe immediately to scroll or use two fingers to zoom. A pinch cancels the selection. Once the editor opens, the highlight remains until you save or dismiss the draft. If saving fails, the editor stays open. Selecting time alone never creates a Daily Note.

**Quick alternatives.** Click or tap empty time for a draft of up to 30 minutes. For an all-day task, choose **Add task** from the mobile menu or **+** on the desktop toolbar. You can also type a duration directly in the editor.

### Edit an existing entry

Click an existing block to edit it. **Delete** removes that entry and its indented child content from the Daily Note. Completion changes its checkbox. Blocks must last at least 10 minutes, end by midnight, and cannot be added or moved over other timed entries. Existing overlapping entries in a note remain visible and are never silently removed.

Week Horizontal is a single grid: one shared time axis across the top, one row per visible day, and fixed day/all-day columns at the left. The entire grid scrolls together. Drag a block's middle between rows to change its day, or diagonally to change day and time together. Dragging an edge resizes it on its original day. Escape, losing focus, or dropping outside the rows cancels the move.

## Month overview

Monthly planning now lives in **Cycle**. Select **Calendar month** from the toolbar’s period menu. Choose **Calendar** for a month card with category dots or **Grid** to compare weeks. In **Tasks**, select a date to see its activities or a week number to see weekly tasks. Enable **Continuous cycle agenda** in Cycle settings to scroll beyond the selection.

If week numbers are hidden, use **Show selected week** in the date header in Tasks to reach the week picker.

When upgrading from a version with Month settings and no Cycle preferences, TaskTime enables Cycle with Calendar month, Calendar and Tasks selected. Both former layouts map to Calendar. Existing Cycle choices take priority, including an explicit choice to disable Cycle. The upgrade carries over continuous scrolling, week numbers, block duration and visibility, calculation range, weekend counting and desktop panel width. It leaves notes untouched. Activity titles and drag handles are available in the task panel.

## Cycle view

Turn on **Settings → TaskTime → Cycle → Enable Cycle view**. Fresh installations start with Cycle off. Choose **Cycle** beside Week or run **TaskTime: Open Cycle**. Both **Open Month in Cycle** and **Open Cycle calendar month** select the month containing the current date selection, preserving the custom week length and anchor. Disabling Cycle returns the pane to Week.

- **Custom weeks** lets you set **Cycle length** from 1 to 52 whole weeks. The default is 12 weeks. For example, 6 weeks shows 42 dates, and the arrows move by six weeks. Switching to calendar months, quarters or years preserves your chosen length and start date. On first use, the anchor is the beginning of the current week. Set **Cycle start date** to a date in your preferred first week. TaskTime aligns it with your configured week start. Periods extend forward and backward from that week and stay anchored as time passes.
- **Calendar month** runs from the first through the last date of the selected month. Use Grid to compare weeks or Calendar to see a single month card. The arrows keep the same day of the month when possible and stop at the last day of a shorter month. Both layouts show only the selected month, using four to six rows. Blank spaces before and after the month cannot receive drops. Time Insights can compare matching counted days or whole calendar months.
- **Calendar quarter** shows January–March, April–June, July–September or October–December. Blank cells before and after the quarter are outside the period. Only dates in the quarter count.
- **Calendar year** covers January 1 through December 31, including February 29 in leap years. A 52-week cycle always covers 364 days. Use Calendar for all twelve months or Grid to compare weeks, including partial weeks at both ends.
- Open the period button beside the date picker (for example, **4 weeks** or **Month**) to choose 2, 4, 6, 8, 12, 13, 26 or 52 weeks, **Custom…** for any length from 1 to 52 weeks, **Calendar month**, **Calendar quarter** or **Calendar year**. **Set cycle start date…** switches to weeks and anchors the first week to your chosen date.
- Use the arrows to move one period at a time. Choose **Today** to return to the current period. The date picker shows the calendar month, quarter or year. For custom weeks it shows both the start and end dates, using shorter labels in narrow panes. Tap the label to pick an exact date. Expand the time strip to see the full date range. On mobile you can swipe the navigation bar. With a navigation button focused, use Left or Right to change periods and Home to return to today.
- Week labels count rows within the period by default. Enable **Calendar week numbers** to use calendar numbering instead. **Hide week numbers in Cycle** removes the week column in both layouts. With the column hidden, use the week picker in Tasks when viewing a week.

### Choose a Cycle layout

Use the same layout menu as Day and Week. TaskTime remembers the last Cycle layout independently. Switching layouts keeps the selected date or week.

- **Calendar** groups dates into month cards. A week spanning two months has the same week number on both cards. Selecting either number shows the same week. For multi-month periods, dates outside the cycle cannot receive drops.
- **Grid** is the default for new installations. Each row represents one week. Choose **Workload** or **Availability** to compare days. Enable activity colors to compare categories or filter by one category.

Turn off **Settings → TaskTime → Cycle → Show activity dots** to hide the dots below dates in both layouts. Task status markers and date tooltips stay visible.

In Calendar and Grid, dots beneath each date show up to three distinct category colors, ordered by scheduled minutes within the calculation range. All-day items, events and activities outside that range also qualify for dots. A neutral dot represents uncategorized activities or any activity when colors are disabled. Hover over a date for its categories, task status and available time.

In Calendar and Grid, an orange dot means at least one open task. A green square means every task on that date is complete. These markers count timed and all-day checkboxes. Events contribute to scheduled time and have no completion status.

### Cycle on a phone

In **Calendar**, the month and weekdays stay visible as you scroll through each card. In **Grid**, swipe across the category legend in **Weekly distribution** to reach more categories. On narrow screens the visualization menu can move below **Overview** and **Tasks**.

- Tap **Overview**, then a date to see scheduled time, availability and completion. Tap a week number for the week’s totals.
- Switch to **Tasks** to see the same selection. For a continuous agenda, turn on **Continuous cycle agenda** in Cycle settings. Tap another date to jump to it.
- To give dates more room, hide the week numbers or activity dots in **Settings → TaskTime → Cycle**. With week numbers hidden, use **Show selected week** in Tasks to switch from a date to its week.

### Plan from Cycle

Choose **Overview**, **Tasks** or the optional **Insights** tab just below the time strip. In Grid, the visualization picker moves below the tabs on narrow screens. The selected week or day stays in place when you switch. New installations start in Overview. TaskTime remembers the mode and continuous agenda setting across restarts.

| Selection | Overview | Tasks |
| --- | --- | --- |
| None | Whole cycle | Week containing the focused date |
| Week number | Selected week’s time and completion | Weekly note tasks when enabled, plus collapsible daily lists |
| Date | Selected day’s time and completion | That day’s timed and all-day entries |

**Overview** shows scheduled and available time, category distribution when enabled, and completed and remaining checkboxes. The change in scheduled time compares the selected day or full week with its immediate predecessor inside the same cycle. A selected weekend date still shows its own schedule when excluded from cycle totals. Use **Time insights** to compare whole cycles.

In **Tasks**, tap a date for that day’s activities or a week number for the week’s tasks. For a longer list, enable **Settings → TaskTime → Cycle → Continuous cycle agenda**. It is off by default. When enabled, tapping a date jumps to its heading in the continuous agenda. Scrolling highlights the date in the calendar. Tapping a week number shows that week’s collapsible lists and optional weekly note, followed by later dates through the end of the period. Turn the setting off to limit the panel to the selected day or week. The period menu beside the date picker changes cycle length.

Drag onto another day’s All-day section to remove the time, even across weeks. Double-click a week number to open Week view.

**Tasks** works with Daily Notes even when weekly notes are disabled. Use the week picker in either mode to select another week. The arrow in the panel opens Week or Day. Double-clicking a date also opens Day.

To reach the weekend quickly, select a week, choose **Collapse all days** in the details header, then open Saturday or Sunday. **Expand all days** restores the full week when all days are closed. When Weekly Tasks is visible, **Collapse all tasks** and **Expand all tasks** include the weekly note section in both Week and Cycle. These controls leave completion unchanged.

Use Left and Right to move one day and Up and Down to move seven days. Calendar month periods select the date immediately. In other periods, press Enter to select the focused date. Crossing a period boundary opens the adjacent period and selects the target date. Select the same day or week again, choose **Clear selection** (×) where available, or press Escape in the grid or panel to return directly to the full cycle Overview. To keep the selection, switch tabs instead. If Overview already shows one day or week, tap **Overview** again to see the whole cycle.

The overview uses one strip to show category shares for the cycle, selected week or day. Expand a parent to see each child’s share of that parent. Wide panels place totals beside the category list. Narrow panels stack them.

The panel follows your desktop placement preference and stacks below the grid in narrow panes and on mobile. Drag the divider to resize. TaskTime remembers the size on this device. Use **Hide details panel** at the end of the tab row or toggle **Details panel** in View options. Reopen it from **Overview** or **Tasks**, or select a week or date.

Use **+** to add to the selected date. Drag the grip on a daily entry onto another date to keep its time or all-day status. In Tasks mode, select a week number to see the weekly note shelf when **Weekly Tasks** is enabled and visible. Drop a weekly item directly onto any Cycle date, even in another week, to move it to that Daily Note as an all-day task. The Week planner and transfers back to Weekly Tasks stay within the Weekly Note’s week. Use **Schedule** to assign a time. Drop a daily entry onto Weekly Tasks to return it to the selected week's note. TaskTime asks before creating a missing destination note. Browsing alone creates no notes.

### Read the overview

The compact time strip shows progress through the cycle. Expand it to include or exclude **Weekends**, choose the calculation range when day hours are enabled, or toggle **Cycle blocks** when time blocks are enabled. With Cycle blocks enabled, it uses the configured calculation hours and counted days, and shows the current block when one is active. Otherwise it follows calendar time. Expand the strip to compare capacity, elapsed time, remaining time, scheduled time across the cycle, scheduled time ahead and availability. Available counts only unused minutes from now onward. All-day entries and unscheduled weekly tasks consume no time.

The Grid menu groups views by what you want to compare.

- **Time** includes **Workload** for scheduled time and **Availability** for time still open from now onward.
- **Compare categories → Weekly distribution** shows scheduled hours inside the week-number cell and a continuous category bar just below the seven dates. Tap the week number or the bar to see details. The category legend stays above the weekday labels as you scroll. Each bar scrolls with its week and shows the share of scheduled minutes per category. Equal bar lengths can represent different numbers of hours.
  - Select a parent in the legend to see its children and their sections of the weekly bar. Select a child to isolate its hours and share of each week. The Overview panel offers the same filters. Choose **Uncategorized** for scheduled activities without a matching category. Select the same category again to clear the filter or another category to switch directly.
  - Each matching date shows the selected category’s time, even in longer cycles. On narrow screens **1:30** means one hour and thirty minutes. A blank date has no scheduled time in that category. The task list and completion markers still cover all tasks.
  - Each bar starts at the left edge and shows the selected category’s share of scheduled time that week. For example, 90 minutes of Work in a two-hour week shows **1h 30m** and **75%**. A dash means the week has no scheduled time. With week numbers hidden, the totals appear beside the bar.
  - In Overview, select a week number or bar for available hours, a ranked category list and the change in scheduled hours from the previous full week. Hover over the bar for a summary. For example, 15 hours after 12 hours shows **+25%**. **New** means the previous week had no scheduled time. Partial weeks at quarter boundaries have no percentage comparison.
- **Compare categories → Dominant category** colors each date by the category with the most scheduled minutes that day. For example, a day with two hours of Work and one hour of Health uses the Work color. The weekly total still includes both categories.

Category comparisons and filters require activity colors. The cycle overview and selected week use the same calculation window and weekend preferences. Overlapping minutes count once and go to the earliest-starting activity. Percentages use the scheduled time in the selected period.

On phones, Calendar stacks month cards with the month name pinned as you scroll. Grid keeps all seven days visible and puts weekly details in the panel below. Swipe the category legend horizontally in Weekly distribution. Drag the divider to adjust the mobile panel height independently of desktop.

Rows become more compact for longer cycles. Short cycles show hours inside the cells when space permits. The right column shows weekly scheduled time or available time and hides in very narrow panes.

Hover over a counted date from today onward to see free and remaining blocks when Cycle blocks are enabled. With **Follow calendar visibility** and Day hours enabled, use **Day hours only** in the toolbar or View options. This changes the shared calendar visibility preference. Fixed ranges ignore that preference and hide the button.

Cycle excludes your configured weekend days from totals by default. They stay visible with dashed borders. Toggle **Weekends** in the toolbar or View options to count them. With Day hours and Cycle blocks enabled, **Settings → TaskTime → Time blocks → Cycle block calculation range** follows calendar visibility by default. When blocks are off, **Cycle → Cycle calculation range** still controls capacity and Time Insights. You can also count the full day or always use configured day hours. With day hours disabled, all 24 hours count.

When Cycle and Time blocks are enabled, choose **Settings → TaskTime → Time blocks → Cycle blocks**. Select **10**, **15**, **30** or **60 minutes** (default), or **Off** for calendar progress. Saved durations and visibility choices are preserved. A partially occupied slot is reserved, and a shortened final slot contributes fractional capacity. Available blocks exclude elapsed and already-started slots. For example, 12 five-day weeks at 09:00–17:00 give 480 one-hour blocks.

## Choosing which days to show in Week

Under **Settings → TaskTime → Week**, set **Days shown on desktop** and **Days shown on mobile** separately. Desktop keeps your previous choice and defaults to seven days. Mobile starts at three days. The device determines which setting applies, so narrowing the desktop sidebar keeps the desktop count. By default the Week calendar, task list and Time Blocks use the same visible dates. The Weekly Tasks menu is limited to dates in the first displayed calendar week. Choose 1–7 consecutive days starting on your configured first day, or **Workweek** to hide your selected weekend days. For example, a Sunday start with four days shows Sunday through Wednesday.

These preferences apply to both Week calendars and the Week task lists. The arrows move by the selected number of days. For example, a three-day page showing Monday–Wednesday advances to Thursday–Saturday, then Sunday–Tuesday. The previous arrow reverses the same steps. Seven-day and Workweek views move by a full week.

In a one- to six-day view, the date picker sets the first displayed date. Choose **Today** to start the page at today. When a page spans a week boundary, the week number, Weekly Tasks and Open weekly note refer to the first displayed date. For example, on a Sunday–Tuesday page with a Monday week start, **Plan…** offers only Sunday. Use the task dialog or drop onto another date’s list heading to move a daily entry across the week boundary. Time-grid moves stay in the source week.

### Weekend days

Open **Settings → TaskTime → Calendar preferences → Weekend days**. The same selection applies to Week and Cycle on desktop and mobile. Saturday and Sunday are selected by default. You can clear every selection for a seven-day working week or select up to six days.

For a Friday–Saturday weekend, deselect Sunday and select Friday. Saturday stays selected. If you want Sunday to appear first, set **Week starts on** to Sunday separately. Changing weekend days leaves your notes and repeat schedules intact.

| What you want | Setting |
| --- | --- |
| Mark Friday and Saturday in Week and Cycle | Turn on **Calendar preferences → Shade weekends**. Shading alone leaves totals unchanged. |
| Show Sunday through Thursday in Week | Choose **Workweek** for your device under **Week**. |
| See all seven days and count only five | Show seven days and set **Time blocks → Week block calculation scope → Exclude weekends**. |
| Skip Friday and Saturday in monthly totals | Choose **Cycle → Exclude weekends from Cycle totals**. |

With Sunday as the week start, a three-day phone page shows Sunday through Tuesday. At 08:30–17:00 with hourly blocks and **Always use day hours**, **Displayed days** counts 25.5 hours, **Exclude weekends** counts 42.5 and **Full calendar week** counts 59.5. The calendar still shows the same three days.

### All-day tasks and week numbers

Use **All-day tasks** in View options or the sun icon in every Day and Week layout. Day and Week remember their choices separately across restarts. Both panes share these preferences. Cycle task lists include all-day tasks. Hiding the section removes its drop target. Show it again to drag timed tasks back to all-day. Horizontal Week also removes the all-day column and refits the time axis. Individual visible all-day headers can still fold their tasks.

Week numbers appear beside each month row; click one to open that week. Week view shows the same number in the navigation bar. Week 1 contains January 4, and boundaries follow your configured week start (ISO numbering when Monday is selected).

Calendar month arrows preserve the day where possible, clamping to the last valid date for shorter months. Browsing a month never creates notes.

## Now and Next in Day

Open **Settings → TaskTime → Day → Now and Next**. Choose Clock, Vertical and Blocks independently, then choose **Above calendar** or **Below calendar** for all three. On a new installation all three start above the calendar. Existing installations keep the summary below the Clock and can turn it on in the other layouts.

Use **Now and Next** in the **•••** menu, eye menu or desktop shortcuts to change just the active layout. The summary appears only for today, outside Minimal Blocks. Use the chevron to fold it to **Now**. TaskTime remembers the fold on this device.

Two settings under **Settings → TaskTime → Day** apply to all three layouts. Both default to on.

- **Show Activity Timer button in Now** adds a timer icon beside the remaining time when Activity timer is enabled and the current activity or free time is eligible. Select it to open setup or return to a recording or review.
- **Enable Focus Timer button on Now** makes the **Now** label open Focus. Turn it off to leave the label as plain text.

Select an activity’s name to edit it. The remaining time appears alongside the current activity.

- Select **Free time** to schedule up to 30 minutes, limited by the next booking and midnight. This action needs at least 10 free minutes. It uses Quick Add when categories are available.
- **Next** shows the next unfinished scheduled activity and its start time. Select its name to edit it. During the last activity, expand **Next** to see the first available start time and how long you have. If you’re already free and nothing follows, only **Now** appears, with **+ Add** beside the remaining time when at least 10 minutes are free. Select **+ Add** to open Quick Add or the editor for up to 30 minutes in that gap. If the last activity leaves no usable gap, **Next** explains why you can’t add another activity.

## Clock and timeline

Under **Settings → TaskTime → Day**, **Clock ring** controls the dial. **Calendar preferences → Clock format** controls time labels and newly written ranges. The defaults are a 12-hour ring and 24-hour time labels. You can also choose **AM**, **PM**, or **24h** at the upper right of the clock. TaskTime saves the 12-hour or 24-hour ring preference. Switching between AM and PM only changes the current view. If the visible hours fall entirely in one half of the day, the other half is disabled.

By default, the center shows planned time and separate counts for tasks and events on the visible portion of the ring. A task crossing noon contributes only its visible minutes to each half. Overlapping minutes count once. The red marker shows the current time when it falls within the displayed ring. The **Now** and **Next** rows below summarize today's current slot and next unfinished task across the day.

On mobile, tap an activity to edit it. Hold the middle and drag to move. To resize, hold the start or end of the arc or bar until the resize preview appears, then drag. You can also lift and drag the corresponding round handle. Tap elsewhere or scroll to clear the handles. For more actions, show the task list and tap **⋯** on the task row.

Moving and resizing existing activities uses five-minute steps on the Clock. Day and Week timelines use ten-minute steps, switching to five minutes when an hour spans at least 90 pixels. Edges can also snap flush against another activity. Moving preserves the exact duration. If the preview says **Time occupied**, releasing cancels the edit.

Hover over a free arc to preview a new task’s start and end, then click to open the dialog. Dragging a block or its edges updates the center with the proposed times. Use Tab to focus an arc and Enter or Space to edit a task or add one at the start of a free interval.

All Day layouts show the date once, beside the abbreviated weekday. Click the time at the upper left of the clock to jump to now. On other dates this button reads **Now**. It returns to today, selects the current AM/PM half, and reveals the timeline. In Day Vertical, click **Today** to return to today and center the current time. The clock defaults to 10-minute ticks with longer half-hour and hour marks. Adjust **Clock ticks** and **Clock numbers** in [Day view settings](#appearance-previews). Use **Settings → TaskTime → Day → Show horizontal timeline in Day** to hide the timeline, or **Settings → TaskTime → Week → Enable horizontal Week view** to remove that layout. Both are enabled by default. Turning off Week Horizontal switches it to Vertical. Hover over or focus a Clock or horizontal task for a styled popup with its name, time, priority (when enabled), completion, subtasks, and bullets. Long lists show the first ten items with a remaining count; open the task for the full list.

The Clock fits the space left by the surrounding controls. When a stacked task panel leaves little room, the timeline folds temporarily. You can still expand it. Closing the panel restores your earlier choice.

In Vertical, the red line stops at the edge of an active entry so its text remains readable. In Blocks, the headings show each column’s minute offset. The current tile has a red outline. A free tile shows the current time when there’s room.

Timed tasks whose end time has passed, including tasks on previous dates, appear faded in calendar blocks and task lists. Current and future tasks keep their normal emphasis. All-day tasks are not faded based on time. This is display-only; notes and completion status are unchanged.

## Compact controls and task actions

In Day and Cycle, the document button opens the selected Daily Note. In Week it opens the Weekly Note and appears only when Weekly Tasks is enabled. Right-click a calendar block or task row, press Shift+F10 on a focused block, or use a task row's **⋯** button to edit, complete, schedule/move to all-day, open its note, or delete with confirmation.

Cards follow the active Obsidian theme, show checklist completion counts, and display task priorities as compact badges in task lists when priorities are enabled. Counts and label formatting are derived from notes and never stored separately.

This interface takes inspiration from [Day Planner Enhanced](https://github.com/jagaldol/obsidian-day-planner-enhanced), especially readable nested schedules and direct task actions, while retaining TaskTime's Daily Note storage and Day/Week layouts.

## Add tasks from the task list

In Week task lists and Cycle week details, select a date heading to fold or unfold that day's all-day and scheduled entries together. The heading keeps its task count and **+** button and still accepts drops. TaskTime remembers folded dates while the planner pane is open.

Use **+** (Add task) in the Day task list or beside any day heading in the Week task list, including empty days. The form opens on that date and defaults to **All-day**. Turn off All-day to choose a start time and duration. Tasks are saved directly to that day's Daily Note; missing notes still require confirmation. Canceling the missing-note prompt or a failed save keeps the form open without creating a task.

All-day Schedule buttons use the same compact size in Day and Week views.

## Resizable weekly panes

Day and Week calendars hide their task-list pane by default. In Day, select **Tasks** beside zoom. Narrow panes show a checklist icon. You can also use **Task panel** in the menu. In Week, tap a calendar header. Day and Week remember separate visibility preferences across Obsidian restarts. These are plugin configuration, not task metadata. The explicit Week / Tasks list layout remains available.

In Day, the panel header stays visible as you scroll. It shows checkbox progress, **+** to add a task and **×** to close. On mobile, the document icon opens the Daily Note. Press **Escape** with focus in the panel to close it and return to the toolbar. Fold **All-day** and **Scheduled** independently. The visible All-day section moves into the panel when you open it. An empty section starts folded and still accepts drops.

In a Week calendar, tap the week number in the top-left corner (for example, **W53**) to see tasks grouped by displayed date alongside the calendar. Weekly Tasks appear once at the top when enabled and visible. Drag the divider to resize the panel or use **×** to close it. Tap a date header to switch to just that day. Tap the selected date or week number again to close the panel. The document button opens that date’s existing Daily Note, the calendar button takes you to Day, **+** adds a task for that date and **×** closes the panel. The selected date stays highlighted while the panel is open. In Minimal Blocks the panel is temporary.

Choose **Week → Tasks list** for the full page of dates without a divider. The category strip sits above the week heading. The button beside the heading folds or expands Weekly Tasks and all displayed days together. Each day still has its own disclosure arrow.

On desktop, choose **Settings → TaskTime → Appearance → Task panel position**. **Automatic** puts the panel on the right when the planner is at least 900 px wide. **Left** and **Right** work from 700 px. Narrower panes and mobile use the bottom layout. Choose **Bottom** to keep that layout at any width.

- Drag the divider to resize the panel. Double-click to reset. With the divider focused, use Left/Right for side panels or Up/Down for bottom panels. Home and End jump to the limits.
- The calendar and list scroll independently. Side panel widths are remembered separately for Day, Week and Cycle on this device.
- In the Day or Week side panel, drag a scheduled entry by its grip onto a free time to move it. The entire duration must fit. Fold **Scheduled** to make room for other tasks.

## All-day tasks

Top-level untimed checkboxes anywhere in the selected Daily Note appear as **All-day** tasks, including outside the schedule heading:

```markdown
## Tasks
- [ ] Read the proposal #priority/high
  - [ ] Check the figures
```

Nested checkboxes remain children of their parent. Frontmatter, fenced code examples, and lines starting with an unsupported or invalid time are excluded from the all-day list. Timed calendar entries still come from the configured schedule heading.

Click an **All-day** header to collapse or expand its tasks. The header keeps its count and remains a drop target when collapsed. Collapse state is per date for the current planner session.

All-day sections appear in every Day layout, in each day of both Week calendars, and in the weekly task list. Complete a task or its child checkboxes directly in the planner; the Markdown checkbox is updated without adding separate task metadata.

While dragging an all-day task, a highlighted block follows the valid destination time in horizontal and vertical calendars; Clock shows a highlighted arc. The preview uses the same slot as the drop, and clears over occupied slots, outside targets, or on cancellation.

Use the grip beside an all-day task to drag it:

- Onto another day's **All-day** section or weekly task-list group: move it to that Daily Note, keeping it untimed.
- Onto a free tile in Day or Week **Blocks** to use the tile’s date, start time and duration. For example, dropping on the 09:00 tile in an hourly Week grid schedules 09:00–10:00.
- Onto a free time slot on a horizontal/vertical timeline or Clock ring: move it to that date and write a normal start/end time range. The default duration is 30 minutes, shortened when necessary to fit the available slot (minimum 10 minutes).

To return a timed task to **All-day**, drag the middle of a timeline entry, clock arc or scheduled block onto the highlighted all-day section. In Week, you can target a different displayed day within the selected week. In Blocks, close **Paint** first. A collapsed all-day header accepts drops too. The preview shows the destination date. Edge drags resize and Alt/Option drags copy, so neither can remove a time. You can also choose **Move to all-day** from the entry menu.

The drop removes the parent’s time range and preserves checkbox status, tags, links, metadata, child checklists and bullet items. A timed event becomes an unchecked all-day task. Dropping onto an all-day section on another date moves the entry to that Daily Note, with the usual missing-note confirmation.

The **Schedule** button provides a date/time editor as an alternative to dragging. If an untimed task is outside the schedule heading, scheduling it on the same day relocates it into that heading. Child lists, tags, and embedded Tasks metadata travel with it. The destination Daily Note determines its calendar date; existing due-date metadata is not rewritten.

Day and Week calendar drag moves stay within the selected week. Cycle date drops can cross weeks. The task popup can add or move tasks to any valid date, including outside the displayed week. Missing destination notes require confirmation, including Journals template/path prompts. Occupied slots, Escape, canceled gestures, and drops outside supported targets leave the task unchanged. All-day tasks are read directly from Daily Notes and never stored in plugin JSON.

## Dragging from task lists

In Day, Week and Cycle lists, hover over a row or move keyboard focus into it to reveal the six-dot grip. This includes All-day and Weekly Tasks. Touch screens keep the grip visible. Drag to another day’s list heading or timed-task area to move the Markdown entry while preserving its time and child items. Drop on **All-day** to remove the time. Week lists work even when Weekly Note planning is disabled; Cycle’s continuous agenda exposes multiple day groups. Missing destination notes still require confirmation, and occupied times are rejected.

Hold a list drag near the top or bottom of a scrollable pane to scroll to more days. In vertical calendars, drag the title, time or empty space to move the activity. Scroll inside the checklist to read longer entries.

## Checklists, bullets, and weekly task lists

Write indented items beneath a timed task in its Daily Note:

```markdown
- [ ] 16:20 - 17:50 Focus #priority/medium
    - [ ] First step
    - [x] Finished step
    - Reference notes
        - Nested detail
```

Checkboxes, bullets, and numbered items retain their order and indentation. Child items are part of their parent task, not separate calendar blocks. Fenced examples are excluded.

- **Day / Vertical** shows child items inside the task block and in the optional task list.
- **Day / Clock** and its horizontal timeline show child items in the optional task list.
- **Week / Vertical:** child items appear inside task blocks, and in the optional task list below.
- **Week / Horizontal:** enable **Tasks list** to see each task and its children below the timeline.
- **Week / Tasks list:** select this layout for the list alone, grouped by the visible days of the selected week.

Toggle a child checkbox to update that line in the Daily Note. Parent completion is independent. Bullets have no completion status. Open the parent dialog to add, edit, reorder or remove checklist items and bullets. The plugin stores no checklist data or metadata in JSON.

Long lists inside vertical blocks scroll without enlarging the scheduled duration. Use zoom or the task list to read items in short blocks. Touch-dragging inside a block's child list scrolls that list; drag the parent title or block edges to move or resize the task.

Use the disclosure button on a checklist or bullet list to collapse its details. This works in vertical blocks, all-day tasks and task lists, including Weekly Tasks. The choice lasts for the current session.

## Time insights

In **Settings → TaskTime → Cycle**, turn on **Enable Cycle view**, then **Enable time insights**. Both are off by default. In Cycle, choose **Insights** beside **Overview** and **Tasks**. You can also choose **Time insights** from View options or use the chart button when individual controls are visible. Return to either tab to resume your selection.

Use the arrows or date picker to review earlier cycles without creating notes. Close the report with **×** to return to the selected cycle. Switching to Day or Week closes the report. To compare weeks within one cycle, enable activity colors and choose **Grid → Compare categories → Weekly distribution** in Cycle.

### Choose a comparison

- **Same progress** is the default during an active cycle. It compares the first *N* counted days through today, including today’s full schedule, with the first *N* counted days of the previous cycle. If the previous cycle has fewer counted days, both sides stop at the shorter count. For example, March 31 compared with a 28-day February uses March 1–28 when all days count.
- **Full period** compares the entire selected cycle with its predecessor, including future bookings. This is the default for past and future cycles. Use it before the first counted day of an active cycle.
- **Previous year** compares the full calendar month, quarter or year with its counterpart one year earlier. Week-based cycles shift back 52 weeks to align weekdays.
- **Choose cycle** uses one date to find an earlier cycle. Selecting June 15 in Calendar month compares the selected month with all of June.
- **Custom range** compares the full selected cycle with the exact earlier dates you choose. Set **Start date** and **End date**, then select **Apply**. Both dates count, and they can be the same day. The range must end before the selected cycle starts. Compare **Counted days** and **Avg per counted day** side by side. Excluded weekends are skipped. A day with no scheduled time still counts if included. A dash means no days qualified.

Check both date ranges above the summary. **Avg per counted day** divides scheduled time by included days so months of different lengths are easier to compare.

### Read the summary

- **Scheduled** counts timed tasks and events in the comparison range, counting overlapping minutes once. The change is relative to the earlier period.
- **Available** always covers free time from now through the end of the selected cycle, even when comparing only matching days. For a future cycle this includes all unbooked counted hours.
- **Completion** counts completed checkboxes out of all eligible checkboxes. It includes all-day tasks on counted days and timed tasks that intersect counted hours. Events have no completion status.
- Select the **capacity strip** to compare counted days, capacity, elapsed hours, scheduled and unplanned time, and task counts. Unplanned time includes past gaps. All-day tasks add no scheduled minutes.

### Compare categories

The two strips show each category’s share of scheduled time in the same order. Choose **Scheduled time** or **Largest change** to sort by the selected amount or the size of the difference in either direction. Select a category to highlight it in both strips. Expand a parent to compare its children and direct bookings. Select a child to see its share of the parent and individual entries from both periods. Unmatched time appears under Uncategorized.

Choose **Hours**, **Blocks** when a block length is configured, or **Percent**. A 90-minute activity counts as 1.5 one-hour blocks. On mobile, **1:30** means one hour and thirty minutes. Scheduled and unplanned percentages use the comparison range’s capacity. Available uses full cycle capacity. Category percentages use scheduled time. A change from 25% to 40% is +15 percentage points (pp). A dash means there was no denominator.

### Historical trends

Expand **Historical trends** in Time insights to see the selected cycle and five earlier cycles, oldest first. TaskTime reads additional dates only when you expand the chart. Tap a bar to see its dates and value. The selected cycle stays in place.

- Select a category or subcategory in the table to chart its scheduled time. Parent totals include direct bookings and subcategories. Select it again to return to the overall trend.
- **Same progress** shows up to the same number of counted days per cycle. The other modes show full cycles. Choosing a custom comparison changes the comparison observations while the bars stay anchored to the selected cycle.
- **Percent** shows scheduled time as a share of capacity for the overall chart. For a selected category it shows that category’s share of scheduled time.
- A unique peak is shown below the chart. The notes below it compare the two periods named in the report. When counted days differ, the time change uses daily averages. TaskTime calculates these observations locally.

Insights reflect the schedule in your notes and any active repeat previews. They do not measure actual time spent or store historical snapshots. Editing an old note changes its report.

## Time blocks

Turn on **Settings → TaskTime → Time blocks → Enable time blocks**. This feature starts off. You can choose three things independently.

1. **Duration** sets the length of one block in each view. Choose 10, 15, 30 or 60 minutes, or **Off** to disable block counts for that view.
2. **[Calculation range](#time-block-calculation-range)** sets which hours count each day. Choose a different range for Day, Week and Cycle.
3. **Calculation scope** sets which dates count in [Week](#week-block-calculation-scope) and [Cycle](#cycle-block-calculation-scope). Day always uses the selected date.

| Setting | New installation | What Off hides |
| --- | --- | --- |
| Day blocks | 10 minutes | Day progress, block counts and day slices. The Clock shows planned time. |
| Week blocks | 60 minutes | The summary in all Week layouts |
| Cycle blocks | 60 minutes | Block numbering and counts. Calendar progress remains visible. |

If you previously used one shared duration, TaskTime keeps that duration for Day, Week and Cycle. Turning the master switch off preserves each choice. Turning Day blocks off preserves your slice schedule. These settings leave grid lines, drag snapping and task times unchanged.

In full-day mode with 10-minute blocks at 14:00, the strip shows **Block 85/144**. There are **60 remaining** until midnight. If your only scheduled task runs from 15:00 to 16:00, the strip shows one hour scheduled and nine hours available. Expand it to see **54 available** blocks. At 14:01 the current block has already started, so 59 whole blocks remain and 53 are free.

- **Remaining** counts blocks whose start is now or later. A shorter final block counts in proportion to its length. Once a block has started, it drops out of the count.
- **Available blocks** exclude any block touched by a timed task or event on an included date, including completed tasks. Overlapping tasks reserve a block only once. All-day tasks take no time.
- Future dates use the entire planning window without a current block. Past dates have no remaining blocks. The Clock still shows scheduled time.

### Time block calculation range

Under **Settings → TaskTime → Time blocks**, enable Time blocks. With **Day hours** enabled, choose a calculation range below each enabled view’s block duration. Day also controls day slices, and Cycle controls date tooltips. Setting a duration to **Off** hides its range and preserves your choice. The table shows daily totals for 09:00–17:00 with 10-minute blocks.

| Calculation range | Full calendar visible | Only day hours visible |
| --- | ---: | ---: |
| Follow calendar visibility (default) | 144 | 48 |
| Always use day hours | 48 | 48 |
| Always use 24 hours | 144 | 144 |

To see evening events while tracking working hours, enable **Day hours**, save 09:00–17:00, set **Day block calculation range** to **Always use day hours** and turn off **Day hours only** in the calendar. Evening events remain visible in the shaded area. Only the part of an event inside the working day uses working blocks.

The Day and Week calendar timer still controls which hours are visible in all three modes. The Week task list has no timer of its own. If you disable Day hours entirely, all modes count 24 hours until you enable Day hours again. TaskTime remembers your selection across restarts.

You can keep Day at 48 working blocks while Week counts 168 hourly blocks across seven days. Set Week to **Always use 24 hours** with 60-minute blocks and choose **Full calendar week**. Leave Cycle on **Follow calendar visibility** to switch its totals with the timer.

**Updating from 0.7.24** — TaskTime applies your previous **Time blocks follow day hours** setting to all three views. On becomes **Follow calendar visibility** and off becomes **Always use 24 hours**. You can then change each view separately.

When calculations use configured hours, block 1 begins at the exact start time. Daily progress stays at 0% before then and reaches 100% at the end time. Outside the range there is no current block. Week and Cycle progress use the configured minutes on each included date. Changing the clock ring leaves these counts unchanged.

For example, with 09:00–17:00 day hours and 10-minute blocks, the day starts at **Block 1/48**. At 13:00 the display shows **Block 25/48** and **50%** elapsed. At 14:00 there are 18 left. A meeting from 16:30 to 17:30 uses the last three blocks, leaving 15 free if nothing else is scheduled.

### Partial blocks

**Why does an 8.5-hour day show nine blocks?** The number after the slash counts slots, including the shorter final slot. The free and remaining values measure how much time those slots represent.

For an 08:30–17:00 working day, choose **Always use day hours** and a 60-minute block duration. Block 1 runs from 08:30 to 09:30. Block 9 runs from 16:30 to 17:00 and contributes half a block. Each new day starts a fresh slot at 08:30.

| Period | Numbered slots | Capacity in hourly blocks |
| --- | ---: | ---: |
| Day | 9 | 8.5 |
| Five working days | 45 | 42.5 |
| 23 working days | 207 | 195.5 |

At 12:30 the Day strip shows **Block 5/9** and **47% elapsed**. Expand it to see **4.5 remaining** and total capacity. If only the last half hour is booked, **4 available** remain. Week and Cycle continue numbering across included dates, so the second day starts at block 10. The totals use exact minutes and display up to two decimal places.

### Day, Week and Cycle progress

The bar below navigation shows how much of the chosen calculation period has elapsed. It advances with local time. Checking off a task does not advance the bar.

Choose **View options → Time blocks** in the compact toolbar or use **Hide time blocks** and **Show time blocks** in the wide toolbar. Each view remembers its choice across restarts. All Day layouts share one choice, and all Week layouts share another. Hiding blocks also hides Day slices or Cycle block tooltips. In Cycle, use **Cycle blocks** to restore the block count. Your durations, slice schedule and timer preference stay intact. If the button is missing, enable Time Blocks and choose a duration for the view.

Click or tap the strip to switch appearances. With the strip focused, press Enter or Space. Day, Week and Cycle each start in **Compact** and remember their own choice while the pane stays open.

**Compact** uses the same three indicators in Day, Week and Cycle when blocks are enabled.

- **Position** shows the active slot, such as **Block 4/40**. Outside planning hours and on excluded days, **8/40 blocks** means eight slots have elapsed. A future period starts at **0/40 blocks** and a finished one shows **40/40 blocks**.
- **Progress** measures elapsed planning minutes. A short final slot counts as one position but contributes only its actual minutes.
- **Available** shows unscheduled time from now until the end of the period. It includes free minutes in a partially booked or ongoing block. At 16:45 with a 17:00 day end, a meeting from 16:50 to 17:00 leaves **5m available**.

For example, with 09:00–17:00 hours and hourly blocks, Monday at 21:00 shows **8/8 blocks** and **0h available** in Day. A Monday–Friday Week with ten hours booked ahead shows **8/40 blocks** and **22h available**.

**Expanded** shows capacity, elapsed and remaining time, all scheduled time, scheduled time ahead and availability. Subtract **Scheduled ahead** from **Remaining** to get **Available**. Overlapping bookings count once. All-day tasks take no time.

Day and Week also show a chart of booked and free blocks. Each row represents an included day. The accent color marks booked slots, elapsed time is faded and a red line marks now. In Week and Cycle, the number on the right shows free blocks still available on that date. Scroll inside the chart for other dates. In narrow panes, **Past**, **Left**, **Booked** and **Free** count blocks. **Done** shows completed tasks out of all tasks. The current block’s own time range and time left appear below the counts when applicable.

- **Elapsed** measures time in blocks, including the fraction of the current block that has passed.
- **Remaining** and **Available** under **Block counts** count upcoming slots and their unbooked capacity. A partly used slot can still have free minutes even when no whole blocks are available.
- **Scheduled** covers timed tasks and events across the whole period, including earlier dates. The scheduled time counts actual minutes inside the calculation range. The scheduled block count includes every block touched. A 15-minute event inside a 30-minute block adds 15 scheduled minutes and reserves one block. Overlaps count once.
- **Tasks done** counts completed timed checkboxes out of all timed checkboxes in the calculation range. Events and all-day tasks are excluded.

The expanded strip also shows the scope, hours, block length and total capacity.

- **Day** uses the same strip in Clock, Vertical and Blocks. The Clock center shows planned time and separate task and event counts, with temporary previews during scheduling.
- **Week** numbers blocks from the first displayed day by default. With 60-minute blocks and a full Monday–Sunday week, Thursday at 13:00 is **Block 86/168**. A five-day workweek at the same time shows **Block 86/120**. Hover over the strip for daily availability.
- **Calendar month** starts numbering on the first included date. Dates from adjacent months do not affect the totals. Hover over today's date or a future date for its free and remaining blocks.

### Week block calculation scope

Under **Settings → TaskTime → Time blocks**, choose a Week block duration to see **Week block calculation scope**.

- **Displayed days** (default) counts the dates shown on the current page. Five full days give 120 hourly blocks.
- **Exclude weekends** counts the working days in the calendar week containing the first displayed date, even on a short page. For a Friday–Saturday weekend, Sunday through Thursday count.
- **Full calendar week** counts all seven days, including timed entries on hidden dates. The same five-day calendar now shows 168 hourly blocks, or 56 for 09:00–17:00 day hours. The calendar and task list still show five days.

With **Displayed days** and 24-hour days, a Monday–Friday view at noon on Wednesday is 50% elapsed. At 30 minutes per block, 120 whole blocks remain. If you have one hour scheduled each evening from Wednesday through Friday, 114 are free.

For **Full calendar week** and **Exclude weekends**, the first displayed date determines which week counts when a page spans two weeks. For example, with a Monday week start, a Sunday–Tuesday page counts the Monday through Sunday ending on that Sunday. The strip uses this week for progress, current block, remaining blocks and free time.

### Cycle block calculation scope

Use **Settings → TaskTime → Cycle → Exclude weekends from Cycle totals** or toggle **Weekends** in View options. This applies to calendar months, custom weeks, quarters and years. Excluded dates have no availability tooltip.

Both options keep weekend tasks visible and editable. Use **Calendar preferences → Shade weekends** to change the background independently.

With the default Saturday–Sunday weekend, December 2026 has 31 days and 23 working days. With hourly blocks, the full month has 744 blocks and excluding weekends gives 552. With 09:00–17:00 day hours, the counts are 248 and 184.

### When the period starts and ends

Future periods start at 0%. The summary disappears when all included days have passed. With **Exclude weekends**, the Week or Cycle strip stays at 100% through any weekend days at the end of the period.

### Day slices

Under **Settings → TaskTime → Time blocks**, enable Time blocks, set a duration for **Day blocks** and turn on **Enable day slices**. This optional setting starts off. The seven default slices run from Sleep through Wind down. To use a shorter schedule, enter your own times and choose **Save slices**. For example, try these five slices.

```text
00:00 Sleep
07:00 Morning routine
09:00 Work
17:30 Family time
22:00 Wind down
```

Start at 00:00 and enter increasing 24-hour start times with a name on each line. Each slice ends when the next begins. The last ends at midnight. Invalid edits leave the saved schedule intact.

In either Day layout, expand the current slice or **Day slices** on a future date. The list shows each time range, its block numbers and remaining availability. A block belongs to the slice where it starts. With 30-minute blocks and a slice starting at 09:15, the 09:00 block stays in the previous slice. The new slice gets its first block at 09:30.

When calculations use configured hours, the list omits slices entirely outside your hours and trims overlapping slices to the configured range. The saved schedule stays unchanged. Switching calculations to 24 hours restores the full list and midnight-based numbering.

Slice names do not reserve time or create tasks. To reserve time, schedule a timed task in the Daily Note.

## Day hours

**Enable day hours** is off by default, including when upgrading from a version without this switch. All times are available without shading or clipping. The timer button is hidden in both the sidebar and main pane. The start, end, save and hide-outside-hours settings appear only when day hours are enabled. Turning day hours off keeps your saved range and timer preference.

To use a time range, turn on **Settings → TaskTime → Day hours → Enable day hours**. Set **Start time** and **End time**, then choose **Save day hours**. The picker uses five-minute steps. You can also enter exact minutes, such as 08:32. The initial range is 09:00–17:00. When you update from 0.7.25, your saved hours keep their times with minutes set to 00. Your existing block durations, calculation ranges and scopes also carry over. The end must follow the start on the same day. Choose 00:00 as the end time for midnight at the end of the day (24:00).

Use **View options → Day hours only** or the timer icon in a Day or Week calendar to switch between the full day and your configured hours. The icon is highlighted when only day hours are visible. The choice is shared across layouts and saved across restarts. The Week task list has no timer.

In Cycle, **Day hours only** appears when Day hours are enabled and **Cycle block calculation range** follows calendar visibility. Use it to update the strip and date tooltips. With hourly blocks and all 31 dates included, 09:00–17:00 gives 248 blocks and the full day gives 744. Switching in Cycle also changes the Day and Week timelines.

With day hours enabled, times outside the range are shaded grey unless you hide them. In Day and Week Blocks, only empty tiles entirely outside the range receive shading. For example, if your day starts at 06:00, a Rest event from 00:40 to 06:50 keeps its color across the 06:00 boundary.

Enable **Hide hours outside day hours** to shorten horizontal and vertical calendars to the configured range and hide out-of-range sectors and labels on the Clock. The start and end hours both appear as labels. For example, a 09:00–17:00 grid ends at the 17:00 mark. Pointer scheduling stays within the visible hours; the popup can still schedule any time. Tasks outside the range remain in Daily Notes and task lists. Tasks crossing a boundary are clipped visually without changing their times. The setting applies to all Day and Week calendars, including the timeline beneath Clock, and is saved in plugin configuration.

## Zoom

Use **− / percentage / +** to zoom. Day starts at 100% and goes up to 800%. Week retains its 50–400% range. Day and Week each remember separate desktop and mobile zoom levels across Obsidian restarts. New panes use the most recent zoom for each view in this vault on this device. On desktop and in mobile Day, select the percentage to pick a preset or **100% (Reset)**. Narrow Day panes hide the minus and plus buttons. In mobile Week, tap the percentage to reset directly. Pinch on a trackpad or touchscreen, or use Ctrl/Command + mouse wheel over the calendar. Ordinary wheel scrolling remains native. On touchscreens, drag blank calendar space to pan; a second finger starts zooming and cancels any task drag.

Timeline axes expand with zoom and display finer time marks. Clock view enlarges the ring; scroll or pan to reach its edges. Scroll positions and draft selections stay local to the open pane. Zoom is stored in Obsidian’s local storage for this vault, so you can use different zoom levels on desktop and mobile. At 100% on desktop, horizontal calendars fit the visible time range to the available pane width, including cropped day hours. Mobile timelines use at least 15 pixels per 10 minutes, so you may need to scroll sideways even at 100%. Zoom expands the timeline from that starting size. Vertical columns stretch to the pane width, and Clock scales to the available width and viewport height rather than a fixed 300px cap. Resizing the pane recalculates the fit. In **Settings → TaskTime → Appearance**, choose 10, 15, 30, or 60-minute grid divisions for Day and Week horizontal/vertical calendars. Separate **Light mode line visibility** and **Dark mode line visibility** sliders control contrast from 0 (hidden) to 100 (maximum). Hour lines remain stronger than minor divisions; labels adapt separately to available space. The default grid interval is 30 minutes, with light and dark contrast set to 34 and 40 respectively. Preferences persist across restarts and do not change task times, drag snapping, or Clock tick spacing.

Day and Week grids fill the available space when you zoom out. Zooming in enables scrolling once the grid exceeds the pane. With **Hide hours outside day hours** on, the visible range stretches to fit. The calendar adjusts when you resize a pane or drag its divider.

## Formatting new task sections

In **Settings → TaskTime → Notes and storage**, set **Daily schedule heading**, **Daily heading level** and **Add separator before daily heading**. On the same page, enable **Weekly Tasks** to see the equivalent weekly controls. The two sets of preferences are independent. Both default to H2 with the separator off.

For example, choose H3, set the daily heading to `Schedule` and enable the separator. Adding the first task to a note with a journal entry produces this layout.

```markdown
# Journal
Morning reflections

---

### Schedule
- [ ] 09:00 - 09:30 Review agenda
```

TaskTime creates a section only when saving a task that needs one. This includes moving a task into another note. If the heading already exists, TaskTime uses the first matching name at any level and keeps its formatting. Changing the level or separator never reformats previous sections. Renaming a heading in settings leaves the old section in place.

The separator goes above a new heading when there is preceding content. TaskTime skips it in a blank note, after a closing YAML delimiter or if the template already ends in a divider. This avoids creating a leading YAML marker or duplicate rules.

## Daily Notes

Go to **Settings → TaskTime → Integrations → Note source**. Choose **Daily Notes / Periodic Notes** or choose **Journals** and select a **Daily journal**. The schedule heading defaults to `TaskTime`; use an existing heading such as `Day planner` to share its entries.

```markdown
## TaskTime

- [ ] 09:00 - 10:00 Focus #priority/high
- [ ] 10:30 - 11:00 Review #task ⏳ 2026-12-07
- [x] 11:00 - 11:30 Planning
```

Timed entries must be unindented list items under the first matching heading. Matching ignores case. The section includes deeper subheadings and ends at the next heading of equal or higher rank. Untimed top-level checkboxes appear as all-day tasks throughout the note.

- Use `-`, `*`, `+` or a numbered list. Supported checkbox states are `[ ]`, `[x]` and `[X]`.
- Write both times before the title, optionally preceded by tags. Separate times with a hyphen, en dash, em dash or `to`. For example, `- [ ] #task 9:00 AM to 9:30 AM Review`.
- Use `24:00` for midnight at the end of a day. The end must be later than the start. Split overnight work across two notes.

Standalone nested calendar tasks, query results, remote calendars, and tasks in other files stay outside the planner, except for the optional Weekly Note list described below.

The note's date determines the calendar day. Dates in Tasks metadata remain unchanged when a task is moved. Child checklists and indented details travel with the parent entry. Add or edit their text in Markdown or in the task dialog’s **Subtasks and notes** section. Use **+ Subtask** or **+ Bullet** to append an editable row. New lists follow Obsidian’s **Editor → Indent using tabs** and **Indent visual width** settings. Existing lists keep their outer indentation. Use Tab to nest an item under the previous item or Shift+Tab to move it out one level. Children move with their parent. Toggle checkboxes and type text directly. Press Enter to create the next item with the same type and indentation; text after the cursor moves into the new row. New checklist items start unchecked. Enter selects an open note suggestion first; Ctrl/Command+Enter still saves the task. Drag the grip to reorder an item with its children. Extra controls appear on row hover or focus; the handle, checkbox/bullet, and text stay visible. Touch and narrow screens keep controls accessible. Arrow buttons move items or change nesting; the type button switches between subtask and bullet. Remove items with ×, or use **Undo** to reverse a list change. Additional prose and fenced content are preserved with their item and can be edited in the note. Save writes the parent and its nested items together; Cancel leaves the note unchanged. Untouched nested content retains its original formatting. Standard child checkboxes can also be toggled in the planner.

Reading a note never rewrites it. Editing changes only the selected entry; unrelated entries, headings, prose, and line endings are preserved. Moving, resizing, and completing preserve leading tags and trailing block references. Editing a task's title canonicalizes that entry's first line. Daily and Weekly Note copies contain no TaskTime tracking IDs. Repeat schedules and generated dates live in the separate rules note.

Adding or moving a task to a missing Daily Note asks **Create daily note?**. **Create note and continue** lets the chosen provider create it; Journals can ask its template/path questions. Cancellation or creation failure leaves the task unchanged. Reading a future week never creates notes.

Edits are serialized and re-read the source and destination. Changed or ambiguous entries are rejected instead of guessed. A failed cross-note move attempts a conditional rollback; if an external editor changed a note after writing, TaskTime preserves that external edit and asks you to review both notes.

## Weekly Tasks (optional)

When Weekly Tasks is enabled, choose **View options → Weekly tasks** or use the calendar-check button beside the sun to show or hide the section in any Week layout. The sidebar and main pane share this choice, and TaskTime remembers it across restarts. The separate calendar shelf folds its own rows. In the grouped week panel and **Week → Tasks list**, use the shared control beside the week heading. Show the section again to drop tasks there or add a weekly task.

Enable **Settings → TaskTime → Notes and storage → Enable Weekly Tasks**, then check **Integrations → Note source**. This one setting applies to daily and weekly notes. **Daily Notes / Periodic Notes** uses Periodic Notes or Calendar for weekly notes. With **Journals**, choose a **Daily journal** and a **Weekly journal**. If an older setup used different sources, TaskTime keeps the daily source and remembers both journal names. Existing notes stay in place.

Return to **Notes and storage** to configure **Weekly tasks heading** (default: `Tasks`). The provider’s week boundaries must match TaskTime’s configured week start; a mismatch is reported instead of reading the wrong week.

```markdown
## Tasks
- [ ] Prepare release 📅 2026-12-09 #priority/high
  - [ ] Review scope
  - Keep the release small
- [ ] Write design notes
```

The collapsible **Weekly Tasks** section appears at the top of the Week side panel. When the panel is below the calendar or hidden, Weekly Tasks appears above the calendar. Use its **+** (Add task) button to open a dialog and save an untimed task under the configured weekly heading, with confirmation before creating a missing note. A canceled creation keeps the dialog draft available. It reads top-level checkboxes and timed entries under the configured heading, retaining nested checklists and bullets. Dated and undated tasks remain in this list until you move them; dates in task text do not automatically schedule tasks.

- Drag a weekly task’s grip to a day’s **All-day** section or a time slot. **Plan…** offers visible days in the Weekly Note’s week as all-day destinations. For timed entries in Mixed mode it also offers type conversion.
- In **Week Blocks**, drag the center of a saved block onto **Weekly Tasks**, even when the section is collapsed. Close Paint first. The preview says **Move to Weekly Tasks**. Drag the weekly task’s grip onto a free block to schedule it for the tile’s duration. A repeat preview must first be saved as a Daily Note entry.
- Drag saved daily entries back to **Weekly Tasks** in the same week, or use **Move to weekly note** to send an entry to its own week. Returning a task removes its time range while preserving tags, date metadata, and children.
- Moves transfer the Markdown entry between notes rather than creating a second task. Missing Daily or Weekly Notes require confirmation before the selected provider creates them. Canceled moves leave the source unchanged.
- Click a weekly task row (or focus it and press Enter) to edit its name, optional priority, or completion in the task dialog. Save writes back to the same weekly note and preserves nested items. Delete asks for confirmation and removes the task with its nested items. Checkboxes, links, and drag grips keep their separate actions.
- Wiki links such as `[[Project Note]]` are clickable in both weekly task titles and nested items, and resolve relative to the weekly note. Ctrl/Command-click opens a new pane.
- Complete parent and child checkboxes directly in the weekly list. Use **Weekly note** in the mobile menu or the desktop toolbar to edit the weekly list in Markdown; simply viewing or opening a missing note never creates it.

Weekly-note planning is disabled by default. Disabling it hides the section without changing your notes. Weekly task content stays in the weekly note.

## Note links in task dialogs

In Quick Add’s optional Name field (including the category picker), or in the name or nested items of a daily or weekly entry, type `[[` to show vault Markdown notes, then type part of a note name or folder to filter. Use Up/Down and Enter or Tab to insert a link, or click or tap a suggestion. Enter accepts the highlighted suggestion without submitting the form. The field then shows the clickable note name or alias. Click outside the link in the field or use the arrow keys to edit the original Markdown. The brackets and target remain in your note. Escape dismisses suggestions; existing text and tags stay intact. Obsidian chooses the target. Suggestions show paths for context and insert `[[ProjectName]]` when that name is unique in the vault. Duplicate names insert `[[Folder/ProjectName]]` for reliable resolution. You can also type a link to a note that does not exist yet; suggestions do not create notes.

To open a Daily Note from Week, use the task menu or open the day and use the document icon.

## Configuration and upgrade

`data.json` stores settings only. For repeats, it stores the rules note path and display and generation preferences. TaskTime rebuilds planned occurrences from Markdown. Removing TaskTime leaves daily, weekly and repeat rules notes intact. Back up the rules note along with your saved entries to preserve future schedules and exceptions.

On upgrading from the earlier task database, TaskTime first writes **TaskTime legacy recovery.md** in the vault root (using a numbered name if necessary). It preserves the old tasks, blocks, snapshots, and category information as a one-time recovery document. Only after that succeeds is `data.json` replaced with configuration. The recovery file is not an active task store or imported automatically. Copy any plugin-only entries you still need into Daily Notes. Existing historical JSON backups are left untouched.

The earlier database’s project lists and category records are available in the recovery document. Current categories use Markdown tags. Recurring schedules appear on the calendar without automatically creating future notes.

## Priority tags and emojis

**Priorities are off by default.** Turn on **Settings → TaskTime → Priorities → Enable priorities**. In a daily or weekly checkbox task, choose **Priority** to add a tag or an [Obsidian Tasks emoji](https://github.com/obsidian-tasks-group/obsidian-tasks/blob/main/docs/Getting%20Started/Priority.md). The Tasks plugin is optional. Events keep any existing markers as ordinary text and have no priority selector.

| Priority | Tasks emoji | Default tag |
| --- | --- | --- |
| Highest | 🔺 | — |
| High | ⏫ | `#priority/high` |
| Medium | 🔼 | `#priority/medium` |
| Low | 🔽 | `#priority/low` |
| Lowest | ⏬ | — |

Choose **Priority format** in the same settings page. **Tags and Tasks emojis** is the default. **Tags only** and **Tasks emojis only** limit new selections in daily and weekly task dialogs. Both formats remain readable. For example, if you choose **Tags only**, a task marked ⏫ still shows **Current · high**. Saving the task keeps the emoji. Select a tag to replace it or **None** to remove it.

Customize each tag in settings or clear it to hide that tag option. Choosing **Tasks emojis only** hides tag settings and retains your mappings. Use a standalone marker separated by spaces, for example `- [ ] Review [[Proposal]] ⏫ 📅 2030-01-01`.

If both formats appear, the emoji determines the displayed priority. Within a format the highest level wins. Saving without changing the selector leaves existing markers intact. Choosing a priority replaces recognized markers with the selected one. **None** removes recognized priority markers. Turning priorities off retains your mappings and leaves all note text in place.

## Compatibility

- **Daily Notes / Periodic Notes**: configured folders, filenames, and templates.
- **Journals**: the selected daily journal and optional weekly journal through its public API; notelets are excluded.
- **Day Planner**: shared explicit time-range Markdown entries and leading tags; configure the same notes and heading.
- **Tasks**: checkbox status and task text, including tags, emoji metadata, recurrence text, and block references. TaskTime does not invoke Tasks recurrence or completion-date automation.

## Install

Copy `main.js`, `manifest.json`, and `styles.css` into `<vault>/.obsidian/plugins/tasktime/`, then enable or reload TaskTime. Choose the Daily Note provider, journal, and heading before planning.

## Development

```sh
npm ci
npm run release
```

The release script runs lint, both TypeScript checks, Vitest and the production build. It stages the release files and checksums in `dist/<version>/`. See [Publishing TaskTime](PUBLISHING.md#manual-package) for the separate manual ZIP step. Tests cover note editing, conflict handling, migration, provider routing, calendar geometry, cross-day dragging, selected-slot previews, and zoom. For repeat management, follow the [live desktop test instructions](../tests/desktop/README.md). Current third-party notices are in [THIRD_PARTY_LICENSES.md](../THIRD_PARTY_LICENSES.md) and are embedded in generated `main.js`. Keep the notices intact when distributing the plugin.

## Command palette shortcuts

Search for **TaskTime** in Obsidian’s command palette. Enable repeats and select a rules note to unlock the repeat commands. The future-note command also requires future generation and an open Markdown file other than the rules note. TaskTime checks its date and provider when you run the command.

- **Open getting started guide** shows a [sample day](#plan-your-first-day) using your current settings.
- **Open focus mode** shows the [current and next activities](#focus-mode).
- **Undo last schedule change** — [restore one scheduling change](#duplicate-and-undo) when the toolbar arrow is available.
- **Create repeat rule** — [add a Markdown rule](#create-a-rule-without-saving-the-first-entry) without creating a Daily Note.
- **Manage repeats** — [review a series](#manage-a-series), edit future dates and restore skips.
- **Add repeats to open future Daily Note** — review matching tasks and events for the open note when future generation is enabled.
- **Add today’s repeats to Daily Note** — [review today’s entries](#save-todays-planned-entries) before saving them.

Use these shortcuts to navigate the planner.

- **Open Day: Clock**
- **Open Day: Timeline** — opens Clock and expands/scrolls to its horizontal timeline.
- **Open Day: Vertical**
- **Open Day: Blocks**
- **Open Week: Blocks**
- **Open Week: Vertical**
- **Open Week: Horizontal**
- **Open Week: Tasks list**
- **Open Month in Cycle** and **Open Cycle calendar month** — select the calendar month. Both require Cycle to be enabled.
- **Previous period** and **Next period** move by the same amount as the toolbar arrows. Assign shortcuts in **Settings → Hotkeys**.
- **Go to today in current view** — preserves Day/Week/Cycle mode.

Day, Week, and Cycle shortcuts reuse the planner in either sidebar and preserve its selected date. If neither sidebar has a planner, they open one on the right. The previous, next and today commands use the active planner when available and otherwise open the sidebar planner. Layout choices follow the same saved settings as the view selector. Day Timeline and Week Horizontal commands are unavailable when their corresponding settings are disabled. **Add timed task for today** opens a timed dialog. **Reload Daily Notes** refreshes dates the planner has loaded. The same refresh is available under **Troubleshooting → Sync now**. Commands can be assigned shortcuts in Obsidian's Hotkeys settings.

## Privacy and network access

TaskTime makes no direct network requests and collects no analytics or telemetry. If you sync your vault, your sync provider transfers the notes and other files included in your sync settings.

**Activity timer.** By default, TaskTime keeps a running or unsaved timer in Obsidian’s local storage on the current device. Saving a recording writes it to your Daily Note. That note can sync even when timer sync is off.

**Optional timer sync.** If you enable **Settings → TaskTime → Planning → Activity timer → Sync activity timer across devices**, TaskTime writes the shared timer to `ActivityTimer.json` in the plugin folder. The default path is `.obsidian/plugins/tasktime/ActivityTimer.json`. While a timer is active, the file contains the activity name, tags, timing and note settings in plain text. Anyone with access to the file can read those details. Your vault sync provider transfers the file if you include it in sync. See [Activity timer](#activity-timer) for setup and recovery.

**Keep screen on.** Focus mode and the activity timer can use the Screen Wake Lock API to ask your device to keep the display awake. This request stays on the device and sends no data over the network.

### Why Obsidian reports one network call

The disclosure for TaskTime 1.1.0 lists **1 network call**. It doesn’t identify the code it counted, so the exact cause is unconfirmed.

The only `.request()` call in the 1.1.0 plugin bundle is `api.request("screen")`. In the [source code](../src/ui/focus-wake-lock.ts), `api` refers to `navigator.wakeLock`. A scanner looking for methods named `request` could count this local device operation as a network call. The count alone doesn’t show that TaskTime contacted a server.

## Architecture and design

- [Architecture](ARCHITECTURE.md): module boundaries, Markdown data flow, guarded writes, configuration and testing.
- [Interaction design](DESIGN.md): views, dialogs, priorities, drag/drop, zoom and accessibility.

Production code is grouped under `src/application`, `src/core`, `src/domain`, `src/notes`, `src/integrations`, and `src/ui` (with planner composition in `src/ui/planner` and calendar renderers in `src/ui/calendar`). All tests live in `tests/`; shared test support lives in `tests/support/`. The plugin entry point remains `src/main.ts`.

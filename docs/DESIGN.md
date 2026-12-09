# TaskTime interaction design

## Product intent

TaskTime provides a compact calendar over tasks that remain readable and editable in ordinary notes. Views are alternate presentations of the same note content. The plugin avoids a second task database and advanced project-management state.

## Views and navigation

| View | Intended use | Layout behavior |
| --- | --- | --- |
| Day: Clock | Understand the shape of a day. | 12-hour AM/PM or 24-hour ring, ten-minute ticks, optional collapsible horizontal timeline. |
| Day: Vertical | Place and adjust tasks along a time axis. | Single-day column, all-day section and optional task pane. |
| Week: Vertical | Compare days side by side. | Shared time axis, seven date columns and optional task pane. |
| Week: Horizontal | Compare days in stacked rows. | One horizontal time axis and fixed day/all-day columns. Hiding all-day removes that column. |
| Week: Tasks list | Plan through task text and details. | Seven daily groups without the calendar. |
| Month | Navigate dates and move tasks between days. | Month grid with optional week links and a task pane below. Continuous agenda is opt-in. |

Direct view commands reuse an open planner and preserve its selected date. If none is open, they create a main tab. Go to today preserves the current mode. Disabled Day Timeline and Week Horizontal options also disable their palette commands.

The Day and Week task panes have separate persisted visibility preferences. When shown, a divider adjusts calendar/list proportions. Weekly Note tasks have their own shelf, independent of the daily task pane. Checklist disclosure and weekly all-day visibility are session-only state.

## Task creation and editing

Clicking a free time slot opens a timed task dialog and highlights the draft span. Add-task controls open an untimed form. The selected span is a preview, not a saved task, and disappears on close. A rejected save leaves the dialog draft available for correction.

```mermaid
flowchart LR
    Slot[Click a free time slot] --> Draft[Task dialog and draft preview]
    Add[Add task from a list] --> Draft
    Existing[Open an existing task] --> Draft
    Draft --> Cancel[Cancel: discard draft]
    Draft --> Validate[Save: validate date, time and overlap]
    Validate -->|invalid or conflict| Draft
    Validate -->|valid| Persist[Guarded note mutation]
    Persist -->|success| Refresh[Refresh every open planner]
    Persist -->|failure| Draft
```

The dialog supports editable nested rows, checkboxes/bullets, Enter-to-add, nesting and drag reordering. Nested edits remain a draft until the parent saves. Unedited nested Markdown is preserved exactly. Note-link autocomplete uses a basename when unique and a path when needed for disambiguation.

### Optional priorities

**Settings → Priorities → Enable priorities** is off by default. When off:

- Daily and weekly task dialogs omit the Priority field.
- Calendar/list presentation does not infer priority badges or tooltip priority labels.
- Existing tags stay visible as ordinary task text and remain unchanged in notes.
- Configured tag mappings are retained for later re-enabling.

When enabled, High/Medium/Low map to configurable exact tags. The selector changes only those configured priority tags; unrelated tags remain. High takes precedence when multiple configured tags match. Priority is derived from text, never saved as separate task metadata.

## Dragging and note ownership

```mermaid
flowchart TD
    Weekly[Weekly Note task] -->|Drop onto day or time| Daily[Daily Note task]
    Daily -->|Drop onto weekly shelf| Weekly
    Untimed[Daily all-day task] -->|Drop onto time grid| Timed[Daily timed task]
    Timed -->|Drop onto all-day section| Untimed
    Timed -->|Move across dates| Destination[Destination Daily Note]
    Untimed -->|Move across dates| Destination
```

The containing Daily Note determines a task's scheduled day. Adding a time writes a normal time range; moving to all-day removes the range while keeping tags and nested content. Moving to the weekly shelf removes the daily time. Cross-note moves prompt before creating a missing note.

Day/Week calendar drags stay within the selected week. Month and list date targets can move tasks between dates; explicit all-day targets convert timed tasks. A nested vertical task has a dedicated move grip so its checklist can scroll without starting a task drag. Drop previews follow the pointer and clear on cancellation, invalid targets or release. Hidden all-day sections are not drop targets until shown again.

## Fitting, zoom and grid hierarchy

Horizontal calendars fill available pane width at or below 100% zoom and expand above it. Vertical calendars never shrink below their available height. Cropped-hour vertical views fit that time range at 100%; full-day views retain their normal density until they reach the viewport-height floor. Drawing, placement and zoom anchoring share the same effective scale.

The grid interval is configurable to 10, 15, 30 or 60 minutes. Hour lines are strongest, half-hour lines intermediate, and minor lines faint. Separate light/dark visibility controls change contrast without changing task times or snapping. Labels adapt to available space independently of grid lines. Outside-hours shading and hiding are display settings; they do not delete tasks outside the range.

## Compactness and accessibility

- Keep task entry in dialogs to leave more room for calendars.
- Use visible date indicators instead of highlighting whole week columns.
- Make checklist disclosure, all-day visibility and task-pane visibility explicit buttons.
- Provide keyboard-operable controls, labeled grips and divider keyboard adjustments.
- Show compact row actions on hover/focus; retain access on touch and narrow panes.
- Keep styled task tooltips read-only so they cannot interfere with dragging or task links.
- Expose failures without silently overwriting external note edits.

## Deliberate limits

TaskTime does not maintain task databases, project/category records, recurring-task engines, notifications or planning metadata in JSON. Provider integrations locate/create notes; they do not import unrelated tasks or automatically rewrite dates embedded in task text. The design favors predictable Markdown edits over hidden synchronization behavior.

## Community release controls

Obsidian 1.13.4 is the minimum supported version. Settings use named definitions so Obsidian can index their names and descriptions. Custom render callbacks retain conditional provider and priority rows and validate day hours before saving them together.

Delete and nested-item removal use Obsidian confirmation dialogs; dismissal cancels the action. Closing a planner while dragging cancels the gesture rather than saving a partial move. Disabling or updating the plugin leaves pane restoration to Obsidian.

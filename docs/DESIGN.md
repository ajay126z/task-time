# TaskTime interaction design

## Product intent

TaskTime provides a compact calendar over tasks that remain readable and editable in ordinary notes. Views are alternate presentations of the same note content. The plugin avoids a second task database and advanced project-management state.

## Activity appearance

- Keep checkboxes for tasks and diamonds for events. Use a subtle surface and a stronger edge for configured colors. Past cards mute the label while the controls stay legible.
- Render matched categories as chips in lists and tooltips. Compact calendar labels use the same category names inline. Preserve wiki links in interactive titles and show their visible text in passive previews.
- Keep checklist counts in the disclosure control so collapsing a list keeps its progress visible. Exclude notes and numbered bullets from the count.
- Calendar tooltips share a single passive popup. Show the entry type, title, range, optional priority and recurrence, and a short child preview. Suppress hover while a pointer button is held.

## Category navigation

- Keep note tag visibility separate from planner labels. Always show tags when editing the line or when the tag is the only title.
- Default to two levels below the root. Allow one through five. Keep deeper paths in the organizer so users can recover them by raising the limit. Show only visible choices in pickers.
- Show one branch at a time in Day, Week and Cycle legends. Use the parent button to go up one branch and **All** to clear. Report direct bookings separately when a group is expanded.

- Use one proportional strip for Cycle, week and day overviews. Keep durations and shares aligned. Show the date range once and explain excluded days only when applicable.
- Adapt to the panel width. Keep compact durations in narrow panes and full durations in wide panes. Category filters scroll horizontally, with a pinned return action and the active chip in view.
- Mobile Quick Add anchors the sheet at the top and reserves space below search as the match count changes. The initial focus preference applies until the user interacts. Paint keeps its sheet height as results change. The task editor reserves space for category matches, and wiki-link suggestions use the visible viewport when choosing which side of the field to open on.
- Quick Add uses two to four columns for Favorites and search results. All categories opens a tree with separate controls for expanding and selecting. Start in Name or Category search according to the user’s preference. Keyboard navigation follows the visible choices after filtering. Its shortcut order stays independent of the category settings list.

## Visual foundation

TaskTime follows the active Obsidian theme. The opening rules in `styles.css` define local spacing, type, surface, border, shadow and interaction values. The planner, settings rows, dialogs, previews and floating elements each establish their own scope so these values also work in separate windows.

- Use 4, 8, 12 and 16 px spacing for controls and panels. Calendar coordinates, dense labels, touch targets and user-selected block spacing follow the layout that owns them.
- Use the theme’s heading, body and caption sizes. Time labels use tabular digits. Native Obsidian controls keep their platform behavior.
- Use theme radii and muted surfaces for groups, with accent colors for current selections and focus. User-defined category colors remain independent of these styles.
- Keep keyboard focus visible within scrollable controls. Short color and shadow transitions apply only when the operating system allows motion. Dragging, resizing and calendar placement stay immediate.

## Managing repeats

A template provides future previews. **Create copy** turns a preview into an ordinary entry and records the original date in the template. Once copied, tasks and events use the standard editor and menu. The manager shows generated dates without offering to locate or modify an independent copy.

The command palette, settings and occurrence menus open the same manager. Each card groups past versions with the current schedule. Expand exceptions to restore skips or review generated dates. Saved entries keep their own content. The series editor starts from the template and shows the number of affected exceptions. Confirmation protects an unsaved occurrence draft when switching scope. No extra controls occupy the calendar toolbar.

## Repeat rule setup

Repeats start off. Enabling them reveals a searchable note picker and a creation form. Choosing an existing note leaves its contents untouched. The creation form suggests folders and previews the full path before confirmation. A new note contains an inactive example inside a longer fence.

When the selected note exists, **Open** and **Change** replace the setup controls. If the note disappears, the form returns with its previous folder and name. Creating a fresh note starts with no active schedules. Restoring the original file recovers them. **Check** reads the rules without editing them. A startup notice points to **Maintenance → Review recovery** when a save was interrupted. Recovery asks for confirmation and stops if the note contents are ambiguous.

### Preview and copy behavior

A dashed edge marks a planned occurrence. The agenda flags time conflicts beside the repeat arrow. Users can follow links or expand a checklist without creating a copy. Editing, completing, moving or resizing a preview saves that occurrence. Skipping a preview offers an undo action. Deleting a saved entry requires confirmation and leaves the date marked as generated.

Today’s automatic copies default to on once repeats are configured. Generating copies in newly created future notes is a separate opt-in. Both reviewed commands show eligible entries and conflicts before saving. The future command requires the open file to match the selected provider’s note for a future date. Turning off future previews leaves generation and overlap protection active.

The daily entry dialog defaults to a one-off entry. Choosing a preset reveals end controls, and Custom adds interval and weekday controls. The repeat dialog updates the first and last occurrence as the pattern changes. It shows upcoming dates and explains when an existing entry falls outside the selected weekdays. Move a Weekly Tasks entry to a Daily Note before making it repeat.

## Note formatting

A timed bullet is a scheduled event without a completion state. Its checkbox children remain actionable. The planner uses the Markdown marker to decide whether to show completion controls. Mixed mode is the default. A teal diamond identifies events even when the user cannot distinguish the accent colors. Mixed mode displays both types and offers a Type selector when creating or editing timed entries. Choosing Event hides the Completed toggle and warns if the saved task was complete. Switching back before saving restores the draft checkbox state. The context menu offers the opposite type directly and asks for confirmation before removing a completed checkbox. Single-format modes and untimed entries omit both conversion controls. Switching formats leaves existing notes untouched.

Repeat templates have optional headings and dividers under **Repeating activities → Rules note**. A shared heading groups templates, while `{title}` uses the entry name. These preferences leave existing templates and Daily Note copies untouched.

Daily and weekly task sections have separate heading controls. Defaults preserve the existing H2 layout. Formatting applies only when a write creates a missing section, so a template’s heading hierarchy takes precedence. The optional horizontal rule separates a new task section from previous content.

## Views and navigation

| View | Intended use | Layout behavior |
| --- | --- | --- |
| Day: Clock | Understand the shape of a day. | 12-hour AM/PM or 24-hour ring, configurable ticks and hour labels, optional collapsible horizontal timeline. |
| Day: Vertical | Place and adjust tasks along a time axis. | Single-day column, all-day section and optional task pane. |
| Week: Vertical | Compare days side by side. | Shared time axis, one column per visible day and optional task pane. |
| Week: Horizontal | Compare days in stacked rows. | One horizontal time axis and fixed day/all-day columns. Hiding all-day removes that column. |
| Week: Tasks list | Plan through task text and details. | One task group per visible day, without the calendar. |
| Cycle | Plan a calendar month, custom weeks, quarter or year. | Calendar and Grid show category dots. Select a date or week to inspect details or tasks. The continuous agenda is optional. |

Week uses separate day counts for desktop and mobile. The defaults are seven and three respectively. Resizing a pane preserves the device’s date selection rules. Entering Week from the view buttons starts on the configured week boundary. Week links and explicit date navigation can set the first day of a short page. Each arrow advances or rewinds one page of consecutive dates. Seven-day and Workweek layouts retain calendar-week navigation. The Weekend days buttons follow the configured week start and share one selection across both devices and calendars. Workweek hides selected days. Exclude weekends skips them in the Week or Cycle totals while leaving calendar visibility unchanged. The Week caption spans the first and last displayed dates. On a one-day page it shows that date alone.

On desktop, the segmented Day, Week and Cycle controls anchor the left edge. The layout icon and chevron stay beside them in Day, Week and optional Cycle. The layout name appears above 555 px except in the compact single row from 760 to 959 px. Day places the Tasks control after zoom and keeps the checklist icon when space runs short. Desktop and mobile Day percentages open presets. Mobile Week retains tap to reset. The shared action group anchors the right edge with Add task last. One pair of arrows steps through the active view’s dates. Today stays between the arrows and is highlighted when the displayed dates include today. The date picker shows the weekday in Day and leaves the week number in the Week header. Calendar cycles show month, quarter or year. Week and custom cycles keep both range endpoints visible, shortening the date format and hiding the calendar icon as needed. The adjacent menu shows the active period. In Day and Week, separators distinguish the view buttons from the layout selector and the visibility controls from note and task actions. Week’s list layout omits zoom and the timer. Cycle places the shared timer before the note and task actions only when it can change block calculations. In Day Vertical, clicking Today returns to today and centers the current time.

On the Clock, the current time doubles as the **Now** action. It sits opposite the AM/PM/24h selector in the upper corners of the clock. When the ring would overlap either control, both move above it. A rim marker leaves the center free for a summary of visible scheduled time. Hover, selection, and dragging replace the summary with the proposed time range. The ring fits the calendar space left after the summary and timeline controls. A tight stacked panel temporarily folds the timeline. The user can override that fold. Vertical keeps the current-time marker at the edge during bookings. Regular Day Blocks aligns minute headings with the actual tile columns, including shaped grids.

Now and Next follows today’s full schedule across Day layouts, independent of the visible Clock half. A single position choice keeps it above or below the calendar, with independent visibility in each layout. Wide calendars place the rows side by side. Folding hides Next. When the current gap is the only suggestion, Now holds Add and there is no disclosure. During the last activity, expanding shows the next usable gap and an Add action, or a message when today has no schedulable time left. Minimal Blocks and other dates omit the summary. The Now label is the only Focus control in the summary. A separate icon opens Activity timer. Two independent Day preferences control the label action and the timer shortcut across layouts. The title opens an editor or a free-time selection.

The Day task panel keeps progress and actions in a sticky header. Closing it returns focus to the checklist button. Both stacked and side panels own the single All-day section while open. Its empty header remains a valid drop target. Scheduled folds independently.

Day, Week, and Cycle commands reuse a sidebar planner and preserve its selected date. If needed, they create a right sidebar planner. The explicit main-pane command opens a full tab. Go to today preserves the current mode. Disabled Day Timeline and Week Horizontal options also disable their palette commands.

The Day and Week task panes are hidden by default and have separate saved visibility preferences. A divider adjusts calendar/list proportions. Desktop uses a side panel for visible lists and the Cycle agenda at 900 px by default. Explicit side placement needs 700 px. Widths persist locally by view. Mobile retains the stacked layout. The Weekly Tasks toggle appears immediately before All-day so the shared calendar buttons stay aligned when switching between Day and Week. The Week toolbar saves Weekly Tasks visibility across panes and restarts. Folding the section is a separate, per-pane action. Its fold resets when the pane is recreated. Day and Week save separate all-day visibility preferences across restarts. Individual checklist and all-day section folds last for the current session. Day and Cycle place the Daily Note button before Add task. Week shows a Weekly Note button there only when Weekly Tasks is enabled.

In Week calendars, the top-left week number opens the grouped tasks for the displayed dates in the resizable pane. It follows the first date’s week even on short pages spanning two weeks. Tapping the active date or week number again closes the panel and restores focus to its header. This replaces the mobile Week task-pane menu toggle. Selecting a date header reveals the selected date’s task pane and keeps the visible page fixed. The header offers Daily Note, Day, Add and Close actions. Minimal Blocks keeps its pane visibility local. The full Week Tasks list puts the category filter above one week heading and a shared disclosure for Weekly Tasks and daily groups. Day headings still fold individually. The grouped pane uses the same disclosure and replaces the separate calendar shelf while open.

The mobile header uses the same layout icon as the checked menu item. While Time Insights is open the action closes it.

## Focus mode

The Focus dialog gives the current activity and remaining time visual priority. The countdown sits inside a ring measuring elapsed seconds of the active entry. The next row reports its type, start, duration and transition. In a gap the timer counts down to the next start without showing a percentage for unscheduled time. The horizon ends tomorrow. The dialog uses the local clock and the planner’s timed entry format independently of the selected date, zoom, time blocks or visible hours. Only active checkbox tasks offer completion. Closing the dialog returns to the previous workspace without changing the selected date.

## Task creation and editing

Quick Add and the full editor share the note suggestion list. Obsidian resolves duplicate filenames. Accepting a suggestion edits the draft and leaves the dialog open. The field displays clickable note names until text editing resumes. The input retains the exact wikilink. In Blocks, tooltips and notifications, activating a link takes precedence over the surrounding activity action.

Blocks uses focus or Shift-click for keyboard selection. A tap on an already selected mobile block opens its actions. With a copy available, tapping free time offers Paste here, ordinary creation and Clear copy. Regular drag and resize gestures remain available.

Start and end notices are opt-in and independent of save confirmations. Clicking a notice opens the entry. An overnight Markdown range opens at the source line because the editor enforces a midnight end limit.

The activity editor leads with the name and type, groups scheduling controls in one panel and keeps optional categories, priority, repeats and nested items below it. Mobile uses a separate action row above the keyboard. Weekly entries omit the schedule. All-day drafts hide the timing controls without clearing their values.

The editor puts name, type and category first. A time selection opens with a collapsed Schedule summary. The toolbar and date-specific list actions expand Schedule with an all-day draft, while weekly note capture omits scheduling. Date and time errors reveal the relevant fields. Priority and repeat controls share a disclosure that follows the current entry type and enabled features. Existing settings and populated nested lists expand on open. Category shortcuts follow the first three visible entries in Quick Add order. Their order stays stable during editing. No usage counters are saved.

Title Enter submits after link suggestions have had the first chance to handle the key. Nested rows keep Enter for splitting. A pending write locks the draft and disables submission. Validation errors appear beside the relevant field. Failed and canceled writes restore the controls with the draft intact.

The duration field and six preset buttons share one draft in minutes. Exact calendar selections survive opening the dialog. The live end time follows the clock format. Midnight is a valid end, and later presets are disabled. Saving still validates the schedule and checks for overlaps.

Mixed mode starts new entries, category choices, Paint suggestions and repeat templates as tasks. Explicit event choices and reused activities retain their type.

Clicking free time opens a timed draft of up to 30 minutes. Dragging previews the selected interval and opens the same editor on release. Touch uses a brief hold to distinguish selection from scrolling. Add-task controls open an untimed form. The selected span is a preview, not a saved task, and disappears on close. A rejected save leaves the dialog draft available for correction.

```mermaid
flowchart LR
    Slot[Click or drag across free time] --> Draft[Task dialog and draft preview]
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

**Settings → TaskTime → Priorities → Enable priorities** is off by default. When off:

- Daily and weekly task dialogs omit the Priority field.
- Calendar/list presentation does not infer priority badges or tooltip priority labels.
- Existing tags stay visible as ordinary task text and remain unchanged in notes.
- Configured tag mappings are retained for later re-enabling.

When enabled, checkbox tasks offer tags, Tasks emojis or both in one selector. The format preference limits new choices. Existing markers of either kind remain visible and editable. Switching to an event hides the selector and preserves markers as ordinary text. Emoji levels take precedence over tags, with the highest level winning within each format. Only an explicit selection replaces recognized markers. TaskTime derives priority from note text.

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

Mobile Clock, timelines and Blocks share a 350 ms hold. An earlier swipe stays with the pan handler. The initial contact determines the gesture. Holding a visible endpoint resizes it and holding the middle moves the activity. Lifting without movement leaves the handles available. A clipped boundary cannot act as an endpoint. The handles live in the owning document so clipped activities and narrow columns can still have 48 px touch targets. Scrolling, redrawing, changing focus or pressing Escape clears the selection. A second contact cancels any pending edit, including one started on an overlay handle. Mouse right-click and keyboard shortcuts still open the task menu.

The Clock snaps edits to five minutes. Timelines use ten minutes below 90 pixels per hour and five minutes at higher density. A small movement buffer limits jitter around a step. Original endpoints, visible limits and neighboring entries provide additional snap points. Blocks keep their configured tile size. Invalid drops explain the conflict and leave Markdown unchanged.

Day/Week calendar drags stay within the selected week. Cycle cells and date headings in task lists accept cross-week moves. Dropping a timed entry onto All-day removes its time. An event becomes an unchecked task. Weekly transfers stay within the Weekly Note’s week. The exception is dropping a Weekly Task on a Cycle date, which makes it an all-day task on any displayed date. A nested vertical task has a dedicated move grip so its checklist can scroll without starting a task drag. Drop previews follow the pointer and clear on cancellation, invalid targets or release. Hidden all-day sections are not drop targets until shown again.

## Clock center and time blocks

Each view has one duration dropdown with an Off choice. The master switch preserves individual choices. Week layouts share a duration, Cycle date tooltips follow Cycle, and Day slices follow Day.

The Clock center shows planned time and separate task and event counts for the visible ring. Scheduling and drag previews temporarily replace those values. Time Blocks appear in the strip below navigation.

Compact shows the active slot or elapsed slot count, elapsed progress and unscheduled future minutes. Expanded separates total bookings from scheduled time ahead and shows capacity, elapsed, remaining and available time. Day and Week add a per-date occupancy chart, counts and the active slot window. The chart marks a slot as reserved even for partial bookings. The availability label counts every free minute. Each contiguous run of booked slots uses a single span. Ticks use the configured duration and clip at the day boundary. Changing the strip height refits the calendar. Each pane holds separate transient preferences for Day, Week and Cycle.

Each view pairs its duration with a calculation range. Within a view, block numbers, elapsed progress and availability share the same planning day. The default **Follow calendar visibility** uses configured hours when the timer is highlighted. **Always use day hours** and **Always use 24 hours** keep the count fixed as users expand or crop the timeline. Choosing a fixed range for Cycle hides its timer. Day and Week retain their calendar controls. Disabling Day hours makes every mode count 24 hours. Switching AM and PM rings leaves the planning day unchanged.

Mobile reserves a larger hit area around single-entry blocks, including the empty corners of a circle. Compact, standard and roomy rows have minimum heights of 38, 44 and 52 pixels. A short tap opens the task sheet with actions pinned below the scrollable fields. A 350 ms hold signals an edit with a floating preview. An earlier swipe pans or turns the page. Mobile keeps both toolbar rows visible during scrolling. In the main pane, ItemView.addAction opens Layout and onPaneMenu extends the built-in more-options menu. Native chrome can draw actions outside the document. Mobile period buttons share the available width. Add task and the applicable note action are in the pane menu. Sidebars, full-screen modals and panes without a visible header expose the same actions through View options. The mobile Categories toggle and mobile legend setting share a saved preference that defaults to hidden, independent of the desktop legend. Undo appears in View options on mobile to keep the action row stable.

The native mobile menu and fallback eye menu group actions, productivity tools, display preferences, planning options and window commands. Only populated groups have dividers between them. Activity timer and Focus stay adjacent in menus and on desktop. Category strips precede the calendar across Day and Week layouts, including Blocks. Desktop defaults to that menu below 960 px and individual buttons at 960 px or wider. The **Appearance → Desktop view options** setting can force either style across all desktop widths. The Time blocks action remains available while the strip is hidden. The Cycle timer controls the planning window even when the block strip is off.

At 960 px and above, the toolbar places date navigation and zoom between the view and action groups. Narrower panes give the date and zoom a separate row. Groups can wrap when individual buttons are forced into a narrow sidebar. The strip below them combines a block number, elapsed progress and scheduled and available durations. At pane widths up to 610 px the bar spans the pane between the ordinal and duration rows. A disclosure reveals block counts, task completion and the calculation scope. The expanded layout adapts from five columns to three or two in narrow panes. The Clock center can display planned time while the strip keeps the block counts visible. Week shows the calculation scope and daily breakdown on hover. Displayed days follows the visible page by default. Full calendar week includes hidden days without expanding the calendar or task list. Calendar month totals exclude adjacent dates. Exclude weekends counts weekdays while keeping all calendar cells and task actions available. The shared Shade weekends preference changes the Week and Cycle backgrounds independently of either calculation scope. Excluded dates omit block counts. Progress pauses on weekends and stays at 100% if the month ends on a weekend. Past periods omit the summary.

Named day slices are a separate opt-in within Time blocks. A collapsed disclosure highlights the active slice and its availability. Expanding it shows a height-limited list of time ranges, ordinal block numbers and counts. Future dates have no active slice. Both Day layouts show the part of each slice that overlaps the planning day. The saved schedule and grid interval are unchanged.

## Calendar surfaces

The clock updates the pointer position on every drag event. It redraws the SVG when the snapped interval, ring or copy validity changes. A contrasting outline keeps the time hand visible over colored activities.

The vertical time gutter reserves space for the clock format and fractional boundaries. Entry labels respond to rendered dimensions so zoom and resizing can reveal more information. Week keeps its header above the scrolling grid. Horizontal Week uses equal-height rows and scrolls long all-day lists within each row.

The lane calculation in `src/ui/calendar/lanes.ts` sorts a copy of visible entries and assigns each to the first free lane. Each connected group shares its peak lane count. Entries meeting at one endpoint can reuse a lane. Layout never changes note order, duration, overlap checks or the time axis.

Rectangular Blocks connect adjacent tiles with a pointer-transparent fill. The join stops at a row wrap, gap, shared cell or change of activity. Labels and hit targets remain independent. Cycle uses visible wiki link text and tracks the focused agenda group. Focus places the next start time beside the next activity heading.

## Fitting, zoom and grid hierarchy

Day hours are opt-in. In Day and Week Blocks, only empty tiles entirely outside the configured range receive background shading. While disabled, the timer is hidden and the calendar shows the full day without shading. Enabling day hours restores the saved range and visibility preference. Native time inputs use five-minute steps and accept exact minute values. An end time of midnight means the end of the same day. Cropped calendars label both boundaries and keep grid lines aligned with clock time. The strip numbers the final short slot as one position, counts its proportional capacity in free and remaining totals and exposes total capacity in the tooltip and accessible label. The final label faces inward so it remains visible without extending the scheduling range.

Day and Week each remember separate desktop and mobile zoom levels. Buttons, wheel and pinch update the same saved preference for each view. A new pane restores the last used scales for this vault and device. Existing panes keep their own zoom. Day displays a 0.5 rendering scale as 100%, and Week displays 1 as 100%. Horizontal calendars fill available pane width up to the fit threshold and expand above it. Vertical calendars never shrink below their available height. Cropped-hour vertical views fit that time range at 100%; full-day views retain their normal density until they reach the viewport-height floor. Drawing, placement and zoom anchoring share the same effective scale.

The grid interval is configurable to 10, 15, 30 or 60 minutes. Hour lines are strongest, half-hour lines intermediate, and minor lines faint. Separate light/dark visibility controls change contrast without changing task times or snapping. Labels adapt to available space independently of grid lines. Outside-hours shading and hiding are display settings; they do not delete tasks outside the range.

## Appearance previews

Day, Appearance, Blocks and Categories show local samples beside their controls. A fixed sample schedule makes comparisons repeatable. The grid shows light and dark examples together. The clock and tile examples use the calendar renderers with editing and keyboard focus disabled. A local color swatch keeps the pending color visible when the grid scrolls out of view.

Clock labels and ticks are independent of grid lines, block duration and drag snapping. Hiding block labels keeps each tile’s accessible name and tooltip. Removing progress fills keeps the current time dot and activity tint. All appearance defaults preserve the existing planner.

On mobile, the settings index pairs each page name with a short value. Week leads with the mobile day count, and Appearance omits desktop workspace options. Larger examples expand on demand. The grid and Day hours range stay visible during adjustments. Weekend buttons use two rows, and the day slice editor has its own Save button below the full-width field. The category editor keeps Add category and Save all below the list so they never cover editable fields. Nested lists reserve the same arrow column for every sibling. A flat list uses that space for names. At 360 px of list width, the name and tag fields share a row. Long paths wrap in the expanded editor.

## Compactness and accessibility

- Keep task entry in dialogs to leave more room for calendars.
- Use visible date indicators instead of highlighting whole week columns.
- Make checklist disclosure, all-day visibility and task-pane visibility explicit buttons.
- Provide keyboard-operable controls, labeled grips and divider keyboard adjustments.
- Show compact row actions on hover/focus; retain access on touch and narrow panes.
- Keep styled task tooltips read-only so they cannot interfere with dragging or task links.
- Expose failures without silently overwriting external note edits.

## Deliberate limits

TaskTime calculates recurring dates from Markdown rules. The rules note keeps schedules, generated original dates and skipped dates. An interrupted save temporarily records its target for recovery. Once the save completes, moving a copy leaves no destination trail in the rules note. Plugin JSON contains settings only. Provider integrations locate/create notes; they do not import unrelated tasks or automatically rewrite dates embedded in task text. The design favors predictable Markdown edits over hidden synchronization behavior.

## Shared note source

Integrations offers one Note source for daily and weekly planning. Journals shows a Daily journal selector and adds a Weekly journal selector when Weekly Tasks is enabled. Both selections survive a switch away from Journals. The Daily Notes option uses Periodic Notes or Calendar for weekly access.

## Community release controls

Obsidian 1.13.4 is the minimum supported version. The settings home groups 15 native pages under General, Views, Planning and Advanced. Each editable page shows its current state on the home screen and keeps related controls one level deep. Settings use named definitions so Obsidian can index their names and descriptions. Custom render callbacks retain conditional provider and priority rows and validate day hours before saving them together.

Delete and nested-item removal use Obsidian confirmation dialogs; dismissal cancels the action. Closing a planner while dragging cancels the gesture rather than saving a partial move. Disabling or updating the plugin leaves pane restoration to Obsidian.

## Interaction feedback and accessibility

On mobile, a mostly horizontal or vertical swipe locks to that direction. Diagonal panning remains available. A quick flick glides for up to 480 ms unless reduced motion is enabled. A fresh touch, wheel input, key press or window blur stops the glide. A fitted Clock or Day timeline passes vertical movement to the surrounding schedule.

Calendar gestures share frame-based edge scrolling. Speed increases toward the edge of the scrolling area. The Week horizontal layout measures its sticky header and fixed columns to locate that area. Timeline resizing and range selection scroll along the time axis so the original day stays in view. Each frame rechecks the pointer against the scrolled calendar. The loop stops at the scroll limit, on cancellation and on release. Reduced motion lowers the speed and removes decorative animation. Invalid drops have text and an outline in addition to color.

The editor is reachable from timeline entries and task rows with Enter or Space. Nested links and checklist controls keep their own actions. Blocks use arrow keys for spatial navigation and Home and End for date boundaries.

Successful schedule writes offer one short-lived Undo action. The action checks the current transaction before restoring Markdown. A later edit invalidates the previous action. Successful completion changes receive a shorter status message with a decorative checkmark. A saved timed change briefly highlights the matching date and start time after the view redraws. A cancelled or rejected change never triggers that confirmation. Reduced motion disables both animations.

Holding an activity outlines its visible pieces and exposes a live status with move and resize instructions. The selection clears on movement, scrolling, cancellation or dismissal. Independent handles use 48 px hit areas. Timeline drags from these handles translate finger movement back to the activity edge for bounds checks and scrolling. Mobile horizontal timelines reserve at least 1.5 px per minute before zoom. Week switches to All-day counts below 500 px and excludes fixed columns from timed drops. Touch resizing may preserve a hidden endpoint only if the other endpoint remains in range and the activity still intersects visible hours. The original entry remains authoritative until the schedule change succeeds.

## Blocks layout

Circle and square grids center the axis, date headings, counts and tiles together. Their maximum width follows the row height and number of columns. The current minute stays on the time axis and follows the near edge of the circle. Hover uses a fine border, keyboard focus and valid drop targets have a solid outline, and invalid drops have a dashed error outline. Narrow legends reserve duration text for the selected category. The full category and duration remain in the accessible name.

Rectangular Blocks use soft category fills and a faint internal division between connected tiles. Free tiles show a plus on pointer hover. Week time labels align with row boundaries. Rectangular fills have rounded edges at the booked start and end. A small dot marks the current minute on the edge of the grid cell so it stays clear of connected titles. Labels, icons and status badges start at the booked edge of the first tile. The final booked minute limits the label area. In narrow fills the category icon takes precedence. Without an icon, the first two title words supply initials. Hover or focus reveals the full title. Narrow Week columns share one expandable all-day list, with a count and drop target beneath each date. Connections continue through sequential bookings at matching tile edges and stop at overlapping lanes, gaps and row wraps. Full hourly Day tiles connect vertically. Each tile retains keyboard focus and its original edit target.

The [Blocos](https://blocos.co/) idea of selecting units of time translates to hourly rows for Day and aligned date columns for Week. Tiles follow calendar visibility so hidden summary counts never remove scheduled entries. Summary settings supply the preferred duration. The layout remains usable with summaries off. The shared Block shape preference defaults to rectangles. Squares and circles stay centered in the same time slots, with equal width and height even in wide panes. Each activity button occupies its exact interval, horizontally in Day and vertically in Week. Only actual overlaps use separate lanes. Free segments of at least ten minutes accept drafts and all-day drops. Tiny segments keep their accessible name while displaying color alone. In Paint mode, dashed gaps identify available targets, with a colored preview and exact times during a drag. Closing the palette restores editing gestures. The editor preserves minute precision.

Block density adjusts the row height before the pane fit and zoom calculation. Spacing changes the inset without changing the duration. Rectangular labels start in the first tile and can use the width of a matching Day run or the height of a matching Week run. Shared labels ignore pointer input so each tile retains its own edit and drag actions. Small circles and squares retain the type glyph. Completed tasks use a muted fill and checkmark.

Activity colors are opt-in across Day, Week, Cycle and Focus mode. The planner shows the display name once while editable titles retain Markdown tags. Adding a category suggests a nested tag until the first manual tag edit. Compact rows show the icon, name and full path. The name opens editing controls and a separate chevron discloses children. Narrow desktop panels stack the name and tag between the swatch and the remove control. Phones use collapsible rows with a separate reorder grip. The mobile quick picker places labeled shortcuts in two columns and keeps actions outside the scroll area. An accent line marks each changed row and the footer counts unsaved changes. One palette opens at a time with 12 presets, a checked selection, a live category preview and a custom picker. Choosing a preset closes the palette. Both controls update the same unsaved preview. Removals can be undone before saving the batch. Changing a display name keeps the Markdown intact. Tag path changes require a review of affected files. The organizer keeps previous tags only while an update is pending. The Clock uses solid arcs, Blocks uses proportional fills, and timelines and lists use colored edges with subtle backgrounds so titles keep their theme contrast. Narrow month cells display up to three distinct color dots in preview order. Untagged tasks and events keep their usual colors. The Clock, timelines and Blocks share an activity legend. Selecting a category dims other scheduled entries in place, preserving their edit and drag actions. The Clock and Day timeline share the highlight and count each scheduled minute once. The dialog mirrors the first matching category tag in the title. Only an explicit dropdown change replaces configured tags. It measures visible scheduled minutes independently of progress-strip counting rules.

Moves within the time grid preserve duration and the distance from the first tile to the tile grabbed. Dragging the center to All-day replaces the tile preview with a highlighted destination and a dated action label. Only move gestures can remove a time. A collapsed All-day header remains a target. Week Blocks also accepts center drags onto the matching Weekly Tasks section, including its folded header. The preview identifies the weekly destination before a transfer. Resizing follows reading order in Day and the vertical time axis in Week. Only the outer edges of each individual entry resize it. A repeated label can be hidden without joining the underlying entries. Touch uses a hold before dragging so immediate swipes scroll. A highlighted projection and floating time range show the proposed change, while invalid drops clear the preview without saving.

## Quick add

The Clock, Day and Week timelines and Blocks open Quick Add after a time selection when categories are configured. Only Blocks offers Paint for repeated scheduling. Paint shows Quick Add favorites and opens the shared category browser or a searchable list of timed activities. Category choices preserve the draft name and type. Only painting free time saves the activity. The one-time picker shows the selected span and an optional title. A category tap saves the custom title or defaults to the category name. The full editor keeps the draft title, and each new selection starts with an empty title. Without configured categories, selecting free time opens the editor directly.

## Safe scheduling gestures

The pointer-down modifier selects copy for the whole gesture. A copy previews a second slot and keeps the source occupied. The Clock center, timeline labels and Blocks popup identify the action and proposed time. Invalid Blocks previews explain the conflict. Keyboard and touch users can duplicate from task actions and edit the proposed time.

A single undo button appears when there is a schedule change to restore. The same action is available from the command palette. It leaves the editor’s native undo shortcut alone. The planner keeps no history across sessions.

## Cycle on narrow screens

Keep Overview, Tasks and optional Insights together. The hide button belongs at the end of the tab row so it stays reachable as details scroll. Stack the Grid metric below the tabs on phones. Put calculation controls inside the expanded progress strip beside the totals they affect. Changing tabs retains context. Clearing a date or week returns directly to the whole cycle Overview, without an intermediate week.

The Configure appearance picker uses a single Obsidian menu. Each choice updates the preview once, including when a touch also produces a click.

Calendar keeps the month and weekday labels together while scrolling on phones. Grid keeps its weekday ruler and, in Weekly distribution, its horizontally scrollable legend. Date jumps account for these headers. The visualization menu wraps when space runs out so the mode buttons retain their touch targets.

Weekly distribution uses one filter shared by the legend and the Overview category list. Matching dates show category hours and a proportional tint. The weekly bar and percentage use the same counted minutes. Switching metrics clears the filter. Task lists and checkbox status remain independent of the selected category.

### Activity timer

Planning → Activity timer groups recording, sync and limit settings with an independent reset. The optional timer reuses Quick Add ordering, category visibility, entry type and title defaults. A play icon distinguishes starting a recording from the existing day-hours control. Running timers use a compact strip across planner layouts, with Done accessible directly and details available on tap. A stopped review replaces Done with Review. The setup and running dialogs share a next-activity preview and per-session duration and stopping controls. Time is reserved only on successful save. Keep-screen-on is a separate opt-in preference. Optional vault sync lets any participating device display, stop, review and save the timer. Only the starting device handles automatic save requests. If it cannot verify the cutoff, keep the recording for review. Done closes the shared timer and writes the Daily Note on the device where it is pressed. Only that device shows any required review. Disabling sync disconnects the device without publishing any existing private timer.

Starting a recording opens a full-screen stopwatch by default. The compact option is independent of Focus. A category-colored ring measures progress to the effective stop time. Elapsed time remains the primary value. The controls for changing limits stay collapsed until requested. The current free slot’s category picker reveals timer options in place, retaining the title, entry type and search. Setup, recording, limit updates and manual review reuse the open dialog. Reduced motion disables the transition. The inline Quick Add and Paint panels contain no timer controls.

Calendar timer actions appear only inside the current free interval or on an active saved entry. Activity timer is the global entry point. Timer setup opens the same options from the editor or the task and event menu. Start timer begins recording, as does choosing a category in Timer mode. Review recording is the title for a stopped recording awaiting a decision. Unsaved edits stay open for saving before timing. Starting from an active entry defaults to its scheduled start. The editable start and elapsed preview use the same local clock as the saved range. The start minute is included and the end minute is excluded. A hidden booking still occupies time. View options, the native mobile menu and the command palette remain independent of the date being browsed. The desktop play icon follows the same adaptive layout as other View options.

# TaskTime architecture

TaskTime combines Daily Notes, optional Weekly Notes and an optional Markdown repeat rules note. Series IDs and original occurrence dates persist in Markdown. Display IDs, caches, selection and drag state are transient. `data.json` contains configuration only. Zoom preferences use vault-specific local storage.

## Timed entry formats

The configuration allowlist persists `timedTaskFormat`, defaulting to `mixed`. The note parser derives `plainBullet` from the parent line and omits `done` for plain bullets. The task service filters timed entries in single-format modes. Mixed mode accepts both markers and resolves the write format from the explicit dialog choice, falling back to the existing entry. Context menu conversions use the same guarded daily and weekly edit methods as the dialog. For a type-only edit, `editedLines` changes only the parent checkbox in the guarded source line and preserves all child lines. New timed entries in the daily dialog default to checkbox tasks in Mixed mode. The separate Create repeat rule dialog starts with an event. Overlap checks still inspect the full source. Changing the format invalidates cached entries and outstanding writes. Lists and Cycle use `completionCounts` to exclude events from checkbox totals. Time Blocks uses the filtered timed plan. Save-time overlap checks also inspect hidden timed entries and hidden repeat previews.

## Repeat storage

The configuration allowlist contains `repeatsEnabled` (default false), `repeatNotePath` and display and copy preferences. An empty path means no selection. `ui/repeat-settings.ts` lists Markdown files only when the picker opens. `core/repeat-path.ts` validates relative paths. Vault rename events follow the selected note and its parent folders. No rule index is stored in plugin data.

`notes/repeat-rules.ts` reads fenced templates using the daily Markdown grammar. A malformed block or duplicate rule ID fails validation. The template ID and original date identify previews in memory. Generated Daily Note entries carry no repeat identifier.

The rules note records generated and skipped dates against the original schedule. Moving a saved copy does not update that history. Checking the note validates those dates against the schedule without scanning any Daily Notes.

`notes/repeat-insert.ts` places new and revised template blocks for the command, task editor and series editor. It reuses matching headings outside frontmatter and fences, inserts before the next heading, and validates the resulting rules. Calendar discovery still reads the whole rules note.

### Recurrence calendar

Weekly schedules use the week containing the start date as the first active week. The recurrence calculator sorts weekday offsets from the start date and carries earlier weekdays into the next active week. The same offsets determine ordinal positions and dialog bounds. The template retains its original start while first-copy reservations use the first matching date. When an existing entry falls outside the schedule, saving it leaves that first date available.

`domain/recurrence.ts` checks each requested local calendar date against the same cadence used for occurrence validation. It counts calendar days across daylight-saving changes and skips nonexistent monthly dates. The rule controls the week boundary independently of the visible Week page.

`application/recurrence-service.ts` reads one rules snapshot per sync batch and merges each requested day on demand. The original series ID and date suppress generated, skipped and pending occurrences. The service compares the full rules text and path with the previous successful read. It reuses unchanged projections and invalidates a date when its source entries change. A changed rules snapshot clears all projections. Sorted intervals detect conflicts using the maximum previous end time and the next start time. Only real note entries enter the writable cache. The service checks occupied times against fresh rules before offering to create a missing note and again against the destination text before saving.

```mermaid
flowchart LR
  R[Selected rules note] --> C[Calendar dates]
  D[Daily Notes or Journals] --> N[Stored entries]
  C --> M[Merge by series and original date]
  N --> M
  M --> F[Apply timed format and preview visibility]
  F --> V[Day, Week, Cycle and Time Blocks]
  N --> W[Guarded edits]
  M -->|Review or automatic generation| G[Check fresh rules and note]
  G -->|Eligible copies| W
```

### Series management

`ui/series-manager.ts` groups earlier versions under the current rule. The editor uses the template and remaining count. `domain/recurrence.ts` calculates the calendar position independently of exceptions. `notes/repeat-pattern.ts` jumps to the requested period for previews and handles same-date and last-day monthly patterns.

`notes/series.ts` closes the current rule with an exclusive `stop` and inserts a successor with a new ID and a `previous` reference. The task service serializes both changes in one guarded rules-note update. The configured heading and divider control where the new segment is inserted. A stale snapshot, malformed chain or pending recovery prevents the split. The parser rejects cycles and branches. Generated dates stay on their original segment. Later segments inherit suppressed original dates in memory. Restoring a skip updates its owner, so no duplicate list of exceptions needs to be synchronized. A split never writes Daily Notes.

### Copy generation

Both palette commands and automatic generation use `TaskService.generateDay`. Each batch reads the rules and Daily Note on the service queue before selecting entries. A failed read stops the batch. Hidden calendar previews remain eligible for generation. The configured task format, exception history and time conflicts still apply. A command displays the eligible and excluded entries for review outside the queue. Each approved entry commits separately and rechecks the template and destination before writing.

`application/future-repeats.ts` observes new Markdown files after layout readiness when `generateFutureRepeats` is enabled. It waits one second for indexing and tracks renames of newly created files for one minute. The future command handles existing notes on demand. Both use the selected provider to resolve the date and require the same file at the destination. Neither creates a note. Today’s command can request creation with confirmation.

### Repeat transaction boundary

With today’s automation enabled, the plugin checks today’s templates at layout readiness and local date rollover. A debounced vault creation listener also checks when today’s Daily Note appears. Choosing a rules note or adding a template does not itself run the batch. Optional catch-up covers existing notes from the preceding seven days. The task service filters conflicts and uses the same serialized mutation path for automatic and manual copies.

1. Validate the template version, original date, provider, destination and overlapping times. Reject previously generated or skipped dates. Prepare the complete destination Markdown in memory.
2. Reserve the occurrence with a temporary `pending` field. Its scope includes provider information, file paths and SHA-256 fingerprints of the Daily Note before and after the write. A `new:` prefix suppresses a new template until its first copy commits.
3. Write ordinary Markdown with an exact-text guard. Verify the result, clear the reservation and record the original date in `generated`. Subsequent moves, edits and deletes operate on the ordinary entry alone.
4. Roll back known failures only if the latest contents still match. For uncertain writes, confirmed recovery compares both fingerprints, refuses ambiguous changes and updates only the rules note. An unfinished new template with no first copy is stopped.

Writes are serialized locally. Obsidian Sync cannot supply a cross-device atomic transaction. Manual duplicates outside the checked paths are outside this guarantee. A newly created provider note can remain empty after failure. TaskTime never deletes that file during rollback.

### Verification

Automated tests cover interrupted writes, lost acknowledgements, conflicting provider settings, duplicate retries and template revisions. The [live desktop checks](../tests/desktop/README.md) exercise Daily Notes and Journals in isolated vaults, including independent edits, automatic generation and a full app restart.

## Module map

| Location | Responsibility |
| --- | --- |
| `src/main.ts` | Plugin lifecycle, configuration persistence, workspace routing, dialogs and a stable public facade for task operations. |
| `src/application/` | Command registration and `TaskService`: read caches, serialized guarded mutations, note creation confirmation and projection refresh. |
| `src/core/` | Shared task/configuration types and the configuration persistence allowlist. |
| `src/domain/` | Pure scheduling, date/week calculations, visible-hour constraints, priority interpretation, validation and display data. No Obsidian or DOM calls. |
| `src/notes/` | Markdown parsing, heading boundaries, nested items and exact-entry replacement helpers. No vault writes. |
| `src/integrations/` | Daily/Periodic Notes and Journals lookup/creation. Weekly provider access is separate from weekly Markdown parsing. |
| `src/ui/` | Planner view, settings, task dialog, nested editor, note-link suggestions, task actions and reusable task presentation. |
| `src/ui/planner/` | Toolbar, task lists, calendar bindings and pane resizing, connected through typed live view adapters. |
| `src/ui/calendar/` | Clock, horizontal timeline, Week renderer and calendar month helpers; fitting, zoom, pointer interactions and drop previews. |
| `tests/` | All automated tests. `tests/support/obsidian.ts` is the runtime resolution stub; individual integration tests mock the host APIs they use. |
| `docs/` | Architecture and user-interaction design documentation. |

The entry point remains `src/main.ts`. There are no compatibility wrapper files at the old flat source paths. Imports reference the owning module directly. References from UI modules to the plugin class are type-only where possible; mutation callbacks use the plugin facade, which delegates to `TaskService`.

```mermaid
flowchart TD
    Host[Obsidian lifecycle and commands] --> Main[src/main.ts]
    Main --> Core[core: types and configuration]
    Main --> UI[ui: planner, dialogs and settings]
    UI --> Calendar[ui/calendar: renderers and gestures]
    UI -->|task mutation requests| Main
    Main --> Service[application: TaskService]
    Main --> Commands[application: command registration]
    UI --> Components[ui/planner: composition helpers]
    Service --> Providers[integrations: note providers]
    Service --> Notes[notes: Markdown parsing and edits]
    Notes --> Domain[domain: scheduling and validation]
    Calendar --> Domain
    UI --> Domain
    Core --> Domain
    Providers --> Vault[(Obsidian vault)]
    Service -->|guarded reads and writes| Vault
    Main -->|configuration only| JSON[(data.json)]
```

## Time insights

Cycle owns a per-pane report in `src/ui/planner/time-insights.ts`. Only the opt-in setting persists. The report reuses planner navigation and loads the union of both date ranges through TaskService on demand. The queue checks the active request before each read. Closing the report or changing periods invalidates stale results. A failed read offers a retry and suppresses incomplete totals.

`src/domain/time-insights.ts` resolves consecutive cycles, months, quarters or years using the same settings as Cycle overview. A contribution callback records the same clipped minutes used for category totals, keeping overlap handling consistent with the expandable activity lists. Completion counts are separate from scheduled minutes.

## Cycle overview

Cycle is an opt-in planner mode. Its settings are allowlisted by `configuration()`. The start date anchors consecutive periods of 1–52 whole weeks (12 by default). Calendar months and quarters use exact month boundaries. Calendar years use January 1 through December 31 and include partial boundary weeks. `domain/cycle.ts` computes offsets in civil days so daylight saving transitions cannot shift a row. It applies the configured planning window and weekend mask before accumulating capacity. Booked minutes count interval unions, while block reservations use the existing slot calculations in `domain/time-blocks.ts`.

`TaskTimeView` requests a batch of period dates on entry or a boundary change. Selecting another day within the loaded period uses the same in-memory plans. The task service resolves enabled weekly providers and repeat projections through the normal read path. Calendar month cycles request only the selected month and use empty spans for weekday alignment. Cycle offers Calendar and Grid. Weekly distribution pins the category legend and weekday labels together. The layout menu persists `cycleLayout` independently of Day and Week. `ui/planner/cycle.ts` renders Grid and shares keyboard, selection and drop handlers with the month cards in `ui/planner/cycle-calendar.ts`. Both layouts use checkbox completion counts from the daily plans and all-day lists. Shared date markers rank distinct activity colors using scheduled category minutes, including zero-minute categories for all-day entries. The optional continuous agenda in `ui/planner/cycle-agenda.ts` reserves a scroll target for every date, populates nearby task lists on demand and follows scrolling without rebuilding the calendar. When a week is selected, the continuous agenda starts after its collapsible daily lists. `ui/planner/period-nav.ts` handles date jumps and period navigation for all views. `ui/planner/cycle-nav.ts` handles Cycle presets, custom week counts and anchor changes. `ui/planner/cycle-panel.ts` uses the grid's calculated rows for the cycle overview and selection totals. It reuses shared task lists, the task editor and guarded note mutations for planning. Week selections are clipped to the active period. Selection and scroll position belong to the view. The persisted `cyclePanelMode` selects Overview or Tasks independently of the transient day or week selection. Cycle settings control the opt-in continuousCycleAgenda flag. The agenda anchors dates at the top of the task pane. Date and week selections are transient. The configuration allowlist reads retired Month fields only as migration inputs. It preserves explicit Cycle settings and drops the retired keys on save. The legacy `planner-month` and current `planner-cycle-month` commands share the same destination. The desktop panel uses the old Month width when Cycle has no stored width. Panel visibility is a plugin preference and panel dimensions use device-local storage. Cycle creates no index notes or persisted activity summaries.

## Settings previews

`src/ui/appearance-preview.ts` renders examples when Obsidian mounts a searchable setting. Each settings tab reuses sample elements on conditional updates and releases its references when the tab closes. The clock and blocks examples call `drawDial` and `drawWeek` with inert sample schedules. The grid examples share the planner’s light and dark contrast variables. Color drafts stay local to the editor until validated and saved. Previews never read the vault.

`clockTickInterval`, `clockLabelInterval`, `blockLabelMode` and `showBlockProgress` pass through the configuration allowlist. Calendar bindings forward these options to Day and Week renderers. The time strip and snapping logic use independent inputs. Legacy `showBlockLabels: false` maps to `none`. Categories store an optional Obsidian icon ID in configuration. The picker reads registered icons on demand. Day and Week resolve the icon only on the first tile of a run, using the same category match as the tint. Icon changes alone never trigger a note rewrite. The Blocks preview and both live grids share the same renderer. The first tile draws the configured task indicator or event diamond. Completion remains available on every tile, independently of the optional softer fill and elapsed time. These preferences change presentation only.

## View composition and state ownership

`domain/weekly.ts` separates the full planning week (`weekDays`) from the dates displayed in Week (`visibleWeekDays`). The planner adapter in `ui/planner/week-display.ts` uses `Platform.isMobile` to choose `mobileWeekDaysShown` or the existing desktop `weekDaysShown`. Calendar layouts, list groups, the default Time Blocks scope, date selection and weekly scheduling menus share this filter. For one to six consecutive days, the view keeps a transient page start separate from the selected task date. Arrows shift that start by the device’s page size. The view synchronizes the first date’s calendar week plus any visible dates across the boundary. The Weekly Tasks section uses the week of the first displayed date. Its scheduling menu filters out other weeks. Time-grid drops check the source week, and weekly transfers check the Weekly Note’s week. Dialog edits, Cycle dates and list date headings allow cross-week moves.


`ui/view.ts` remains the Obsidian view entry point. It owns lifecycle, layout composition, selected date, separate Day and Week zoom scales, scroll positions, disclosure state and active interactions. `ui/planner/context.ts` describes a live adapter to that state; each component accepts a narrower `Pick` of the fields and callbacks it uses. Getters and setters retain live state across event callbacks rather than copying a render-time snapshot.

- `main.ts` routes Day, Week, and Cycle shortcuts to a sidebar leaf. The ribbon and sidebar command select today in Day mode. Go to today preserves the active planner mode and falls back to the sidebar. It reuses either sidebar and creates a right sidebar leaf when needed. Explicit main-pane commands use a separate path.
- `period-nav.ts` shares one period step between the arrows, mobile swipes and previous/next commands. It keeps native date-picker keyboard behavior separate from the navigation keys. The continuous Cycle agenda updates the navigation label and date picker in place to preserve scroll position.
- `toolbar.ts` groups the segmented view switch, native layout selector, contextual actions and date controls. CSS container queries adapt these groups to the planner pane. Stable control identifiers restore keyboard focus when the view refreshes. The toolbar converts each view’s rendering scale to a percentage of its own default.
- `icon-button.ts` provides Obsidian icons, accessible names, and tooltips for toolbar and task-list actions.
- `task-lists.ts` renders daily, weekly and weekly-note task sections, actions and list drop targets.
- `calendar-bindings.ts` wires view state and task operations into the existing calendar renderers, including scroll restoration and timeline observers.
- `ui/calendar/axis.ts` formats time labels and reserves room for the configured end hour on horizontal axes.
- `ui/calendar/timed-touch.ts` distinguishes taps from holds in the horizontal and vertical task renderers. The Clock shares the hold threshold and captures pointer events on its stable SVG while arcs are repainted. Touch starts mark the view busy until release or cancellation so note refreshes cannot replace the active block.
- `pane-resize.ts` handles pointer and keyboard resizing with view-owned ratios.

When adding or moving a task, `application/task-service.ts` selects the destination note’s heading name, level and separator preference. `notes/note-store.ts` applies the format only when `sectionLines` finds no matching heading. Reads and guarded edits use the existing section boundaries regardless of the preferred creation level.

The UI modules delegate task persistence to the task service. The public plugin methods remain stable delegates, so dialogs, views and integrations continue to use the same operations. One service instance owns the queue and caches for the plugin lifetime; extracting render components does not create additional queues or copies of task state.

## Focus mode

`src/domain/focus.ts` selects the active and next eligible timed entries from today and tomorrow. Intervals include the start and exclude the end. `src/ui/focus-modal.ts` reads the existing plans through the plugin facade, reloads the two dates at local midnight, and responds to note changes via `refreshViews`. The one-second callback derives remaining time from the local clock. It updates the countdown and progress in place between schedule boundaries. Closure or plugin unload clears the interval. Completion delegates to `markBlockDone` and its guarded Markdown write path. No additional state is persisted.

## Time block calculation

The time strip in `ui/planner/block-summary.ts` reads each included date from the in-memory plan once per render. `periodSchedule` merges clipped intervals to measure scheduled minutes, reuses whole-day block occupancy for reservations and counts timed checkboxes separately from events. The native disclosure records its state synchronously before a pending note refresh can replace it. Each open view holds independent Day, Week and Cycle expansion flags in memory.

The planner strip uses `periodBlocks` and `timeBlocks` in `src/domain/time-blocks.ts`. Future dates use a null minute. Past dates count toward elapsed time and contribute no remaining blocks. `visibleHours(timeBlockHours(data, mode))` resolves `timeBlockCalculationRanges[mode]` for each view. Day slices use Day and date tooltips use Cycle. The default `calendar` follows the shared timer state. In `day-hours` mode the calculator uses a copy of the configured hours with clipping enabled. In `full-day` mode it uses all 24 hours. Only Cycle’s own range determines whether its visible strip can offer the timer. Missing view choices inherit the former shared `timeBlockCalculationRange` or, for older configurations, `full-day` if `timeBlocksFollowTimer` was false. Disabled day hours always yield a full day. Block 1 begins at the window start and the end is exclusive. Each displayed timed interval marks the remaining blocks it touches, counting overlaps once. Cropping the grid alone does not filter the stored plan. The existing timer updates this preference for all layouts.

`configuration` copies a legacy `blockDuration` into missing view settings and allowlists only day and week in `blockDurations`. A zero value disables that view. `viewBlockDuration` resolves the master switch and the view choice before rendering.

On mobile, `ui/mobile.ts` adapts the shared task dialog to the visual viewport and releases keyboard resize listeners on close. `ui/planner/mobile-navigation.ts` routes date swipes through period navigation and temporarily moves the same planner into a full-screen modal. `ui/calendar/touch-hold.ts` coordinates pending holds with `zoom.ts` through a document-scoped pointer registration. A swipe cancels a pending edit, a held edit owns movement, and a second pointer cancels the edit for pinch zoom. These interactions add no persisted state.

Within `ui/calendar/`, `zoom.ts` routes one-finger panning to `touch-pan.ts` and cancels momentum on new input or disposal. `edge-scroll.ts` drives the nearest scrollable pane during an edit. The gesture passes its permitted axes and replays the last pointer position after each scroll step, so hit testing uses the current calendar geometry. The gesture owns cancellation on release, interruption and view teardown.

After the note write and refresh, the task service supplies completion state and the destination of a timed schedule change to the plugin. The plugin owns the status notice and its guarded Undo action. `ui/calendar/confirm-slot.ts` checks the transaction again on the next frame before highlighting matching elements in open planner views. The date and start time are transient DOM attributes. No feedback state is written to notes or settings.

The visibility controls in `ui/planner/visibility.ts` share callbacks between desktop buttons and the native Obsidian menu. The saved `desktopViewOptions` value selects individual buttons, a menu or automatic sizing. CSS uses the pane width in automatic mode and always shows the menu on mobile. The toolbar checks the master switch and configured duration to keep the visibility button accessible while hidden. The allowlisted `hideTimeBlocks` flags for Day and Week suppress the effective duration in `viewBlockDuration` without changing saved durations.

The dial calculates planned time for the visible ring independently of the time strip. The configuration allowlist stores `timeBlocksEnabled`, `timeBlockCalculationRanges`, `blockDurations`, `daySlicesEnabled` and the validated `daySliceSchedule` text. Calculations never write to notes or depend on calendar grid settings.

The planner's `block-summary.ts` calls `periodBlocks` with the selected Day or the scoped Week dates. The default `weekBlockScope` of `displayed` uses the current page. The `full-week` option uses `weekDays(displayedDays[0], data.weekStartsOn)`, matching the week already loaded by `syncVisible` even when the page crosses a week boundary. The `workweek` block scope filters that same calendar week. Week and Cycle exclusion, Workweek display and shading share `isWeekend(date, weekendDays)`. The allowlist accepts unique local day numbers from 0 (Sunday) through 6 (Saturday). An empty selection is valid. Missing settings and all-seven selections fall back to Saturday and Sunday to keep Workweek navigable. The Cycle setting `excludeCycleWeekends` filters dates for totals and availability. The separate `shadeWeekends` flag controls weekend styling. The agenda and note reads still include every date. Each included date contributes one planning window to the denominator. Past dates contribute that full duration to elapsed time. Today contributes minutes since the window start, clamped between zero and the window duration. The period total equals the included minutes divided by the view's duration. Each included day contributes the ceiling of its duration in blocks to the slot count. The ordinal adds the current day’s slot number to the slot count of earlier included dates. Each final short slot contributes only its actual minutes to capacity, remaining and free time. The strip rounds fractional totals only for display. Excluded dates and times outside the planning window have no current number. The inactive label uses completed slots, including short final slots. The strip reads historical plans for total bookings. Day and Week use `availableMinutes` to merge future intervals inside each planning window. Cycle uses its existing minute allocation. All three views share position formatting and the time breakdown in `ui/planner/time-strip.ts`. The summary reuses the planner's minute refresh and stores no totals.

`domain/day-slices.ts` validates the midnight start and strictly increasing minute boundaries. It intersects each slice with the planning window and uses `rangeBlocks` to count blocks relative to the same start minute as the daily totals. Each slice includes block starts from its start up to, but excluding, its end. The Day view keeps expansion state in memory. Cycle date tooltips use the same daily calculator and the tasks already loaded for each cell.

## Reads and projections

1. A view selects a day, week or month and requests the corresponding note dates.
2. The configured provider resolves existing files. Background reads never create notes and never silently switch providers.
3. The Markdown helpers identify timed entries, untimed checkboxes and nested items. Weekly entries are restricted to their configured heading.
4. The task service holds in-memory projections and refreshes open views. Renderers receive task data and callbacks, not ownership of persistence.

Daily timed entries come from the first matching schedule heading, including its subheadings. Daily and weekly task sections end at the next heading of equal or higher rank. Repeat template insertion uses the next heading of any rank as the boundary. Untimed top-level Daily Note checkboxes appear as all-day tasks. Indented checkboxes/bullets remain children of their parent. Weekly task text may contain dates, but those dates do not automatically schedule a daily task.

`notes/weekly-store.ts` owns weekly heading scoping and exact-entry lookup. `integrations/weekly-notes.ts` owns Periodic Notes/Journals weekly file access. `domain/weekly.ts` owns week boundaries, week numbers and transient weekly endpoint keys. `domain/priority.ts` interprets configured tags and Tasks priority emojis for checkbox tasks. The selector, task badges and tooltips use the same precedence rules.

## Writes and conflict handling

All task changes pass through `TaskService`’s serialized mutation queue. A task ID identifies an in-memory read, not a persistent database record. Before changing a note, the plugin re-reads it and locates the exact original entry. Missing or ambiguous matches fail rather than guessing.

```mermaid
sequenceDiagram
    participant UI as Dialog or calendar
    participant Main as TaskService
    participant Provider as Note provider
    participant User as User
    participant Vault as Vault
    UI->>Main: Move task to another note
    Main->>Vault: Re-read source and validate original entry
    Main->>Provider: Resolve destination
    alt Destination does not exist
        Main->>User: Ask to create note
        alt Approved
            Main->>Provider: Create via selected provider
        else Canceled
            break Note creation declined
                Main-->>UI: Keep task at source
            end
        end
    end
    Main->>Vault: Re-read destination and validate placement
    Main->>Vault: Write destination with exact-text guard
    Main->>Vault: Remove source with exact-text guard
    alt Source changed during the move
        Main->>Vault: Roll back destination only if still unchanged
        Main-->>UI: Report conflict for review
    else Move completed
        Main->>Main: Refresh note projections and views
    end
```

Declining creation ends the operation before any destination write. Provider lookup and repeat conflict checks may have already run. Creation may include provider-owned template/path prompts. Rollback is conditional and never overwrites an intervening external edit. The task and its nested content move together. TaskTime preserves Tasks metadata as text. Its own repeat engine reads the selected rules note and never invokes Tasks recurrence or completion-date automation.

`ui/settings.ts` returns 14 native pages across four groups with dynamic summaries and searchable setting definitions for Obsidian 1.13.4+ search indexing. The per-page key lists in `ui/settings-sections.ts` scope confirmed resets to fields from a fresh configuration. Resetting bypasses the category tag rewrite workflow. Custom render callbacks preserve provider lookup, validation and configuration-only persistence. Building definitions has no write or provider-query side effects; async journal lookups start only when their rows render and ignore detached rows.

`ui/calendar/range-selection.ts` shares empty-space gestures across the Clock and timelines. The renderer supplies its own pointer-to-minute mapping and transient preview. `freeGapAt` and `selectedSpan` in `domain/plan.ts` constrain the selection to one gap on the starting date. A 350 ms touch hold lets selection take precedence over panning. Pinch, Escape, blur and disposal cancel the gesture. Release forwards the range through `focusCapture` to the existing editor and guarded save path.

`ui/calendar/drag-lifecycle.ts` tracks active timed gestures. View disposal cancels them without committing a drop and removes document listeners. `ui/confirm-action.ts` provides destructive-action confirmation with cancellation on Escape or dismissal.

## Configuration versus transient state

`core/config.ts` normalizes and allowlists saved fields. New options must be added to `core/types.ts` and to this allowlist; never serialize a view or task object.

The `activeDayHours` helper in `domain/hours.ts` returns no range while day hours are disabled. Calendar rendering, zoom, scrolling and drag bounds use this effective range. The stored hour fields and visibility preference survive disabling the feature. The minute components `startMinute` and `endMinute` default to zero for older configurations. `configuredHours` converts them and the hours into minute offsets, with 1440 allowed only as the end.

- Persisted: providers, journals, heading names, levels and separator preferences, week start, visible day count or workweek, weekend days and shading, enabled features, layout preferences, Weekly Tasks visibility, separate Day and Week all-day visibility, visible hours, priority settings and grid styling.
- Day and Week scales use Obsidian’s vault-local storage keys `tasktime:zoom:day` and `tasktime:zoom:week`. New views validate and clamp stored scales. Zoom changes save only the active scale without triggering a settings write or note refresh. If local storage is unavailable, zoom still works for the open pane.
- Transient: selected date, scroll, draft tasks, selection/drop previews, note projections, checklist disclosure and individual all-day section folds.
- Markdown holds task and event names, times, checkboxes, tags, links, nested content, repeat templates and occurrence history.

`prioritiesEnabled` defaults to **false**, including when an older settings file has no such field. Explicit opt-in persists. Disabling priorities hides the dialog selector and priority presentation. TaskTime retains the format preference, tag mappings and note text. `effectivePriorityTags()` supplies an empty mapping to renderers while disabled.

`priorityFormat` accepts `both`, `tags` or `emoji`. Missing or unrecognized values default to `both`. The setting controls which markers a user can select in the task dialog. Parsing and display continue to recognize both formats. When an existing marker falls outside the chosen format, the dialog shows it as a read-only current value. Only changing or clearing the selection rewrites the marker.

## Build, tests and distribution

- `npm run lint`: official Obsidian recommended rules across production source, manifest, package metadata and license, with zero warnings permitted.
- `npm run release` runs lint, the ES2020 plugin type check, Vitest and the production build. It stages verified files and checksums in `dist/<version>/`. [Desktop checks](../tests/desktop/README.md) and [ZIP creation](PUBLISHING.md#manual-package) run separately.
- `npm run build`: type-check `src/` and `tests/`, then bundle only `src/main.ts` into `main.js`.
- `npm test -- --cache=false`: discover `tests/**/*.test.ts` through Vitest.
- The Obsidian runtime remains external. The build embeds `LICENSE` and `THIRD_PARTY_LICENSES.md` in the generated bundle.
- The GitHub release workflow publishes and attests only `main.js`, `manifest.json` and `styles.css`. The local manual ZIP uses a single `tasktime/` directory.
- Manual install packages contain `tasktime/main.js`, `tasktime/manifest.json`, `tasktime/styles.css`, `tasktime/LICENSE` and `tasktime/THIRD_PARTY_LICENSES.md`.

Tests cover pure scheduling/Markdown logic, provider routing, guarded mutations, drag/zoom geometry, dialogs, view navigation and configuration. Priority tests exercise both daily and weekly dialogs with the feature enabled and disabled, including preservation of existing tags and nested content. Mock-host tests do not replace testing inside a real Obsidian vault.

## Extending the plugin

Put time/date or validation rules in `domain/`, Markdown transformations in `notes/`, and host/provider operations in `integrations/` or the mutation coordinator. Keep renderer callbacks narrow and route every edit through existing guarded mutations. Add tests under `tests/`, update this module map if responsibilities change, and keep source paths in third-party notices accurate.

## Blocks calendar

Day and Week share the vertical calendar header, all-day band and scroll surface in `ui/calendar/week.ts`. For Blocks, `block-grid.ts` projects timed entries onto half-open intervals starting at the visible range boundary. It sorts intersecting entries within each tile, applies `calendarLanes` to real overlaps and passes the original activity to the editor. `tileGaps` supplies the remaining selectable intervals for both drafts and Paint. A custom span resolver in `range-selection.ts` selects inclusive cells within one free gap. No cell or draft is persisted.

`ui/planner/paint-palette.ts` shares the pane's temporary brush and activity choices between Quick add and Blocks painting. `calendar-bindings.ts` routes empty-time selections to the editor by default and to `saveStroke` when the picker is active. The Clock and Day timeline share the same selection. `range-selection.ts` checks the actual hit target before a direct save on release. Layout changes deactivate the picker. `domain/block-paint.ts` computes free intervals and clips a stroke to the continuous gap containing its starting point. The renderer computes partial fills relative to each visible tile's actual duration. A completed stroke calls `addActivity` once through the existing task service, including note creation confirmation, conflict checks and schedule undo. The brush and tile geometry never enter plugin settings.

`ui/calendar/block-appearance.ts` identifies adjacent entries within one date. The grid supplies the connection axis and keeps one button per tile entry. CSS joins the fills without changing pointer targets. A non-interactive content box starts at the first button’s edge and scales subsequent tile lengths relative to that button, ending at the final occupied fraction. Container queries adapt the label to that area without measuring the DOM. The label renderer derives initials from the title and keeps the full accessible name on each button.

`ui/calendar/week.ts` reserves the body scrollbar width in the date and all-day rows after rendering either grid. For narrow columns it requests a count for each date and a single full-width list for the expanded date. `ui/planner/task-lists.ts` binds the counts and list to the same date-specific drop handlers. The view owns the expanded date independently of regular all-day collapse state. The Blocks preview uses the same renderer for both periods. Its Day or Week selection is local to settings, while `connectBlocks` persists across sessions.

`ui/block-settings.ts` exposes the appearance controls. The category editor in `ui/category-settings.ts` stages additions, removals and edits until Save all. The organizer uses stable IDs, draft parent references and list order. Saved paths encode the two-level tree. `domain/category-organizer.ts` resolves move destinations, stages pending tag changes and remaps Quick Add preferences. Legacy aliases are read into pending replacements, with explicit paths taking priority. After review, the task service queues scoped updates in `application/category-update.ts`. `notes/category-update.ts` limits replacements to parsed entry and template lines. Settings checkpoint the new paths and pending replacements before writing notes and clear pending mappings only after success. File identities and contents are checked before the batch and again in each vault write. A retry only proposes remaining changes. No note snapshots are persisted. `domain/activity-colors.ts` resolves the first matching rule per activity and counts the union of visible intervals per rule and date. `ui/activity-tint.ts` passes enabled rules to calendar renderers and applies the matching color as a CSS variable on fresh SVG paths and HTML entries, including all-day and Weekly Tasks rows, Cycle and Focus mode. Cycle category markers use the same title matcher. No derived color is written to a note or cached in settings. `ui/calendar/activity-legend.ts` builds one legend per schedule before measurement. It maps rendered elements to matching tags with a WeakMap so clock redraws can discard old arcs. The Clock and its timeline share a tracker and one daily summary. `ui/calendar/block-appearance.ts` handles tile styling and label groups. The highlighted tag belongs to the open view and survives refreshes without being saved.

`block-gestures.ts` maps tiles to dates and minute ranges within one grid. Each button captures its own activity ID, including continuations. The gesture checks actual destination intervals against the displayed plan and rechecks the pointer target on release. A timed move or resize uses `onMove`. Center drags also pass the hit element to `timedAllDayHover` in `all-day-drag.ts`, restricted to displayed dates and, for saved Week blocks, the matching weekly endpoint. Weekly transfers use the existing guarded note transfer service. An all-day drop calls `onToAllDay` once and uses the existing task service for conversion, note confirmation and undo. Cancellation clears both previews. The touch hold shares the scroll handoff in `range-selection.ts`, and `drag-lifecycle.ts` cancels active listeners when the view closes.

The **Show Paint and Quick add** setting reuses the `showPaintButton` configuration key. When false, `paint-palette.ts` clears the active brush and hides the row. For the Clock, timelines and Blocks, `calendar-bindings.ts` routes free-time selections to `planner/category-picker.ts` when activity colors are enabled and rules exist. Otherwise it opens the standard editor. The picker uses `withCategory` for a custom title and `categoryTitle` for an empty or whitespace-only title. It calls `addActivity` for a single quick save or passes the draft title, original range and type through `focusCapture` to the full editor. The Category dropdown in `ui/modal.ts` synchronizes with title text using `activityColor` and `withCategory`. Only configuration is persisted outside Markdown.

## Copy and undo

`domain/duplicate.ts` prepares an independent draft for the dialog and for direct calendar copies. The projection keeps Markdown content, removes trailing block references, resets child checkboxes outside fences and omits occurrence metadata. Direct copies use the same validated addition path as the editor. Gesture handlers capture the modifier at pointer down and check conflicts with the original still present.

`application/schedule-undo.ts` retains the previous scheduling transaction in memory. The task service serializes undo through its existing queue. It checks file identity, configuration and the final text of each file, then reverses writes through guarded vault operations. A cross-note move restores its source first. Undoing a projected move revisits the pending rules state before restoring the original ledger. A failed reversal rolls back applied steps only when exact checks still permit that. Notes created by a provider remain in place.

## Synchronization and rendering

Ordinary Markdown edits share a 300 ms debounce. The service resolves changed paths against its in-memory table of daily and weekly sources inside the serialized queue. For Journals, the current period also provides a routing hint when frontmatter moves a file to another date. The selected provider still resolves each actual read. Renames, creations and deletions invalidate discovery and recheck cached periods. A provider classification failure falls back to rechecking known sources.

An entry's transient ID includes its line and full nested Markdown. The service compares ordered IDs and weekly errors, then sends one set of changed dates per read batch. Matching projections keep their previous objects. Changes to the repeat rules refresh all panes. Guarded writes still read fresh Markdown. Appearance changes skip note reads when the provider, parsing settings and cache revision are unchanged.

Views ignore changes outside their period. Cycle preserves the selected date, calendar focus and agenda offset on refresh. Shared summaries, layout changes and direct task mutations can still trigger full renders. During a gesture, a pending refresh waits until the gesture ends. Minute ticks skip periods away from today and local midnight refreshes all open calendars.

See [performance checks](PERFORMANCE.md) for the benchmark fixtures and desktop checks.

## Cycle rendering

Each Cycle refresh reads timed entries for the period, calculates time totals and combines those entries with all-day tasks for date markers. Calendar, Grid and Overview share the resulting daily status and completion counts for that render. The next refresh rebuilds them from the task service.

### Activity timer

`domain/activity-timer.ts` computes elapsed time and the earlier of the configured deadline and local midnight. `ui/activity-timer.ts` manages a single recording, using Obsidian local storage by default. Opt-in sharing uses application/timer-sync.ts and a versioned ActivityTimer.json beside data.json in the plugin directory. The vault adapter reads this unindexed file on foreground resume and every five seconds while visible. Changes use exact-content guards. The start receipt limits unattended saves to the original installation. Manual Done stages a local recording and conditionally closes the shared snapshot before writing the note. A failed close removes the local draft. Review after Done is device-local. Automatic and previously shared reviews use a one-minute save claim. A local completion receipt suppresses delayed replay. Vault file sync provides eventual delivery, without distributed locking. Only preferences go through the configuration allowlist. Start and stop timestamps survive restart, while the one-second interval updates only connected clock labels. Focus and the timer own independent screen requests through the same visibility-aware helper.

A manual stop persists a pending review before calling the normal guarded scheduling APIs. Existing targets must match one saved entry by source, date, name, type and original range after a fresh sync. Repeat previews are excluded. No transient entry IDs are stored. The timer checks the cached schedule including hidden timed entries and reloads it on restart. When the next scheduled start precedes the safety deadline, it saves after rechecking that boundary against a fresh schedule. Maximum duration, midnight and unsuccessful saves leave the recording available for review.

The running dialog delegates its live display to the timer stage. The existing timer interval updates the elapsed label and progress toward the earlier cutoff without rebuilding the controls. Closing the dialog drops its update callback and leaves the recording active.
